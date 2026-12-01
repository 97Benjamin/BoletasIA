-- Perfil automático al registrarse.
--
-- cuentas.user_id apunta a perfiles: sin fila en perfiles no se puede crear ninguna
-- cuenta. Antes la app creaba el perfil en la pantalla de registro, pero con la
-- confirmación por correo activa todavía no hay sesión en ese momento y RLS lo rechazaba
-- (error cuentas_user_id_fkey al agregar la primera cuenta). Ahora lo crea la base de
-- datos al insertar el usuario en auth.users.

-- 1) Perfiles que faltan (usuarios ya registrados sin perfil)
insert into public.perfiles (id, email, nombre)
select u.id,
       u.email,
       coalesce(nullif(trim(u.raw_user_meta_data->>'nombre'), ''), split_part(u.email, '@', 1))
from auth.users u
left join public.perfiles p on p.id = u.id
where p.id is null;

-- 2) De ahora en adelante: perfil automático al registrarse
create or replace function public.crear_perfil_usuario_nuevo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, email, nombre)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nombre'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists crear_perfil_al_registrarse on auth.users;
create trigger crear_perfil_al_registrarse
  after insert on auth.users
  for each row execute function public.crear_perfil_usuario_nuevo();
