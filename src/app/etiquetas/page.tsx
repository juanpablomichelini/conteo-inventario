import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import CodigoQR from "@/components/CodigoQR";
import { crearClienteSupabase } from "@/lib/supabase-servidor";
import BotonImprimir from "./BotonImprimir";

export const metadata = { title: "Etiquetas QR · Conteo de inventario" };

export default function Etiquetas() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 font-sans print:max-w-none print:p-0">
      <header className="flex flex-col gap-2 print:hidden">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Etiquetas QR</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Un código QR por ítem. Imprimilas o abrí esta pantalla en la compu y
          escaneala con el celular desde la pantalla de Conteo.
        </p>
        <BotonImprimir />
      </header>

      <Suspense fallback={<p>Cargando etiquetas…</p>}>
        <ListaDeEtiquetas />
      </Suspense>
    </main>
  );
}

async function ListaDeEtiquetas() {
  // Leer la base en cada visita: los ítems pueden cambiar.
  await connection();

  let items: { codigo: string; descripcion: string; ubicacion: string }[];
  try {
    const supabase = crearClienteSupabase();
    const { data, error } = await supabase
      .from("items")
      .select("codigo, descripcion, ubicacion")
      .order("codigo");
    if (error) throw new Error(error.message);
    items = data;
  } catch (e) {
    console.error("Error al leer ítems para etiquetas:", e);
    return (
      <p role="alert" className="text-red-700 dark:text-red-300">
        No se pudieron leer los ítems de la base de datos.
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <p>
        Todavía no hay ítems cargados.{" "}
        <Link href="/carga" className="underline">
          Cargalos desde un Excel
        </Link>
        .
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-2">
      {items.map((item) => (
        <li
          key={item.codigo}
          className="flex break-inside-avoid flex-col items-center gap-2 rounded-xl border border-zinc-300 bg-white p-3 text-center text-black"
        >
          <CodigoQR texto={item.codigo} />
          <span className="font-mono text-lg font-bold">{item.codigo}</span>
          <span className="text-sm leading-tight">{item.descripcion}</span>
          <span className="text-xs text-zinc-600">{item.ubicacion}</span>
        </li>
      ))}
    </ul>
  );
}
