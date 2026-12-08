# Conteo de inventario

App web para hacer el **inventario físico desde el celular**: se escanea el código de barras o QR de cada ítem (o se escribe), se carga la cantidad, y la app compara lo contado con el stock del sistema y marca qué hay que recontar.

**Demo:** https://conteo-inventario-nine.vercel.app (abrila desde el celular para probar el escaneo con la cámara; las etiquetas QR para escanear están en `/etiquetas`).

> Todos los datos del proyecto (ítems, códigos, ubicaciones, stocks y conteos) son **inventados**.

## El problema

En muchas plantas industriales el inventario anual se hace con **planillas en papel**: un equipo cuenta, anota a mano, y después alguien pasa todo a una planilla de cálculo para compararlo con el sistema. Eso implica:

- doble trabajo (contar y después transcribir),
- errores de transcripción y de lectura de códigos,
- diferencias que aparecen recién días después, cuando ya es tarde para recontar.

Esta app reemplaza la planilla en papel: el conteo queda registrado en el momento, con quién contó, dónde y a qué hora, y las diferencias se ven en vivo.

## Qué hace

| Pantalla | Para qué sirve |
|---|---|
| **Carga de ítems** | Sube el listado desde un Excel (código, descripción, tipo, unidad, ubicación, stock del sistema). Muestra una vista previa y avisa en qué fila del Excel hay errores antes de guardar. Si se vuelve a subir, actualiza los ítems existentes en lugar de duplicarlos. |
| **Conteo** (celular) | Escanea el código con la cámara o se escribe, muestra el ítem y cuánto se contó hasta ahora, y guarda la cantidad. Botones grandes, teclado numérico y el cursor salta solo al siguiente campo. También funciona con lectoras de código de barras USB/Bluetooth. |
| **Diferencias** | Tabla con stock del sistema, cantidad contada, diferencia y diferencia %. Marca para **reconteo** lo que supere un % configurable (5% por defecto). Resumen y filtros: todos, para reconteo, sin contar. |
| **Exportar** | Descarga un Excel con tres hojas: resumen, diferencias por ítem y el detalle de cada conteo (para auditoría). |
| **Etiquetas QR** | Genera un QR por ítem, listo para imprimir y pegar en racks o cajas. |

Tipos de ítem: materia prima, en proceso y producto terminado.

## Decisiones de diseño

- **"Sin contar" no es lo mismo que "contado en cero".** Un ítem que nadie contó todavía no se trata como faltante: se muestra aparte, para que la diferencia refleje solo lo que realmente se contó.
- **Un ítem puede contarse varias veces.** Si la misma pieza está en dos ubicaciones, cada conteo se guarda por separado (con su ubicación) y la diferencia usa la suma.
- **La base de datos no es accesible desde el navegador.** Toda la lectura y escritura pasa por el servidor de la app (Server Actions de Next.js), que usa una llave secreta que nunca llega al celular. Las tablas tienen Row Level Security activado sin políticas públicas.
- **Se valida dos veces.** La app revisa los datos en pantalla para dar avisos claros, y el servidor los vuelve a revisar antes de guardar (nunca se confía en lo que manda el navegador). La base, además, tiene sus propias restricciones (códigos únicos, cantidades no negativas).
- **Pensada para inventarios grandes.** El Excel se guarda en tandas de 500 ítems y las lecturas se paginan (Supabase entrega hasta 1000 filas por consulta), para que nada quede cortado sin aviso.
- **Formato local.** Acepta coma decimal (`1975,5`) y muestra números y horas con formato argentino.

## Tecnologías

- [Next.js](https://nextjs.org) 16 (App Router, Server Actions) con TypeScript
- [Tailwind CSS](https://tailwindcss.com) para el diseño responsive
- [Supabase](https://supabase.com) (PostgreSQL) como base de datos
- [SheetJS](https://sheetjs.com) para leer y escribir Excel
- [ZXing](https://github.com/zxing-js/library) para leer códigos de barras/QR con la cámara y generar los QR
- [Vercel](https://vercel.com) para publicar la app

## Estructura

```
src/
├── app/
│   ├── page.tsx              Inicio
│   ├── carga/                Carga de ítems desde Excel (+ acción de servidor)
│   ├── conteo/               Conteo con cámara o teclado (+ acciones de servidor)
│   ├── diferencias/          Tabla de diferencias
│   ├── exportar/             Descarga del Excel
│   └── etiquetas/            Etiquetas QR imprimibles
├── components/               Lector de cámara, QR, campo de umbral
└── lib/
    ├── items.ts              Tipos y validación de ítems (Excel)
    ├── diferencias.ts        Cálculo de diferencias y reconteo
    ├── resultados.ts         Lectura paginada de ítems y conteos (servidor)
    ├── exportarExcel.ts      Armado del Excel de resultados
    └── supabase-servidor.ts  Conexión a Supabase (solo servidor)
supabase/esquema.sql          Tablas, restricciones y permisos
scripts/                      Generador del Excel de ejemplo
public/ejemplo-items.xlsx     Excel de ejemplo con 24 ítems inventados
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

   y abrí [http://localhost:3000](http://localhost:3000). En **Carga de ítems** podés descargar y subir el Excel de ejemplo.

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

### Otros comandos

| Comando | Qué hace |
|---|---|
| `npm run build` | Compila la app para producción |
| `npm run lint` | Revisa el estilo del código |
| `npm run generar-ejemplo` | Regenera `public/ejemplo-items.xlsx` con datos inventados |

## Próximos pasos

- Equipos de conteo asignados por zona.
- Avance del inventario en tiempo real.
- Doble conteo a ciegas (dos personas cuentan sin ver el resultado de la otra).
- Inicio de sesión para identificar a cada contador.

## Autor

Juan Michelini — estudiante de Ingeniería Industrial.
