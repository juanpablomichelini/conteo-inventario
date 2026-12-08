// Genera public/ejemplo-items.xlsx con ítems INVENTADOS para probar la app.
// Uso: npm run generar-ejemplo

import * as XLSX from "xlsx";
import { writeFileSync } from "node:fs";

const MP = "Materia prima";
const EP = "En proceso";
const PT = "Producto terminado";

// [código, descripción, tipo, unidad, ubicación, stock del sistema]
const items = [
  ["MP-0001", "Chapa acero SAE 1010 e=2,0 mm", MP, "kg", "Depósito MP - Rack A1", 4850],
  ["MP-0002", "Chapa acero SAE 1010 e=3,2 mm", MP, "kg", "Depósito MP - Rack A2", 3120],
  ["MP-0003", "Fleje acero galvanizado 120 mm", MP, "kg", "Depósito MP - Rack A3", 1975.5],
  ["MP-0004", "Barra redonda SAE 1045 Ø25 mm", MP, "m", "Depósito MP - Rack B1", 640],
  ["MP-0005", "Tubo estructural 40x40x2 mm", MP, "m", "Depósito MP - Rack B2", 385],
  ["MP-0006", "Alambre MIG ER70S-6 Ø1,0 mm", MP, "kg", "Depósito MP - Estante C1", 290],
  ["MP-0007", "Pintura en polvo negra epoxi", MP, "kg", "Depósito MP - Estante C2", 410],
  ["MP-0008", "Tornillo M8x25 cabeza hexagonal", MP, "un", "Depósito MP - Gaveta D1", 12500],
  ["MP-0009", "Tuerca autofrenante M8", MP, "un", "Depósito MP - Gaveta D2", 9800],
  ["EP-0101", "Soporte de motor estampado (sin soldar)", EP, "un", "Planta - Prensas", 1240],
  ["EP-0102", "Brazo de suspensión mecanizado", EP, "un", "Planta - Mecanizado", 380],
  ["EP-0103", "Travesaño trasero soldado (sin pintar)", EP, "un", "Planta - Soldadura", 515],
  ["EP-0104", "Bracket de paragolpes cortado", EP, "un", "Planta - Corte láser", 2260],
  ["EP-0105", "Refuerzo de puerta plegado", EP, "un", "Planta - Plegado", 870],
  ["EP-0106", "Base de batería estampada", EP, "un", "Planta - Prensas", 1430],
  ["PT-1001", "Soporte de motor pintado completo", PT, "un", "Depósito PT - Rack E1", 960],
  ["PT-1002", "Brazo de suspensión con buje", PT, "un", "Depósito PT - Rack E2", 310],
  ["PT-1003", "Travesaño trasero pintado", PT, "un", "Depósito PT - Rack E3", 445],
  ["PT-1004", "Bracket de paragolpes delantero", PT, "un", "Depósito PT - Rack F1", 1880],
  ["PT-1005", "Refuerzo de puerta delantera izquierda", PT, "un", "Depósito PT - Rack F2", 720],
  ["PT-1006", "Refuerzo de puerta delantera derecha", PT, "un", "Depósito PT - Rack F2", 705],
  ["PT-1007", "Base de batería con anclajes", PT, "un", "Depósito PT - Rack F3", 1150],
  ["PT-1008", "Kit soporte escape (3 piezas)", PT, "kit", "Depósito PT - Rack G1", 265],
  ["PT-1009", "Tapa protectora de cárter", PT, "un", "Depósito PT - Rack G2", 590],
];

const encabezados = [
  "Código",
  "Descripción",
  "Tipo",
  "Unidad",
  "Ubicación",
  "Stock sistema",
];

const hoja = XLSX.utils.aoa_to_sheet([encabezados, ...items]);
hoja["!cols"] = [
  { wch: 10 },
  { wch: 42 },
  { wch: 20 },
  { wch: 8 },
  { wch: 26 },
  { wch: 14 },
];

const libro = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(libro, hoja, "Ítems");

const salida = "public/ejemplo-items.xlsx";
writeFileSync(salida, XLSX.write(libro, { type: "buffer", bookType: "xlsx" }));
console.log(`Listo: ${salida} (${items.length} ítems inventados)`);
