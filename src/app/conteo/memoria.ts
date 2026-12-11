// Lo que la colectora guarda en su propia memoria (localStorage):
// legajo, unidad, el maestro de artículos y las cargas que todavía no se enviaron.

import type { DatosCarga } from "./acciones";

const PREFIJO = "conteo-inventario:";
export const CLAVES = {
  legajo: PREFIJO + "legajo",
  unidad: PREFIJO + "unidad",
  dispositivo: PREFIJO + "id-dispositivo",
  maestro: PREFIJO + "maestro",
  pendientes: PREFIJO + "pendientes",
} as const;

/** Una carga guardada en la colectora que todavía no llegó a la base. */
export type Pendiente = {
  datos: DatosCarga;
  /** Si la base la rechazó (ej. tarjeta repetida), el motivo. */
  error?: string;
};

export function leerTexto(clave: string) {
  try {
    return localStorage.getItem(clave) ?? "";
  } catch {
    return "";
  }
}

export function guardarTexto(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Memoria llena o sin acceso: se sigue igual.
  }
}

function leerJson<T>(clave: string, siFalla: T): T {
  try {
    const texto = localStorage.getItem(clave);
    return texto ? (JSON.parse(texto) as T) : siFalla;
  } catch {
    return siFalla;
  }
}

export function leerPendientes(): Pendiente[] {
  const lista = leerJson<Pendiente[]>(CLAVES.pendientes, []);
  return Array.isArray(lista) ? lista : [];
}

export function guardarPendientes(lista: Pendiente[]) {
  guardarTexto(CLAVES.pendientes, JSON.stringify(lista));
}

export function leerMaestro(): string[] {
  const lista = leerJson<string[]>(CLAVES.maestro, []);
  return Array.isArray(lista) ? lista : [];
}

export function guardarMaestro(lista: string[]) {
  guardarTexto(CLAVES.maestro, JSON.stringify(lista));
}

/** Identificador fijo de esta colectora (como el ID_Telefono de AppSheet). */
export function idDelDispositivo() {
  let id = leerTexto(CLAVES.dispositivo);
  if (!id) {
    id = crypto.randomUUID();
    guardarTexto(CLAVES.dispositivo, id);
  }
  return id;
}
