// Tipos y validación de los ítems que se cargan desde Excel.
// No depende de React ni de la librería de Excel: recibe las filas ya leídas.

export type TipoItem = "materia_prima" | "en_proceso" | "producto_terminado";

export const NOMBRE_TIPO: Record<TipoItem, string> = {
  materia_prima: "Materia prima",
  en_proceso: "En proceso",
  producto_terminado: "Producto terminado",
};

export type Item = {
  codigo: string;
  descripcion: string;
  tipo: TipoItem;
  unidad: string;
  ubicacion: string;
  stockSistema: number;
};

export type ErrorDeFila = {
  fila: number; // número de fila tal como se ve en Excel
  mensaje: string;
};

export type ResultadoValidacion = {
  items: Item[];
  errores: ErrorDeFila[];
  columnasFaltantes: string[];
};

type Campo = keyof Item;

// Nombres de columna aceptados para cada campo (ya normalizados).
const COLUMNAS: Record<Campo, { nombre: string; variantes: string[] }> = {
  codigo: { nombre: "Código", variantes: ["codigo", "cod", "codigo de item"] },
  descripcion: { nombre: "Descripción", variantes: ["descripcion", "detalle"] },
  tipo: { nombre: "Tipo", variantes: ["tipo", "tipo de item"] },
  unidad: {
    nombre: "Unidad",
    variantes: ["unidad", "unidad de medida", "um", "u.m."],
  },
  ubicacion: { nombre: "Ubicación", variantes: ["ubicacion", "deposito"] },
  stockSistema: {
    nombre: "Stock sistema",
    variantes: ["stock sistema", "stock del sistema", "stock", "cantidad sistema"],
  },
};

const VARIANTES_TIPO: Record<string, TipoItem> = {
  "materia prima": "materia_prima",
  mp: "materia_prima",
  "en proceso": "en_proceso",
  ep: "en_proceso",
  "producto terminado": "producto_terminado",
  pt: "producto_terminado",
};

/** Pasa a minúsculas, saca tildes y espacios de más. */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function texto(valor: unknown): string {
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

/**
 * Valida las filas leídas de la hoja de Excel.
 * Cada fila es un objeto { "Nombre de columna": valor }.
 */
export function validarFilas(
  filas: Record<string, unknown>[],
): ResultadoValidacion {
  // 1. Encontrar qué columna del Excel corresponde a cada campo.
  const encabezados = new Set<string>();
  for (const fila of filas) Object.keys(fila).forEach((k) => encabezados.add(k));

  const columnaDe = {} as Record<Campo, string | undefined>;
  for (const campo of Object.keys(COLUMNAS) as Campo[]) {
    columnaDe[campo] = [...encabezados].find((e) =>
      COLUMNAS[campo].variantes.includes(normalizar(e)),
    );
  }

  const columnasFaltantes = (Object.keys(COLUMNAS) as Campo[])
    .filter((campo) => !columnaDe[campo])
    .map((campo) => COLUMNAS[campo].nombre);

  if (columnasFaltantes.length > 0) {
    return { items: [], errores: [], columnasFaltantes };
  }

  // 2. Revisar fila por fila.
  const items: Item[] = [];
  const errores: ErrorDeFila[] = [];
  const filaDeCodigo = new Map<string, number>();

  filas.forEach((fila, indice) => {
    const numeroFila = indice + 2; // la fila 1 del Excel son los encabezados
    const valor = (campo: Campo) => fila[columnaDe[campo]!];

    const codigo = texto(valor("codigo"));
    const descripcion = texto(valor("descripcion"));
    const tipoTexto = texto(valor("tipo"));
    const unidad = texto(valor("unidad"));
    const ubicacion = texto(valor("ubicacion"));
    const stockValor = valor("stockSistema");

    // Fila totalmente vacía: se ignora.
    if (
      [codigo, descripcion, tipoTexto, unidad, ubicacion, texto(stockValor)].every(
        (v) => v === "",
      )
    ) {
      return;
    }

    const problemas: string[] = [];
    if (!codigo) problemas.push("falta el código");
    if (!descripcion) problemas.push("falta la descripción");
    if (!unidad) problemas.push("falta la unidad");
    if (!ubicacion) problemas.push("falta la ubicación");

    const tipo = VARIANTES_TIPO[normalizar(tipoTexto)];
    if (!tipoTexto) problemas.push("falta el tipo");
    else if (!tipo)
      problemas.push(
        `tipo "${tipoTexto}" no válido (usar Materia prima, En proceso o Producto terminado)`,
      );

    const stockSistema = aNumero(stockValor);
    if (texto(stockValor) === "") problemas.push("falta el stock");
    else if (stockSistema === null)
      problemas.push(`stock "${texto(stockValor)}" no es un número`);
    else if (stockSistema < 0) problemas.push("el stock no puede ser negativo");

    if (codigo) {
      const filaAnterior = filaDeCodigo.get(codigo);
      if (filaAnterior) {
        problemas.push(`código repetido (ya está en la fila ${filaAnterior})`);
      } else {
        filaDeCodigo.set(codigo, numeroFila);
      }
    }

    if (problemas.length > 0) {
      errores.push({ fila: numeroFila, mensaje: problemas.join("; ") });
      return;
    }

    items.push({
      codigo,
      descripcion,
      tipo: tipo!,
      unidad,
      ubicacion,
      stockSistema: stockSistema!,
    });
  });

  return { items, errores, columnasFaltantes: [] };
}
