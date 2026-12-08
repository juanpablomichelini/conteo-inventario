"use server";

import { NOMBRE_TIPO, validarFilas, type Item } from "@/lib/items";
import { crearClienteSupabase } from "@/lib/supabase-servidor";

export type ResultadoGuardado =
  | { ok: true; guardados: number; totalEnBase: number }
  | { ok: false; error: string };

const MAXIMO_POR_ENVIO = 1000;

/**
 * Guarda (o actualiza, si el código ya existe) un grupo de ítems.
 * Vuelve a validar todo: nunca se confía en lo que manda el navegador.
 */
export async function guardarItems(items: Item[]): Promise<ResultadoGuardado> {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "No hay ítems para guardar." };
  }
  if (items.length > MAXIMO_POR_ENVIO) {
    return { ok: false, error: "Demasiados ítems en un solo envío." };
  }

  // Se reusa la misma validación del Excel, armando filas con los nombres de columna.
  const revision = validarFilas(
    items.map((item) => ({
      Código: item?.codigo,
      Descripción: item?.descripcion,
      Tipo: NOMBRE_TIPO[item?.tipo] ?? item?.tipo,
      Unidad: item?.unidad,
      Ubicación: item?.ubicacion,
      "Stock sistema": item?.stockSistema,
    })),
  );
  if (revision.errores.length > 0 || revision.items.length !== items.length) {
    return { ok: false, error: "Los datos recibidos no son válidos." };
  }

  try {
    const supabase = crearClienteSupabase();
    const ahora = new Date().toISOString();

    const { error } = await supabase.from("items").upsert(
      revision.items.map((item) => ({
        codigo: item.codigo,
        descripcion: item.descripcion,
        tipo: item.tipo,
        unidad: item.unidad,
        ubicacion: item.ubicacion,
        stock_sistema: item.stockSistema,
        actualizado_en: ahora,
      })),
      { onConflict: "codigo" },
    );
    if (error) throw new Error(error.message);

    const { count, error: errorConteo } = await supabase
      .from("items")
      .select("*", { count: "exact", head: true });
    if (errorConteo) throw new Error(errorConteo.message);

    return { ok: true, guardados: revision.items.length, totalEnBase: count ?? 0 };
  } catch (e) {
    console.error("Error al guardar ítems:", e);
    return {
      ok: false,
      error: "No se pudo guardar en la base de datos. Probá de nuevo en un rato.",
    };
  }
}
