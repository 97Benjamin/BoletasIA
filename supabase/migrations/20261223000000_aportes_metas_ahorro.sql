alter table public.transacciones
  add column if not exists meta_ahorro_id integer
    references public.metas_ahorro(id) on delete set null;

create index if not exists transacciones_meta_ahorro_id_idx
  on public.transacciones(meta_ahorro_id)
  where meta_ahorro_id is not null;

comment on column public.metas_ahorro.monto_ahorrado is
  'Ahorro inicial; los aportes y retiros posteriores se calculan desde las transferencias asociadas.';

create or replace function public.validar_aporte_meta_ahorro()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tipo_cuenta text;
  v_cuenta_meta_id integer;
  v_user_meta_id uuid;
  v_nombre_comercio text;
begin
  if new.meta_ahorro_id is null then
    return new;
  end if;

  if new.user_id is distinct from auth.uid() then
    raise exception 'La transferencia y la meta deben pertenecer al usuario autenticado.'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE'
    and old.meta_ahorro_id = new.meta_ahorro_id
    and (
      old.cuenta_id is distinct from new.cuenta_id
      or old.tipo is distinct from new.tipo
    ) then
    new.meta_ahorro_id := null;
    return new;
  end if;

  if new.tipo is null or new.tipo not in ('ingreso', 'gasto') then
    raise exception 'Solo se pueden asociar metas a movimientos de una transferencia.'
      using errcode = '23514';
  end if;

  select cuenta.tipo
    into v_tipo_cuenta
    from public.cuentas as cuenta
    where cuenta.id = new.cuenta_id
      and cuenta.user_id = new.user_id;
  if not found or v_tipo_cuenta is distinct from 'ahorro' then
    raise exception 'La meta solo se puede asociar a una transferencia que entra o sale de una cuenta de ahorro.'
      using errcode = '23514';
  end if;

  select meta.cuenta_id, meta.user_id
    into v_cuenta_meta_id, v_user_meta_id
    from public.metas_ahorro as meta
    where meta.id = new.meta_ahorro_id;
  if not found
    or v_user_meta_id is distinct from new.user_id
    or v_cuenta_meta_id is distinct from new.cuenta_id then
    raise exception 'La meta debe pertenecer al usuario y a la cuenta de ahorro de destino.'
      using errcode = '23514';
  end if;

  select comercio.nombre
    into v_nombre_comercio
    from public.comercios as comercio
    where comercio.id = new.comercio_id;
  if not found
    or not (
      coalesce(lower(trim(v_nombre_comercio)), '') like 'transferencia%'
      or coalesce(lower(trim(v_nombre_comercio)), '') like 'avance tarjeta%'
      or (
        new.tipo = 'gasto'
        and coalesce(lower(trim(v_nombre_comercio)), '') like 'pago tarjeta%'
      )
    ) then
    raise exception 'Solo se pueden asociar metas a transferencias desde o hacia una cuenta de ahorro.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists validar_aporte_meta_ahorro
  on public.transacciones;
create trigger validar_aporte_meta_ahorro
  before insert or update
  on public.transacciones
  for each row
  execute function public.validar_aporte_meta_ahorro();
