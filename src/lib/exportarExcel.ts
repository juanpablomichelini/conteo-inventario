// Arma y descarga el Excel con el resultado del inventario (corre en el navegador).
import { NOMBRE_ESTADO, linkMapa, resumir, type FilaConDiferencia } from "./diferencias";
import type { ConteoDetalle } from "./resultados";

function fechaParaNombre(fecha: Date) {
  const d = (n: number) => String(n).padStart(2, "0");
  return `${fecha.getFullYear()}-${d(fecha.getMonth() + 1)}-${d(fecha.getDate())}`;
}

const FORMATO_FECHA = { cellDates: true, dateNF: "dd/mm/yyyy hh:mm" } as const;

export async function descargarExcel(
  filas: FilaConDiferencia[],
  conteos: ConteoDetalle[],
  umbral: number,
) {
  const XLSX = await import("xlsx");
  const ahora = new Date();
  const resumen = resumir(filas);
  const anulados = conteos.filter((c) => c.estado === "anulado").length;

  // Hoja 1: resumen.
  const hojaResumen = XLSX.utils.aoa_to_sheet(
    [
      ["Resultado del inventario"],
      [],
      ["Exportado el", ahora],
      ["Marcar para reconteo si la diferencia supera (%)", umbral],
      [],
      ["Artículo + lote (total)", resumen.total],
      ["Contados", resumen.contados],
      ["Sin contar", resumen.sinContar],
      ["Para reconteo", resumen.reconteo],
      ["No están en el sistema", resumen.fueraSistema],
      [],
      ["Conteos activos", conteos.length - anulados],
      ["Conteos anulados", anulados],
    ],
    FORMATO_FECHA,
  );
  hojaResumen["!cols"] = [{ wch: 48 }, { wch: 18 }];

  // Hoja 2: diferencias por artículo + lote.
  const hojaDiferencias = XLSX.utils.json_to_sheet(
    filas.map((f) => ({
      Artículo: f.articulo,
      Lote: f.lote,
      Descripción: f.descripcion,
      Unidad: f.unidad,
      Ubicación: f.ubicacion,
      "Stock sistema": f.stockSistema ?? "",
      Contado: f.contado ?? "",
      Diferencia: f.diferencia ?? "",
      "Diferencia %": f.diferenciaPorcentaje ?? "",
      Estado: NOMBRE_ESTADO[f.estado],
      Tarjetas: f.tarjetas.join(", "),
      "Mapa (último escaneo)": f.posicion ? linkMapa(f.posicion) : "",
    })),
  );
  hojaDiferencias["!cols"] = [
    { wch: 24 }, { wch: 16 }, { wch: 36 }, { wch: 8 }, { wch: 22 }, { wch: 14 },
    { wch: 12 }, { wch: 12 }, { wch: 13 }, { wch: 22 }, { wch: 14 }, { wch: 46 },
  ];

  // Hoja 3: detalle de cada conteo (como la hoja Inventario_Planta).
  const hojaConteos = XLSX.utils.json_to_sheet(
    conteos.map((c) => ({
      "N° tarjeta": c.tarjeta,
      "Fecha y hora": new Date(c.contadoEn),
      Artículo: c.articulo,
      Lote: c.lote,
      Cantidad: c.cantidad,
      Unidad: c.unidad,
      Ubicación: c.ubicacion,
      Legajo: c.legajo,
      Estado: c.estado === "activo" ? "Activo" : "Anulado",
      "Motivo anulación": c.motivoAnulacion,
      "Anulado por": c.anuladoPor,
      "Fecha anulación": c.anuladoEn ? new Date(c.anuladoEn) : "",
      Observaciones: c.observaciones,
      Latitud: c.posicion?.latitud ?? "",
      Longitud: c.posicion?.longitud ?? "",
      "Precisión GPS (m)": c.posicion?.precisionM ?? "",
      Mapa: c.posicion ? linkMapa(c.posicion) : "",
      "QR etiqueta": c.qrEtiqueta,
      "ID dispositivo": c.idDispositivo,
    })),
    FORMATO_FECHA,
  );
  hojaConteos["!cols"] = [
    { wch: 10 }, { wch: 17 }, { wch: 24 }, { wch: 16 }, { wch: 10 }, { wch: 8 },
    { wch: 20 }, { wch: 10 }, { wch: 9 }, { wch: 24 }, { wch: 11 }, { wch: 17 },
    { wch: 24 }, { wch: 11 }, { wch: 11 }, { wch: 10 }, { wch: 46 }, { wch: 36 }, { wch: 38 },
  ];

  // Filtros en los encabezados.
  for (const hoja of [hojaDiferencias, hojaConteos]) {
    if (hoja["!ref"]) hoja["!autofilter"] = { ref: hoja["!ref"] };
  }

  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen");
  XLSX.utils.book_append_sheet(libro, hojaDiferencias, "Diferencias");
  XLSX.utils.book_append_sheet(libro, hojaConteos, "Conteos");

  XLSX.writeFile(libro, `inventario-${fechaParaNombre(ahora)}.xlsx`, { compression: true });
}
