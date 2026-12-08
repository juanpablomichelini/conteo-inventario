"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import LectorCamara from "@/components/LectorCamara";
import { NOMBRE_TIPO } from "@/lib/items";
import {
  buscarItem,
  registrarConteo,
  type ItemParaContar,
} from "./acciones";

const CLAVE_NOMBRE = "conteo-inventario:nombre";
const MAXIMO_ULTIMOS = 8;

const formatoNumero = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 3,
});

type ConteoReciente = {
  clave: number;
  codigo: string;
  descripcion: string;
  cantidad: string;
  unidad: string;
  ubicacion: string;
  hora: string;
};

const estiloCampo =
  "min-h-14 w-full rounded-xl border border-zinc-300 bg-white px-4 text-xl dark:border-zinc-700 dark:bg-zinc-900";
const estiloBoton =
  "min-h-14 rounded-xl px-6 text-lg font-semibold text-white disabled:opacity-50";

export default function Conteo() {
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [item, setItem] = useState<ItemParaContar | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ultimos, setUltimos] = useState<ConteoReciente[]>([]);
  const [camaraAbierta, setCamaraAbierta] = useState(false);

  const campoCodigo = useRef<HTMLInputElement>(null);
  const campoCantidad = useRef<HTMLInputElement>(null);

  // Recordar el nombre de quien cuenta, solo en este dispositivo.
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE_NOMBRE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única al abrir
      if (guardado) setNombre(guardado);
    } catch {
      // Sin acceso al almacenamiento: no pasa nada, se escribe a mano.
    }
  }, []);

  function alCambiarNombre(valor: string) {
    setNombre(valor);
    try {
      localStorage.setItem(CLAVE_NOMBRE, valor);
    } catch {
      // Ignorar.
    }
  }

  function alBuscar(evento: React.FormEvent) {
    evento.preventDefault();
    buscar(codigo);
  }

  function alLeerConCamara(codigoLeido: string) {
    setCamaraAbierta(false);
    setCodigo(codigoLeido);
    buscar(codigoLeido);
  }

  async function buscar(codigoABuscar: string) {
    if (ocupado || !codigoABuscar.trim()) return;
    setError(null);
    setAviso(null);
    setItem(null);
    setOcupado(true);

    const respuesta = await buscarItem(codigoABuscar).catch(() => null);
    setOcupado(false);

    if (!respuesta) {
      setError("Se cortó la conexión. Probá de nuevo.");
      return;
    }
    if (!respuesta.ok) {
      setError(respuesta.error);
      campoCodigo.current?.select();
      return;
    }

    setItem(respuesta.item);
    setCantidad("");
    setUbicacion(respuesta.item.ubicacion);
  }

  // Cuando aparece la ficha de un ítem, el cursor pasa a la cantidad.
  useEffect(() => {
    if (item) campoCantidad.current?.focus();
  }, [item]);

  async function alGuardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!item || ocupado) return;
    setError(null);
    setOcupado(true);

    const respuesta = await registrarConteo({
      itemId: item.id,
      cantidad,
      ubicacion,
      contadoPor: nombre,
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

    setAviso(
      `Guardado: ${cantidad} ${item.unidad} de ${item.codigo}. Total contado: ${formatoNumero.format(respuesta.totalContado)} ${item.unidad}.`,
    );
    setUltimos((anteriores) =>
      [
        {
          clave: Date.now(),
          codigo: item.codigo,
          descripcion: item.descripcion,
          cantidad,
          unidad: item.unidad,
          ubicacion,
          hora: new Date().toLocaleTimeString("es-AR", {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          }),
        },
        ...anteriores,
      ].slice(0, MAXIMO_ULTIMOS),
    );

    // Listo para el próximo ítem.
    setItem(null);
    setCodigo("");
    setCantidad("");
    campoCodigo.current?.focus();
  }

  function alCancelar() {
    setItem(null);
    setError(null);
    campoCodigo.current?.focus();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6 font-sans">
      <header className="flex flex-col gap-1">
        <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
          ← Inicio
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Conteo</h1>
      </header>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
          ¿Quién cuenta?
        </span>
        <input
          value={nombre}
          onChange={(e) => alCambiarNombre(e.target.value)}
          placeholder="Tu nombre"
          autoComplete="name"
          maxLength={60}
          className={`${estiloCampo} ${nombre.trim() ? "" : "border-amber-500"}`}
        />
      </label>

      <form onSubmit={alBuscar} className="flex flex-col gap-2">
        <label htmlFor="codigo" className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
          Código del ítem
        </label>
        <div className="flex gap-2">
          <input
            id="codigo"
            ref={campoCodigo}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="Ej: MP-0001"
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={100}
            className={`${estiloCampo} font-mono uppercase`}
          />
          <button
            type="submit"
            disabled={ocupado || !codigo.trim()}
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
        <LectorCamara
          onLeido={alLeerConCamara}
          onCerrar={() => setCamaraAbierta(false)}
        />
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-lg text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {aviso && !item && (
        <div
          role="status"
          className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-lg text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200"
        >
          {aviso}
        </div>
      )}

      {item && (
        <form
          onSubmit={alGuardar}
          className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-col gap-1">
            <span className="font-mono text-sm text-zinc-500">{item.codigo}</span>
            <span className="text-xl font-semibold">{item.descripcion}</span>
            <span className="text-zinc-600 dark:text-zinc-400">
              {NOMBRE_TIPO[item.tipo]} · Ubicación: {item.ubicacion}
            </span>
            <span className="text-zinc-600 dark:text-zinc-400">
              Ya contado:{" "}
              <strong>
                {formatoNumero.format(item.totalContado)} {item.unidad}
              </strong>
              {item.cantidadConteos > 0 &&
                ` (${item.cantidadConteos} ${item.cantidadConteos === 1 ? "conteo" : "conteos"})`}
            </span>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Cantidad contada ({item.unidad})
            </span>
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
            <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Ubicación donde se contó
            </span>
            <input
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              autoComplete="off"
              maxLength={100}
              className={estiloCampo}
            />
          </label>

          <button
            type="submit"
            disabled={ocupado || !cantidad.trim()}
            className={`${estiloBoton} min-h-16 bg-green-600 text-xl hover:bg-green-700`}
          >
            {ocupado ? "Guardando…" : "Guardar conteo"}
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
          <h2 className="text-lg font-semibold">Tus últimos conteos</h2>
          <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {ultimos.map((c) => (
              <li key={c.clave} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-col">
                  <span className="font-mono text-sm">{c.codigo}</span>
                  <span className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                    {c.descripcion} · {c.ubicacion}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <span className="font-semibold tabular-nums">
                    {c.cantidad} {c.unidad}
                  </span>
                  <span className="text-xs text-zinc-500">{c.hora}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
