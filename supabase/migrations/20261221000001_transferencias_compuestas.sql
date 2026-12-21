create or replace function public.actualizar_transferencia(
  p_gasto_id integer,
  p_ingreso_id integer,
  p_cuenta_origen_id integer,
  p_cuenta_destino_id integer,
  p_monto numeric,
  p_fecha date
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_gasto public.transacciones%rowtype;
  v_ingreso public.transacciones%rowtype;
  v_origen public.cuentas%rowtype;
  v_destino public.cuentas%rowtype;
  v_comercio_id integer;
  v_comercio_nombre text;
  v_comercio_ingreso text;
  v_origen_etiqueta text;
  v_destino_etiqueta text;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para editar una transferencia.';
  end if;
  if p_gasto_id is null or p_ingreso_id is null or p_gasto_id = p_ingreso_id
    or p_cuenta_origen_id is null or p_cuenta_destino_id is null
    or p_cuenta_origen_id = p_cuenta_destino_id
    or p_monto is null or p_monto <= 0 or p_fecha is null then
    raise exception 'Revisa los datos de la transferencia.';
  end if;

  perform 1
    from public.transacciones
    where id in (p_gasto_id, p_ingreso_id)
      and user_id = v_user_id
    order by id
    for update;

  select *
    into v_gasto
    from public.transacciones
    where id = p_gasto_id and user_id = v_user_id;
  if not found then
    raise exception 'No se encontró el gasto de esta transferencia.';
  end if;

  select *
    into v_ingreso
    from public.transacciones
    where id = p_ingreso_id and user_id = v_user_id;
  if not found then
    raise exception 'No se encontró el ingreso de esta transferencia.';
  end if;

  if v_gasto.tipo is distinct from 'gasto'
    or v_ingreso.tipo is distinct from 'ingreso'
    or v_gasto.credito_consumo_id is not null
    or v_ingreso.credito_consumo_id is not null
    or v_gasto.cuenta_id is null
    or v_ingreso.cuenta_id is null
    or v_gasto.cuenta_id = v_ingreso.cuenta_id
    or v_gasto.fecha is distinct from v_ingreso.fecha
    or v_gasto.total is distinct from v_ingreso.total then
    raise exception 'Los movimientos ya no forman una transferencia válida.';
  end if;

  select nombre
    into v_comercio_nombre
    from public.comercios
    where id = v_gasto.comercio_id;
  if not found then
    raise exception 'No se encontró la descripción de esta transferencia.';
  end if;

  select nombre
    into v_comercio_ingreso
    from public.comercios
    where id = v_ingreso.comercio_id;
  if not found
    or lower(regexp_replace(trim(v_comercio_nombre), '\s+', ' ', 'g'))
      is distinct from
      lower(regexp_replace(trim(v_comercio_ingreso), '\s+', ' ', 'g')) then
    raise exception 'Los movimientos no tienen la misma descripción.';
  end if;

  if not (
      lower(trim(v_comercio_nombre)) like 'transferencia%'
      or lower(trim(v_comercio_nombre)) like 'pago tarjeta%'
      or lower(trim(v_comercio_nombre)) like 'avance tarjeta%'
  ) then
    raise exception 'Los movimientos no están identificados como una transferencia.';
  end if;

  select *
    into v_origen
    from public.cuentas
    where id = p_cuenta_origen_id and user_id = v_user_id;
  if not found then
    raise exception 'La cuenta de origen no es válida.';
  end if;

  select *
    into v_destino
    from public.cuentas
    where id = p_cuenta_destino_id and user_id = v_user_id;
  if not found then
    raise exception 'La cuenta de destino no es válida.';
  end if;

  v_origen_etiqueta :=
    case v_origen.tipo
      when 'efectivo' then 'Efectivo'
      when 'debito' then 'Débito'
      when 'credito' then 'Crédito'
      when 'ahorro' then 'Ahorro'
      else coalesce(v_origen.tipo, 'Cuenta')
    end
    || case
      when nullif(trim(v_origen.banco), '') is null then ''
      else ' · ' || trim(v_origen.banco)
    end;
  v_destino_etiqueta :=
    case v_destino.tipo
      when 'efectivo' then 'Efectivo'
      when 'debito' then 'Débito'
      when 'credito' then 'Crédito'
      when 'ahorro' then 'Ahorro'
      else coalesce(v_destino.tipo, 'Cuenta')
    end
    || case
      when nullif(trim(v_destino.banco), '') is null then ''
      else ' · ' || trim(v_destino.banco)
    end;
  v_comercio_nombre :=
    'Transferencia ' || v_origen_etiqueta || ' → ' || v_destino_etiqueta;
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

  update public.transacciones
    set cuenta_id = p_cuenta_origen_id,
        comercio_id = v_comercio_id,
        fecha = p_fecha,
        total = p_monto,
        actualizado_en = now()
    where id = p_gasto_id and user_id = v_user_id;

  update public.transacciones
    set cuenta_id = p_cuenta_destino_id,
        comercio_id = v_comercio_id,
        fecha = p_fecha,
        total = p_monto,
        actualizado_en = now()
    where id = p_ingreso_id and user_id = v_user_id;
end;
$$;

create or replace function public.eliminar_transferencia(
  p_gasto_id integer,
  p_ingreso_id integer
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_gasto public.transacciones%rowtype;
  v_ingreso public.transacciones%rowtype;
  v_comercio_nombre text;
  v_comercio_ingreso text;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para eliminar una transferencia.';
  end if;
  if p_gasto_id is null or p_ingreso_id is null or p_gasto_id = p_ingreso_id then
    raise exception 'Los movimientos de la transferencia no son válidos.';
  end if;

  perform 1
    from public.transacciones
    where id in (p_gasto_id, p_ingreso_id)
      and user_id = v_user_id
    order by id
    for update;

  select *
    into v_gasto
    from public.transacciones
    where id = p_gasto_id and user_id = v_user_id;
  if not found then
    raise exception 'No se encontró el gasto de esta transferencia.';
  end if;

  select *
    into v_ingreso
    from public.transacciones
    where id = p_ingreso_id and user_id = v_user_id;
  if not found then
    raise exception 'No se encontró el ingreso de esta transferencia.';
  end if;

  if v_gasto.tipo is distinct from 'gasto'
    or v_ingreso.tipo is distinct from 'ingreso'
    or v_gasto.credito_consumo_id is not null
    or v_ingreso.credito_consumo_id is not null
    or v_gasto.cuenta_id is null
    or v_ingreso.cuenta_id is null
    or v_gasto.cuenta_id = v_ingreso.cuenta_id
    or v_gasto.fecha is distinct from v_ingreso.fecha
    or v_gasto.total is distinct from v_ingreso.total then
    raise exception 'Los movimientos ya no forman una transferencia válida.';
  end if;

  select nombre
    into v_comercio_nombre
    from public.comercios
    where id = v_gasto.comercio_id;
  if not found then
    raise exception 'No se encontró la descripción de esta transferencia.';
  end if;

  select nombre
    into v_comercio_ingreso
    from public.comercios
    where id = v_ingreso.comercio_id;
  if not found
    or lower(regexp_replace(trim(v_comercio_nombre), '\s+', ' ', 'g'))
      is distinct from
      lower(regexp_replace(trim(v_comercio_ingreso), '\s+', ' ', 'g')) then
    raise exception 'Los movimientos no tienen la misma descripción.';
  end if;

  if not (
      lower(trim(v_comercio_nombre)) like 'transferencia%'
      or lower(trim(v_comercio_nombre)) like 'pago tarjeta%'
      or lower(trim(v_comercio_nombre)) like 'avance tarjeta%'
  ) then
    raise exception 'Los movimientos no están identificados como una transferencia.';
  end if;

  delete from public.transacciones
    where id in (p_gasto_id, p_ingreso_id)
      and user_id = v_user_id;
end;
$$;

revoke all on function public.actualizar_transferencia(
  integer, integer, integer, integer, numeric, date
) from public;
grant execute on function public.actualizar_transferencia(
  integer, integer, integer, integer, numeric, date
) to authenticated;

revoke all on function public.eliminar_transferencia(integer, integer)
  from public;
grant execute on function public.eliminar_transferencia(integer, integer)
  to authenticated;
