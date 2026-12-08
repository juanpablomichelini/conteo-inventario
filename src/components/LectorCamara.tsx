"use client";

import { useEffect, useRef, useState } from "react";
import type { DecodeHintType as TipoPista } from "@zxing/library";

type Props = {
  /** Se llama una sola vez, con el texto del código leído. */
  onLeido: (codigo: string) => void;
  onCerrar: () => void;
};

/** Traduce los errores de la cámara a algo entendible. */
function mensajeDeError(error: unknown): string {
  const nombre = error instanceof Error ? error.name : "";
  if (nombre === "NotAllowedError" || nombre === "SecurityError") {
    return "No hay permiso para usar la cámara. Habilitalo en la configuración del navegador y volvé a intentar.";
  }
  if (nombre === "NotFoundError" || nombre === "OverconstrainedError") {
    return "No se encontró ninguna cámara en este dispositivo.";
  }
  if (nombre === "NotReadableError") {
    return "La cámara está siendo usada por otra aplicación. Cerrala y volvé a intentar.";
  }
  return "No se pudo abrir la cámara. Podés escribir el código a mano.";
}

/**
 * Abre la cámara trasera a pantalla completa y lee códigos de barras o QR.
 * Usa la librería ZXing, que se descarga recién cuando se abre el lector.
 */
export default function LectorCamara({ onLeido, onCerrar }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const alLeer = useRef(onLeido);
  const [error, setError] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(true);

  useEffect(() => {
    alLeer.current = onLeido;
  }, [onLeido]);

  useEffect(() => {
    let cancelado = false;
    let yaLeido = false;
    let detener: (() => void) | undefined;

    async function iniciar() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError(
          "La cámara solo funciona en conexiones seguras (https). Abrí la app desde su dirección https.",
        );
        setIniciando(false);
        return;
      }

      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
          await Promise.all([import("@zxing/browser"), import("@zxing/library")]);

        const formatos = [
          BarcodeFormat.CODE_128,
          BarcodeFormat.CODE_39,
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.ITF,
          BarcodeFormat.QR_CODE,
          BarcodeFormat.DATA_MATRIX,
        ];
        const pistas = new Map<TipoPista, unknown>([
          [DecodeHintType.POSSIBLE_FORMATS, formatos],
        ]);
        const lector = new BrowserMultiFormatReader(pistas, {
          delayBetweenScanAttempts: 150,
        });

        if (cancelado || !video.current) return;

        const controles = await lector.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } }, audio: false },
          video.current,
          (resultado, _errorDeLectura, ctrl) => {
            if (!resultado || yaLeido) return;
            yaLeido = true;
            ctrl.stop();
            navigator.vibrate?.(150);
            alLeer.current(resultado.getText().trim());
          },
        );
        detener = () => controles.stop();
        if (cancelado) detener();
      } catch (e) {
        if (!cancelado) setError(mensajeDeError(e));
      } finally {
        if (!cancelado) setIniciando(false);
      }
    }

    iniciar();
    return () => {
      cancelado = true;
      detener?.();
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Escanear código con la cámara"
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
    >
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={video}
          className="h-full w-full object-cover"
          muted
          playsInline
        />
        {!error && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-48 w-72 max-w-[85%] rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        <p className="absolute inset-x-0 top-6 px-4 text-center text-lg font-semibold drop-shadow">
          {error ?? (iniciando ? "Abriendo la cámara…" : "Apuntá al código de barras o QR")}
        </p>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={onCerrar}
          className="min-h-16 w-full rounded-xl bg-white text-xl font-semibold text-black"
        >
          {error ? "Volver y escribir el código" : "Cerrar cámara"}
        </button>
      </div>
    </div>
  );
}
