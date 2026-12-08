import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite abrir el servidor de desarrollo desde el celular (misma red WiFi).
  // La dirección de la compu se configura en .env.local como IP_LOCAL.
  allowedDevOrigins: process.env.IP_LOCAL ? [process.env.IP_LOCAL] : [],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
