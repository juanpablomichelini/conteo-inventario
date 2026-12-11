"use server";

import { UNIDADES } from "@/lib/etiqueta";
import { aNumero, SIN_LOTE } from "@/lib/stock";
import { crearClienteSupabase } from "@/lib/supabase-servidor";

/** Un conteo tal como lo ve el operario en "Mis cargas". */
export type Carga = {
  id: number;
  idLocal: string | null;
  tarjeta: number;
  qrEtiqueta: string | null;
  articulo: string;
  lote: string;
  cantidad: number;
  unidad: string;
  legajo: string;
  contadoEn: string;
  estado: "activo" | "anulado";
  motivoAnulacion: string | null;
  anuladoPor: string | null;
  anuladoEn: string | null;
};

/** Lo que manda la colectora al guardar una carga. */
export type DatosCarga = {
  idLocal: string;
  tarjeta: number;
  qrEtiqueta: string;
  articulo: string;
  lote: string;
  cantidad: string;
  unidad: string;
  legajo: string;
  idDispositivo: string;
  contadoEn: string;
  latitud: number | null;
  longitud: number | null;
  precisionM: number | null;
};

export type ResultadoCarga =
  | { ok: true; carga: Carga }
  /** `definitivo`: reintentar no sirve (datos mal o tarjeta repetida). */
  | { ok: false; error: string; definitivo: boolean };

export type ResultadoSimple = { ok: true } | { ok: false; error: string };

const ERROR_BASE = "No se pudo conectar con la base de datos. Probá de nuevo en un rato.";
const LARGO_MAXIMO = 120;
const POR_PAGINA = 1000;

type FilaCargaDb = {
  id: number;
  id_local: string | null;
  tarjeta: number;
  qr_etiqueta: string | null;
  articulo: string;
  lote: string;
  cantidad: number;
  unidad: string;
  legajo: string;
  contado_en: string;
  estado: "activo" | "anulado";
  motivo_anulacion: string | null;
  anulado_por: string | null;
  anulado_en: string | null;
};

const COLUMNAS_CARGA =
  "id, id_local, tarjeta, qr_etiqueta, articulo, lote, cantidad, unidad, legajo, contado_en, estado, motivo_anulacion, anulado_por, anulado_en";

function aCarga(f: FilaCargaDb): Carga {
  return {
    id: f.id,
    idLocal: f.id_local,
    tarjeta: f.tarjeta,
    qrEtiqueta: f.qr_etiqueta,
    articulo: f.articulo,
    lote: f.lote,
    cantidad: Number(f.cantidad),
    unidad: f.unidad,
    legajo: f.legajo,
    contadoEn: f.contado_en,
    estado: f.estado,
    motivoAnulacion: f.motivo_anulacion,
    anuladoPor: f.anulado_por,
    anuladoEn: f.anulado_en,
  };
}

function limpiar(valor: unknown, largo = LARGO_MAXIMO) {
  return String(valor ?? "").trim().slice(0, largo);
}

function coordenada(valor: unknown, limite: number): number | null {
  const n = typeof valor === "number" ? valor : NaN;
  return Number.isFinite(n) && Math.abs(n) <= limite ? n : null;
}

/** Todos los códigos del maestro de artículos, para sugerirlos mientras se escribe. */
export async function maestroDeArticulos(): Promise<string[] | null> {
  try {
    const supabase = await crearClienteSupabase();
    const articulos: string[] = [];
    for (let desde = 0; ; desde += POR_PAGINA) {
      const { data, error } = await supabase
        .from("articulos")
        .select("articulo")
        .order("articulo")
        .range(desde, desde + POR_PAGINA - 1);
      if (error) throw new Error(error.message);
      articulos.push(...data.map((f) => f.articulo as string));
      if (data.length < POR_PAGINA) break;
    }
    return articulos;
  } catch (e) {
    console.error("Error al leer el maestro de artículos:", e);
    return null;
  }
}

/** ¿La tarjeta ya tiene una carga activa? null = no se pudo consultar (sin señal). */
export async function tarjetaOcupada(tarjeta: number): Promise<boolean | null> {
  if (!Number.isInteger(tarjeta) || tarjeta <= 0) return null;
  try {
    const supabase = await crearClienteSupabase();
    const { count, error } = await supabase
      .from("conteos")
      .select("id", { count: "exact", head: true })
      .eq("tarjeta", tarjeta)
      .eq("estado", "activo");
    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  } catch (e) {
    console.error("Error al consultar tarjeta:", e);
    return null;
  }
}

/**
 * Guarda una carga. Vuelve a validar todo lo que llega de la colectora.
 * Si la misma carga llega dos veces (reenvío después de estar sin señal), no se duplica.
 */
export async function guardarCarga(datos: DatosCarga): Promise<ResultadoCarga> {
  const idLocal = limpiar(datos?.idLocal, 64);
  const tarjeta = Number(datos?.tarjeta);
  const articulo = limpiar(datos?.articulo).toUpperCase();
  const lote = limpiar(datos?.lote) || SIN_LOTE;
  const cantidad = aNumero(datos?.cantidad);
  const unidad = limpiar(datos?.unidad, 20);
  const legajo = limpiar(datos?.legajo, 30);
  const latitud = coordenada(datos?.latitud, 90);
  const longitud = coordenada(datos?.longitud, 180);
  const precision = coordenada(datos?.precisionM, 100_000);
  const conGps = latitud !== null && longitud !== null;

  // La hora es la del momento de contar (puede haberse guardado sin señal).
  const fecha = new Date(limpiar(datos?.contadoEn, 40));
  const ahora = Date.now();
  const contadoEn =
    Number.isNaN(fecha.getTime()) || fecha.getTime() > ahora + 5 * 60_000
      ? new Date(ahora).toISOString()
      : fecha.toISOString();

  const mal = (error: string): ResultadoCarga => ({ ok: false, error, definitivo: true });
  if (!idLocal) return mal("Falta el identificador de la carga.");
  if (!Number.isInteger(tarjeta) || tarjeta <= 0 || tarjeta > 999_999_999) {
    return mal("Número de tarjeta no válido.");
  }
  if (!articulo) return mal("Falta el artículo.");
  if (cantidad === null) return mal("Cantidad no válida.");
  if (cantidad < 0) return mal("La cantidad no puede ser negativa.");
  if (cantidad > 99_999_999_999) return mal("La cantidad es demasiado grande.");
  if (!(UNIDADES as readonly string[]).includes(unidad)) {
    return mal("La unidad de medida tiene que ser pcs o kg.");
  }
  if (!legajo) return mal("Falta el legajo.");

  try {
    const supabase = await crearClienteSupabase();

    // ¿Ya había llegado? (por ejemplo, se guardó pero se cortó la señal antes de la respuesta)
    const previa = await supabase
      .from("conteos")
      .select(COLUMNAS_CARGA)
      .eq("id_local", idLocal)
      .maybeSingle();
    if (previa.error) throw new Error(previa.error.message);
    if (previa.data) return { ok: true, carga: aCarga(previa.data as FilaCargaDb) };

    const { data, error } = await supabase
      .from("conteos")
      .insert({
        id_local: idLocal,
        tarjeta,
        articulo,
        lote,
        qr_etiqueta: limpiar(datos?.qrEtiqueta, 300) || null,
        cantidad,
        unidad,
        legajo,
        id_dispositivo: limpiar(datos?.idDispositivo, 64) || null,
        contado_en: contadoEn,
        // La ubicación son las coordenadas del escaneo (si la colectora las dio).
        ubicacion: conGps ? `${latitud.toFixed(6)}, ${longitud.toFixed(6)}` : null,
        latitud: conGps ? latitud : null,
        longitud: conGps ? longitud : null,
        precision_m: conGps ? precision : null,
      })
      .select(COLUMNAS_CARGA)
      .single();

    if (error) {
      // 23505 = valor repetido: la tarjeta ya tiene una carga activa.
      if (error.code === "23505") return mal(`Tarjeta ${tarjeta} ya ingresada.`);
      throw new Error(error.message);
    }
    return { ok: true, carga: aCarga(data as FilaCargaDb) };
  } catch (e) {
    console.error("Error al guardar carga:", e);
    return { ok: false, error: ERROR_BASE, definitivo: false };
  }
}

/** Anula una carga (no se borra: queda quién la anuló, cuándo y por qué). */
export async function anularCarga(datos: {
  id: number;
  motivo: string;
  legajo: string;
}): Promise<ResultadoSimple> {
  const id = Number(datos?.id);
  const motivo = limpiar(datos?.motivo, 200);
  const legajo = limpiar(datos?.legajo, 30);

  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Carga no válida." };
  if (!legajo) return { ok: false, error: "Escribí tu legajo." };
  if (!motivo) return { ok: false, error: "Escribí el motivo." };

  try {
    const supabase = await crearClienteSupabase();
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
    if (!data || data.length === 0) return { ok: false, error: "Esa tarjeta ya estaba anulada." };
    return { ok: true };
  } catch (e) {
    console.error("Error al anular carga:", e);
    return { ok: false, error: ERROR_BASE };
  }
}

/** Las últimas cargas hechas desde esta colectora (activas y anuladas). */
export async function misCargas(idDispositivo: string): Promise<Carga[] | null> {
  const id = limpiar(idDispositivo, 64);
  if (!id) return [];
  try {
    const supabase = await crearClienteSupabase();
    const { data, error } = await supabase
      .from("conteos")
      .select(COLUMNAS_CARGA)
      .eq("id_dispositivo", id)
      .order("contado_en", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data as FilaCargaDb[]).map(aCarga);
  } catch (e) {
    console.error("Error al leer mis cargas:", e);
    return null;
  }
}
