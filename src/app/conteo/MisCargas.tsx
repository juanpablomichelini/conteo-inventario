"use client";

import { useState } from "react";
import { SIN_LOTE } from "@/lib/stock";
import { anularCarga, type Carga } from "./acciones";
import { CLAVES, leerTexto, type Pendiente } from "./memoria";

const formatoNumero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });

function fechaHora(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** Una fila de la lista: cargas ya enviadas o guardadas en la colectora. */
type Fila =
  | { tipo: "enviada"; carga: Carga }
  | { tipo: "pendiente"; pendiente: Pendiente };

type Props = {
  cargas: Carga[];
  pendientes: Pendiente[];
  onAnulada: () => void;
  onDescartar: (idLocal: string) => void;
};

export default function MisCargas({ cargas, pendientes, onAnulada, onDescartar }: Props) {
  const [abierta, setAbierta] = useState<Fila | null>(null);
  const [anulando, setAnulando] = useState<Carga | null>(null);

  const filas: Fila[] = [
    ...[...pendientes].reverse().map((p) => ({ tipo: "pendiente" as const, pendiente: p })),
    ...cargas.map((c) => ({ tipo: "enviada" as const, carga: c })),
  ];

  if (abierta) {
    return (
      <Detalle
        fila={abierta}
        onVolver={() => setAbierta(null)}
        onAnular={(c) => setAnulando(c)}
        onDescartar={(idLocal) => {
          onDescartar(idLocal);
          setAbierta(null);
        }}
        anulando={anulando}
        onCerrarAnular={(anulada) => {
          setAnulando(null);
          if (anulada) {
            setAbierta(null);
            onAnulada();
          }
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">Mis cargas</h1>
      {filas.length === 0 && (
        <p className="rounded-xl border-2 border-dashed border-zinc-300 p-8 text-center text-lg text-zinc-500 dark:border-zinc-700">
          Todavía no hay cargas desde esta colectora.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {filas.map((f) => {
          const d = f.tipo === "enviada" ? f.carga : f.pendiente.datos;
          const clave = f.tipo === "enviada" ? `e${f.carga.id}` : `p${f.pendiente.datos.idLocal}`;
          return (
            <li key={clave}>
              <button
                type="button"
                onClick={() => setAbierta(f)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border-2 border-zinc-200 bg-white px-4 py-3 text-left active:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:active:bg-zinc-800"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-xl font-bold tabular-nums">Tarjeta {d.tarjeta}</span>
                  <span className="truncate font-mono text-sm">{d.articulo}</span>
                  <span className="text-sm text-zinc-500">
                    {formatoNumero.format(Number(String(d.cantidad).replace(",", ".")))} {d.unidad}
                    {" · "}
                    {fechaHora(d.contadoEn)}
                  </span>
                </span>
                <Insignia fila={f} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Insignia({ fila }: { fila: Fila }) {
  const [texto, estilo] =
    fila.tipo === "pendiente"
      ? fila.pendiente.error
        ? ["Error", "bg-red-600 text-white"]
        : ["Por enviar", "bg-amber-500 text-white"]
      : fila.carga.estado === "anulado"
        ? ["Anulada", "bg-zinc-400 text-white dark:bg-zinc-600"]
        : ["Activa", "bg-green-600 text-white"];
  return <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${estilo}`}>{texto}</span>;
}

function Detalle({
  fila,
  onVolver,
  onAnular,
  onDescartar,
  anulando,
  onCerrarAnular,
}: {
  fila: Fila;
  onVolver: () => void;
  onAnular: (c: Carga) => void;
  onDescartar: (idLocal: string) => void;
  anulando: Carga | null;
  onCerrarAnular: (anulada: boolean) => void;
}) {
  const d = fila.tipo === "enviada" ? fila.carga : fila.pendiente.datos;
  const lote = d.lote && d.lote !== SIN_LOTE ? d.lote : "—";
  const datos: [string, string][] = [
    ["N° tarjeta", String(d.tarjeta)],
    ["Lectura QR", d.qrEtiqueta || "—"],
    ["Artículo", d.articulo],
    ["Lote / OT / OF", lote],
    ["Cantidad", `${formatoNumero.format(Number(String(d.cantidad).replace(",", ".")))} ${d.unidad}`],
    ["Legajo", d.legajo],
    ["Fecha y hora", fechaHora(d.contadoEn)],
  ];
  if (fila.tipo === "enviada" && fila.carga.estado === "anulado") {
    datos.push(
      ["Anulada por", fila.carga.anuladoPor ?? "—"],
      ["Motivo", fila.carga.motivoAnulacion ?? "—"],
      ["Fecha de anulación", fila.carga.anuladoEn ? fechaHora(fila.carga.anuladoEn) : "—"],
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <button type="button" onClick={onVolver} className="self-start text-lg font-semibold text-blue-600">
        ← Volver a Mis cargas
      </button>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Tarjeta {d.tarjeta}</h1>
        <Insignia fila={fila} />
      </div>

      {fila.tipo === "pendiente" && (
        <p
          className={`rounded-xl px-4 py-3 ${
            fila.pendiente.error
              ? "bg-red-100 font-semibold text-red-800 dark:bg-red-950 dark:text-red-200"
              : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
          }`}
        >
          {fila.pendiente.error
            ? `No se pudo guardar: ${fila.pendiente.error} Descartala y cargala de nuevo con el número correcto.`
            : "Guardada en la colectora. Se envía sola cuando haya señal."}
        </p>
      )}

      <dl className="flex flex-col divide-y divide-zinc-200 rounded-xl border-2 border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        {datos.map(([titulo, valor]) => (
          <div key={titulo} className="flex flex-col px-4 py-2">
            <dt className="text-sm text-zinc-500">{titulo}</dt>
            <dd className="font-mono text-lg break-all">{valor}</dd>
          </div>
        ))}
      </dl>

      {fila.tipo === "enviada" && fila.carga.estado === "activo" && (
        <button
          type="button"
          onClick={() => onAnular(fila.carga)}
          className="min-h-16 rounded-xl border-2 border-red-600 text-xl font-bold text-red-600"
        >
          ⊘ Anular tarjeta
        </button>
      )}
      {fila.tipo === "pendiente" && fila.pendiente.error && (
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`¿Descartar la carga de la tarjeta ${d.tarjeta}? No se puede deshacer.`)) {
              onDescartar(fila.pendiente.datos.idLocal);
            }
          }}
          className="min-h-16 rounded-xl border-2 border-red-600 text-xl font-bold text-red-600"
        >
          Descartar esta carga
        </button>
      )}

      {anulando && <VentanaAnular carga={anulando} onCerrar={onCerrarAnular} />}
    </section>
  );
}

/** Ventana obligatoria para anular: pide legajo y motivo. */
function VentanaAnular({ carga, onCerrar }: { carga: Carga; onCerrar: (anulada: boolean) => void }) {
  const [legajo, setLegajo] = useState(() => leerTexto(CLAVES.legajo));
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function confirmar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!legajo.trim() || !motivo.trim()) {
      setError("Completá tu legajo y el motivo.");
      return;
    }
    setOcupado(true);
    const r = await anularCarga({ id: carga.id, legajo, motivo }).catch(() => null);
    setOcupado(false);
    if (!r) {
      setError("Sin señal. Para anular hace falta conexión: probá de nuevo en un rato.");
      return;
    }
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onCerrar(true);
  }

  const estiloCampo =
    "min-h-14 w-full rounded-xl border-2 border-zinc-300 bg-white px-4 text-xl dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-anular" className="fixed inset-0 z-30 flex items-end bg-black/60 sm:items-center sm:justify-center">
      <form
        onSubmit={confirmar}
        className="flex w-full max-w-md flex-col gap-4 rounded-t-2xl bg-white p-5 dark:bg-zinc-900 sm:rounded-2xl"
      >
        <h2 id="titulo-anular" className="text-2xl font-bold">
          Anular tarjeta {carga.tarjeta}
        </h2>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Tu legajo</span>
          <input
            value={legajo}
            onChange={(e) => setLegajo(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            autoComplete="off"
            className={estiloCampo}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Motivo</span>
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej: cantidad mal cargada"
            autoComplete="off"
            maxLength={200}
            autoFocus
            className={estiloCampo}
          />
        </label>
        {error && (
          <p role="alert" className="font-semibold text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onCerrar(false)}
            className="min-h-14 rounded-xl border-2 border-zinc-300 text-lg font-semibold dark:border-zinc-700"
          >
            Volver
          </button>
          <button
            type="submit"
            disabled={ocupado}
            className="min-h-14 rounded-xl bg-red-600 text-lg font-bold text-white disabled:opacity-50"
          >
            {ocupado ? "Anulando…" : "Anular"}
          </button>
        </div>
      </form>
    </div>
  );
}
