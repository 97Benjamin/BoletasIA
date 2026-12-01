-- Las cuentas nunca pueden quedar con saldo negativo.
--
-- El saldo lo mueve el trigger de transacciones (trg_transacciones_saldo): un gasto,
-- una transferencia, editar un monto o borrar un ingreso bajan saldo_actual. Este trigger
-- en cuentas rechaza cualquier cambio que deje el saldo bajo cero, así que la transacción
-- que lo provocó tampoco se guarda (todo ocurre en la misma operación).
--
-- En tarjetas de crédito saldo_actual es el CUPO DISPONIBLE: tampoco puede quedar
-- negativo (no se puede gastar más que el cupo).
--
-- Cuentas que YA estén en negativo no se bloquean: pueden recibir ingresos, pero no
-- bajar todavía más.

create or replace function public.cuentas_saldo_no_negativo()
returns trigger
language plpgsql
as $$
declare
  nombre_cuenta text;
  disponible numeric;
begin
  if new.saldo_actual is null or new.saldo_actual >= 0 then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.saldo_actual is not null and new.saldo_actual >= old.saldo_actual then
    return new;
  end if;

  nombre_cuenta := coalesce(nullif(trim(new.nombre), ''), initcap(coalesce(new.tipo, 'cuenta')));
  disponible := case when tg_op = 'UPDATE' then greatest(coalesce(old.saldo_actual, 0), 0) else 0 end;

  raise exception using
    errcode = 'check_violation',
    message = format(
      '%s insuficiente en "%s": %s $%s disponibles y el movimiento lo dejaría en -$%s.',
      case when new.tipo = 'credito' then 'Cupo' else 'Saldo' end,
      nombre_cuenta,
      case when new.tipo = 'credito' then 'quedan' else 'tiene' end,
      replace(to_char(round(disponible), 'FM999,999,999,990'), ',', '.'),
      replace(to_char(round(abs(new.saldo_actual)), 'FM999,999,999,990'), ',', '.')
    ),
    hint = 'saldo_insuficiente';
end;
$$;

drop trigger if exists cuentas_saldo_no_negativo on public.cuentas;
create trigger cuentas_saldo_no_negativo
  before insert or update of saldo_actual on public.cuentas
  for each row execute function public.cuentas_saldo_no_negativo();

-- Para revisar si hoy hay cuentas en negativo (no se modifican):
-- select id, user_id, nombre, tipo, saldo_actual from public.cuentas where saldo_actual < 0;
