import Link from "next/link";

const pantallas = [
  {
    titulo: "Carga de stock",
    detalle: "Subir el stock del sistema (artículo + lote) desde Excel",
    href: "/carga",
  },
  {
    titulo: "Conteo",
    detalle: "Tarjeta, etiqueta, lote y cantidad, con ubicación GPS",
    href: "/conteo",
  },
  {
    titulo: "Diferencias",
    detalle: "Comparar lo contado con el stock y ver qué recontar",
    href: "/diferencias",
  },
  {
    titulo: "Exportar",
    detalle: "Descargar el resultado en Excel",
    href: "/exportar",
  },
];

const estiloTarjeta =
  "flex min-h-20 flex-col justify-center rounded-2xl border border-zinc-200 bg-white px-5 py-4 dark:border-zinc-800 dark:bg-zinc-900";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10 font-sans">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">
          Conteo de inventario
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          Contá el stock desde el celular y compará con el sistema.
        </p>
      </header>

      <nav className="flex flex-col gap-4">
        {pantallas.map((pantalla) => {
          const contenido = (
            <>
              <span className="text-xl font-semibold">{pantalla.titulo}</span>
              <span className="text-zinc-600 dark:text-zinc-400">
                {pantalla.detalle}
              </span>
            </>
          );

          return pantalla.href ? (
            <Link
              key={pantalla.titulo}
              href={pantalla.href}
              className={`${estiloTarjeta} hover:border-blue-500 active:bg-zinc-100 dark:active:bg-zinc-800`}
            >
              {contenido}
            </Link>
          ) : (
            <div key={pantalla.titulo} className={`${estiloTarjeta} opacity-60`}>
              {contenido}
              <span className="mt-1 text-sm text-zinc-500">Próximamente</span>
            </div>
          );
        })}
      </nav>

      <Link
        href="/etiquetas"
        className="text-center text-zinc-600 underline dark:text-zinc-400"
      >
        Ver e imprimir etiquetas QR
      </Link>
    </main>
  );
}
