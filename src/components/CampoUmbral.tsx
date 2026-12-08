"use client";

import { UMBRAL_POR_DEFECTO } from "@/lib/diferencias";

/** Campo para elegir el % a partir del cual se marca para reconteo. */
export default function CampoUmbral({
  texto,
  valido,
  onCambiar,
}: {
  texto: string;
  valido: boolean;
  onCambiar: (valor: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
        Marcar para reconteo si la diferencia supera
      </span>
      <div className="flex items-center gap-2">
        <input
          value={texto}
          onChange={(e) => onCambiar(e.target.value)}
          inputMode="decimal"
          className={`min-h-12 w-28 rounded-xl border bg-white px-4 text-xl tabular-nums dark:bg-zinc-900 ${
            valido ? "border-zinc-300 dark:border-zinc-700" : "border-red-500"
          }`}
        />
        <span className="text-xl">%</span>
      </div>
      {!valido && (
        <span className="text-sm text-red-700 dark:text-red-300">
          Valor no válido: se usa {UMBRAL_POR_DEFECTO}%.
        </span>
      )}
    </label>
  );
}
