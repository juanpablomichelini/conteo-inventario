// Ingreso con clave para la versión privada (la de la empresa).
// Si la variable ACCESO_CLAVE no está definida, la app es pública (la demo del portfolio).
//
// Al ingresar, se guarda en la colectora una cookie con una "firma" de la clave
// (no la clave en sí). Si se cambia la clave, todas las colectoras tienen que volver a ingresar.

export const COOKIE_ACCESO = "acceso";
export const DURACION_ACCESO_SEGUNDOS = 180 * 24 * 60 * 60; // 6 meses

export function modoPrivado(): boolean {
  return Boolean(process.env.ACCESO_CLAVE);
}

function aHexadecimal(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Firma que corresponde a la clave actual. */
export async function firmaDeAcceso(): Promise<string> {
  const clave = process.env.ACCESO_CLAVE ?? "";
  const llave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(clave),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const firma = await crypto.subtle.sign(
    "HMAC",
    llave,
    new TextEncoder().encode("conteo-inventario:acceso:v1"),
  );
  return aHexadecimal(firma);
}

/** Compara dos textos sin que el tiempo de respuesta delate cuántos caracteres coinciden. */
export function igualesSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
}

/** ¿La cookie que mandó el navegador habilita el acceso? */
export async function cookieValida(valor: string | undefined): Promise<boolean> {
  if (!modoPrivado()) return true;
  if (!valor) return false;
  return igualesSeguro(valor, await firmaDeAcceso());
}
