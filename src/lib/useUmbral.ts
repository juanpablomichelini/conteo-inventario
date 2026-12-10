"use client";

import { useEffect, useState } from "react";
import { UMBRAL_POR_DEFECTO } from "./diferencias";
import { aNumero } from "./stock";

const CLAVE = "conteo-inventario:umbral";

/**
 * % de diferencia a partir del cual se marca un ítem para reconteo.
 * Se recuerda en este dispositivo y lo comparten Diferencias y Exportar.
 */
export function useUmbral() {
  const [texto, setTexto] = useState(String(UMBRAL_POR_DEFECTO));

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única al abrir
      if (guardado) setTexto(guardado);
    } catch {
      // Sin almacenamiento: queda el valor por defecto.
    }
  }, []);

  function cambiar(valor: string) {
    setTexto(valor);
    try {
      localStorage.setItem(CLAVE, valor);
    } catch {
      // Ignorar.
    }
  }

  const numero = aNumero(texto);
  const valido = numero !== null && numero >= 0 && numero <= 1000;

  return {
    texto,
    cambiar,
    valido,
    umbral: valido ? numero : UMBRAL_POR_DEFECTO,
  };
}
