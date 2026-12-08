-- Esquema de la base de datos de la app de conteo de inventario.
-- Se ejecuta una vez en Supabase: SQL Editor > New query > pegar > Run.

-- Ítems del inventario (se cargan desde Excel).
create table if not exists public.items (
  id             bigint generated always as identity primary key,
  codigo         text not null unique,
  descripcion    text not null,
  tipo           text not null
                 check (tipo in ('materia_prima', 'en_proceso', 'producto_terminado')),
  unidad         text not null,
  ubicacion      text not null,
  stock_sistema  numeric(14, 3) not null check (stock_sistema >= 0),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Seguridad: se activa RLS y NO se crean políticas.
-- Así nadie puede leer ni escribir la tabla desde el navegador con la llave
-- pública. Solo el servidor de la app, que usa la llave secreta, tiene acceso.
alter table public.items enable row level security;

-- Permisos: solo el rol del servidor (service_role, el de la llave secreta)
-- puede leer y escribir. Los roles públicos (anon, authenticated) no tienen acceso.
grant select, insert, update, delete on public.items to service_role;

-- Conteos físicos hechos desde el celular.
-- Un ítem puede tener varios conteos (por ejemplo, si está en dos ubicaciones).
create table if not exists public.conteos (
  id          bigint generated always as identity primary key,
  item_id     bigint not null references public.items (id) on delete cascade,
  cantidad    numeric(14, 3) not null check (cantidad >= 0),
  ubicacion   text not null,
  contado_por text not null,
  contado_en  timestamptz not null default now()
);

create index if not exists conteos_item_id_idx on public.conteos (item_id);

alter table public.conteos enable row level security;
grant select, insert, update, delete on public.conteos to service_role;
