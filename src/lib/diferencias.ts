// Cálculo de diferencias entre el stock del sistema y lo contado.
// No depende de React ni de la base de datos.

export const UMBRAL_POR_DEFECTO = 5; // %

export type Posicion = { latitud: number; longitud: number; precisionM: number | null };

/** Un artículo + lote con la suma de sus conteos activos. */
export type FilaResultado = {
  articulo: string;
  lote: string;
  descripcion: string;
  unidad: string;
  ubicacion: string;
  /** null = el artículo/lote se contó pero no está en el stock del sistema. */
  stockSistema: number | null;
  /** null = todavía no se contó. */
  contado: number | null;
  cantidadConteos: number;
  /** Números de tarjeta de los conteos activos (para ir a recontar). */
  tarjetas: number[];
  /** Dónde se escaneó por última vez (si el dispositivo dio la ubicación). */
  posicion: Posicion | null;
};

export type EstadoItem = "sin_contar" | "ok" | "reconteo" | "fuera_sistema";

export type FilaConDiferencia = FilaResultado & {
  diferencia: number | null;
  /** null si no se contó o si no se puede calcular (stock del sistema 0 o inexistente). */
  diferenciaPorcentaje: number | null;
  estado: EstadoItem;
};

function redondear(valor: number, decimales: number) {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

export function calcularDiferencia(fila: FilaResultado, umbral: number): FilaConDiferencia {
  if (fila.stockSistema === null) {
    return {
      ...fila,
      diferencia: fila.contado,
      diferenciaPorcentaje: null,
      estado: "fuera_sistema",
    };
  }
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
  fueraSistema: number;
};

export function resumir(filas: FilaConDiferencia[]): Resumen {
  const cuantos = (estado: EstadoItem) => filas.filter((f) => f.estado === estado).length;
  return {
    total: filas.length,
    contados: filas.filter((f) => f.contado !== null).length,
    sinContar: cuantos("sin_contar"),
    reconteo: cuantos("reconteo"),
    fueraSistema: cuantos("fuera_sistema"),
  };
}

export const NOMBRE_ESTADO: Record<EstadoItem, string> = {
  sin_contar: "Sin contar",
  ok: "OK",
  reconteo: "Recontar",
  fuera_sistema: "No está en el sistema",
};

/** Link para abrir un punto en Google Maps. */
export function linkMapa(p: Posicion) {
  return `https://www.google.com/maps?q=${p.latitud},${p.longitud}`;
}
