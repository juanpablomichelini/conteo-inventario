import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { leerConteosDetalle, leerResultados } from "@/lib/resultados";
import PanelExportar from "./PanelExportar";

export const metadata = { title: "Exportar · Conteo de inventario" };

export default function Exportar() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 font-sans">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Exportar</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Descargá el resultado en un Excel con tres hojas: resumen,
          diferencias por artículo y lote, y detalle de cada conteo (con
          tarjeta, legajo, anulaciones y ubicación GPS).
        </p>
      </header>

      <Suspense fallback={<p>Preparando los datos…</p>}>
        <Datos />
      </Suspense>
    </main>
  );
}

async function Datos() {
  await connection();

  let datos;
  try {
    datos = await Promise.all([leerResultados(), leerConteosDetalle()]);
  } catch (e) {
    console.error("Error al leer datos para exportar:", e);
    return (
      <p role="alert" className="text-red-700 dark:text-red-300">
        No se pudieron leer los datos de la base. Probá de nuevo en un rato.
      </p>
    );
  }

  const [filas, conteos] = datos;
  return <PanelExportar filas={filas} conteos={conteos} />;
}
