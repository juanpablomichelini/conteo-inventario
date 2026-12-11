"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { guardarCarga, maestroDeArticulos, misCargas, type Carga, type DatosCarga } from "./acciones";
import {
  guardarMaestro,
  guardarPendientes,
  idDelDispositivo,
  leerMaestro,
  leerPendientes,
  type Pendiente,
} from "./memoria";
import MisCargas from "./MisCargas";
import NuevaCarga from "./NuevaCarga";
import Resumen from "./Resumen";

type Pestana = "nueva" | "mis-cargas" | "resumen";

const CADA_CUANTO_REINTENTAR_MS = 20_000;

export default function AppColectora() {
  const [pestana, setPestana] = useState<Pestana>("nueva");
  const [idDispositivo, setIdDispositivo] = useState("");
  const [maestro, setMaestro] = useState<string[]>([]);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [cargas, setCargas] = useState<Carga[]>([]);
  const [conSenal, setConSenal] = useState(true);
  const enviando = useRef(false);

  const conjuntoMaestro = useMemo(() => new Set(maestro), [maestro]);

  const actualizarPendientes = useCallback((lista: Pendiente[]) => {
    guardarPendientes(lista);
    setPendientes(lista);
  }, []);

  /** Trae de la base las cargas de esta colectora. */
  const refrescarCargas = useCallback(async (id: string) => {
    const lista = await misCargas(id).catch(() => null);
    if (lista) setCargas(lista);
    return lista !== null;
  }, []);

  /** Manda a la base las cargas guardadas en la colectora, de a una y en orden. */
  const enviarPendientes = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    try {
      let huboSenal = true;
      for (const item of leerPendientes()) {
        if (item.error) continue;
        const r = await guardarCarga(item.datos).catch(() => null);
        if (!r || (!r.ok && !r.definitivo)) {
          huboSenal = false;
          break;
        }
        const actual = leerPendientes();
        actualizarPendientes(
          r.ok
            ? actual.filter((p) => p.datos.idLocal !== item.datos.idLocal)
            : actual.map((p) =>
                p.datos.idLocal === item.datos.idLocal ? { ...p, error: r.error } : p,
              ),
        );
      }
      const id = idDelDispositivo();
      if (huboSenal) huboSenal = await refrescarCargas(id);
      setConSenal(huboSenal && navigator.onLine);
    } finally {
      enviando.current = false;
    }
  }, [actualizarPendientes, refrescarCargas]);

  // Al abrir: datos de la colectora, maestro de artículos y envío de lo pendiente.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única de la memoria al abrir */
    setIdDispositivo(idDelDispositivo());
    setMaestro(leerMaestro());
    setPendientes(leerPendientes());
    setConSenal(navigator.onLine);
    /* eslint-enable react-hooks/set-state-in-effect */

    maestroDeArticulos()
      .then((lista) => {
        if (lista && lista.length > 0) {
          const enMayusculas = lista.map((a) => a.toUpperCase());
          guardarMaestro(enMayusculas);
          setMaestro(enMayusculas);
        }
      })
      .catch(() => {});
    enviarPendientes();

    // Para que la pantalla abra aunque se recargue sin señal (solo en la versión publicada).
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const alVolverLaSenal = () => {
      setConSenal(true);
      enviarPendientes();
    };
    const alPerderLaSenal = () => setConSenal(false);
    window.addEventListener("online", alVolverLaSenal);
    window.addEventListener("offline", alPerderLaSenal);
    const reintento = setInterval(() => {
      if (leerPendientes().some((p) => !p.error)) enviarPendientes();
    }, CADA_CUANTO_REINTENTAR_MS);
    return () => {
      window.removeEventListener("online", alVolverLaSenal);
      window.removeEventListener("offline", alPerderLaSenal);
      clearInterval(reintento);
    };
  }, [enviarPendientes]);

  /** La nueva carga se guarda primero en la colectora y después se envía. */
  function alGuardar(datos: DatosCarga) {
    actualizarPendientes([...leerPendientes(), { datos }]);
    enviarPendientes();
  }

  function descartarPendiente(idLocal: string) {
    actualizarPendientes(leerPendientes().filter((p) => p.datos.idLocal !== idLocal));
  }

  const tarjetasUsadas = useMemo(() => {
    const usadas = new Set<number>();
    for (const c of cargas) if (c.estado === "activo") usadas.add(c.tarjeta);
    for (const p of pendientes) if (!p.error) usadas.add(p.datos.tarjeta);
    return usadas;
  }, [cargas, pendientes]);

  const porEnviar = pendientes.filter((p) => !p.error).length;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-zinc-50 font-sans dark:bg-zinc-950">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <Link href="/" className="text-lg font-bold" aria-label="Volver al inicio">
          Inventario General
        </Link>
        <EstadoSenal conSenal={conSenal} porEnviar={porEnviar} />
      </header>

      <main className="flex flex-1 flex-col px-4 pt-4 pb-28">
        {pestana === "nueva" && (
          <NuevaCarga
            idDispositivo={idDispositivo}
            maestro={maestro}
            conjuntoMaestro={conjuntoMaestro}
            tarjetasUsadas={tarjetasUsadas}
            conSenal={conSenal}
            onGuardar={alGuardar}
          />
        )}
        {pestana === "mis-cargas" && (
          <MisCargas
            cargas={cargas}
            pendientes={pendientes}
            onAnulada={() => refrescarCargas(idDispositivo)}
            onDescartar={descartarPendiente}
          />
        )}
        {pestana === "resumen" && (
          <Resumen cargas={cargas} pendientes={pendientes} articulosEnMaestro={maestro.length} />
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto grid max-w-md grid-cols-3 border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <BotonPestana activa={pestana === "nueva"} onClick={() => setPestana("nueva")} icono="＋">
          Nueva carga
        </BotonPestana>
        <BotonPestana
          activa={pestana === "mis-cargas"}
          onClick={() => setPestana("mis-cargas")}
          icono="☰"
          globo={pendientes.length || undefined}
        >
          Mis cargas
        </BotonPestana>
        <BotonPestana activa={pestana === "resumen"} onClick={() => setPestana("resumen")} icono="▦">
          Resumen
        </BotonPestana>
      </nav>
    </div>
  );
}

function EstadoSenal({ conSenal, porEnviar }: { conSenal: boolean; porEnviar: number }) {
  if (conSenal && porEnviar === 0) {
    return (
      <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800 dark:bg-green-950 dark:text-green-300">
        ● Conectado
      </span>
    );
  }
  return (
    <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      {conSenal ? "Enviando…" : "● Sin señal"}
      {porEnviar > 0 && ` · ${porEnviar} por enviar`}
    </span>
  );
}

function BotonPestana({
  activa,
  onClick,
  icono,
  globo,
  children,
}: {
  activa: boolean;
  onClick: () => void;
  icono: string;
  globo?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activa ? "page" : undefined}
      className={`relative flex min-h-18 flex-col items-center justify-center gap-0.5 text-sm font-semibold ${
        activa
          ? "bg-blue-600 text-white"
          : "text-zinc-600 active:bg-zinc-100 dark:text-zinc-300 dark:active:bg-zinc-800"
      }`}
    >
      <span className="text-2xl leading-none" aria-hidden>
        {icono}
      </span>
      {children}
      {globo !== undefined && (
        <span className="absolute top-2 right-6 min-w-6 rounded-full bg-amber-500 px-1.5 text-xs leading-6 text-white">
          {globo}
        </span>
      )}
    </button>
  );
}
