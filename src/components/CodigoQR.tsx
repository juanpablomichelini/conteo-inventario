"use client";

import { useEffect, useRef } from "react";

/** Dibuja un código QR (como imagen SVG) con el texto indicado. */
export default function CodigoQR({
  texto,
  tamano = 140,
}: {
  texto: string;
  tamano?: number;
}) {
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelado = false;
    import("@zxing/browser").then(({ BrowserQRCodeSvgWriter }) => {
      if (cancelado || !contenedor.current) return;
      const svg = new BrowserQRCodeSvgWriter().write(texto, tamano, tamano);
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", `Código QR de ${texto}`);
      contenedor.current.replaceChildren(svg);
    });
    return () => {
      cancelado = true;
    };
  }, [texto, tamano]);

  return (
    <div
      ref={contenedor}
      className="bg-white"
      style={{ width: tamano, height: tamano }}
    />
  );
}
