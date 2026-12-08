// Lectura de ítems y conteos para las pantallas de diferencias y exportar.
import "server-only";
import type { FilaResultado } from "./diferencias";
import type { TipoItem } from "./items";
import { crearClienteSupabase } from "./supabase-servidor";

const FILAS_POR_PAGINA = 1000; // máximo que entrega Supabase por consulta

/** Lee una tabla completa de a páginas, para no quedarse en las primeras 1000 filas. */
async function leerTodo<T>(
  tabla: string,
  columnas: string,
  ordenarPor: string,
): Promise<T[]> {
  const supabase = crearClienteSupabase();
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

type ItemDb = {
  id: number;
  codigo: string;
  descripcion: string;
  tipo: TipoItem;
  unidad: string;
  ubicacion: string;
  stock_sistema: number;
};

type ConteoDb = {
  id: number;
  item_id: number;
  cantidad: number;
  ubicacion: string;
  contado_por: string;
  contado_en: string;
};

/** Cada ítem con la suma de lo contado (null si no se contó). */
export async function leerResultados(): Promise<FilaResultado[]> {
  const [items, conteos] = await Promise.all([
    leerTodo<ItemDb>(
      "items",
      "id, codigo, descripcion, tipo, unidad, ubicacion, stock_sistema",
      "codigo",
    ),
    leerTodo<ConteoDb>("conteos", "id, item_id, cantidad", "id"),
  ]);

  const sumaPorItem = new Map<number, { total: number; cantidad: number }>();
  for (const conteo of conteos) {
    const actual = sumaPorItem.get(conteo.item_id) ?? { total: 0, cantidad: 0 };
    actual.total += Number(conteo.cantidad);
    actual.cantidad += 1;
    sumaPorItem.set(conteo.item_id, actual);
  }

  return items.map((item) => {
    const suma = sumaPorItem.get(item.id);
    return {
      codigo: item.codigo,
      descripcion: item.descripcion,
      tipo: item.tipo,
      unidad: item.unidad,
      ubicacion: item.ubicacion,
      stockSistema: Number(item.stock_sistema),
      contado: suma ? Math.round(suma.total * 1000) / 1000 : null,
      cantidadConteos: suma?.cantidad ?? 0,
    };
  });
}

export type ConteoDetalle = {
  codigo: string;
  descripcion: string;
  cantidad: number;
  unidad: string;
  ubicacion: string;
  contadoPor: string;
  contadoEn: string; // fecha ISO
};

/** Todos los conteos, uno por fila, del más viejo al más nuevo. */
export async function leerConteosDetalle(): Promise<ConteoDetalle[]> {
  const [items, conteos] = await Promise.all([
    leerTodo<ItemDb>("items", "id, codigo, descripcion, unidad", "codigo"),
    leerTodo<ConteoDb>(
      "conteos",
      "id, item_id, cantidad, ubicacion, contado_por, contado_en",
      "id",
    ),
  ]);
  const itemPorId = new Map(items.map((item) => [item.id, item]));

  return conteos.map((conteo) => {
    const item = itemPorId.get(conteo.item_id);
    return {
      codigo: item?.codigo ?? "?",
      descripcion: item?.descripcion ?? "",
      cantidad: Number(conteo.cantidad),
      unidad: item?.unidad ?? "",
      ubicacion: conteo.ubicacion,
      contadoPor: conteo.contado_por,
      contadoEn: conteo.contado_en,
    };
  });
}
