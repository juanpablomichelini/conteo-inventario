"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import LectorCamara from "@/components/LectorCamara";
import { SIN_LOTE } from "@/lib/stock";
import {
  anularConteo,
  buscarEtiqueta,
  registrarConteo,
  ultimosConteos,
  type ArticuloEncontrado,
  type ConteoGuardado,
} from "./acciones";

const CLAVE_LEGAJO = "conteo-inventario:legajo";
const CLAVE_TARJETA = "conteo-inventario:proxima-tarjeta";
const CLAVE_DISPOSITIVO = "conteo-inventario:id-dispositivo";
const CLAVE_UNIDAD = "conteo-inventario:unidad";
const OTRO_LOTE = "__otro__";
const UNIDADES = ["pcs", "kg", "m", "l", "un"];

const formatoNumero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });

type Posicion = { latitud: number; longitud: number; precisionM: number };
type EstadoGps =
  | { fase: "esperando" }
  | { fase: "buscando" }
  | { fase: "ok"; posicion: Posicion }
  | { fase: "error"; mensaje: string };

const estiloCampo =
  "min-h-14 w-full rounded-xl border border-zinc-300 bg-white px-4 text-xl dark:border-zinc-700 dark:bg-zinc-900";
const estiloBoton =
  "min-h-14 rounded-xl px-6 text-lg font-semibold text-white disabled:opacity-50";
const estiloEtiqueta = "text-sm font-medium text-zinc-600 dark:text-zinc-400";

function leer(clave: string) {
  try {
    return localStorage.getItem(clave) ?? "";
  } catch {
    return "";
  }
}

function guardar(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Sin acceso al almacenamiento: no pasa nada.
  }
}

/** Identificador fijo de este celular o colectora (como el ID_Telefono de AppSheet). */
function idDelDispositivo() {
  let id = leer(CLAVE_DISPOSITIVO);
  if (!id) {
    id = crypto.randomUUID();
    guardar(CLAVE_DISPOSITIVO, id);
  }
  return id;
}

function hora(fechaIso: string) {
  return new Date(fechaIso).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export default function Conteo() {
  const [legajo, setLegajo] = useState("");
  const [tarjeta, setTarjeta] = useState("");
  const [idDispositivo, setIdDispositivo] = useState("");
  const [etiqueta, setEtiqueta] = useState("");
  const [qrLeido, setQrLeido] = useState("");
  const [encontrado, setEncontrado] = useState<ArticuloEncontrado | null>(null);

  // Datos del formulario del conteo.
  const [articuloManual, setArticuloManual] = useState("");
  const [loteElegido, setLoteElegido] = useState("");
  const [loteOtro, setLoteOtro] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState("pcs");
  const [ubicacion, setUbicacion] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const [gps, setGps] = useState<EstadoGps>({ fase: "esperando" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [camaraAbierta, setCamaraAbierta] = useState(false);
  const [ultimos, setUltimos] = useState<ConteoGuardado[]>([]);
  const [anulando, setAnulando] = useState<{ id: number; motivo: string } | null>(null);

  const campoEtiqueta = useRef<HTMLInputElement>(null);
  const campoCantidad = useRef<HTMLInputElement>(null);

  const refrescarUltimos = useCallback(async (id: string) => {
    const lista = await ultimosConteos(id).catch(() => null);
    if (lista) setUltimos(lista);
  }, []);

  // Al abrir: recuperar legajo, próxima tarjeta y unidad de este dispositivo.
  useEffect(() => {
    const id = idDelDispositivo();
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única al abrir */
    setIdDispositivo(id);
    setLegajo(leer(CLAVE_LEGAJO));
    setTarjeta(leer(CLAVE_TARJETA));
    setUnidad(leer(CLAVE_UNIDAD) || "pcs");
    /* eslint-enable react-hooks/set-state-in-effect */
    refrescarUltimos(id);
  }, [refrescarUltimos]);

  /** Toma las coordenadas en el momento del escaneo, para encontrar la pieza después. */
  function tomarPosicion() {
    if (!("geolocation" in navigator)) {
      setGps({ fase: "error", mensaje: "Este dispositivo no tiene GPS." });
      return;
    }
    setGps({ fase: "buscando" });
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setGps({
          fase: "ok",
          posicion: {
            latitud: p.coords.latitude,
            longitud: p.coords.longitude,
            precisionM: Math.round(p.coords.accuracy),
          },
        }),
      (e) =>
        setGps({
          fase: "error",
          mensaje:
            e.code === e.PERMISSION_DENIED
              ? "Sin permiso de ubicación (se guarda sin coordenadas)."
              : "No se pudo obtener la ubicación (se guarda sin coordenadas).",
        }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    );
  }

  function alBuscar(evento: React.FormEvent) {
    evento.preventDefault();
    buscar(etiqueta);
  }

  function alLeerConCamara(textoLeido: string) {
    setCamaraAbierta(false);
    setEtiqueta(textoLeido);
    buscar(textoLeido);
  }

  async function buscar(texto: string) {
    if (ocupado || !texto.trim()) return;
    setError(null);
    setAviso(null);
    setEncontrado(null);
    setOcupado(true);
    tomarPosicion();

    const respuesta = await buscarEtiqueta(texto).catch(() => null);
    setOcupado(false);

    if (!respuesta) {
      setError("Se cortó la conexión. Probá de nuevo.");
      return;
    }
    if (!respuesta.ok) {
      setError(respuesta.error);
      campoEtiqueta.current?.select();
      return;
    }

    const r = respuesta.resultado;
    setQrLeido(texto.trim());
    setCantidad("");
    setObservaciones("");
    setLoteOtro("");
    if (r.enSistema) {
      // Lote de la etiqueta que el sistema no tiene: se propone como "otro lote".
      const lote = r.loteDetectado ?? (r.loteLeido ? OTRO_LOTE : "");
      setLoteElegido(lote);
      if (lote === OTRO_LOTE) setLoteOtro(r.loteLeido ?? "");
      setUbicacion(r.lotes.find((l) => l.lote === lote)?.ubicacion ?? r.lotes[0]?.ubicacion ?? "");
      if (r.unidad) setUnidad(r.unidad);
    } else {
      setArticuloManual(r.articuloSugerido.toUpperCase());
      setLoteElegido(OTRO_LOTE);
      setLoteOtro(r.loteLeido ?? "");
      setUbicacion("");
    }
    setEncontrado(r);
  }

  // Cuando aparece la ficha y el lote ya está elegido, el cursor pasa a la cantidad.
  useEffect(() => {
    if (!encontrado) return;
    const loteConocido = encontrado.enSistema
      ? encontrado.loteDetectado ?? encontrado.loteLeido
      : encontrado.loteLeido;
    if (loteConocido) campoCantidad.current?.focus();
  }, [encontrado]);

  async function alGuardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!encontrado || ocupado) return;

    const articulo = encontrado.enSistema ? encontrado.articulo : articuloManual.trim();
    const lote = loteElegido === OTRO_LOTE ? loteOtro.trim() || SIN_LOTE : loteElegido;
    if (!lote) {
      setError("Elegí el lote.");
      return;
    }

    setError(null);
    setOcupado(true);
    const posicion = gps.fase === "ok" ? gps.posicion : null;
    const respuesta = await registrarConteo({
      tarjeta,
      articulo,
      lote,
      qrEtiqueta: qrLeido,
      cantidad,
      unidad,
      ubicacion,
      legajo,
      observaciones,
      idDispositivo,
      latitud: posicion?.latitud ?? null,
      longitud: posicion?.longitud ?? null,
      precisionM: posicion?.precisionM ?? null,
    }).catch(() => null);
    setOcupado(false);

    if (!respuesta) {
      setError("Se cortó la conexión. El conteo NO se guardó. Probá de nuevo.");
      return;
    }
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }

    const c = respuesta.conteo;
    setAviso(
      `Tarjeta ${c.tarjeta} guardada: ${formatoNumero.format(c.cantidad)} ${c.unidad} de ${c.articulo} (lote ${c.lote}).`,
    );
    const siguiente = String(c.tarjeta + 1);
    setTarjeta(siguiente);
    guardar(CLAVE_TARJETA, siguiente);
    guardar(CLAVE_UNIDAD, unidad);
    refrescarUltimos(idDispositivo);

    // Listo para la próxima etiqueta.
    setEncontrado(null);
    setEtiqueta("");
    setCantidad("");
    setGps({ fase: "esperando" });
    campoEtiqueta.current?.focus();
  }

  async function alConfirmarAnulacion() {
    if (!anulando || ocupado) return;
    setError(null);
    setOcupado(true);
    const respuesta = await anularConteo({
      id: anulando.id,
      motivo: anulando.motivo,
      legajo,
    }).catch(() => null);
    setOcupado(false);

    if (!respuesta) {
      setError("Se cortó la conexión. No se anuló. Probá de nuevo.");
      return;
    }
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setAnulando(null);
    setAviso("Conteo anulado.");
    refrescarUltimos(idDispositivo);
  }

  function alCancelar() {
    setEncontrado(null);
    setError(null);
    setGps({ fase: "esperando" });
    campoEtiqueta.current?.focus();
  }

  const loteActual = encontrado?.enSistema
    ? encontrado.lotes.find((l) => l.lote === loteElegido)
    : undefined;
  const faltaLegajo = !legajo.trim();
  const faltaTarjeta = !/^\d+$/.test(tarjeta.trim());

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6 font-sans">
      <header className="flex flex-col gap-1">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Conteo</h1>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className={estiloEtiqueta}>Legajo</span>
          <input
            value={legajo}
            onChange={(e) => {
              setLegajo(e.target.value);
              guardar(CLAVE_LEGAJO, e.target.value);
            }}
            placeholder="Ej: 900123"
            inputMode="numeric"
            autoComplete="off"
            maxLength={30}
            className={`${estiloCampo} ${faltaLegajo ? "border-amber-500" : ""}`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={estiloEtiqueta}>N° de tarjeta</span>
          <input
            value={tarjeta}
            onChange={(e) => {
              const valor = e.target.value.replace(/\D/g, "");
              setTarjeta(valor);
              guardar(CLAVE_TARJETA, valor);
            }}
            placeholder="Ej: 100"
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            className={`${estiloCampo} font-bold tabular-nums ${faltaTarjeta ? "border-amber-500" : ""}`}
          />
        </label>
      </div>

      <form onSubmit={alBuscar} className="flex flex-col gap-2">
        <label htmlFor="etiqueta" className={estiloEtiqueta}>
          Etiqueta (escaneá con el lector o la cámara, o escribí el artículo)
        </label>
        <div className="flex gap-2">
          <input
            id="etiqueta"
            ref={campoEtiqueta}
            value={etiqueta}
            onChange={(e) => setEtiqueta(e.target.value)}
            placeholder="Artículo o QR"
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={300}
            className={`${estiloCampo} font-mono`}
          />
          <button
            type="submit"
            disabled={ocupado || !etiqueta.trim()}
            className={`${estiloBoton} bg-blue-600 hover:bg-blue-700`}
          >
            Buscar
          </button>
        </div>
        <button
          type="button"
          onClick={() => setCamaraAbierta(true)}
          disabled={ocupado}
          className={`${estiloBoton} min-h-16 bg-zinc-800 text-xl hover:bg-zinc-700 dark:bg-zinc-700 dark:hover:bg-zinc-600`}
        >
          📷 Escanear con la cámara
        </button>
      </form>

      {camaraAbierta && (
        <LectorCamara onLeido={alLeerConCamara} onCerrar={() => setCamaraAbierta(false)} />
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-lg text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {aviso && !encontrado && (
        <div
          role="status"
          className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-lg text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200"
        >
          {aviso}
        </div>
      )}

      {encontrado && (
        <form
          onSubmit={alGuardar}
          className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {encontrado.enSistema ? (
            <div className="flex flex-col gap-1">
              <span className="break-all font-mono text-lg font-semibold">
                {encontrado.articulo}
              </span>
              {encontrado.descripcion && (
                <span className="text-zinc-700 dark:text-zinc-300">{encontrado.descripcion}</span>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                ⚠️ Este artículo <strong>no está en el stock del sistema</strong>. Podés
                contarlo igual: va a aparecer en Diferencias como “No está en el sistema”.
              </p>
              <label className="flex flex-col gap-1">
                <span className={estiloEtiqueta}>Artículo</span>
                <input
                  value={articuloManual}
                  onChange={(e) => setArticuloManual(e.target.value.toUpperCase())}
                  maxLength={120}
                  autoComplete="off"
                  spellCheck={false}
                  className={`${estiloCampo} font-mono`}
                />
              </label>
            </div>
          )}

          {encontrado.enSistema && (
            <fieldset className="flex flex-col gap-2">
              <legend className={`${estiloEtiqueta} mb-1`}>Lote</legend>
              {encontrado.lotes.map((l) => (
                <label
                  key={l.lote}
                  className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 ${
                    loteElegido === l.lote
                      ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
                      : "border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="lote"
                      checked={loteElegido === l.lote}
                      onChange={() => {
                        setLoteElegido(l.lote);
                        setUbicacion(l.ubicacion);
                      }}
                      className="size-5"
                    />
                    <span className="font-mono">{l.lote === SIN_LOTE ? "Sin lote" : l.lote}</span>
                  </span>
                  <span className="text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400">
                    Sistema {formatoNumero.format(l.stockSistema)}
                    <br />
                    Contado {formatoNumero.format(l.contado)}
                  </span>
                </label>
              ))}
              <label
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${
                  loteElegido === OTRO_LOTE
                    ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
                    : "border-zinc-300 dark:border-zinc-700"
                }`}
              >
                <input
                  type="radio"
                  name="lote"
                  checked={loteElegido === OTRO_LOTE}
                  onChange={() => setLoteElegido(OTRO_LOTE)}
                  className="size-5"
                />
                <span>Otro lote (no está en el sistema)</span>
              </label>
            </fieldset>
          )}

          {loteElegido === OTRO_LOTE && (
            <label className="flex flex-col gap-1">
              <span className={estiloEtiqueta}>Lote (vacío = sin lote)</span>
              <input
                value={loteOtro}
                onChange={(e) => setLoteOtro(e.target.value)}
                maxLength={120}
                autoComplete="off"
                spellCheck={false}
                className={`${estiloCampo} font-mono`}
              />
            </label>
          )}

          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <label className="flex flex-col gap-1">
              <span className={estiloEtiqueta}>Cantidad contada</span>
              <input
                ref={campoCantidad}
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                placeholder="0"
                className={`${estiloCampo} text-3xl font-bold tabular-nums`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={estiloEtiqueta}>Unidad</span>
              <select
                value={unidad}
                onChange={(e) => setUnidad(e.target.value)}
                className={estiloCampo}
              >
                {[...new Set([unidad, ...UNIDADES])].map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className={estiloEtiqueta}>Ubicación (opcional)</span>
            <input
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              autoComplete="off"
              maxLength={120}
              className={estiloCampo}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className={estiloEtiqueta}>Observaciones (opcional)</span>
            <input
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              autoComplete="off"
              maxLength={500}
              className={estiloCampo}
            />
          </label>

          <IndicadorGps gps={gps} />

          {loteActual && cantidad.trim() === "" && (
            <p className="text-sm text-zinc-500">
              Stock del sistema para este lote: {formatoNumero.format(loteActual.stockSistema)}
            </p>
          )}

          <button
            type="submit"
            disabled={ocupado || !cantidad.trim() || faltaLegajo || faltaTarjeta}
            className={`${estiloBoton} min-h-16 bg-green-600 text-xl hover:bg-green-700`}
          >
            {ocupado
              ? "Guardando…"
              : faltaLegajo
                ? "Falta el legajo"
                : faltaTarjeta
                  ? "Falta el N° de tarjeta"
                  : `Guardar tarjeta ${tarjeta}`}
          </button>
          <button
            type="button"
            onClick={alCancelar}
            className="min-h-12 rounded-xl text-lg text-zinc-600 underline dark:text-zinc-400"
          >
            Cancelar
          </button>
        </form>
      )}

      {ultimos.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Últimos conteos de este dispositivo</h2>
          <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {ultimos.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-col">
                    <span className={c.estado === "anulado" ? "text-zinc-400 line-through" : ""}>
                      <strong>Tarjeta {c.tarjeta}</strong> ·{" "}
                      <span className="font-mono text-sm">{c.articulo}</span>
                    </span>
                    <span className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                      Lote {c.lote} · {hora(c.contadoEn)}
                      {c.estado === "anulado" && ` · ANULADO: ${c.motivoAnulacion ?? ""}`}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="font-semibold tabular-nums">
                      {formatoNumero.format(c.cantidad)} {c.unidad}
                    </span>
                    {c.estado === "activo" && anulando?.id !== c.id && (
                      <button
                        type="button"
                        onClick={() => setAnulando({ id: c.id, motivo: "" })}
                        className="text-sm text-red-700 underline dark:text-red-300"
                      >
                        Anular
                      </button>
                    )}
                  </div>
                </div>
                {anulando?.id === c.id && (
                  <div className="flex flex-col gap-2">
                    <input
                      value={anulando.motivo}
                      onChange={(e) => setAnulando({ id: c.id, motivo: e.target.value })}
                      placeholder="Motivo de la anulación"
                      maxLength={200}
                      autoFocus
                      className={estiloCampo}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={alConfirmarAnulacion}
                        disabled={ocupado || !anulando.motivo.trim() || faltaLegajo}
                        className={`${estiloBoton} flex-1 bg-red-600 hover:bg-red-700`}
                      >
                        Anular tarjeta {c.tarjeta}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnulando(null)}
                        className="min-h-14 rounded-xl px-4 text-zinc-600 underline dark:text-zinc-400"
                      >
                        No
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function IndicadorGps({ gps }: { gps: EstadoGps }) {
  const texto =
    gps.fase === "ok"
      ? `📍 Ubicación tomada (±${gps.posicion.precisionM} m)`
      : gps.fase === "buscando"
        ? "📍 Buscando ubicación…"
        : gps.fase === "error"
          ? `📍 ${gps.mensaje}`
          : "";
  if (!texto) return null;
  return (
    <p
      className={`text-sm ${
        gps.fase === "error" ? "text-amber-700 dark:text-amber-300" : "text-zinc-500"
      }`}
    >
      {texto}
    </p>
  );
}
