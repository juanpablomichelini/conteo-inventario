"use server";

import { validarFilas, type FilaStock } from "@/lib/stock";
import { crearClienteSupabase } from "@/lib/supabase-servidor";

export type ResultadoGuardado =
  | { ok: true; guardados: number; totalEnBase: number }
  | { ok: false; error: string };

export type ResultadoBorrado = { ok: true } | { ok: false; error: string };

const MAXIMO_POR_ENVIO = 1000;
const ERROR_BASE = "No se pudo guardar en la base de datos. Probá de nuevo en un rato.";

/**
 * Guarda (o actualiza, si el artículo y lote ya existen) un grupo de filas de stock.
 * Vuelve a validar todo: nunca se confía en lo que manda el navegador.
 */
export async function guardarStock(filas: FilaStock[]): Promise<ResultadoGuardado> {
  if (!Array.isArray(filas) || filas.length === 0) {
    return { ok: false, error: "No hay filas para guardar." };
  }
  if (filas.length > MAXIMO_POR_ENVIO) {
    return { ok: false, error: "Demasiadas filas en un solo envío." };
  }

  // Se reusa la misma validación del Excel, armando filas con los nombres de columna.
  const revision = validarFilas(
    filas.map((f) => ({
      Artículo: f?.articulo,
      Lote: f?.lote,
      Descripción: f?.descripcion,
      Unidad: f?.unidad,
      Ubicación: f?.ubicacion,
      "Stock sistema": f?.stockSistema,
    })),
  );
  if (revision.errores.length > 0 || revision.filas.length !== filas.length) {
    return { ok: false, error: "Los datos recibidos no son válidos." };
  }

  try {
    const supabase = await crearClienteSupabase();
    const ahora = new Date().toISOString();

    const { error } = await supabase.from("stock").upsert(
      revision.filas.map((f) => ({
        articulo: f.articulo,
        lote: f.lote,
        descripcion: f.descripcion || null,
        unidad: f.unidad || null,
        ubicacion: f.ubicacion || null,
        stock_sistema: f.stockSistema,
        actualizado_en: ahora,
      })),
      { onConflict: "articulo,lote" },
    );
    if (error) throw new Error(error.message);

    const { count, error: errorConteo } = await supabase
      .from("stock")
      .select("*", { count: "exact", head: true });
    if (errorConteo) throw new Error(errorConteo.message);

    return { ok: true, guardados: revision.filas.length, totalEnBase: count ?? 0 };
  } catch (e) {
    console.error("Error al guardar stock:", e);
    return { ok: false, error: ERROR_BASE };
  }
}

/**
 * Borra todo el stock cargado (no toca los conteos).
 * Se usa para reemplazar el stock por un export nuevo del sistema.
 */
export async function borrarStock(): Promise<ResultadoBorrado> {
  try {
    const supabase = await crearClienteSupabase();
    const { error } = await supabase.from("stock").delete().gte("id", 0);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    console.error("Error al borrar stock:", e);
    return { ok: false, error: "No se pudo borrar el stock anterior. No se cargó nada." };
  }
}

const MAXIMO_ARTICULOS_POR_ENVIO = 1000;

/** Agrega códigos al maestro de artículos (los que ya estaban no se tocan). */
export async function guardarArticulos(lista: string[]): Promise<ResultadoBorrado> {
  if (!Array.isArray(lista) || lista.length === 0) return { ok: true };
  if (lista.length > MAXIMO_ARTICULOS_POR_ENVIO) {
    return { ok: false, error: "Demasiados artículos en un solo envío." };
  }
  const articulos = [
    ...new Set(
      lista
        .map((a) => String(a ?? "").trim().toUpperCase())
        .filter((a) => a.length > 0 && a.length <= 120),
    ),
  ];
  try {
    const supabase = await crearClienteSupabase();
    const { error } = await supabase
      .from("articulos")
      .upsert(
        articulos.map((articulo) => ({ articulo })),
        { onConflict: "articulo", ignoreDuplicates: true },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    console.error("Error al guardar artículos:", e);
    return { ok: false, error: "No se pudo guardar el maestro de artículos. Probá de nuevo." };
  }
}
