// Arma y descarga el Excel con el resultado del inventario (corre en el navegador).
import {
  NOMBRE_ESTADO,
  resumir,
  type FilaConDiferencia,
} from "./diferencias";
import { NOMBRE_TIPO } from "./items";
import type { ConteoDetalle } from "./resultados";

function fechaParaNombre(fecha: Date) {
  const d = (n: number) => String(n).padStart(2, "0");
  return `${fecha.getFullYear()}-${d(fecha.getMonth() + 1)}-${d(fecha.getDate())}`;
}

export async function descargarExcel(
  filas: FilaConDiferencia[],
  conteos: ConteoDetalle[],
  umbral: number,
) {
  const XLSX = await import("xlsx");
  const ahora = new Date();
  const resumen = resumir(filas);

  // Hoja 1: resumen.
  const hojaResumen = XLSX.utils.aoa_to_sheet([
    ["Resultado del inventario"],
    [],
    ["Exportado el", ahora],
    ["Marcar para reconteo si la diferencia supera (%)", umbral],
    [],
    ["Ítems", resumen.total],
    ["Contados", resumen.contados],
    ["Sin contar", resumen.sinContar],
    ["Para reconteo", resumen.reconteo],
    ["Conteos registrados", conteos.length],
  ], { cellDates: true, dateNF: "dd/mm/yyyy hh:mm" });
  hojaResumen["!cols"] = [{ wch: 48 }, { wch: 18 }];

  // Hoja 2: diferencias por ítem.
  const hojaDiferencias = XLSX.utils.json_to_sheet(
    filas.map((f) => ({
      Código: f.codigo,
      Descripción: f.descripcion,
      Tipo: NOMBRE_TIPO[f.tipo],
      Unidad: f.unidad,
      Ubicación: f.ubicacion,
      "Stock sistema": f.stockSistema,
      Contado: f.contado ?? "",
      Diferencia: f.diferencia ?? "",
      "Diferencia %": f.diferenciaPorcentaje ?? "",
      Estado: NOMBRE_ESTADO[f.estado],
      "Cantidad de conteos": f.cantidadConteos,
    })),
  );
  hojaDiferencias["!cols"] = [
    { wch: 10 }, { wch: 42 }, { wch: 20 }, { wch: 8 }, { wch: 26 },
    { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 13 }, { wch: 12 }, { wch: 10 },
  ];

  // Hoja 3: detalle de cada conteo.
  const hojaConteos = XLSX.utils.json_to_sheet(
    conteos.map((c) => ({
      "Fecha y hora": new Date(c.contadoEn),
      Código: c.codigo,
      Descripción: c.descripcion,
      Cantidad: c.cantidad,
      Unidad: c.unidad,
      Ubicación: c.ubicacion,
      "Contado por": c.contadoPor,
    })),
    { cellDates: true, dateNF: "dd/mm/yyyy hh:mm" },
  );
  hojaConteos["!cols"] = [
    { wch: 17 }, { wch: 10 }, { wch: 42 }, { wch: 10 }, { wch: 8 }, { wch: 26 }, { wch: 20 },
  ];

  // Filtros en los encabezados.
  for (const hoja of [hojaDiferencias, hojaConteos]) {
    if (hoja["!ref"]) hoja["!autofilter"] = { ref: hoja["!ref"] };
  }

  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen");
  XLSX.utils.book_append_sheet(libro, hojaDiferencias, "Diferencias");
  XLSX.utils.book_append_sheet(libro, hojaConteos, "Conteos");

  XLSX.writeFile(libro, `inventario-${fechaParaNombre(ahora)}.xlsx`, {
    compression: true,
  });
}
