import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import CodigoQR from "@/components/CodigoQR";
import { SIN_LOTE } from "@/lib/stock";
import { crearClienteSupabase } from "@/lib/supabase-servidor";
import BotonImprimir from "./BotonImprimir";

export const metadata = { title: "Etiquetas QR · Conteo de inventario" };

const MAXIMO_ETIQUETAS = 120;

type Props = { searchParams: Promise<{ q?: string }> };

export default function Etiquetas({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 font-sans print:max-w-none print:p-0">
      <header className="flex flex-col gap-3 print:hidden">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Etiquetas QR</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Una etiqueta por artículo y lote. El QR lleva el artículo y el lote pegados, igual
          que las etiquetas del sistema, así la pantalla de Conteo reconoce los dos de una.
          Buscá lo que quieras imprimir (se muestran hasta {MAXIMO_ETIQUETAS}).
        </p>
        <form className="flex flex-wrap gap-2">
          <input
            type="search"
            name="q"
            placeholder="Artículo o lote"
            className="min-h-12 flex-1 rounded-xl border border-zinc-300 bg-white px-4 text-lg dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-sm"
          />
          <button
            type="submit"
            className="min-h-12 rounded-xl bg-blue-600 px-5 text-lg font-semibold text-white hover:bg-blue-700"
          >
            Buscar
          </button>
        </form>
        <BotonImprimir />
      </header>

      <Suspense fallback={<p>Cargando etiquetas…</p>}>
        <ListaDeEtiquetas searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ListaDeEtiquetas({ searchParams }: Props) {
  // Leer la base en cada visita: el stock puede cambiar.
  await connection();
  const busqueda = String((await searchParams).q ?? "").trim().slice(0, 100);

  type Fila = { articulo: string; lote: string; descripcion: string | null; ubicacion: string | null };
  let filas: Fila[];
  let total = 0;
  try {
    const supabase = await crearClienteSupabase();
    let consulta = supabase
      .from("stock")
      .select("articulo, lote, descripcion, ubicacion", { count: "exact" })
      .order("articulo")
      .order("lote")
      .limit(MAXIMO_ETIQUETAS);
    if (busqueda) {
      // Se sacan los caracteres que rompen el filtro y se escapan los comodines.
      const limpia = busqueda.replace(/[,()"]/g, " ").replace(/[%_\\]/g, (c) => `\\${c}`);
      const patron = `%${limpia}%`;
      consulta = consulta.or(`articulo.ilike.${patron},lote.ilike.${patron}`);
    }
    const { data, error, count } = await consulta;
    if (error) throw new Error(error.message);
    filas = data;
    total = count ?? data.length;
  } catch (e) {
    console.error("Error al leer stock para etiquetas:", e);
    return (
      <p role="alert" className="text-red-700 dark:text-red-300">
        No se pudo leer el stock de la base de datos.
      </p>
    );
  }

  if (filas.length === 0) {
    return busqueda ? (
      <p>No hay artículos ni lotes que coincidan con “{busqueda}”.</p>
    ) : (
      <p>
        Todavía no hay stock cargado.{" "}
        <Link href="/carga" className="underline">
          Cargalo desde un Excel
        </Link>
        .
      </p>
    );
  }

  return (
    <>
      {total > filas.length && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400 print:hidden">
          Se muestran {filas.length} de {total.toLocaleString("es-AR")}. Buscá para achicar la
          lista.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-2">
        {filas.map((f) => (
          <li
            key={`${f.articulo}|${f.lote}`}
            className="flex break-inside-avoid flex-col items-center gap-2 rounded-xl border border-zinc-300 bg-white p-3 text-center text-black"
          >
            <CodigoQR texto={f.lote === SIN_LOTE ? f.articulo : f.articulo + f.lote} />
            <span className="break-all font-mono font-bold">{f.articulo}</span>
            <span className="font-mono text-sm">
              Lote: {f.lote === SIN_LOTE ? "sin lote" : f.lote}
            </span>
            {f.descripcion && <span className="text-sm leading-tight">{f.descripcion}</span>}
            {f.ubicacion && <span className="text-xs text-zinc-600">{f.ubicacion}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
