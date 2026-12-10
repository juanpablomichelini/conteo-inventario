// Genera public/ejemplo-stock.xlsx con stock INVENTADO para probar la app.
// Imita el formato de un export de stock de un ERP: artículo + lote + cantidad.
// Uso: npm run generar-ejemplo

import * as XLSX from "xlsx";
import { writeFileSync } from "node:fs";

// [artículo, lote, cantidad, descripción, unidad, ubicación]
// "*" = el artículo no maneja lotes.
const stock = [
  ["CH-SAE1010-2.00-1250", "C-24-0871", 2480, "Chapa acero SAE 1010 e=2,00 mm x 1250", "kg", "Depósito MP - Rack A1"],
  ["CH-SAE1010-2.00-1250", "C-24-0872", 2370, "Chapa acero SAE 1010 e=2,00 mm x 1250", "kg", "Depósito MP - Rack A1"],
  ["CH-SAE1010-3.20-1500", "C-24-0915", 3120, "Chapa acero SAE 1010 e=3,20 mm x 1500", "kg", "Depósito MP - Rack A2"],
  ["FL-GALV-120-1.60", "F-24-0344", 1975.5, "Fleje galvanizado 120 x 1,60 mm", "kg", "Depósito MP - Rack A3"],
  ["BU-ELAST-38X22", "*", 4200, "Buje elástico 38 x 22 mm", "pcs", "Depósito MP - Estante C1"],
  ["TOR-M8X25-8.8", "*", 12500, "Tornillo M8 x 25 cl. 8.8", "pcs", "Depósito MP - Gaveta D1"],
  ["TUE-M8-AUTOF", "*", 9800, "Tuerca autofrenante M8", "pcs", "Depósito MP - Gaveta D2"],
  ["SPM-4120007A0-2G1", "41230-1-1:1", 480, "Soporte de motor estampado", "pcs", "Planta - Prensas"],
  ["SPM-4120007A0-2G1", "41230-1-1:2", 515, "Soporte de motor estampado", "pcs", "Planta - Prensas"],
  ["SPM-4120007A0-2G1", "41517-2-1:1", 245, "Soporte de motor estampado", "pcs", "Planta - Soldadura"],
  ["BRZ-330250011C0-1H4", "41102-3-1:1", 190, "Brazo de suspensión mecanizado", "pcs", "Planta - Mecanizado"],
  ["BRZ-330250011C0-1H4", "41102-3-1:2", 190, "Brazo de suspensión mecanizado", "pcs", "Planta - Mecanizado"],
  ["TRV-150090023A0-1K0", "41388-1-2:1", 515, "Travesaño trasero soldado", "pcs", "Planta - Soldadura"],
  ["BKP-220180014B0-2D5", "41455-1-1:1", 750, "Bracket de paragolpes delantero", "pcs", "Depósito PT - Rack F1"],
  ["BKP-220180014B0-2D5", "41455-1-1:2", 750, "Bracket de paragolpes delantero", "pcs", "Depósito PT - Rack F1"],
  ["BKP-220180014B0-2D5", "41455-1-1:3", 380, "Bracket de paragolpes delantero", "pcs", "Depósito PT - Rack F1"],
  ["RFP-110060031C0-1L7", "41290-2-2:1", 720, "Refuerzo de puerta delantera", "pcs", "Depósito PT - Rack F2"],
  ["BBT-090040008A0-1M3", "41611-1-1:1", 600, "Base de batería con anclajes", "pcs", "Depósito PT - Rack F3"],
  ["BBT-090040008A0-1M3", "41611-1-1:2", 550, "Base de batería con anclajes", "pcs", "Depósito PT - Rack F3"],
  ["KSE-070030002A0-1N2", "41702-1-1:1", 265, "Kit soporte escape (3 piezas)", "pcs", "Depósito PT - Rack G1"],
];

const encabezados = ["Artículo", "Nº Lote", "Ctd Física", "Descripción", "Unidad", "Ubicación"];

const hoja = XLSX.utils.aoa_to_sheet([encabezados, ...stock]);
hoja["!cols"] = [{ wch: 24 }, { wch: 14 }, { wch: 11 }, { wch: 38 }, { wch: 8 }, { wch: 26 }];

const libro = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(libro, hoja, "Stock");

const salida = "public/ejemplo-stock.xlsx";
writeFileSync(salida, XLSX.write(libro, { type: "buffer", bookType: "xlsx" }));
console.log(`Listo: ${salida} (${stock.length} filas de stock inventadas)`);
