// Conexión a Supabase que se usa SOLO en el servidor.
// "server-only" hace fallar la compilación si este archivo se importa
// desde código que corre en el navegador, así la llave secreta nunca se filtra.
import "server-only";
import { createClient } from "@supabase/supabase-js";

export function crearClienteSupabase() {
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
