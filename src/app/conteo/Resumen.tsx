"use client";

import type { Carga } from "./acciones";
import type { Pendiente } from "./memoria";

const formatoNumero = new Intl.NumberFormat("es-AR");

function esHoy(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

type Props = { cargas: Carga[]; pendientes: Pendiente[]; articulosEnMaestro: number };

/** Resumen de lo cargado desde esta colectora. */
export default function Resumen({ cargas, pendientes, articulosEnMaestro }: Props) {
  const activas = cargas.filter((c) => c.estado === "activo");
  const datos: [string, number, string][] = [
    ["Cargas de hoy", activas.filter((c) => esHoy(c.contadoEn)).length, "text-blue-600"],
    ["Cargas activas (total)", activas.length, ""],
    ["Anuladas", cargas.length - activas.length, ""],
    ["Por enviar", pendientes.filter((p) => !p.error).length, "text-amber-600"],
    ["Con error", pendientes.filter((p) => p.error).length, "text-red-600"],
  ];

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Resumen de esta colectora</h1>
      <dl className="grid grid-cols-2 gap-3">
        {datos.map(([titulo, valor, color]) => (
          <div
            key={titulo}
            className="flex flex-col rounded-xl border-2 border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <dt className="text-sm text-zinc-500">{titulo}</dt>
            <dd className={`text-3xl font-bold tabular-nums ${color}`}>{formatoNumero.format(valor)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-zinc-500">
        Maestro de artículos en la colectora: {formatoNumero.format(articulosEnMaestro)} artículos
        (sirve para sugerir el artículo aunque no haya señal).
      </p>
    </section>
  );
}
