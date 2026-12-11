"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  COOKIE_ACCESO,
  DURACION_ACCESO_SEGUNDOS,
  firmaDeAcceso,
  igualesSeguro,
  modoPrivado,
} from "@/lib/acceso";

export type EstadoIngreso = { error: string | null };

/** Solo se vuelve a una pantalla de esta misma app (nunca a otro sitio). */
function destinoSeguro(valor: FormDataEntryValue | null) {
  const texto = typeof valor === "string" ? valor : "";
  return /^\/(?!\/)[\w\-/]*$/.test(texto) && !texto.startsWith("/ingresar") ? texto : "/conteo";
}

export async function ingresar(_previo: EstadoIngreso, datos: FormData): Promise<EstadoIngreso> {
  const destino = destinoSeguro(datos.get("volver"));
  if (!modoPrivado()) redirect(destino);

  const clave = String(datos.get("clave") ?? "").trim();
  const esperada = process.env.ACCESO_CLAVE ?? "";
  if (!clave || !igualesSeguro(clave, esperada)) {
    // Una pequeña espera frena a quien quiera probar claves al azar.
    await new Promise((r) => setTimeout(r, 1500));
    return { error: "Clave incorrecta." };
  }

  (await cookies()).set(COOKIE_ACCESO, await firmaDeAcceso(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_ACCESO_SEGUNDOS,
  });
  redirect(destino);
}
