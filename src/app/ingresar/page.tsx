"use client";

import { useActionState, useEffect, useState } from "react";
import { ingresar, type EstadoIngreso } from "./acciones";

const estadoInicial: EstadoIngreso = { error: null };

export default function Ingresar() {
  const [estado, accion, enviando] = useActionState(ingresar, estadoInicial);
  const [volver, setVolver] = useState("/conteo");

  useEffect(() => {
    const pedido = new URLSearchParams(window.location.search).get("volver");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de la dirección
    if (pedido) setVolver(pedido);
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10 font-sans">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Inventario General</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          Ingresá la clave de acceso. Se pide una sola vez en cada colectora.
        </p>
      </header>
      <form action={accion} className="flex flex-col gap-4">
        <input type="hidden" name="volver" value={volver} />
        <input
          name="clave"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-label="Clave de acceso"
          placeholder="Clave"
          className="min-h-16 rounded-xl border-2 border-zinc-300 bg-white px-4 text-2xl dark:border-zinc-700 dark:bg-zinc-900"
        />
        {estado.error && (
          <p role="alert" className="rounded-xl bg-red-100 px-4 py-3 text-lg font-semibold text-red-800 dark:bg-red-950 dark:text-red-200">
            {estado.error}
          </p>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="min-h-16 rounded-xl bg-blue-600 text-xl font-bold text-white disabled:opacity-50"
        >
          {enviando ? "Verificando…" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
