-- Subcategorías propias, también bajo categorías por defecto (ej: Alimentos).
--
-- Antes la subcategoría no tenía dueño: pertenecía a su categoría, así que solo se
-- podían crear bajo categorías propias. Ahora cada subcategoría guarda user_id:
--   user_id is null  -> subcategoría por defecto, visible para todos (solo lectura)
--   user_id = usuario -> subcategoría del usuario, solo él la ve y la edita

alter table public.subcategorias
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- Las subcategorías ya creadas bajo categorías propias pasan a ser de ese usuario.
update public.subcategorias s
set user_id = c.user_id
from public.categorias c
where s.categoria_id = c.id
  and c.user_id is not null
  and s.user_id is null;

-- Al insertar desde la app, el dueño es quien inserta (con service role queda null).
alter table public.subcategorias
  alter column user_id set default auth.uid();

create index if not exists subcategorias_user_id_idx
  on public.subcategorias (user_id);

-- Si había un único (categoria_id, nombre), dos usuarios no podrían crear la misma
-- subcategoría bajo una categoría por defecto: se reemplaza por uno por usuario.
do $$
declare
  restriccion record;
begin
  for restriccion in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.subcategorias'::regclass
      and con.contype = 'u'
      and (
        select array_agg(att.attname::text order by att.attname)
        from unnest(con.conkey) as k(attnum)
        join pg_attribute att
          on att.attrelid = con.conrelid and att.attnum = k.attnum
      ) = array['categoria_id', 'nombre']
  loop
    execute format('alter table public.subcategorias drop constraint %I', restriccion.conname);
  end loop;
end $$;

create unique index if not exists subcategorias_unica_por_usuario
  on public.subcategorias (categoria_id, coalesce(user_id::text, ''), lower(nombre));

-- Políticas: se reemplazan todas las existentes por las de dueño.
alter table public.subcategorias enable row level security;

do $$
declare
  politica record;
begin
  for politica in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'subcategorias'
  loop
    execute format('drop policy %I on public.subcategorias', politica.policyname);
  end loop;
end $$;

create policy "Read default and own subcategorias"
  on public.subcategorias
  for select
  to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy "Users can create own subcategorias"
  on public.subcategorias
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.categorias c
      where c.id = categoria_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  );

create policy "Users can update own subcategorias"
  on public.subcategorias
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.categorias c
      where c.id = categoria_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  );

create policy "Users can delete own subcategorias"
  on public.subcategorias
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
