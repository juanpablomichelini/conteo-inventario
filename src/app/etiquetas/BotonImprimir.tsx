"use client";

export default function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="min-h-14 rounded-xl bg-blue-600 px-6 text-lg font-semibold text-white hover:bg-blue-700 sm:max-w-xs"
    >
      Imprimir etiquetas
    </button>
  );
}
