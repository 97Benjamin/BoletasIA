create table if not exists public.creditos_consumo (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  cuenta_id integer not null references public.cuentas(id) on delete restrict,
  monto numeric not null check (monto > 0),
  numero_cuotas integer not null check (numero_cuotas > 0),
  tasa_mensual numeric not null check (tasa_mensual >= 0),
  valor_cuota numeric not null check (valor_cuota > 0),
  fecha_desembolso date not null,
  fecha_primer_pago date not null,
  cae_anual numeric not null check (cae_anual >= 0),
  creado_en timestamptz not null default now()
);

alter table public.creditos_consumo enable row level security;

grant select on public.creditos_consumo to authenticated;

drop policy if exists "Users can read own creditos_consumo"
  on public.creditos_consumo;
create policy "Users can read own creditos_consumo"
  on public.creditos_consumo
  for select
  to authenticated
  using (user_id = (select auth.uid()));

alter table public.recurrentes
  add column if not exists fecha_inicio date,
  add column if not exists cantidad_cuotas integer,
  add column if not exists credito_consumo_id bigint
    references public.creditos_consumo(id) on delete restrict;

alter table public.recurrentes
  drop constraint if exists recurrentes_credito_consumo_plazo_check;

alter table public.recurrentes
  add constraint recurrentes_credito_consumo_plazo_check
  check (
    (fecha_inicio is null and cantidad_cuotas is null)
    or (
      fecha_inicio is not null
      and cantidad_cuotas is not null
      and cantidad_cuotas > 0
    )
  );

create unique index if not exists recurrentes_credito_consumo_id_key
  on public.recurrentes(credito_consumo_id)
  where credito_consumo_id is not null;

alter table public.transacciones
  add column if not exists credito_consumo_id bigint
    references public.creditos_consumo(id) on delete restrict;

create index if not exists transacciones_credito_consumo_id_idx
  on public.transacciones(credito_consumo_id)
  where credito_consumo_id is not null;

create or replace function public.bloquear_edicion_desembolso_credito()
returns trigger
language plpgsql
as $$
declare
  v_credito public.creditos_consumo%rowtype;
begin
  if tg_op = 'INSERT' then
    if new.credito_consumo_id is not null then
      select *
        into v_credito
        from public.creditos_consumo
        where id = new.credito_consumo_id;
      if not found
        or v_credito.user_id is distinct from new.user_id
        or v_credito.cuenta_id is distinct from new.cuenta_id
        or v_credito.monto is distinct from new.total
        or new.tipo is distinct from 'ingreso'
        or v_credito.fecha_desembolso is distinct from new.fecha then
        raise exception 'El desembolso no coincide con los datos del crédito.';
      end if;
    end if;
    return new;
  end if;

  if old.credito_consumo_id is not null
    or (tg_op = 'UPDATE' and new.credito_consumo_id is not null) then
    raise exception
      'El desembolso del crédito de consumo no se puede editar ni eliminar como una transacción normal.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists bloquear_edicion_desembolso_credito
  on public.transacciones;
create trigger bloquear_edicion_desembolso_credito
  before insert or update or delete on public.transacciones
  for each row
  execute function public.bloquear_edicion_desembolso_credito();

create or replace function public.crear_credito_consumo(
  p_cuenta_id integer,
  p_monto numeric,
  p_numero_cuotas integer,
  p_tasa_mensual numeric,
  p_valor_cuota numeric,
  p_fecha_desembolso date,
  p_fecha_primer_pago date,
  p_cae_anual numeric
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_cuenta public.cuentas%rowtype;
  v_credito_id bigint;
  v_comercio_id integer;
  v_comercio_nombre text;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para crear un crédito de consumo.';
  end if;

  if p_monto is null or p_monto <= 0
    or p_numero_cuotas is null or p_numero_cuotas <= 0
    or p_tasa_mensual is null or p_tasa_mensual < 0
    or p_valor_cuota is null or p_valor_cuota <= 0
    or p_fecha_desembolso is null
    or p_fecha_primer_pago is null
    or p_cae_anual is null or p_cae_anual < 0 then
    raise exception 'Revisa los datos del crédito: hay valores inválidos.';
  end if;

  select *
    into v_cuenta
    from public.cuentas
    where id = p_cuenta_id
      and user_id = v_user_id;

  if not found then
    raise exception 'Selecciona una cuenta bancaria propia y válida.';
  end if;
  if v_cuenta.tipo is distinct from 'debito'
    or nullif(trim(v_cuenta.banco), '') is null then
    raise exception 'El desembolso debe abonarse a una cuenta bancaria de débito.';
  end if;

  insert into public.creditos_consumo (
    user_id,
    cuenta_id,
    monto,
    numero_cuotas,
    tasa_mensual,
    valor_cuota,
    fecha_desembolso,
    fecha_primer_pago,
    cae_anual
  )
  values (
    v_user_id,
    p_cuenta_id,
    p_monto,
    p_numero_cuotas,
    p_tasa_mensual,
    p_valor_cuota,
    p_fecha_desembolso,
    p_fecha_primer_pago,
    p_cae_anual
  )
  returning id into v_credito_id;

  insert into public.recurrentes (
    user_id,
    tipo,
    nombre,
    monto,
    frecuencia,
    dia_del_mes,
    cuenta_id,
    fecha_inicio,
    cantidad_cuotas,
    credito_consumo_id
  )
  values (
    v_user_id,
    'gasto',
    'Cuota crédito de consumo · ' || trim(v_cuenta.banco),
    p_valor_cuota,
    'mensual',
    extract(day from p_fecha_primer_pago)::integer,
    p_cuenta_id,
    p_fecha_primer_pago,
    p_numero_cuotas,
    v_credito_id
  );

  v_comercio_nombre := 'Desembolso crédito de consumo · ' || trim(v_cuenta.banco);
  select id
    into v_comercio_id
    from public.comercios
    where nombre = v_comercio_nombre
    order by id
    limit 1;

  if v_comercio_id is null then
    insert into public.comercios (nombre)
    values (v_comercio_nombre)
    returning id into v_comercio_id;
  end if;

  insert into public.transacciones (
    user_id,
    cuenta_id,
    comercio_id,
    categoria_id,
    subcategoria_id,
    tipo,
    fecha,
    total,
    credito_consumo_id
  )
  values (
    v_user_id,
    p_cuenta_id,
    v_comercio_id,
    null,
    null,
    'ingreso',
    p_fecha_desembolso,
    p_monto,
    v_credito_id
  );

  return v_credito_id;
end;
$$;

revoke all on function public.crear_credito_consumo(
  integer, numeric, integer, numeric, numeric, date, date, numeric
) from public;
grant execute on function public.crear_credito_consumo(
  integer, numeric, integer, numeric, numeric, date, date, numeric
) to authenticated;
