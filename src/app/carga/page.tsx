"use client";

import Link from "next/link";
import { useState } from "react";
import {
  NOMBRE_TIPO,
  validarFilas,
  type ResultadoValidacion,
  type TipoItem,
} from "@/lib/items";
import { guardarItems } from "./acciones";

const ITEMS_POR_ENVIO = 500;

type EstadoGuardado =
  | { fase: "inicial" }
  | { fase: "guardando"; enviados: number; total: number }
  | { fase: "listo"; guardados: number; totalEnBase: number }
  | { fase: "error"; mensaje: string };

const formatoNumero = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 3,
});

export default function CargaDeItems() {
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoValidacion | null>(null);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardado, setGuardado] = useState<EstadoGuardado>({ fase: "inicial" });

  async function alGuardar() {
    if (!resultado) return;
    const items = resultado.items;
    let totalEnBase = 0;

    try {
      for (let desde = 0; desde < items.length; desde += ITEMS_POR_ENVIO) {
        setGuardado({ fase: "guardando", enviados: desde, total: items.length });
        const respuesta = await guardarItems(
          items.slice(desde, desde + ITEMS_POR_ENVIO),
        );
        if (!respuesta.ok) {
          setGuardado({ fase: "error", mensaje: respuesta.error });
          return;
        }
        totalEnBase = respuesta.totalEnBase;
      }
    } catch {
      setGuardado({
        fase: "error",
        mensaje: "Se cortó la conexión mientras se guardaba. Probá de nuevo.",
      });
      return;
    }

    setGuardado({ fase: "listo", guardados: items.length, totalEnBase });
  }

  async function alElegirArchivo(evento: React.ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    evento.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    setNombreArchivo(archivo.name);
    setResultado(null);
    setErrorLectura(null);
    setGuardado({ fase: "inicial" });
    setLeyendo(true);

    try {
      // La librería de Excel se carga recién cuando hace falta.
      const XLSX = await import("xlsx");
      const libro = XLSX.read(await archivo.arrayBuffer());
      const primeraHoja = libro.Sheets[libro.SheetNames[0]];
      const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        primeraHoja,
        { defval: "" },
      );
      if (filas.length === 0) {
        setErrorLectura("El archivo no tiene filas con datos.");
      } else {
        setResultado(validarFilas(filas));
      }
    } catch {
      setErrorLectura(
        "No se pudo leer el archivo. Revisá que sea un Excel (.xlsx o .xls).",
      );
    } finally {
      setLeyendo(false);
    }
  }

  const cantidadPorTipo = (tipo: TipoItem) =>
    resultado?.items.filter((item) => item.tipo === tipo).length ?? 0;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 font-sans">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Carga de ítems</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Subí un Excel con las columnas <strong>Código</strong>,{" "}
          <strong>Descripción</strong>, <strong>Tipo</strong>,{" "}
          <strong>Unidad</strong>, <strong>Ubicación</strong> y{" "}
          <strong>Stock sistema</strong>.{" "}
          <a href="/ejemplo-items.xlsx" download className="underline">
            Descargar Excel de ejemplo
          </a>
        </p>
      </header>

      <label className="flex min-h-16 cursor-pointer items-center justify-center rounded-2xl bg-blue-600 px-6 text-lg font-semibold text-white hover:bg-blue-700 sm:max-w-sm">
        {leyendo ? "Leyendo…" : "Elegir archivo Excel"}
        <input
          type="file"
          accept=".xlsx,.xls"
          className="sr-only"
          onChange={alElegirArchivo}
          disabled={leyendo}
        />
      </label>

      {nombreArchivo && (
        <p className="text-zinc-600 dark:text-zinc-400">
          Archivo: <strong>{nombreArchivo}</strong>
        </p>
      )}

      {errorLectura && <Aviso>{errorLectura}</Aviso>}

      {resultado && resultado.columnasFaltantes.length > 0 && (
        <Aviso>
          Al Excel le faltan estas columnas:{" "}
          <strong>{resultado.columnasFaltantes.join(", ")}</strong>.
        </Aviso>
      )}

      {resultado && resultado.columnasFaltantes.length === 0 && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Dato titulo="Ítems válidos" valor={resultado.items.length} />
            <Dato
              titulo="Filas con error"
              valor={resultado.errores.length}
              alerta={resultado.errores.length > 0}
            />
            {(Object.keys(NOMBRE_TIPO) as TipoItem[]).map((tipo) => (
              <Dato
                key={tipo}
                titulo={NOMBRE_TIPO[tipo]}
                valor={cantidadPorTipo(tipo)}
              />
            ))}
          </section>

          {resultado.errores.length > 0 && (
            <Aviso>
              <p className="mb-2 font-semibold">
                Estas filas no se van a cargar. Corregilas en el Excel y volvé a
                subirlo:
              </p>
              <ul className="flex flex-col gap-1">
                {resultado.errores.map((error) => (
                  <li key={error.fila}>
                    <strong>Fila {error.fila}:</strong> {error.mensaje}
                  </li>
                ))}
              </ul>
            </Aviso>
          )}

          {resultado.items.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold">Vista previa</h2>
              <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-zinc-100 dark:bg-zinc-900">
                    <tr>
                      <th className="px-3 py-2">Código</th>
                      <th className="px-3 py-2">Descripción</th>
                      <th className="px-3 py-2">Tipo</th>
                      <th className="px-3 py-2">Unidad</th>
                      <th className="px-3 py-2">Ubicación</th>
                      <th className="px-3 py-2 text-right">Stock sistema</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.items.map((item) => (
                      <tr
                        key={item.codigo}
                        className="border-t border-zinc-200 dark:border-zinc-800"
                      >
                        <td className="whitespace-nowrap px-3 py-2 font-mono">{item.codigo}</td>
                        <td className="px-3 py-2">{item.descripcion}</td>
                        <td className="px-3 py-2">{NOMBRE_TIPO[item.tipo]}</td>
                        <td className="px-3 py-2">{item.unidad}</td>
                        <td className="px-3 py-2">{item.ubicacion}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatoNumero.format(item.stockSistema)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={alGuardar}
                disabled={
                  guardado.fase === "guardando" || guardado.fase === "listo"
                }
                className="min-h-16 rounded-2xl bg-green-600 px-6 text-lg font-semibold text-white hover:bg-green-700 disabled:opacity-50 sm:max-w-sm"
              >
                {guardado.fase === "guardando"
                  ? `Guardando… ${guardado.enviados} de ${guardado.total}`
                  : `Guardar ${resultado.items.length} ítems`}
              </button>

              {guardado.fase === "listo" && (
                <div
                  role="status"
                  className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200"
                >
                  Se guardaron <strong>{guardado.guardados}</strong> ítems. La
                  base tiene ahora <strong>{guardado.totalEnBase}</strong> ítems
                  en total.
                </div>
              )}

              {guardado.fase === "error" && <Aviso>{guardado.mensaje}</Aviso>}

              {resultado.errores.length > 0 && guardado.fase === "inicial" && (
                <p className="text-sm text-zinc-500">
                  Se guardan solo los ítems válidos. Las filas con error se
                  ignoran.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}

function Dato({
  titulo,
  valor,
  alerta = false,
}: {
  titulo: string;
  valor: number;
  alerta?: boolean;
}) {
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

/** Recuadro rojo para errores. */
function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
    >
      {children}
    </div>
  );
}
