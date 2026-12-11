import type { MetadataRoute } from "next";

// Permite "Agregar a pantalla principal" en la colectora: abre directo en la pantalla de conteo.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Inventario General",
    short_name: "Inventario",
    description: "Carga de conteos de inventario desde la colectora.",
    start_url: "/conteo",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2563eb",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
