// Lectura de los códigos que escanea el operario.
// Todo corre en la colectora (sin ir al servidor), así funciona también sin señal.

/** Fecha y hora que algunas etiquetas traen al final: "20-11-2026_19:18". */
const FECHA_AL_FINAL = /\d{2}-\d{2}-\d{4}_\d{2}:\d{2}(:\d{2})?$/;

/** Lote de la planta: número de 5 cifras y sub-partidas ("38440-4-10", "36131-5-1:00"). */
const LOTE_AL_FINAL = /^(.+?)(\d{5}-\d+-\d+(?::\d+)?)$/;

/** Número de OT / OF suelto, como viene en las etiquetas con comas. */
const NUMERO_OT = /^\d{4,6}$/;

const LARGO_MAXIMO_ARTICULO = 60;

/** Unidades de medida que se usan en el inventario. */
export const UNIDADES = ["pcs", "kg"] as const;

export type EtiquetaLeida = {
  articulo: string;
  lote: string;
  /** true si el artículo está en el maestro de artículos. */
  enMaestro: boolean;
};

/**
 * Lee el QR de la tarjeta de inventario. Trae solo el número ("504", "10001").
 * Devuelve null si lo escaneado no es una tarjeta (por ejemplo, una etiqueta de pieza).
 */
export function leerTarjeta(texto: string): number | null {
  const limpio = texto.trim();
  const coincide = limpio.match(/^(?:TARJETA|T)?[\s\-:#]*0*(\d{1,9})$/i);
  if (!coincide) return null;
  const numero = Number(coincide[1]);
  return numero > 0 ? numero : null;
}

/**
 * Separa artículo y lote de la etiqueta de recepción, WIP o PT. Entiende los dos formatos:
 *  - Todo pegado: artículo + lote + fecha ("FL-1.50-AB-446" + "36131-5-1:00" + "31-07-2026_10:00").
 *  - Separado por comas: artículo, ..., OT, ... ("RE123R,,98631,46345,CLIENTE,,250,").
 * La cantidad nunca se toma de la etiqueta: la pone el operario.
 *
 * `maestro` es el conjunto de artículos en MAYÚSCULAS.
 */
export function leerEtiqueta(texto: string, maestro: ReadonlySet<string>): EtiquetaLeida | null {
  const limpio = texto.trim();
  if (!limpio) return null;

  if (limpio.includes(",")) {
    const partes = limpio.split(",").map((p) => p.trim());
    const posicion = partes.findIndex(Boolean);
    if (posicion === -1) return null;
    const articulo = partes[posicion].toUpperCase();
    const lote = partes.slice(posicion + 1).find((p) => NUMERO_OT.test(p)) ?? "";
    return { articulo, lote, enMaestro: maestro.has(articulo) };
  }

  const sinFecha = limpio.replace(FECHA_AL_FINAL, "");
  const mayus = sinFecha.toUpperCase();

  // 1) El artículo más largo del maestro con el que empieza la etiqueta.
  for (let largo = Math.min(mayus.length, LARGO_MAXIMO_ARTICULO); largo >= 2; largo--) {
    const posible = mayus.slice(0, largo);
    if (maestro.has(posible)) {
      return { articulo: posible, lote: sinFecha.slice(largo).trim(), enMaestro: true };
    }
  }

  // 2) Si no está en el maestro, se separa por la forma del lote.
  const partes = sinFecha.match(LOTE_AL_FINAL);
  if (partes) {
    const articulo = partes[1].toUpperCase();
    return { articulo, lote: partes[2], enMaestro: maestro.has(articulo) };
  }
  return { articulo: mayus, lote: "", enMaestro: false };
}

/**
 * Sugerencias del maestro mientras se escribe el artículo:
 * primero los que empiezan con lo escrito, después los que lo contienen.
 */
export function sugerirArticulos(
  escrito: string,
  articulos: readonly string[],
  maximo = 8,
): string[] {
  const buscado = escrito.trim().toUpperCase();
  if (buscado.length < 2) return [];
  const empiezan: string[] = [];
  const contienen: string[] = [];
  for (const a of articulos) {
    if (a.startsWith(buscado)) {
      empiezan.push(a);
      if (empiezan.length >= maximo) break;
    } else if (contienen.length < maximo && a.includes(buscado)) {
      contienen.push(a);
    }
  }
  return [...empiezan, ...contienen].slice(0, maximo);
}
