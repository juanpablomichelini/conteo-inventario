-- Esquema de la base de datos de la app de conteo de inventario.
-- Se ejecuta una vez en Supabase: SQL Editor > New query > pegar > Run.
--
-- Seguridad (vale para todas las tablas): se activa RLS y NO se crean políticas.
-- Así nadie puede leer ni escribir desde el navegador con la llave pública.
-- Solo el servidor de la app, que usa la llave secreta (rol service_role), tiene acceso.

-- Stock del sistema (ERP), por artículo y lote. Se carga desde Excel.
create table if not exists public.stock (
  id             bigint generated always as identity primary key,
  articulo       text not null,
  lote           text not null default '*',   -- '*' = sin lote
  descripcion    text,
  unidad         text,
  ubicacion      text,
  stock_sistema  numeric(14, 3) not null check (stock_sistema >= 0),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (articulo, lote)
);

alter table public.stock enable row level security;
grant select, insert, update, delete on public.stock to service_role;

-- Conteos físicos. Cada conteo corresponde a una tarjeta de inventario numerada.
-- Se guardan artículo y lote como texto (no como referencia al stock) para poder
-- registrar también lo que aparece en planta y no está en el sistema.
create table if not exists public.conteos (
  id               bigint generated always as identity primary key,
  tarjeta          integer not null check (tarjeta > 0),
  articulo         text not null,
  lote             text not null default '*',
  qr_etiqueta      text,                       -- texto leído de la etiqueta, tal cual
  cantidad         numeric(14, 3) not null check (cantidad >= 0),
  unidad           text not null,
  ubicacion        text,
  legajo           text not null,
  observaciones    text,
  id_dispositivo   text,
  -- Posición del dispositivo al escanear, para encontrar la pieza después.
  latitud          double precision,
  longitud         double precision,
  precision_m      real,                       -- radio de error del GPS, en metros
  contado_en       timestamptz not null default now(),
  estado           text not null default 'activo' check (estado in ('activo', 'anulado')),
  motivo_anulacion text,
  anulado_por      text,
  anulado_en       timestamptz,
  -- Identificador que arma la colectora al guardar. Si se guardó sin señal y se
  -- reenvía al volver la conexión, evita que el mismo conteo entre dos veces.
  id_local         text unique
);

-- Una tarjeta no se puede cargar dos veces (salvo que la anterior esté anulada).
create unique index if not exists conteos_tarjeta_activa_idx
  on public.conteos (tarjeta) where estado = 'activo';
create index if not exists conteos_articulo_lote_idx on public.conteos (articulo, lote);
create index if not exists conteos_dispositivo_idx on public.conteos (id_dispositivo);

alter table public.conteos enable row level security;
grant select, insert, update, delete on public.conteos to service_role;

-- Maestro de artículos: todos los códigos que existen (aunque no tengan stock).
-- Se usa para sugerir el artículo mientras el operario lo escribe.
create table if not exists public.articulos (
  articulo     text primary key,
  descripcion  text,
  creado_en    timestamptz not null default now()
);

alter table public.articulos enable row level security;
grant select, insert, update, delete on public.articulos to service_role;
