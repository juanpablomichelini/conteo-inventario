// Tipos y validación del stock del sistema que se carga desde Excel.
// No depende de React ni de la librería de Excel: recibe las filas ya leídas.

/** Lote que se usa cuando el artículo no maneja lotes. */
export const SIN_LOTE = "*";

/** Una fila de stock: un artículo en un lote. */
export type FilaStock = {
  articulo: string;
  lote: string;
  descripcion: string;
  unidad: string;
  ubicacion: string;
  stockSistema: number;
};

export type ErrorDeFila = {
  fila: number; // número de fila tal como se ve en Excel
  mensaje: string;
};

export type ResultadoValidacion = {
  filas: FilaStock[];
  errores: ErrorDeFila[];
  columnasFaltantes: string[];
  /** Filas sin cantidad, que se tomaron como 0. */
  sinCantidad: number;
  /** Artículo + lote repetidos, que se sumaron en una sola fila. */
  repetidosSumados: number;
};

type Campo = keyof FilaStock;

// Nombres de columna aceptados para cada campo (ya normalizados: sin tildes ni
// símbolos). Incluye los del export de IFS: "Artículo", "Nº Lote", "Ctd Física".
const COLUMNAS: Record<Campo, { nombre: string; variantes: string[]; obligatoria: boolean }> = {
  articulo: {
    nombre: "Artículo",
    variantes: ["articulo", "codigo", "cod", "codigo de articulo", "item"],
    obligatoria: true,
  },
  lote: {
    nombre: "Lote",
    variantes: ["lote", "n lote", "nro lote", "numero de lote", "no lote", "nlote"],
    obligatoria: false,
  },
  stockSistema: {
    nombre: "Cantidad (Ctd Física o Stock sistema)",
    variantes: [
      "ctd fisica",
      "cantidad fisica",
      "stock sistema",
      "stock del sistema",
      "stock",
      "cantidad",
      "ctd",
    ],
    obligatoria: true,
  },
  descripcion: {
    nombre: "Descripción",
    variantes: ["descripcion", "detalle", "descripcion de articulo"],
    obligatoria: false,
  },
  unidad: {
    nombre: "Unidad",
    variantes: ["unidad", "unidad de medida", "um", "u m"],
    obligatoria: false,
  },
  ubicacion: {
    nombre: "Ubicación",
    variantes: ["ubicacion", "deposito", "almacen"],
    obligatoria: false,
  },
};

/** Minúsculas, sin tildes, sin símbolos (º, °, ., _) y sin espacios de más. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function texto(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  return String(valor).trim();
}

/** Convierte "1.975,5", "1975,5" o 1975.5 en el número 1975.5. */
export function aNumero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  let t = texto(valor).replace(/\s/g, "");
  if (t === "") return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Clave única de una fila de stock. */
export function claveStock(articulo: string, lote: string) {
  return `${articulo}\u0000${lote}`;
}

const LARGO_MAXIMO = 120;

/**
 * Valida las filas leídas de la hoja de Excel.
 * Cada fila es un objeto { "Nombre de columna": valor }.
 */
export function validarFilas(filasExcel: Record<string, unknown>[]): ResultadoValidacion {
  // 1. Encontrar qué columna del Excel corresponde a cada campo.
  const encabezados = new Set<string>();
  for (const fila of filasExcel) Object.keys(fila).forEach((k) => encabezados.add(k));

  const columnaDe = {} as Record<Campo, string | undefined>;
  for (const campo of Object.keys(COLUMNAS) as Campo[]) {
    columnaDe[campo] = [...encabezados].find((e) =>
      COLUMNAS[campo].variantes.includes(normalizar(e)),
    );
  }

  const columnasFaltantes = (Object.keys(COLUMNAS) as Campo[])
    .filter((campo) => COLUMNAS[campo].obligatoria && !columnaDe[campo])
    .map((campo) => COLUMNAS[campo].nombre);

  const vacio: ResultadoValidacion = {
    filas: [],
    errores: [],
    columnasFaltantes,
    sinCantidad: 0,
    repetidosSumados: 0,
  };
  if (columnasFaltantes.length > 0) return vacio;

  // 2. Revisar fila por fila.
  const porClave = new Map<string, FilaStock>();
  const errores: ErrorDeFila[] = [];
  let sinCantidad = 0;
  let repetidosSumados = 0;

  filasExcel.forEach((fila, indice) => {
    const numeroFila = indice + 2; // la fila 1 del Excel son los encabezados
    const valor = (campo: Campo) => {
      const columna = columnaDe[campo];
      return columna ? fila[columna] : "";
    };

    const articulo = texto(valor("articulo"));
    const lote = texto(valor("lote")) || SIN_LOTE;
    const descripcion = texto(valor("descripcion"));
    const unidad = texto(valor("unidad"));
    const ubicacion = texto(valor("ubicacion"));
    const stockTexto = texto(valor("stockSistema"));

    // Fila sin artículo ni cantidad: se ignora.
    if (!articulo && !stockTexto) return;

    const problemas: string[] = [];
    if (!articulo) problemas.push("falta el artículo");
    if ([articulo, lote, descripcion, unidad, ubicacion].some((t) => t.length > LARGO_MAXIMO)) {
      problemas.push(`algún dato supera los ${LARGO_MAXIMO} caracteres`);
    }

    let stockSistema = aNumero(valor("stockSistema"));
    if (stockTexto === "") {
      stockSistema = 0;
      sinCantidad++;
    } else if (stockSistema === null) {
      problemas.push(`cantidad "${stockTexto}" no es un número`);
    } else if (stockSistema < 0) {
      problemas.push("la cantidad no puede ser negativa");
    }

    if (problemas.length > 0) {
      errores.push({ fila: numeroFila, mensaje: problemas.join("; ") });
      return;
    }

    // El mismo artículo y lote en varias filas (por ejemplo, en dos depósitos): se suman.
    const clave = claveStock(articulo, lote);
    const anterior = porClave.get(clave);
    if (anterior) {
      anterior.stockSistema = Math.round((anterior.stockSistema + stockSistema!) * 1000) / 1000;
      anterior.descripcion ||= descripcion;
      anterior.unidad ||= unidad;
      anterior.ubicacion ||= ubicacion;
      repetidosSumados++;
      return;
    }
    porClave.set(clave, {
      articulo,
      lote,
      descripcion,
      unidad,
      ubicacion,
      stockSistema: stockSistema!,
    });
  });

  return {
    filas: [...porClave.values()],
    errores,
    columnasFaltantes: [],
    sinCantidad,
    repetidosSumados,
  };
}
