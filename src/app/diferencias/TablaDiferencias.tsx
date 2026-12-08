"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CampoUmbral from "@/components/CampoUmbral";
import {
  NOMBRE_ESTADO,
  calcularDiferencia,
  resumir,
  type EstadoItem,
  type FilaResultado,
} from "@/lib/diferencias";
import { NOMBRE_TIPO } from "@/lib/items";
import { useUmbral } from "@/lib/useUmbral";

type Filtro = "todos" | "reconteo" | "sin_contar";

const formatoNumero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });
const formatoPorcentaje = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const formatoDiferencia = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 3,
  signDisplay: "exceptZero",
});

const ESTILO_ESTADO: Record<EstadoItem, string> = {
  reconteo: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  ok: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  sin_contar: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
};

export default function TablaDiferencias({ filas }: { filas: FilaResultado[] }) {
  const umbral = useUmbral();
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const calculadas = useMemo(
    () => filas.map((fila) => calcularDiferencia(fila, umbral.umbral)),
    [filas, umbral.umbral],
  );
  const resumen = resumir(calculadas);
  const visibles =
    filtro === "todos" ? calculadas : calculadas.filter((f) => f.estado === filtro);

  const botonesFiltro: { valor: Filtro; texto: string }[] = [
    { valor: "todos", texto: `Todos (${resumen.total})` },
    { valor: "reconteo", texto: `Para reconteo (${resumen.reconteo})` },
    { valor: "sin_contar", texto: `Sin contar (${resumen.sinContar})` },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CampoUmbral
          texto={umbral.texto}
          valido={umbral.valido}
          onCambiar={umbral.cambiar}
        />
        <Link
          href="/exportar"
          className="flex min-h-12 items-center rounded-xl bg-blue-600 px-5 text-lg font-semibold text-white hover:bg-blue-700"
        >
          Exportar a Excel
        </Link>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Dato titulo="Ítems" valor={resumen.total} />
        <Dato titulo="Contados" valor={resumen.contados} />
        <Dato titulo="Sin contar" valor={resumen.sinContar} />
        <Dato titulo="Para reconteo" valor={resumen.reconteo} alerta={resumen.reconteo > 0} />
      </section>

      <div role="group" aria-label="Filtrar" className="flex flex-wrap gap-2">
        {botonesFiltro.map((b) => (
          <button
            key={b.valor}
            type="button"
            onClick={() => setFiltro(b.valor)}
            aria-pressed={filtro === b.valor}
            className={`min-h-11 rounded-full border px-4 font-medium ${
              filtro === b.valor
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-zinc-300 dark:border-zinc-700"
            }`}
          >
            {b.texto}
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">No hay ítems en este filtro.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-zinc-100 dark:bg-zinc-900">
              <tr>
                <th className="sticky left-0 bg-zinc-100 px-3 py-2 dark:bg-zinc-900">Código</th>
                <th className="px-3 py-2">Descripción</th>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2 text-right">Stock sistema</th>
                <th className="px-3 py-2 text-right">Contado</th>
                <th className="px-3 py-2 text-right">Diferencia</th>
                <th className="px-3 py-2 text-right">Dif. %</th>
                <th className="px-3 py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.codigo} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="sticky left-0 whitespace-nowrap bg-white px-3 py-2 font-mono dark:bg-black">
                    {f.codigo}
                  </td>
                  <td className="px-3 py-2">{f.descripcion}</td>
                  <td className="whitespace-nowrap px-3 py-2">{NOMBRE_TIPO[f.tipo]}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {formatoNumero.format(f.stockSistema)} {f.unidad}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {f.contado === null ? "—" : `${formatoNumero.format(f.contado)} ${f.unidad}`}
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-2 text-right tabular-nums ${
                      f.diferencia !== null && f.diferencia < 0
                        ? "text-red-700 dark:text-red-300"
                        : ""
                    }`}
                  >
                    {f.diferencia === null ? "—" : formatoDiferencia.format(f.diferencia)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {f.diferenciaPorcentaje === null
                      ? f.estado === "reconteo"
                        ? "sin stock"
                        : "—"
                      : `${formatoPorcentaje.format(f.diferenciaPorcentaje)}%`}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${ESTILO_ESTADO[f.estado]}`}
                    >
                      {NOMBRE_ESTADO[f.estado]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Dato({ titulo, valor, alerta = false }: { titulo: string; valor: number; alerta?: boolean }) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        alerta
          ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
          : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <div className="text-sm opacity-80">{titulo}</div>
      <div className="text-2xl font-bold tabular-nums">{valor}</div>
    </div>
  );
}
