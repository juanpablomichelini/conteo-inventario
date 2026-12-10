"use client";

import Link from "next/link";
import { useState } from "react";
import CampoUmbral from "@/components/CampoUmbral";
import { calcularDiferencia, resumir, type FilaResultado } from "@/lib/diferencias";
import { descargarExcel } from "@/lib/exportarExcel";
import type { ConteoDetalle } from "@/lib/resultados";
import { useUmbral } from "@/lib/useUmbral";

export default function PanelExportar({
  filas,
  conteos,
}: {
  filas: FilaResultado[];
  conteos: ConteoDetalle[];
}) {
  const umbral = useUmbral();
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculadas = filas.map((f) => calcularDiferencia(f, umbral.umbral));
  const resumen = resumir(calculadas);

  async function alDescargar() {
    setError(null);
    setGenerando(true);
    try {
      await descargarExcel(calculadas, conteos, umbral.umbral);
    } catch (e) {
      console.error(e);
      setError("No se pudo generar el Excel. Probá de nuevo.");
    } finally {
      setGenerando(false);
    }
  }

  if (filas.length === 0) {
    return (
      <p>
        Todavía no hay stock cargado ni conteos.{" "}
        <Link href="/carga" className="underline">
          Cargá el stock desde un Excel
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <CampoUmbral texto={umbral.texto} valido={umbral.valido} onCambiar={umbral.cambiar} />

      <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        <Renglon texto="Artículo + lote" valor={resumen.total} />
        <Renglon texto="Contados" valor={resumen.contados} />
        <Renglon texto="Sin contar" valor={resumen.sinContar} />
        <Renglon texto="Para reconteo" valor={resumen.reconteo} />
        <Renglon texto="No están en el sistema" valor={resumen.fueraSistema} />
        <Renglon texto="Conteos registrados (con anulados)" valor={conteos.length} />
      </ul>

      <button
        type="button"
        onClick={alDescargar}
        disabled={generando}
        className="min-h-16 rounded-2xl bg-green-600 px-6 text-xl font-semibold text-white hover:bg-green-700 disabled:opacity-50"
      >
        {generando ? "Generando…" : "Descargar Excel"}
      </button>

      {error && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      <Link href="/diferencias" className="text-center text-zinc-600 underline dark:text-zinc-400">
        Ver la tabla de diferencias
      </Link>
    </div>
  );
}

function Renglon({ texto, valor }: { texto: string; valor: number }) {
  return (
    <li className="flex justify-between px-4 py-3">
      <span>{texto}</span>
      <strong className="tabular-nums">{valor.toLocaleString("es-AR")}</strong>
    </li>
  );
}
