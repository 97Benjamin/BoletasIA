-- Ajustes de IA por usuario: modelos gratis de la app o proveedor propio con API key.
--
-- La API key se guarda CIFRADA por el backend (Fernet con IA_KEYS_SECRET, que solo
-- conoce el servidor). Supabase nunca ve la key en texto plano y la app nunca la recibe
-- de vuelta: solo los últimos 4 caracteres para mostrar "••••1234".

create table if not exists public.ajustes_ia (
  user_id uuid primary key default auth.uid()
    references auth.users(id) on delete cascade,
  modo text not null default 'gratis',
  proveedor text,
  modelo text,
  base_url text,
  api_key_cifrada text,
  api_key_ultimos4 text,
  actualizado_en timestamptz not null default now()
);

alter table public.ajustes_ia
  drop constraint if exists ajustes_ia_modo_check,
  drop constraint if exists ajustes_ia_proveedor_check,
  drop constraint if exists ajustes_ia_propio_completo_check,
  drop constraint if exists ajustes_ia_base_url_check;

alter table public.ajustes_ia
  add constraint ajustes_ia_modo_check
    check (modo in ('gratis', 'propio')),
  add constraint ajustes_ia_proveedor_check
    check (
      proveedor is null
      or proveedor in ('gemini', 'openai', 'anthropic', 'openrouter', 'groq', 'compatible')
    ),
  -- En modo propio tiene que haber proveedor, modelo y key.
  add constraint ajustes_ia_propio_completo_check
    check (
      modo = 'gratis'
      or (proveedor is not null and modelo is not null and api_key_cifrada is not null)
    ),
  -- "Otro compatible con OpenAI" necesita URL base (https).
  add constraint ajustes_ia_base_url_check
    check (
      proveedor is distinct from 'compatible'
      or (base_url is not null and base_url like 'https://%')
    );

-- Mantener actualizado_en al día en cada cambio.
create or replace function public.ajustes_ia_tocar_actualizado()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

drop trigger if exists ajustes_ia_actualizado on public.ajustes_ia;
create trigger ajustes_ia_actualizado
  before update on public.ajustes_ia
  for each row execute function public.ajustes_ia_tocar_actualizado();

-- Cada usuario solo ve y modifica su propia fila.
alter table public.ajustes_ia enable row level security;

drop policy if exists "Users can read own ajustes_ia" on public.ajustes_ia;
create policy "Users can read own ajustes_ia"
  on public.ajustes_ia
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can insert own ajustes_ia" on public.ajustes_ia;
create policy "Users can insert own ajustes_ia"
  on public.ajustes_ia
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update own ajustes_ia" on public.ajustes_ia;
create policy "Users can update own ajustes_ia"
  on public.ajustes_ia
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete own ajustes_ia" on public.ajustes_ia;
create policy "Users can delete own ajustes_ia"
  on public.ajustes_ia
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
