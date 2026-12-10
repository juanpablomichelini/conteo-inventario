import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { leerResultados } from "@/lib/resultados";
import TablaDiferencias from "./TablaDiferencias";

export const metadata = { title: "Diferencias · Conteo de inventario" };

export default function Diferencias() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 font-sans">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Diferencias</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Stock del sistema contra lo contado, por artículo y lote (suma de
          los conteos activos; los anulados no cuentan).
        </p>
      </header>

      <Suspense fallback={<p>Calculando diferencias…</p>}>
        <Datos />
      </Suspense>
    </main>
  );
}

async function Datos() {
  // Leer la base en cada visita: los conteos cambian todo el tiempo.
  await connection();

  let filas: Awaited<ReturnType<typeof leerResultados>>;
  try {
    filas = await leerResultados();
  } catch (e) {
    console.error("Error al leer diferencias:", e);
    return (
      <p role="alert" className="text-red-700 dark:text-red-300">
        No se pudieron leer los datos de la base. Probá de nuevo en un rato.
      </p>
    );
  }

  if (filas.length === 0) {
    return (
      <p>
        Todavía no hay stock cargado ni conteos.{" "}
        <Link href="/carga" className="underline">
          Cargá el stock desde un Excel
        </Link>
        .
      </p>
    );
  }
  return <TablaDiferencias filas={filas} />;
}
