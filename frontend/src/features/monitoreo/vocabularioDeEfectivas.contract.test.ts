// La entrevista que cuenta para la meta se llama "efectiva" en los cuatro tipos de estudio (24 dic 2026). "Válida" y
// "cuentan" eran otros nombres de la misma cifra. "Completa" es otra cosa: llegó al final del cuestionario.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const RAIZ = join(__dirname);
const OTRO_NOMBRE = [
  /[>"`](Cuentan( para la meta| por día| \/ meta)?|Válidas|Respuestas válidas)[<"`]/,
  /\} (válidas|que cuentan)\b[^.]*[<`]/,
];
// Nombres de columna que el motor o un archivo antiguo pueden traer: se leen, no se muestran.
const LECTURA_DE_COLUMNAS = /\["|\],|Validas/;

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) return e.name === "public" || e.name === "fixtures" ? [] : archivos(ruta);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [ruta] : [];
  });
}

// Con cuotas, lo que cuenta para la meta llega hasta la cuota de cada grupo y es menos que las efectivas: es otra cifra y
// lleva otro nombre (26 dic 2026).
const CON_TOPE_DE_CUOTA = new Set([
  "profiles/aulas/avance/PorFacultadAulas.tsx",
  "profiles/territorial/avance/DistritosDeAvance.tsx",
  "profiles/territorial/avance/Resumen.tsx",
  "profiles/territorial/avance/resumenModel.ts",
]);

it("ningún rótulo de Monitoreo usa otro nombre para la efectiva", () => {
  const rutas = archivos(RAIZ);
  expect(rutas.length).toBeGreaterThan(300);
  const hallazgos = rutas.filter((ruta) => !CON_TOPE_DE_CUOTA.has(ruta.slice(RAIZ.length + 1))).flatMap((ruta) =>
    readFileSync(ruta, "utf8").split("\n").flatMap((linea, i) => {
      const texto = linea.trim();
      if (/^(\/\/|\*|\/\*|\{\/\*)/.test(texto) || LECTURA_DE_COLUMNAS.test(texto)) return [];
      return OTRO_NOMBRE.some((patron) => patron.test(texto)) ? [`${ruta.slice(RAIZ.length + 1)}:${i + 1} ${texto.slice(0, 90)}`] : [];
    }));
  expect(hallazgos).toEqual([]);
});
