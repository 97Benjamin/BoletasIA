insert into public.categorias (user_id, nombre)
select null, ingreso.nombre
from (values ('Sueldo'), ('Préstamo'), ('Venta')) as ingreso(nombre)
where not exists (
  select 1
  from public.categorias as categoria
  where lower(btrim(categoria.nombre)) = lower(ingreso.nombre)
);
