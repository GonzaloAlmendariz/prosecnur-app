/**
 * Un nombre por cosa en Diseño y Recorridos (auditoría del editor, K6/T9): lo que la gente lee se dice "escena" y
 * "recorrido", nunca "lámina" ni "paso". Recorre las cadenas visibles de `features/dashboard/tablero/**` y de su catálogo
 * de navegación (texto de JSX, `aria-label`, `title`, `placeholder`, rótulos y avisos con más de una palabra). No cuentan
 * identificadores, claves de datos, nombres de archivo, importaciones ni comentarios.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(AQUI, "../../..");
const VETADOS = /\b(l[aá]minas?|pasos?)\b/i;
const ATRIBUTOS_VISIBLES = new Set(["aria-label", "title", "placeholder", "alt", "aria-description", "label"]);

/** Hallazgos vigentes en archivos de otra tanda; el lead los reparte y la lista debe quedar vacía. */
export const PENDIENTES: readonly { archivo: string; cadena: string }[] = [
  { archivo: "features/dashboard/tablero/modelo/maquetas.ts", cadena: "Gráfico a toda lámina" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "anotaciones del paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "Cada paso del recorrido debe ser un objeto con su id y su maqueta." },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "Cada recorrido debe ser un objeto con su id y sus pasos." },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "el bloque del paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "el ítem del paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "El patrón de lámina" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "el segundo bloque del paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "la imagen del paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "la página del paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "pasos del recorrido" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "un paso" },
  { archivo: "features/dashboard/tablero/modelo/normalizar.ts", cadena: "Un paso del recorrido" },
  { archivo: "features/dashboard/tablero/modelo/normalizarEscena.ts", cadena: "El paso mezcla la forma de una lámina ('" },
  { archivo: "features/dashboard/tablero/vista/AtajosDeSala.tsx", cadena: "Del dato al gráfico, paso atrás o terminar la presentación" },
  { archivo: "features/dashboard/tablero/vista/AtajosDeSala.tsx", cadena: "Escena anterior o paso atrás" },
  { archivo: "features/dashboard/tablero/vista/BarraDeSala.tsx", cadena: "No hay pasos anteriores." },
  { archivo: "features/dashboard/tablero/vista/BarraDeSala.tsx", cadena: "No hay pasos que rehacer." },
  { archivo: "features/dashboard/tablero/vista/BarraDeSala.tsx", cadena: "Paso atrás" },
  { archivo: "features/dashboard/tablero/vista/BarraDeSala.tsx", cadena: "Paso atrás (Retroceso)" },
  { archivo: "features/dashboard/tablero/vista/HiloDePasos.tsx", cadena: "1 paso anterior" },
  { archivo: "features/dashboard/tablero/vista/HiloDePasos.tsx", cadena: "Pasos" },
  { archivo: "features/dashboard/tablero/vista/HiloDePasos.tsx", cadena: "pasos anteriores" },
  { archivo: "features/dashboard/tablero/vista/maquetas/comun.tsx", cadena: "Elige uno en el panel de la lámina." },
  { archivo: "features/dashboard/tablero/vista/maquetas/comun.tsx", cadena: "La lámina no tiene bloque" },
  { archivo: "features/dashboard/tablero/vista/maquetas/Imagen.tsx", cadena: "Elige una en el panel de la lámina" },
  { archivo: "features/dashboard/tablero/vista/maquetas/Imagen.tsx", cadena: "Imagen de la lámina" },
  { archivo: "features/dashboard/tablero/vista/maquetas/Texto.tsx", cadena: "Escribe el titular y los puntos en el panel de la lámina." },
  { archivo: "features/dashboard/tablero/vista/Presentacion.tsx", cadena: "Siguiente paso o lámina" },
];

function archivos(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) archivos(p, out);
    else if (/\.tsx?$/.test(e.name) && !/\.(test|contract\.test)\.tsx?$/.test(e.name) && !/\/arnes\//.test(p)) out.push(p);
  }
  return out;
}

/** Cadenas que ve una persona en un archivo fuente. */
export function cadenasVisibles(archivo: string, fuente: string): string[] {
  const sf = ts.createSourceFile(archivo, fuente, ts.ScriptTarget.Latest, true, archivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: string[] = [];
  const visitar = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isImportTypeNode(n) || ts.isLiteralTypeNode(n)) return;
    if (ts.isJsxText(n)) {
      const t = n.text.replace(/\s+/g, " ").trim();
      if (t) out.push(t);
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      const padre = n.parent;
      const esClave = (ts.isPropertyAssignment(padre) && padre.name === n) || ts.isElementAccessExpression(padre) || ts.isCaseClause(padre);
      const esAtributo = ts.isJsxAttribute(padre) && ATRIBUTOS_VISIBLES.has(padre.name.getText());
      const esOtroAtributo = ts.isJsxAttribute(padre) && !esAtributo;
      const t = n.text.replace(/\s+/g, " ").trim();
      if (!esClave && !esOtroAtributo && t && !/^\.|tb-/.test(t) && (esAtributo || /\s/.test(t))) out.push(t);
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return out;
}

export function hallazgos(): { archivo: string; cadena: string }[] {
  const raices = [AQUI, path.join(SRC, "lib/navegacion/catalogos/dashboard.ts")];
  const lista = raices.flatMap((r) => (fs.statSync(r).isDirectory() ? archivos(r) : [r]));
  const out: { archivo: string; cadena: string }[] = [];
  for (const f of lista) {
    for (const c of cadenasVisibles(f, fs.readFileSync(f, "utf8"))) {
      if (VETADOS.test(c)) out.push({ archivo: path.relative(SRC, f), cadena: c });
    }
  }
  return out;
}

describe("vocabulario del tablero", () => {
  it("el detector distingue texto visible de identificadores y comentarios", () => {
    const f = [
      "// una lámina en un comentario",
      'const lamina = "lamina";',
      'const aviso = "Esta lámina ya no existe";',
      "export const x = <button aria-label=\"Grabar paso\" data-k=\"un paso\">Abrir{a}<b>3 pasos</b></button>;",
    ].join("\n");
    expect(cadenasVisibles("x.tsx", f)).toEqual(["Esta lámina ya no existe", "Grabar paso", "Abrir", "3 pasos"]);
  });

  it("ninguna cadena visible dice lámina ni paso", () => {
    const vigentes = hallazgos().filter((h) => !PENDIENTES.some((p) => p.archivo === h.archivo && p.cadena === h.cadena));
    expect(vigentes.map((h) => `${h.archivo}: "${h.cadena}"`)).toEqual([]);
  });

  it("los pendientes de otras tandas siguen siendo reales", () => {
    const todos = hallazgos();
    const rancios = PENDIENTES.filter((p) => !todos.some((h) => h.archivo === p.archivo && h.cadena === p.cadena));
    expect(rancios).toEqual([]);
  });
});
