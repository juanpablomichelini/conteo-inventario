"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import CampoUmbral from "@/components/CampoUmbral";
import {
  NOMBRE_ESTADO,
  calcularDiferencia,
  linkMapa,
  resumir,
  type EstadoItem,
  type FilaConDiferencia,
  type FilaResultado,
} from "@/lib/diferencias";
import { SIN_LOTE } from "@/lib/stock";
import { useUmbral } from "@/lib/useUmbral";

type Filtro = "todos" | "reconteo" | "sin_contar" | "fuera_sistema" | "contados";

const FILAS_A_MOSTRAR = 300;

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
  fuera_sistema: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  ok: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
  sin_contar: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
};

export default function TablaDiferencias({ filas }: { filas: FilaResultado[] }) {
  const umbral = useUmbral();
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busqueda, setBusqueda] = useState("");
  const busquedaDiferida = useDeferredValue(busqueda);

  const calculadas = useMemo(
    () => filas.map((fila) => calcularDiferencia(fila, umbral.umbral)),
    [filas, umbral.umbral],
  );
  const resumen = resumir(calculadas);

  // El compilador de React se encarga de no recalcular esto si nada cambió.
  const visibles = calculadas.filter((f) => pasaFiltro(f, filtro, busquedaDiferida));

  const botonesFiltro: { valor: Filtro; texto: string }[] = [
    { valor: "todos", texto: `Todos (${formatoNumero.format(resumen.total)})` },
    { valor: "reconteo", texto: `Para reconteo (${resumen.reconteo})` },
    { valor: "fuera_sistema", texto: `No están en el sistema (${resumen.fueraSistema})` },
    { valor: "contados", texto: `Contados (${formatoNumero.format(resumen.contados)})` },
    { valor: "sin_contar", texto: `Sin contar (${formatoNumero.format(resumen.sinContar)})` },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CampoUmbral texto={umbral.texto} valido={umbral.valido} onCambiar={umbral.cambiar} />
        <Link
          href="/exportar"
          className="flex min-h-12 items-center rounded-xl bg-blue-600 px-5 text-lg font-semibold text-white hover:bg-blue-700"
        >
          Exportar a Excel
        </Link>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Dato titulo="Artículo + lote" valor={resumen.total} />
        <Dato titulo="Contados" valor={resumen.contados} />
        <Dato titulo="Sin contar" valor={resumen.sinContar} />
        <Dato titulo="Para reconteo" valor={resumen.reconteo} alerta={resumen.reconteo > 0} />
        <Dato
          titulo="No están en el sistema"
          valor={resumen.fueraSistema}
          alerta={resumen.fueraSistema > 0}
        />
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

      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por artículo, lote, descripción o N° de tarjeta"
        className="min-h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-lg dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-lg"
      />

      {visibles.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">No hay filas con ese filtro.</p>
      ) : (
        <>
          {visibles.length > FILAS_A_MOSTRAR && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Se muestran las primeras {FILAS_A_MOSTRAR} de{" "}
              {formatoNumero.format(visibles.length)} filas. Usá el buscador o los filtros, o
              exportá a Excel para ver todo.
            </p>
          )}
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-zinc-100 dark:bg-zinc-900">
                <tr>
                  <th className="sticky left-0 bg-zinc-100 px-3 py-2 dark:bg-zinc-900">Artículo</th>
                  <th className="px-3 py-2">Lote</th>
                  <th className="px-3 py-2">Descripción</th>
                  <th className="px-3 py-2 text-right">Stock sistema</th>
                  <th className="px-3 py-2 text-right">Contado</th>
                  <th className="px-3 py-2 text-right">Diferencia</th>
                  <th className="px-3 py-2 text-right">Dif. %</th>
                  <th className="px-3 py-2">Tarjetas</th>
                  <th className="px-3 py-2">Dónde</th>
                  <th className="px-3 py-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {visibles.slice(0, FILAS_A_MOSTRAR).map((f) => (
                  <tr
                    key={`${f.articulo}|${f.lote}`}
                    className="border-t border-zinc-200 dark:border-zinc-800"
                  >
                    <td className="sticky left-0 whitespace-nowrap bg-white px-3 py-2 font-mono dark:bg-black">
                      {f.articulo}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono">
                      {f.lote === SIN_LOTE ? "—" : f.lote}
                    </td>
                    <td className="px-3 py-2">{f.descripcion || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                      {f.stockSistema === null
                        ? "—"
                        : `${formatoNumero.format(f.stockSistema)} ${f.unidad}`}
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
                    <td className="px-3 py-2 tabular-nums">
                      {f.tarjetas.length > 0 ? f.tarjetas.join(", ") : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {f.posicion ? (
                        <a
                          href={linkMapa(f.posicion)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-700 underline dark:text-blue-300"
                          title={
                            f.posicion.precisionM !== null
                              ? `Precisión ±${f.posicion.precisionM} m`
                              : undefined
                          }
                        >
                          📍 Mapa
                        </a>
                      ) : (
                        "—"
                      )}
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
        </>
      )}
    </div>
  );
}

/** ¿La fila entra en el filtro elegido y en lo que se buscó? */
function pasaFiltro(f: FilaConDiferencia, filtro: Filtro, busqueda: string) {
  if (filtro === "contados" && f.contado === null) return false;
  if (filtro !== "todos" && filtro !== "contados" && f.estado !== filtro) return false;

  const texto = busqueda.trim().toUpperCase();
  if (!texto) return true;
  return (
    f.articulo.toUpperCase().includes(texto) ||
    f.lote.toUpperCase().includes(texto) ||
    f.descripcion.toUpperCase().includes(texto) ||
    f.tarjetas.some((t) => String(t) === texto)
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
      <div className="text-2xl font-bold tabular-nums">{formatoNumero.format(valor)}</div>
    </div>
  );
}
