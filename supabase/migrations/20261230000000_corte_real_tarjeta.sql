alter table public.cuentas
  add column if not exists ultimo_corte_real date,
  add column if not exists inicio_ultimo_ciclo_real date;

alter table public.cuentas
  drop constraint if exists cuentas_corte_real_check,
  add constraint cuentas_corte_real_check
    check (
      (
        ultimo_corte_real is null
        and inicio_ultimo_ciclo_real is null
      )
      or (
        ultimo_corte_real is not null
        and inicio_ultimo_ciclo_real is not null
        and inicio_ultimo_ciclo_real < ultimo_corte_real
      )
    );
