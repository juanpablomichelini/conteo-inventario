# Conteo de inventario

App web para hacer el **inventario físico desde el celular o la colectora** (Zebra, Honeywell): se escanea la etiqueta de cada pieza, se carga la cantidad en su tarjeta de inventario, y la app compara lo contado con el stock del sistema (por artículo y lote), marca qué hay que recontar y guarda dónde se escaneó cada pieza para encontrarla después.

**Demo:** https://conteo-inventario-nine.vercel.app (abrila desde el celular para probar el escaneo con la cámara; las etiquetas QR para escanear están en `/etiquetas`).

> Todos los datos del proyecto (artículos, lotes, ubicaciones, stocks, legajos, coordenadas y conteos) son **inventados**.

## El problema

En muchas plantas industriales el inventario anual se hace con **planillas en papel**: un equipo cuenta, anota a mano, y después alguien pasa todo a una planilla de cálculo para compararlo con el sistema. Eso implica:

- doble trabajo (contar y después transcribir),
- errores de transcripción y de lectura de códigos,
- diferencias que aparecen recién días después, cuando ya es tarde para recontar.

Esta app reemplaza la planilla en papel: el conteo queda registrado en el momento, con la tarjeta, el legajo de quien contó, la hora y la posición GPS, y las diferencias se ven en vivo.

## Qué hace

| Pantalla | Para qué sirve |
|---|---|
| **Carga de stock** | Sube el stock del sistema desde Excel o CSV: **artículo + lote + cantidad** (descripción, unidad y ubicación son opcionales). Reconoce directamente las columnas del export del ERP (`Artículo`, `Nº Lote`, `Ctd Física`). Vista previa, aviso de filas con error, suma de filas repetidas y opción de reemplazar todo el stock anterior. |
| **Conteo** (colectora / celular) | App para el operario con tres secciones, como la del AppSheet: **Nueva carga**, **Mis cargas** y **Resumen**. Paso a paso numerado: (1) se escanea la **tarjeta de inventario**, (2) la **etiqueta de la pieza** (recepción, WIP o PT), (3) artículo y lote se completan solos —y si el QR no se lee, se escribe el N° de pieza y la app **sugiere los artículos del maestro**—, (4) cantidad con botones − / +, (5) unidad de medida y (6) legajo. La cantidad la pone siempre el operario. Guarda además el ID de la colectora y las **coordenadas GPS** del escaneo. |
| **Mis cargas y anulación** | Lista de las cargas de la colectora con su detalle. Cada tarjeta se puede **anular** desde una ventana obligatoria que pide legajo y motivo: queda registrado quién y cuándo la anuló (no se borra). |
| **Diferencias** | Por artículo + lote: stock del sistema, contado, diferencia, diferencia %, tarjetas y link 📍 al mapa del último escaneo. Marca para **reconteo** lo que supere un % configurable (5% por defecto) y muestra aparte lo que apareció en planta y **no está en el sistema**. Buscador y filtros para manejar decenas de miles de filas. |
| **Exportar** | Excel con tres hojas: resumen, diferencias por artículo + lote y el detalle de cada conteo (tarjeta, legajo, anulaciones, GPS) para auditoría. |
| **Etiquetas QR** | Genera etiquetas por artículo + lote (con el mismo formato de QR que el ERP), con buscador, listas para imprimir. |

## Decisiones de diseño

- **"Sin contar" no es lo mismo que "contado en cero".** Un artículo + lote que nadie contó todavía no se trata como faltante: se muestra aparte, para que la diferencia refleje solo lo que realmente se contó.
- **Un artículo + lote puede contarse varias veces.** Si la misma pieza está en dos ubicaciones, cada tarjeta se guarda por separado y la diferencia usa la suma de las tarjetas activas.
- **Una tarjeta, un conteo.** Al escanear una tarjeta ya cargada, la app frena la carga con una alerta en rojo. Además valida lo escaneado: si en el lugar de la tarjeta se escanea una etiqueta de pieza (o al revés), avisa.
- **Funciona sin señal.** Cada carga se guarda primero en la colectora y se envía sola cuando hay conexión, sin duplicarse aunque se reenvíe. El maestro de artículos también queda en la colectora, así las sugerencias andan sin internet, y la pantalla abre aunque se recargue sin señal.
- **Conteo a ciegas.** El operario no ve el stock del sistema: solo junta la información. Las diferencias las ve el supervisor.
- **Anular en vez de borrar.** Los conteos anulados quedan con motivo, legajo y fecha, para auditoría, y no suman en las diferencias.
- **Lo que no está en el sistema también se cuenta.** Si aparece un artículo o lote que el ERP no tiene, se registra igual y se reporta aparte.
- **GPS para encontrar las piezas.** Cada escaneo guarda la posición y su precisión en metros. Dentro de una nave el GPS tiene un error de varios metros: sirve para ubicar la zona, no el estante exacto.
- **La base de datos no es accesible desde el navegador.** Toda la lectura y escritura pasa por el servidor de la app (Server Actions de Next.js), que usa una llave secreta que nunca llega al celular. Las tablas tienen Row Level Security activado sin políticas públicas.
- **Se valida dos veces.** La app revisa los datos en pantalla para dar avisos claros, y el servidor los vuelve a revisar antes de guardar (nunca se confía en lo que manda el navegador). La base, además, tiene sus propias restricciones (artículo + lote únicos, tarjetas únicas, cantidades no negativas).
- **Pensada para inventarios grandes.** Probada para decenas de miles de filas de stock: el Excel se guarda en tandas de 500 filas, las lecturas se paginan (Supabase entrega hasta 1000 filas por consulta) y las tablas muestran lo buscado en vez de todo junto.
- **Formato local.** Acepta coma decimal (`1975,5`) y muestra números y horas con formato argentino.

## Tecnologías

- [Next.js](https://nextjs.org) 16 (App Router, Server Actions) con TypeScript
- [Tailwind CSS](https://tailwindcss.com) para el diseño responsive
- [Supabase](https://supabase.com) (PostgreSQL) como base de datos
- [SheetJS](https://sheetjs.com) para leer y escribir Excel
- [ZXing](https://github.com/zxing-js/library) para leer códigos de barras/QR con la cámara y generar los QR
- [Vercel](https://vercel.com) para publicar la app (cada cambio que se sube a GitHub se publica solo)

## Estructura

```
src/
├── app/
│   ├── page.tsx              Inicio
│   ├── carga/                Carga de stock desde Excel (+ acciones de servidor)
│   ├── conteo/               App del operario: nueva carga, mis cargas, resumen, modo sin señal
│   ├── diferencias/          Tabla de diferencias
│   ├── exportar/             Descarga del Excel
│   └── etiquetas/            Etiquetas QR imprimibles
├── components/               Lector de cámara, QR, campo de umbral
└── lib/
    ├── stock.ts              Tipos y validación del stock (Excel)
    ├── etiqueta.ts           Lectura de tarjetas y etiquetas QR, sugerencias de artículos
    ├── diferencias.ts        Cálculo de diferencias y reconteo
    ├── resultados.ts         Lectura paginada de stock y conteos (servidor)
    ├── exportarExcel.ts      Armado del Excel de resultados
    └── supabase-servidor.ts  Conexión a Supabase (solo servidor)
supabase/esquema.sql          Tablas, restricciones, permisos y búsqueda por etiqueta
scripts/                      Generador del Excel de ejemplo
public/ejemplo-stock.xlsx     Excel de ejemplo con stock inventado (formato de export de ERP)
```

## Cómo correrlo en tu compu

**Requisitos:** [Node.js](https://nodejs.org) 20 o más nuevo y una cuenta gratuita de [Supabase](https://supabase.com).

1. Cloná el repositorio e instalá las dependencias:

   ```bash
   git clone <url-del-repositorio>
   cd conteo-inventario
   npm install
   ```

2. En Supabase, creá un proyecto y ejecutá el contenido de [`supabase/esquema.sql`](supabase/esquema.sql) en **SQL Editor**.

3. Copiá `.env.example` como `.env.local` y completá:

   - `SUPABASE_URL`: la URL del proyecto (*Project Settings → Data API*).
   - `SUPABASE_SECRET_KEY`: una llave secreta (*Project Settings → API Keys → Secret keys*). **No la compartas ni la subas a GitHub.**

4. Levantá la app:

   ```bash
   npm run dev
   ```

   y abrí [http://localhost:3000](http://localhost:3000). En **Carga de stock** podés descargar y subir el Excel de ejemplo.

### Probar la cámara desde el celular

Los navegadores solo permiten usar la cámara en conexiones seguras (https). Para probar en la red local:

1. Generá un certificado de desarrollo (reemplazá la IP por la de tu compu):

   ```bash
   mkdir certificados
   openssl req -x509 -newkey rsa:2048 -nodes -days 30 \
     -keyout certificados/clave.pem -out certificados/cert.pem \
     -subj "/CN=conteo-inventario" \
     -addext "subjectAltName=IP:192.168.0.10,DNS:localhost"
   ```

2. Agregá `IP_LOCAL=192.168.0.10` a `.env.local` y corré `npm run dev:celular`.
3. Desde el celular (en la misma red WiFi) abrí `https://192.168.0.10:3000` y aceptá el aviso de certificado.

### Usar la colectora (Zebra / Honeywell)

Abrí la app en el navegador de la colectora y configurá el lector para que funcione como teclado y mande **Enter** al final de cada lectura:

- **Zebra:** app *DataWedge* → perfil del navegador → *Keystroke output* activado, con sufijo *Enter*.
- **Honeywell:** *Settings → Scanner settings* → modo *Keyboard wedge*, con sufijo *Enter*.

Con eso, cada lectura pasa sola al paso siguiente: tarjeta → etiqueta → cantidad. Desde Chrome conviene usar *Agregar a pantalla principal*: queda un ícono que abre directo en la carga.

### Otros comandos

| Comando | Qué hace |
|---|---|
| `npm run build` | Compila la app para producción |
| `npm run lint` | Revisa el estilo del código |
| `npm run generar-ejemplo` | Regenera `public/ejemplo-stock.xlsx` con datos inventados |

## Próximos pasos

- Equipos de conteo asignados por zona.
- Avance del inventario en tiempo real.
- Doble conteo a ciegas (dos personas cuentan sin ver el resultado de la otra).
- Inicio de sesión por legajo, para que solo el personal de la planta pueda cargar y anular conteos.

## Autor

Juan Michelini — estudiante de Ingeniería Industrial.
