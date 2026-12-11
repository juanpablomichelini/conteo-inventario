import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ACCESO, cookieValida, modoPrivado } from "@/lib/acceso";

/**
 * En la versión privada, nadie ve ninguna pantalla sin haber ingresado la clave.
 * (Además, cada lectura o escritura de la base vuelve a verificar la clave: ver supabase-servidor.ts.)
 */
export async function proxy(pedido: NextRequest) {
  if (!modoPrivado()) return NextResponse.next();

  if (await cookieValida(pedido.cookies.get(COOKIE_ACCESO)?.value)) {
    const respuesta = NextResponse.next();
    respuesta.headers.set("X-Robots-Tag", "noindex, nofollow");
    return respuesta;
  }

  // Pantallas: se manda a ingresar la clave. Todo lo demás (guardar, anular...) se rechaza.
  if (pedido.method === "GET") {
    const destino = new URL("/ingresar", pedido.url);
    destino.searchParams.set("volver", pedido.nextUrl.pathname);
    return NextResponse.redirect(destino);
  }
  return new NextResponse("Acceso no autorizado", { status: 401 });
}

export const config = {
  // Quedan afuera la pantalla de ingreso y los archivos que no tienen datos.
  matcher: ["/((?!ingresar|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest).*)"],
};
