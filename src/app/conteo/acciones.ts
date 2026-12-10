"use server";

import { aNumero, SIN_LOTE } from "@/lib/stock";
import { crearClienteSupabase } from "@/lib/supabase-servidor";

/** Un lote del artículo escaneado, con lo que ya se contó de él. */
export type LoteEncontrado = {
  lote: string;
  stockSistema: number;
  contado: number;
  ubicacion: string;
};

export type ArticuloEncontrado =
  | {
      enSistema: true;
      articulo: string;
      descripcion: string;
      unidad: string;
      lotes: LoteEncontrado[];
      /** Lote que venía en la etiqueta (null si no se pudo deducir). */
      loteDetectado: string | null;
    }
  | {
      enSistema: false;
      /** Lo que se leyó, para usarlo como artículo si corresponde. */
      textoLeido: string;
    };

export type ResultadoBusqueda =
  | { ok: true; resultado: ArticuloEncontrado }
  | { ok: false; error: string };

export type ConteoGuardado = {
  id: number;
  tarjeta: number;
  articulo: string;
  lote: string;
  cantidad: number;
  unidad: string;
  contadoEn: string;
  estado: "activo" | "anulado";
  motivoAnulacion: string | null;
};

export type ResultadoConteo =
  | { ok: true; conteo: ConteoGuardado }
  | { ok: false; error: string };

export type ResultadoAnulacion = { ok: true } | { ok: false; error: string };

const ERROR_BASE = "No se pudo conectar con la base de datos. Probá de nuevo en un rato.";
const LARGO_MAXIMO = 120;

type FilaStockDb = {
  articulo: string;
  lote: string;
  descripcion: string | null;
  unidad: string | null;
  ubicacion: string | null;
  stock_sistema: number;
};

type FilaConteoDb = {
  id: number;
  tarjeta: number;
  articulo: string;
  lote: string;
  cantidad: number;
  unidad: string;
  contado_en: string;
  estado: "activo" | "anulado";
  motivo_anulacion: string | null;
};

const COLUMNAS_CONTEO =
  "id, tarjeta, articulo, lote, cantidad, unidad, contado_en, estado, motivo_anulacion";

function aConteoGuardado(fila: FilaConteoDb): ConteoGuardado {
  return {
    id: fila.id,
    tarjeta: fila.tarjeta,
    articulo: fila.articulo,
    lote: fila.lote,
    cantidad: Number(fila.cantidad),
    unidad: fila.unidad,
    contadoEn: fila.contado_en,
    estado: fila.estado,
    motivoAnulacion: fila.motivo_anulacion,
  };
}

function limpiar(valor: unknown, largo = LARGO_MAXIMO) {
  return String(valor ?? "").trim().slice(0, largo);
}

/**
 * Busca un artículo a partir de lo que se escaneó o escribió.
 * Acepta el código del artículo solo, o el texto completo de la etiqueta
 * (artículo + lote + otros datos pegados): en ese caso deduce el lote.
 */
export async function buscarEtiqueta(textoIngresado: string): Promise<ResultadoBusqueda> {
  const textoLeido = limpiar(textoIngresado, 300);
  if (!textoLeido) return { ok: false, error: "Escaneá o escribí un código." };

  try {
    const supabase = crearClienteSupabase();
    const { data, error } = await supabase.rpc("buscar_stock_por_etiqueta", {
      texto: textoLeido,
    });
    if (error) throw new Error(error.message);

    const candidatos = (data ?? []) as FilaStockDb[];
    if (candidatos.length === 0) {
      return { ok: true, resultado: { enSistema: false, textoLeido } };
    }

    // Vienen ordenados del artículo más largo al más corto: el primero es el mejor.
    const articulo = candidatos[0].articulo;
    const filas = candidatos.filter((f) => f.articulo === articulo);

    // El lote es el más largo que, pegado al artículo, coincide con el principio del texto.
    const textoMayus = textoLeido.toUpperCase();
    const loteDetectado =
      filas
        .filter((f) => f.lote !== SIN_LOTE)
        .filter((f) => textoMayus.startsWith((f.articulo + f.lote).toUpperCase()))
        .sort((a, b) => b.lote.length - a.lote.length)[0]?.lote ??
      (filas.length === 1 ? filas[0].lote : null);

    // Lo ya contado (solo conteos activos) de cada lote de este artículo.
    const { data: conteos, error: errorConteos } = await supabase
      .from("conteos")
      .select("lote, cantidad")
      .eq("articulo", articulo)
      .eq("estado", "activo");
    if (errorConteos) throw new Error(errorConteos.message);

    const contadoPorLote = new Map<string, number>();
    for (const c of conteos ?? []) {
      contadoPorLote.set(c.lote, (contadoPorLote.get(c.lote) ?? 0) + Number(c.cantidad));
    }

    const conDatos = (campo: "descripcion" | "unidad") =>
      filas.find((f) => f[campo])?.[campo] ?? "";

    return {
      ok: true,
      resultado: {
        enSistema: true,
        articulo,
        descripcion: conDatos("descripcion"),
        unidad: conDatos("unidad"),
        loteDetectado,
        lotes: filas.map((f) => ({
          lote: f.lote,
          stockSistema: Number(f.stock_sistema),
          contado: Math.round((contadoPorLote.get(f.lote) ?? 0) * 1000) / 1000,
          ubicacion: f.ubicacion ?? "",
        })),
      },
    };
  } catch (e) {
    console.error("Error al buscar etiqueta:", e);
    return { ok: false, error: ERROR_BASE };
  }
}

export type DatosConteo = {
  tarjeta: string;
  articulo: string;
  lote: string;
  qrEtiqueta: string;
  cantidad: string;
  unidad: string;
  ubicacion: string;
  legajo: string;
  observaciones: string;
  idDispositivo: string;
  latitud: number | null;
  longitud: number | null;
  precisionM: number | null;
};

function coordenada(valor: unknown, limite: number): number | null {
  const n = typeof valor === "number" ? valor : NaN;
  return Number.isFinite(n) && Math.abs(n) <= limite ? n : null;
}

/** Guarda un conteo. Vuelve a validar todo lo que llega del navegador. */
export async function registrarConteo(datos: DatosConteo): Promise<ResultadoConteo> {
  const tarjeta = Number(limpiar(datos?.tarjeta, 12));
  const articulo = limpiar(datos?.articulo);
  const lote = limpiar(datos?.lote) || SIN_LOTE;
  const cantidad = aNumero(datos?.cantidad);
  const unidad = limpiar(datos?.unidad, 20);
  const legajo = limpiar(datos?.legajo, 30);
  const latitud = coordenada(datos?.latitud, 90);
  const longitud = coordenada(datos?.longitud, 180);
  const precision = coordenada(datos?.precisionM, 100_000);

  if (!legajo) return { ok: false, error: "Escribí tu legajo arriba." };
  if (!Number.isInteger(tarjeta) || tarjeta <= 0 || tarjeta > 2_000_000_000) {
    return { ok: false, error: "Escribí un número de tarjeta válido." };
  }
  if (!articulo) return { ok: false, error: "Falta el artículo." };
  if (cantidad === null) return { ok: false, error: "Escribí una cantidad válida." };
  if (cantidad < 0) return { ok: false, error: "La cantidad no puede ser negativa." };
  if (cantidad > 99_999_999_999) return { ok: false, error: "La cantidad es demasiado grande." };
  if (!unidad) return { ok: false, error: "Elegí la unidad." };

  try {
    const supabase = crearClienteSupabase();
    const { data, error } = await supabase
      .from("conteos")
      .insert({
        tarjeta,
        articulo,
        lote,
        qr_etiqueta: limpiar(datos?.qrEtiqueta, 300) || null,
        cantidad,
        unidad,
        ubicacion: limpiar(datos?.ubicacion) || null,
        legajo,
        observaciones: limpiar(datos?.observaciones, 500) || null,
        id_dispositivo: limpiar(datos?.idDispositivo, 64) || null,
        latitud: latitud !== null && longitud !== null ? latitud : null,
        longitud: latitud !== null && longitud !== null ? longitud : null,
        precision_m: latitud !== null && longitud !== null ? precision : null,
      })
      .select(COLUMNAS_CONTEO)
      .single();

    if (error) {
      // 23505 = valor repetido: la tarjeta ya tiene un conteo activo.
      if (error.code === "23505") {
        return {
          ok: false,
          error: `La tarjeta N° ${tarjeta} ya está cargada. Revisá el número, o anulá el conteo anterior si hay que reemplazarlo.`,
        };
      }
      throw new Error(error.message);
    }
    return { ok: true, conteo: aConteoGuardado(data as FilaConteoDb) };
  } catch (e) {
    console.error("Error al registrar conteo:", e);
    return { ok: false, error: ERROR_BASE };
  }
}

/** Marca un conteo como anulado (no se borra: queda el registro de quién y por qué). */
export async function anularConteo(datos: {
  id: number;
  motivo: string;
  legajo: string;
}): Promise<ResultadoAnulacion> {
  const id = Number(datos?.id);
  const motivo = limpiar(datos?.motivo, 200);
  const legajo = limpiar(datos?.legajo, 30);

  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Conteo no válido." };
  if (!motivo) return { ok: false, error: "Escribí el motivo de la anulación." };
  if (!legajo) return { ok: false, error: "Escribí tu legajo arriba." };

  try {
    const supabase = crearClienteSupabase();
    const { data, error } = await supabase
      .from("conteos")
      .update({
        estado: "anulado",
        motivo_anulacion: motivo,
        anulado_por: legajo,
        anulado_en: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("estado", "activo")
      .select("id");
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      return { ok: false, error: "Ese conteo ya estaba anulado." };
    }
    return { ok: true };
  } catch (e) {
    console.error("Error al anular conteo:", e);
    return { ok: false, error: ERROR_BASE };
  }
}

/** Últimos conteos hechos desde este dispositivo (activos y anulados). */
export async function ultimosConteos(idDispositivo: string): Promise<ConteoGuardado[]> {
  const id = limpiar(idDispositivo, 64);
  if (!id) return [];
  try {
    const supabase = crearClienteSupabase();
    const { data, error } = await supabase
      .from("conteos")
      .select(COLUMNAS_CONTEO)
      .eq("id_dispositivo", id)
      .order("id", { ascending: false })
      .limit(10);
    if (error) throw new Error(error.message);
    return (data as FilaConteoDb[]).map(aConteoGuardado);
  } catch (e) {
    console.error("Error al leer últimos conteos:", e);
    return [];
  }
}
