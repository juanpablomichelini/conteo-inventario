"use client";

import { useEffect, useRef, useState } from "react";
import LectorCamara from "@/components/LectorCamara";
import { leerEtiqueta, leerTarjeta, sugerirArticulos, UNIDADES } from "@/lib/etiqueta";
import { tarjetaOcupada, type DatosCarga } from "./acciones";
import { CLAVES, guardarTexto, leerTexto } from "./memoria";


type Posicion = { latitud: number; longitud: number; precisionM: number };
type DondeEscanear = "tarjeta" | "etiqueta" | null;
type EstadoTarjeta =
  | { fase: "vacia" }
  | { fase: "revisando"; numero: number }
  | { fase: "lista"; numero: number; sinVerificar: boolean }
  | { fase: "ocupada"; numero: number };

const estiloCampo =
  "min-h-14 w-full rounded-xl border-2 border-zinc-300 bg-white px-4 text-xl outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900 disabled:opacity-50";
const estiloTitulo = "flex items-center gap-2 text-base font-semibold";

type Props = {
  idDispositivo: string;
  maestro: readonly string[];
  conjuntoMaestro: ReadonlySet<string>;
  tarjetasUsadas: ReadonlySet<number>;
  conSenal: boolean;
  onGuardar: (datos: DatosCarga) => void;
};

export default function NuevaCarga({
  idDispositivo,
  maestro,
  conjuntoMaestro,
  tarjetasUsadas,
  conSenal,
  onGuardar,
}: Props) {
  const [textoTarjeta, setTextoTarjeta] = useState("");
  const [tarjeta, setTarjeta] = useState<EstadoTarjeta>({ fase: "vacia" });
  const [qr, setQr] = useState("");
  const [articulo, setArticulo] = useState("");
  const [lote, setLote] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState("pcs");
  const [legajo, setLegajo] = useState("");
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [verSugerencias, setVerSugerencias] = useState(false);
  const [camara, setCamara] = useState<DondeEscanear>(null);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const campoTarjeta = useRef<HTMLInputElement>(null);
  const campoQr = useRef<HTMLInputElement>(null);
  const campoArticulo = useRef<HTMLInputElement>(null);
  const campoCantidad = useRef<HTMLInputElement>(null);

  // Legajo y unidad quedan guardados de la carga anterior.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única de la memoria al abrir */
    setLegajo(leerTexto(CLAVES.legajo));
    const guardada = leerTexto(CLAVES.unidad);
    setUnidad((UNIDADES as readonly string[]).includes(guardada) ? guardada : "pcs");
    /* eslint-enable react-hooks/set-state-in-effect */
    campoTarjeta.current?.focus();
  }, []);

  const tarjetaLista = tarjeta.fase === "lista";

  // Con la tarjeta aceptada, el cursor pasa a la etiqueta (cuando el formulario ya se habilitó).
  useEffect(() => {
    if (tarjetaLista) campoQr.current?.focus();
  }, [tarjetaLista]);
  const sugerencias = verSugerencias ? sugerirArticulos(articulo, maestro) : [];
  const articuloDesconocido =
    articulo.trim() !== "" && maestro.length > 0 && !conjuntoMaestro.has(articulo.trim().toUpperCase());

  /** Coordenadas del lugar donde se está contando, para encontrar la pieza después. */
  function tomarPosicion() {
    setPosicion(null);
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setPosicion({
          latitud: p.coords.latitude,
          longitud: p.coords.longitude,
          precisionM: Math.round(p.coords.accuracy),
        }),
      () => setPosicion(null),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 10_000 },
    );
  }

  // Paso 1: tarjeta de inventario.
  async function aceptarTarjeta(texto: string) {
    setExito(null);
    const numero = leerTarjeta(texto);
    if (numero === null) {
      setError("Eso no es una tarjeta de inventario. Escaneá el QR de la tarjeta rosa.");
      setTextoTarjeta("");
      setTarjeta({ fase: "vacia" });
      campoTarjeta.current?.focus();
      return;
    }
    setError(null);
    setTextoTarjeta(String(numero));
    if (tarjetasUsadas.has(numero)) {
      setTarjeta({ fase: "ocupada", numero });
      return;
    }
    setTarjeta({ fase: "revisando", numero });
    const ocupada = conSenal ? await tarjetaOcupada(numero).catch(() => null) : null;
    if (ocupada) {
      setTarjeta({ fase: "ocupada", numero });
      return;
    }
    setTarjeta({ fase: "lista", numero, sinVerificar: ocupada === null });
    tomarPosicion();
  }

  // Paso 2: etiqueta de la pieza (recepción, WIP o PT).
  function aceptarEtiqueta(texto: string) {
    const limpio = texto.trim();
    if (!limpio) {
      campoArticulo.current?.focus();
      return;
    }
    if (leerTarjeta(limpio) !== null) {
      setError("Escaneaste una tarjeta de inventario. Acá va el QR de la etiqueta de la pieza.");
      setQr("");
      return;
    }
    const leida = leerEtiqueta(limpio, conjuntoMaestro);
    if (!leida) return;
    setError(null);
    setQr(limpio);
    setArticulo(leida.articulo);
    setLote(leida.lote);
    setVerSugerencias(false);
    setTimeout(() => campoCantidad.current?.focus(), 0);
  }

  function alLeerConCamara(texto: string) {
    const donde = camara;
    setCamara(null);
    if (donde === "tarjeta") aceptarTarjeta(texto);
    else aceptarEtiqueta(texto);
  }

  function cambiarCantidad(paso: number) {
    setCantidad((texto) => {
      const actual = Number(texto.replace(",", ".")) || 0;
      const nueva = Math.max(0, Math.round((actual + paso) * 1000) / 1000);
      return String(nueva).replace(".", ",");
    });
  }

  function limpiarFormulario() {
    setTextoTarjeta("");
    setTarjeta({ fase: "vacia" });
    setQr("");
    setArticulo("");
    setLote("");
    setCantidad("");
    setPosicion(null);
    setError(null);
    setVerSugerencias(false);
    setTimeout(() => campoTarjeta.current?.focus(), 0);
  }

  function alGuardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (tarjeta.fase !== "lista") {
      setError("Primero escaneá la tarjeta de inventario.");
      return;
    }
    const falta = !articulo.trim()
      ? "el artículo"
      : !cantidad.trim()
        ? "la cantidad"
        : !unidad
          ? "la unidad de medida"
          : !legajo.trim()
            ? "tu legajo"
            : null;
    if (falta) {
      setError(`Falta completar ${falta}.`);
      return;
    }
    if (!/^\d+([.,]\d{1,3})?$/.test(cantidad.trim())) {
      setError("La cantidad tiene que ser un número (ej. 150 o 12,5).");
      return;
    }

    guardarTexto(CLAVES.legajo, legajo.trim());
    guardarTexto(CLAVES.unidad, unidad);
    onGuardar({
      idLocal: crypto.randomUUID(),
      tarjeta: tarjeta.numero,
      qrEtiqueta: qr,
      articulo: articulo.trim().toUpperCase(),
      lote: lote.trim(),
      cantidad: cantidad.trim(),
      unidad,
      legajo: legajo.trim(),
      idDispositivo,
      contadoEn: new Date().toISOString(),
      latitud: posicion?.latitud ?? null,
      longitud: posicion?.longitud ?? null,
      precisionM: posicion?.precisionM ?? null,
    });
    setExito(
      conSenal
        ? `Tarjeta ${tarjeta.numero} guardada.`
        : `Tarjeta ${tarjeta.numero} guardada en la colectora. Se envía sola cuando vuelva la señal.`,
    );
    limpiarFormulario();
  }

  return (
    <form onSubmit={alGuardar} className="flex flex-col gap-5" noValidate>
      {exito && (
        <p role="status" className="rounded-xl bg-green-600 px-4 py-4 text-lg font-semibold text-white">
          ✓ {exito}
        </p>
      )}

      {/* 1. Tarjeta de inventario */}
      <section className="flex flex-col gap-2">
        <h2 className={estiloTitulo}>
          <Numero>1</Numero> Tarjeta de inventario
        </h2>
        <div className="flex gap-2">
          <input
            ref={campoTarjeta}
            value={textoTarjeta}
            onChange={(e) => {
              setTextoTarjeta(e.target.value);
              if (tarjeta.fase !== "vacia") setTarjeta({ fase: "vacia" });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                aceptarTarjeta(textoTarjeta);
              }
            }}
            onBlur={() => {
              if (textoTarjeta.trim() && tarjeta.fase === "vacia") aceptarTarjeta(textoTarjeta);
            }}
            placeholder="N° de tarjeta"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="next"
            className={`${estiloCampo} font-mono font-bold ${
              tarjeta.fase === "ocupada" ? "border-red-600 focus:border-red-600" : ""
            } ${tarjetaLista ? "border-green-600" : ""}`}
          />
          <BotonCamara onClick={() => setCamara("tarjeta")} />
        </div>
        {tarjeta.fase === "revisando" && <p className="text-zinc-500">Revisando la tarjeta…</p>}
        {tarjeta.fase === "ocupada" && (
          <p role="alert" className="rounded-xl bg-red-600 px-4 py-3 text-lg font-bold text-white">
            ✕ Tarjeta {tarjeta.numero} ya ingresada. Revisá el número o anulá la carga anterior en
            “Mis cargas”.
          </p>
        )}
        {tarjeta.fase === "lista" && tarjeta.sinVerificar && (
          <p className="text-amber-700 dark:text-amber-400">
            Sin señal: se verifica que la tarjeta no esté repetida cuando se envíe.
          </p>
        )}
      </section>

      <fieldset disabled={!tarjetaLista} className="flex flex-col gap-5 disabled:opacity-40">
        {/* 2. Etiqueta de la pieza */}
        <section className="flex flex-col gap-2">
          <h2 className={estiloTitulo}>
            <Numero>2</Numero> Etiqueta de la pieza (QR)
          </h2>
          <div className="flex gap-2">
            <input
              ref={campoQr}
              value={qr}
              onChange={(e) => setQr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  aceptarEtiqueta(qr);
                }
              }}
              placeholder="Escaneá la etiqueta"
              autoComplete="off"
              enterKeyHint="next"
              className={`${estiloCampo} font-mono text-base`}
            />
            <BotonCamara onClick={() => setCamara("etiqueta")} />
          </div>
          <p className="text-sm text-zinc-500">
            ¿No tiene QR o no se lee? Dejalo vacío y escribí el artículo abajo.
          </p>
        </section>

        {/* 3. Artículo y lote */}
        <section className="flex flex-col gap-2">
          <h2 className={estiloTitulo}>
            <Numero>3</Numero> Artículo y lote
          </h2>
          <div className="relative">
            <input
              ref={campoArticulo}
              value={articulo}
              onChange={(e) => {
                setArticulo(e.target.value.toUpperCase());
                setVerSugerencias(true);
              }}
              onFocus={() => setVerSugerencias(true)}
              onBlur={() => setTimeout(() => setVerSugerencias(false), 150)}
              placeholder="N° de pieza"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className={`${estiloCampo} font-mono text-lg`}
              aria-label="Artículo"
            />
            {sugerencias.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border-2 border-blue-600 bg-white shadow-lg dark:bg-zinc-900">
                {sugerencias.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setArticulo(s);
                        setVerSugerencias(false);
                        campoCantidad.current?.focus();
                      }}
                      className="block min-h-12 w-full border-b border-zinc-200 px-4 text-left font-mono text-lg last:border-0 active:bg-blue-100 dark:border-zinc-800 dark:active:bg-blue-950"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {articuloDesconocido && !verSugerencias && (
            <p className="text-amber-700 dark:text-amber-400">
              ⚠ Este artículo no está en el maestro. Revisalo; si es correcto, se guarda igual.
            </p>
          )}
          <input
            value={lote}
            onChange={(e) => setLote(e.target.value)}
            placeholder="Lote / OT / OF"
            autoComplete="off"
            spellCheck={false}
            className={`${estiloCampo} font-mono text-lg`}
            aria-label="Número de lote, OT u OF"
          />
        </section>

        {/* 4. Cantidad */}
        <section className="flex flex-col gap-2">
          <h2 className={estiloTitulo}>
            <Numero>4</Numero> Cantidad contada
          </h2>
          <div className="flex gap-2">
            <BotonPaso onClick={() => cambiarCantidad(-1)} texto="−" etiqueta="Restar 1" />
            <input
              ref={campoCantidad}
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder="0"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              className={`${estiloCampo} text-center text-3xl font-bold tabular-nums`}
              aria-label="Cantidad contada"
            />
            <BotonPaso onClick={() => cambiarCantidad(1)} texto="+" etiqueta="Sumar 1" />
          </div>
        </section>

        {/* 5. Unidad */}
        <section className="flex flex-col gap-2">
          <h2 className={estiloTitulo}>
            <Numero>5</Numero> Unidad de medida
          </h2>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Unidad de medida">
            {UNIDADES.map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unidad === u}
                onClick={() => setUnidad(u)}
                className={`min-h-16 rounded-xl border-2 text-2xl font-bold ${
                  unidad === u
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </section>

        {/* 6. Legajo */}
        <section className="flex flex-col gap-2">
          <h2 className={estiloTitulo}>
            <Numero>6</Numero> Tu legajo
          </h2>
          <input
            value={legajo}
            onChange={(e) => setLegajo(e.target.value.replace(/\D/g, ""))}
            placeholder="Ej: 900123"
            inputMode="numeric"
            autoComplete="off"
            className={`${estiloCampo} font-mono`}
            aria-label="Legajo"
          />
        </section>

        <p className="text-sm text-zinc-500">
          📍 {posicion ? `Ubicación tomada (±${posicion.precisionM} m)` : "Ubicación: se toma sola si el GPS está activado"}
        </p>
      </fieldset>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-4 py-3 text-lg font-semibold text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            limpiarFormulario();
            setExito(null);
          }}
          className="min-h-16 rounded-xl border-2 border-zinc-300 text-lg font-semibold dark:border-zinc-700"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!tarjetaLista}
          className="col-span-2 min-h-16 rounded-xl bg-blue-600 text-xl font-bold text-white disabled:opacity-40"
        >
          Guardar
        </button>
      </div>

      {camara && <LectorCamara onLeido={alLeerConCamara} onCerrar={() => setCamara(null)} />}
    </form>
  );
}

function Numero({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex size-7 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
      {children}
    </span>
  );
}

function BotonCamara({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Escanear con la cámara"
      className="min-h-14 min-w-14 rounded-xl border-2 border-zinc-300 text-2xl dark:border-zinc-700"
    >
      📷
    </button>
  );
}

function BotonPaso({ onClick, texto, etiqueta }: { onClick: () => void; texto: string; etiqueta: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className="min-h-14 min-w-16 rounded-xl border-2 border-zinc-300 text-3xl font-bold dark:border-zinc-700"
    >
      {texto}
    </button>
  );
}
