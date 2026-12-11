"use client";

import Link from "next/link";
import { useState } from "react";
import { normalizar, validarFilas, type ResultadoValidacion } from "@/lib/stock";
import { borrarStock, guardarArticulos, guardarStock } from "./acciones";

const FILAS_POR_ENVIO = 500;
const ARTICULOS_POR_ENVIO = 1000;
const FILAS_EN_VISTA_PREVIA = 100;
const ERRORES_A_MOSTRAR = 50;

type EstadoGuardado =
  | { fase: "inicial" }
  | { fase: "guardando"; enviados: number; total: number }
  | { fase: "listo"; guardados: number; totalEnBase: number }
  | { fase: "error"; mensaje: string };

const formatoNumero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });

/**
 * Códigos de la hoja del maestro de artículos (por ejemplo "ArticulosMaestro"), si el Excel la trae.
 * Toma la columna Artículo (o Código).
 */
function articulosDeLaHojaMaestro(
  hojas: Record<string, Record<string, unknown>[]>,
): string[] {
  const nombre = Object.keys(hojas).find((n) => normalizar(n).replace(/ /g, "").includes("maestro"));
  if (!nombre) return [];
  const filas = hojas[nombre];
  const columna = Object.keys(filas[0] ?? {}).find((c) =>
    ["articulo", "codigo", "codigo de articulo"].includes(normalizar(c)),
  );
  if (!columna) return [];
  return filas.map((f) => String(f[columna] ?? "").trim()).filter(Boolean);
}

export default function CargaDeStock() {
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoValidacion | null>(null);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [reemplazar, setReemplazar] = useState(false);
  const [guardado, setGuardado] = useState<EstadoGuardado>({ fase: "inicial" });
  /** Todos los artículos (del stock y de la hoja maestro), sin repetir. */
  const [maestro, setMaestro] = useState<string[]>([]);

  async function alGuardar() {
    if (!resultado) return;
    const filas = resultado.filas;
    let totalEnBase = 0;

    if (
      reemplazar &&
      !window.confirm(
        "Se va a borrar TODO el stock cargado antes y se reemplaza por este archivo. Los conteos no se tocan. ¿Seguir?",
      )
    ) {
      return;
    }

    try {
      if (reemplazar) {
        setGuardado({ fase: "guardando", enviados: 0, total: filas.length });
        const borrado = await borrarStock();
        if (!borrado.ok) {
          setGuardado({ fase: "error", mensaje: borrado.error });
          return;
        }
      }
      for (let desde = 0; desde < filas.length; desde += FILAS_POR_ENVIO) {
        setGuardado({ fase: "guardando", enviados: desde, total: filas.length });
        const respuesta = await guardarStock(filas.slice(desde, desde + FILAS_POR_ENVIO));
        if (!respuesta.ok) {
          setGuardado({ fase: "error", mensaje: respuesta.error });
          return;
        }
        totalEnBase = respuesta.totalEnBase;
      }
      // El maestro de artículos sirve para sugerir el artículo en la colectora.
      for (let desde = 0; desde < maestro.length; desde += ARTICULOS_POR_ENVIO) {
        const respuesta = await guardarArticulos(maestro.slice(desde, desde + ARTICULOS_POR_ENVIO));
        if (!respuesta.ok) {
          setGuardado({ fase: "error", mensaje: respuesta.error });
          return;
        }
      }
    } catch {
      setGuardado({
        fase: "error",
        mensaje: "Se cortó la conexión mientras se guardaba. Probá de nuevo.",
      });
      return;
    }

    setGuardado({ fase: "listo", guardados: filas.length, totalEnBase });
  }

  async function alElegirArchivo(evento: React.ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    evento.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    setNombreArchivo(archivo.name);
    setResultado(null);
    setMaestro([]);
    setErrorLectura(null);
    setGuardado({ fase: "inicial" });
    setLeyendo(true);

    try {
      // La librería de Excel se carga recién cuando hace falta.
      const XLSX = await import("xlsx");
      const libro = XLSX.read(await archivo.arrayBuffer());
      const primeraHoja = libro.Sheets[libro.SheetNames[0]];
      const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(primeraHoja, {
        defval: "",
      });
      if (filas.length === 0) {
        setErrorLectura("El archivo no tiene filas con datos.");
      } else {
        const revision = validarFilas(filas);
        const hojas = Object.fromEntries(
          libro.SheetNames.slice(1).map((n) => [
            n,
            XLSX.utils.sheet_to_json<Record<string, unknown>>(libro.Sheets[n], { defval: "" }),
          ]),
        );
        const todos = [
          ...revision.filas.map((f) => f.articulo),
          ...articulosDeLaHojaMaestro(hojas),
        ].map((a) => a.toUpperCase());
        setMaestro([...new Set(todos)].sort());
        setResultado(revision);
      }
    } catch {
      setErrorLectura("No se pudo leer el archivo. Revisá que sea un Excel (.xlsx o .xls) o un CSV.");
    } finally {
      setLeyendo(false);
    }
  }

  const articulosDistintos = resultado
    ? new Set(resultado.filas.map((f) => f.articulo)).size
    : 0;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 font-sans">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Carga de stock</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Subí el listado de stock del sistema. Columnas obligatorias:{" "}
          <strong>Artículo</strong> y <strong>Ctd Física</strong> (o Stock sistema).
          Opcionales: <strong>Nº Lote</strong>, <strong>Descripción</strong>,{" "}
          <strong>Unidad</strong> y <strong>Ubicación</strong>. Sirve el export de IFS tal
          cual. Si el Excel trae una hoja <strong>ArticulosMaestro</strong>, esos artículos
          también se cargan para sugerirlos en la colectora.{" "}
          <a href="/ejemplo-stock.xlsx" download className="underline">
            Descargar Excel de ejemplo
          </a>
        </p>
      </header>

      <label className="flex min-h-16 cursor-pointer items-center justify-center rounded-2xl bg-blue-600 px-6 text-lg font-semibold text-white hover:bg-blue-700 sm:max-w-sm">
        {leyendo ? "Leyendo…" : "Elegir archivo"}
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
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
          Al archivo le faltan estas columnas:{" "}
          <strong>{resultado.columnasFaltantes.join(", ")}</strong>.
        </Aviso>
      )}

      {resultado && resultado.columnasFaltantes.length === 0 && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Dato titulo="Filas válidas (artículo + lote)" valor={resultado.filas.length} />
            <Dato titulo="Artículos distintos (en el stock)" valor={articulosDistintos} />
            <Dato titulo="Artículos para el maestro" valor={maestro.length} />
            <Dato
              titulo="Filas con error"
              valor={resultado.errores.length}
              alerta={resultado.errores.length > 0}
            />
            <Dato
              titulo="Sin cantidad (se toman como 0)"
              valor={resultado.sinCantidad}
            />
          </section>

          {resultado.repetidosSumados > 0 && (
            <p className="text-zinc-600 dark:text-zinc-400">
              Había {resultado.repetidosSumados} filas con el mismo artículo y lote: se
              sumaron sus cantidades.
            </p>
          )}

          {resultado.errores.length > 0 && (
            <Aviso>
              <p className="mb-2 font-semibold">
                Estas filas no se van a cargar. Corregilas en el archivo y volvé a subirlo:
              </p>
              <ul className="flex flex-col gap-1">
                {resultado.errores.slice(0, ERRORES_A_MOSTRAR).map((error) => (
                  <li key={error.fila}>
                    <strong>Fila {error.fila}:</strong> {error.mensaje}
                  </li>
                ))}
              </ul>
              {resultado.errores.length > ERRORES_A_MOSTRAR && (
                <p className="mt-2">
                  … y {resultado.errores.length - ERRORES_A_MOSTRAR} filas más con error.
                </p>
              )}
            </Aviso>
          )}

          {resultado.filas.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold">
                Vista previa
                {resultado.filas.length > FILAS_EN_VISTA_PREVIA &&
                  ` (primeras ${FILAS_EN_VISTA_PREVIA} de ${formatoNumero.format(resultado.filas.length)})`}
              </h2>
              <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-zinc-100 dark:bg-zinc-900">
                    <tr>
                      <th className="px-3 py-2">Artículo</th>
                      <th className="px-3 py-2">Lote</th>
                      <th className="px-3 py-2">Descripción</th>
                      <th className="px-3 py-2">Unidad</th>
                      <th className="px-3 py-2">Ubicación</th>
                      <th className="px-3 py-2 text-right">Stock sistema</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.filas.slice(0, FILAS_EN_VISTA_PREVIA).map((f) => (
                      <tr
                        key={`${f.articulo}|${f.lote}`}
                        className="border-t border-zinc-200 dark:border-zinc-800"
                      >
                        <td className="whitespace-nowrap px-3 py-2 font-mono">{f.articulo}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-mono">{f.lote}</td>
                        <td className="px-3 py-2">{f.descripcion || "—"}</td>
                        <td className="px-3 py-2">{f.unidad || "—"}</td>
                        <td className="px-3 py-2">{f.ubicacion || "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatoNumero.format(f.stockSistema)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex items-start gap-3 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={reemplazar}
                  onChange={(e) => setReemplazar(e.target.checked)}
                  disabled={guardado.fase === "guardando" || guardado.fase === "listo"}
                  className="mt-1 size-5"
                />
                <span>
                  <strong>Reemplazar todo el stock anterior</strong> (borra lo cargado antes y
                  deja solo este archivo; los conteos no se tocan). Si no lo marcás, se
                  agregan las filas nuevas y se actualizan las que ya existían.
                </span>
              </label>

              <button
                type="button"
                onClick={alGuardar}
                disabled={guardado.fase === "guardando" || guardado.fase === "listo"}
                className="min-h-16 rounded-2xl bg-green-600 px-6 text-lg font-semibold text-white hover:bg-green-700 disabled:opacity-50 sm:max-w-sm"
              >
                {guardado.fase === "guardando"
                  ? `Guardando… ${formatoNumero.format(guardado.enviados)} de ${formatoNumero.format(guardado.total)}`
                  : `Guardar ${formatoNumero.format(resultado.filas.length)} filas`}
              </button>

              {guardado.fase === "listo" && (
                <div
                  role="status"
                  className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200"
                >
                  Se guardaron <strong>{formatoNumero.format(guardado.guardados)}</strong>{" "}
                  filas. La base tiene ahora{" "}
                  <strong>{formatoNumero.format(guardado.totalEnBase)}</strong> filas de stock
                  en total.
                </div>
              )}

              {guardado.fase === "error" && <Aviso>{guardado.mensaje}</Aviso>}

              {resultado.errores.length > 0 && guardado.fase === "inicial" && (
                <p className="text-sm text-zinc-500">
                  Se guardan solo las filas válidas. Las filas con error se ignoran.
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
      <div className="text-2xl font-bold tabular-nums">{formatoNumero.format(valor)}</div>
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
