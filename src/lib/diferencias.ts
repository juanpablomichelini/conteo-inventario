// Cálculo de diferencias entre el stock del sistema y lo contado.
// No depende de React ni de la base de datos.

import type { TipoItem } from "./items";

export const UMBRAL_POR_DEFECTO = 5; // %

/** Un ítem con la suma de todos sus conteos. */
export type FilaResultado = {
  codigo: string;
  descripcion: string;
  tipo: TipoItem;
  unidad: string;
  ubicacion: string;
  stockSistema: number;
  /** null = todavía no se contó. */
  contado: number | null;
  cantidadConteos: number;
};

export type EstadoItem = "sin_contar" | "ok" | "reconteo";

export type FilaConDiferencia = FilaResultado & {
  diferencia: number | null;
  /** null si no se contó o si no se puede calcular (stock del sistema 0). */
  diferenciaPorcentaje: number | null;
  estado: EstadoItem;
};

function redondear(valor: number, decimales: number) {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

export function calcularDiferencia(
  fila: FilaResultado,
  umbral: number,
): FilaConDiferencia {
  if (fila.contado === null) {
    return { ...fila, diferencia: null, diferenciaPorcentaje: null, estado: "sin_contar" };
  }

  const diferencia = redondear(fila.contado - fila.stockSistema, 3);

  if (fila.stockSistema === 0) {
    // No se puede calcular el %: si apareció algo donde el sistema dice 0, recontar.
    return {
      ...fila,
      diferencia,
      diferenciaPorcentaje: null,
      estado: diferencia === 0 ? "ok" : "reconteo",
    };
  }

  const diferenciaPorcentaje = redondear((diferencia / fila.stockSistema) * 100, 2);
  return {
    ...fila,
    diferencia,
    diferenciaPorcentaje,
    estado: Math.abs(diferenciaPorcentaje) > umbral ? "reconteo" : "ok",
  };
}

export type Resumen = {
  total: number;
  contados: number;
  sinContar: number;
  reconteo: number;
};

export function resumir(filas: FilaConDiferencia[]): Resumen {
  return {
    total: filas.length,
    contados: filas.filter((f) => f.estado !== "sin_contar").length,
    sinContar: filas.filter((f) => f.estado === "sin_contar").length,
    reconteo: filas.filter((f) => f.estado === "reconteo").length,
  };
}

export const NOMBRE_ESTADO: Record<EstadoItem, string> = {
  sin_contar: "Sin contar",
  ok: "OK",
  reconteo: "Recontar",
};
