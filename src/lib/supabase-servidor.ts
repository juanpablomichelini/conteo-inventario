// Conexión a Supabase que se usa SOLO en el servidor.
// "server-only" hace fallar la compilación si este archivo se importa
// desde código que corre en el navegador, así la llave secreta nunca se filtra.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { COOKIE_ACCESO, cookieValida, modoPrivado } from "./acceso";

/**
 * Abre la conexión a la base. En la versión privada, antes verifica que quien
 * pide los datos haya ingresado la clave (segunda barrera, además de proxy.ts).
 */
export async function crearClienteSupabase() {
  if (modoPrivado()) {
    const cookie = (await cookies()).get(COOKIE_ACCESO)?.value;
    if (!(await cookieValida(cookie))) throw new Error("Acceso no autorizado.");
  }

  const url = process.env.SUPABASE_URL;
  const llaveSecreta = process.env.SUPABASE_SECRET_KEY;

  if (!url || !llaveSecreta) {
    throw new Error(
      "Faltan SUPABASE_URL o SUPABASE_SECRET_KEY. Copiá .env.example como .env.local y completalo.",
    );
  }

  return createClient(url, llaveSecreta, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
