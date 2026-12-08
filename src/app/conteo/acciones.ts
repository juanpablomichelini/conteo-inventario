"use server";

import { aNumero, type Item, type TipoItem } from "@/lib/items";
import { crearClienteSupabase } from "@/lib/supabase-servidor";

export type ItemParaContar = Item & {
  id: number;
  totalContado: number;
  cantidadConteos: number;
};

export type ResultadoBusqueda =
  | { ok: true; item: ItemParaContar }
  | { ok: false; error: string };

export type ResultadoConteo =
  | { ok: true; totalContado: number }
  | { ok: false; error: string };

const MENSAJE_ERROR_BASE =
  "No se pudo conectar con la base de datos. Probá de nuevo en un rato.";

/** Suma lo contado hasta ahora para un ítem. */
async function totalesDelItem(itemId: number) {
  const supabase = crearClienteSupabase();
  const { data, error } = await supabase
    .from("conteos")
    .select("cantidad")
    .eq("item_id", itemId);
  if (error) throw new Error(error.message);

  const total = data.reduce((suma, fila) => suma + Number(fila.cantidad), 0);
  return {
    totalContado: Math.round(total * 1000) / 1000,
    cantidadConteos: data.length,
  };
}

/** Busca un ítem por su código (acepta minúsculas y espacios de más). */
export async function buscarItem(codigoIngresado: string): Promise<ResultadoBusqueda> {
  const codigo = String(codigoIngresado ?? "").trim();
  if (!codigo) return { ok: false, error: "Escribí un código." };
  if (codigo.length > 100) return { ok: false, error: "El código es demasiado largo." };

  try {
    const supabase = crearClienteSupabase();
    const columnas = "id, codigo, descripcion, tipo, unidad, ubicacion, stock_sistema";

    // Primero tal cual; si no aparece, en mayúsculas.
    let { data, error } = await supabase
      .from("items")
      .select(columnas)
      .eq("codigo", codigo)
      .maybeSingle();
    if (!error && !data && codigo !== codigo.toUpperCase()) {
      ({ data, error } = await supabase
        .from("items")
        .select(columnas)
        .eq("codigo", codigo.toUpperCase())
        .maybeSingle());
    }
    if (error) throw new Error(error.message);
    if (!data) {
      return { ok: false, error: `No existe ningún ítem con el código "${codigo}".` };
    }

    const totales = await totalesDelItem(data.id);
    return {
      ok: true,
      item: {
        id: data.id,
        codigo: data.codigo,
        descripcion: data.descripcion,
        tipo: data.tipo as TipoItem,
        unidad: data.unidad,
        ubicacion: data.ubicacion,
        stockSistema: Number(data.stock_sistema),
        ...totales,
      },
    };
  } catch (e) {
    console.error("Error al buscar ítem:", e);
    return { ok: false, error: MENSAJE_ERROR_BASE };
  }
}

/** Guarda un conteo físico. Vuelve a validar todo lo que llega. */
export async function registrarConteo(datos: {
  itemId: number;
  cantidad: string;
  ubicacion: string;
  contadoPor: string;
}): Promise<ResultadoConteo> {
  const itemId = Number(datos?.itemId);
  const cantidad = aNumero(datos?.cantidad);
  const ubicacion = String(datos?.ubicacion ?? "").trim();
  const contadoPor = String(datos?.contadoPor ?? "").trim();

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return { ok: false, error: "Ítem no válido. Volvé a buscarlo." };
  }
  if (cantidad === null) return { ok: false, error: "Escribí una cantidad válida." };
  if (cantidad < 0) return { ok: false, error: "La cantidad no puede ser negativa." };
  if (cantidad > 99_999_999_999) return { ok: false, error: "La cantidad es demasiado grande." };
  if (!ubicacion) return { ok: false, error: "Escribí la ubicación." };
  if (ubicacion.length > 100) return { ok: false, error: "La ubicación es demasiado larga." };
  if (!contadoPor) return { ok: false, error: "Escribí tu nombre arriba." };
  if (contadoPor.length > 60) return { ok: false, error: "El nombre es demasiado largo." };

  try {
    const supabase = crearClienteSupabase();
    const { error } = await supabase.from("conteos").insert({
      item_id: itemId,
      cantidad,
      ubicacion,
      contado_por: contadoPor,
    });
    if (error) throw new Error(error.message);

    const { totalContado } = await totalesDelItem(itemId);
    return { ok: true, totalContado };
  } catch (e) {
    console.error("Error al registrar conteo:", e);
    return { ok: false, error: MENSAJE_ERROR_BASE };
  }
}
