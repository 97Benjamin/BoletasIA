create table if not exists public.metas_ahorro (
  id integer generated always as identity primary key,
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  cuenta_id integer not null
    references public.cuentas(id) on delete restrict,
  nombre text not null
    check (length(btrim(nombre)) between 1 and 100),
  emoticon text not null default '🎯'
    check (length(emoticon) <= 32),
  monto_objetivo numeric not null check (monto_objetivo > 0),
  monto_ahorrado numeric not null default 0 check (monto_ahorrado >= 0),
  creado_en timestamptz not null default now()
);

create index if not exists metas_ahorro_user_id_creado_en_idx
  on public.metas_ahorro(user_id, creado_en desc);

alter table public.metas_ahorro enable row level security;

grant select, insert, update, delete
  on public.metas_ahorro
  to authenticated;

drop policy if exists "Users can read own metas_ahorro"
  on public.metas_ahorro;
create policy "Users can read own metas_ahorro"
  on public.metas_ahorro
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can create own metas_ahorro"
  on public.metas_ahorro;
create policy "Users can create own metas_ahorro"
  on public.metas_ahorro
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update own metas_ahorro"
  on public.metas_ahorro;
create policy "Users can update own metas_ahorro"
  on public.metas_ahorro
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete own metas_ahorro"
  on public.metas_ahorro;
create policy "Users can delete own metas_ahorro"
  on public.metas_ahorro
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.validar_cuenta_meta_ahorro()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.user_id is distinct from auth.uid() then
    raise exception 'La meta debe pertenecer al usuario autenticado.'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.cuentas as cuenta
    where cuenta.id = new.cuenta_id
      and cuenta.user_id = new.user_id
      and cuenta.tipo = 'ahorro'
  ) then
    raise exception 'La meta debe estar asociada a una cuenta de ahorro del mismo usuario.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists validar_cuenta_meta_ahorro
  on public.metas_ahorro;
create trigger validar_cuenta_meta_ahorro
  before insert or update
  on public.metas_ahorro
  for each row
  execute function public.validar_cuenta_meta_ahorro();
