// Lectura de stock y conteos para las pantallas de diferencias y exportar.
import "server-only";
import type { FilaResultado, Posicion } from "./diferencias";
import { claveStock } from "./stock";
import { crearClienteSupabase } from "./supabase-servidor";

const FILAS_POR_PAGINA = 1000; // máximo que entrega Supabase por consulta

/** Lee una tabla completa de a páginas, para no quedarse en las primeras 1000 filas. */
async function leerTodo<T>(tabla: string, columnas: string, ordenarPor: string): Promise<T[]> {
  const supabase = await crearClienteSupabase();
  const todas: T[] = [];
  for (let desde = 0; ; desde += FILAS_POR_PAGINA) {
    const { data, error } = await supabase
      .from(tabla)
      .select(columnas)
      .order(ordenarPor)
      .range(desde, desde + FILAS_POR_PAGINA - 1);
    if (error) throw new Error(error.message);
    todas.push(...(data as T[]));
    if (data.length < FILAS_POR_PAGINA) return todas;
  }
}

type StockDb = {
  id: number;
  articulo: string;
  lote: string;
  descripcion: string | null;
  unidad: string | null;
  ubicacion: string | null;
  stock_sistema: number;
};

type ConteoDb = {
  id: number;
  tarjeta: number;
  articulo: string;
  lote: string;
  qr_etiqueta: string | null;
  cantidad: number;
  unidad: string;
  ubicacion: string | null;
  legajo: string;
  observaciones: string | null;
  id_dispositivo: string | null;
  latitud: number | null;
  longitud: number | null;
  precision_m: number | null;
  contado_en: string;
  estado: "activo" | "anulado";
  motivo_anulacion: string | null;
  anulado_por: string | null;
  anulado_en: string | null;
};

const COLUMNAS_CONTEO =
  "id, tarjeta, articulo, lote, qr_etiqueta, cantidad, unidad, ubicacion, legajo, observaciones, id_dispositivo, latitud, longitud, precision_m, contado_en, estado, motivo_anulacion, anulado_por, anulado_en";

function posicionDe(c: ConteoDb): Posicion | null {
  return c.latitud !== null && c.longitud !== null
    ? { latitud: c.latitud, longitud: c.longitud, precisionM: c.precision_m }
    : null;
}

/**
 * Cada artículo + lote del stock con la suma de sus conteos activos,
 * más lo contado que no está en el stock del sistema.
 */
export async function leerResultados(): Promise<FilaResultado[]> {
  const [stock, conteos] = await Promise.all([
    leerTodo<StockDb>(
      "stock",
      "id, articulo, lote, descripcion, unidad, ubicacion, stock_sistema",
      "id",
    ),
    leerTodo<ConteoDb>("conteos", COLUMNAS_CONTEO, "id"),
  ]);

  const filas = new Map<string, FilaResultado>();
  for (const s of stock) {
    filas.set(claveStock(s.articulo, s.lote), {
      articulo: s.articulo,
      lote: s.lote,
      descripcion: s.descripcion ?? "",
      unidad: s.unidad ?? "",
      ubicacion: s.ubicacion ?? "",
      stockSistema: Number(s.stock_sistema),
      contado: null,
      cantidadConteos: 0,
      tarjetas: [],
      posicion: null,
    });
  }

  // Los conteos vienen del más viejo al más nuevo: la última posición queda al final.
  for (const c of conteos) {
    if (c.estado !== "activo") continue;
    const clave = claveStock(c.articulo, c.lote);
    let fila = filas.get(clave);
    if (!fila) {
      fila = {
        articulo: c.articulo,
        lote: c.lote,
        descripcion: "",
        unidad: c.unidad,
        ubicacion: c.ubicacion ?? "",
        stockSistema: null,
        contado: null,
        cantidadConteos: 0,
        tarjetas: [],
        posicion: null,
      };
      filas.set(clave, fila);
    }
    fila.contado = Math.round(((fila.contado ?? 0) + Number(c.cantidad)) * 1000) / 1000;
    fila.cantidadConteos += 1;
    fila.tarjetas.push(c.tarjeta);
    fila.unidad ||= c.unidad;
    fila.posicion = posicionDe(c) ?? fila.posicion;
  }

  return [...filas.values()].sort(
    (a, b) => a.articulo.localeCompare(b.articulo) || a.lote.localeCompare(b.lote),
  );
}

export type ConteoDetalle = {
  tarjeta: number;
  articulo: string;
  lote: string;
  qrEtiqueta: string;
  cantidad: number;
  unidad: string;
  ubicacion: string;
  legajo: string;
  observaciones: string;
  idDispositivo: string;
  posicion: Posicion | null;
  contadoEn: string; // fecha ISO
  estado: "activo" | "anulado";
  motivoAnulacion: string;
  anuladoPor: string;
  anuladoEn: string | null;
};

/** Todos los conteos (activos y anulados), uno por fila, del más viejo al más nuevo. */
export async function leerConteosDetalle(): Promise<ConteoDetalle[]> {
  const conteos = await leerTodo<ConteoDb>("conteos", COLUMNAS_CONTEO, "id");
  return conteos.map((c) => ({
    tarjeta: c.tarjeta,
    articulo: c.articulo,
    lote: c.lote,
    qrEtiqueta: c.qr_etiqueta ?? "",
    cantidad: Number(c.cantidad),
    unidad: c.unidad,
    ubicacion: c.ubicacion ?? "",
    legajo: c.legajo,
    observaciones: c.observaciones ?? "",
    idDispositivo: c.id_dispositivo ?? "",
    posicion: posicionDe(c),
    contadoEn: c.contado_en,
    estado: c.estado,
    motivoAnulacion: c.motivo_anulacion ?? "",
    anuladoPor: c.anulado_por ?? "",
    anuladoEn: c.anulado_en,
  }));
}
