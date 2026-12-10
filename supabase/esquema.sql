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
  anulado_en       timestamptz
);

-- Una tarjeta no se puede cargar dos veces (salvo que la anterior esté anulada).
create unique index if not exists conteos_tarjeta_activa_idx
  on public.conteos (tarjeta) where estado = 'activo';
create index if not exists conteos_articulo_lote_idx on public.conteos (articulo, lote);
create index if not exists conteos_dispositivo_idx on public.conteos (id_dispositivo);

alter table public.conteos enable row level security;
grant select, insert, update, delete on public.conteos to service_role;

-- Busca en el stock a partir del texto de una etiqueta.
-- Las etiquetas traen el artículo y el lote pegados al principio
-- (ej: "ART-123" + "4567-1-1:2" + datos extra), así que se buscan
-- los artículos con los que empieza el texto. La app elige el más largo.
create or replace function public.buscar_stock_por_etiqueta(texto text)
returns setof public.stock
language sql
stable
as $$
  select *
  from public.stock
  where starts_with(upper(texto), upper(articulo))
  order by length(articulo) desc, lote
  limit 200;
$$;

revoke execute on function public.buscar_stock_por_etiqueta(text) from public, anon, authenticated;
grant execute on function public.buscar_stock_por_etiqueta(text) to service_role;
