/**
 * QA final de aulas, ítem 7: Selección con el vocabulario de la casa.
 *
 * En hsvg2026 la pestaña decía "Sortear con…", "Con qué se sortea y qué se
 * sorteó antes", "determinan el sorteo", "score del objetivo" y, en las celdas
 * de la certificación, "2025/CH 393". El término es "selección aleatoria"; el
 * puntaje se nombra en castellano; la cifra calibrada dice de qué estudio sale.
 *
 * Desde la tanda de redacción del 15 nov 2026 cubre toda la carpeta de aulas
 * (Objetivo, Método, Rerandomización, Simulación, Auditoría, Relato, avisos del
 * motor). Se recorre el AST: cuentan los literales de cadena, los trozos de
 * plantilla y el texto JSX. No cuentan los comentarios, los identificadores
 * (`metodoParaSortear`), las expresiones regulares que leen texto del motor
 * (`/balance del sorteo/`) ni las cadenas que son claves: un `case`, una
 * comparación, un tipo literal o el valor de `id`.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const CARPETA = path.resolve(__dirname, "..");
const SORTEO = /(?<![.\w-])[Ss]orte(?:o|os|a|an|ar|arse|ó|e|ado|ados|ada|adas|amos)(?![\wáéíóúñ])/;
const SCORE = /\bscore del\b/;

function fuentes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : fuentes(p);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [p] : [];
  });
}

const TEXTO = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.JsxText,
]);

/** Una cadena que funciona como clave, no como texto que se lee. */
function esClave(n: ts.Node): boolean {
  const p = n.parent;
  if (!p) return false;
  if (ts.isCaseClause(p) || ts.isLiteralTypeNode(p) || ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind)) return true;
  if (ts.isPropertyAssignment(p) && p.initializer === n && ts.isIdentifier(p.name) && ["id", "kind", "code", "clave"].includes(p.name.text)) return true;
  if (ts.isJsxAttribute(p) && ["className", "id", "data-escena"].includes(p.name.getText())) return true;
  if (ts.isElementAccessExpression(p)) return true;
  return false;
}

/** "archivo:línea: texto" de cada texto visible que nombra el sorteo o el score. */
export function textosVetados(archivo: string, codigo: string): string[] {
  const sf = ts.createSourceFile(archivo, codigo, ts.ScriptTarget.Latest, true, archivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: string[] = [];
  const visitar = (n: ts.Node) => {
    if (TEXTO.has(n.kind) && !esClave(n)) {
      const texto = n.getText(sf);
      if (SORTEO.test(texto) || SCORE.test(texto)) {
        out.push(`${archivo}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}: ${texto.trim().slice(0, 100)}`);
      }
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return out;
}

const rel = (f: string) => path.relative(CARPETA, f).split(path.sep).join("/");

describe("aulas: vocabulario de la casa", () => {
  it("el barrido ve la carpeta entera, con subcarpetas", () => {
    const vistos = fuentes(CARPETA).map(rel);
    expect(vistos.length).toBeGreaterThan(80);
    expect(vistos).toEqual(expect.arrayContaining([
      "AulasSeleccionTab.tsx",
      "AulasObjetivoTab.tsx",
      "avisosDelMotor.ts",
      "relato/escenas/EscenaSorteo.tsx",
    ]));
  });

  it("el detector ve el texto y deja pasar claves, identificadores y regex del motor", () => {
    expect(textosVetados("a.tsx", "const x = <p>Parámetros del sorteo</p>;")).toHaveLength(1);
    expect(textosVetados("a.ts", 'const t = `Se sortea con ${m}`;')).toHaveLength(1);
    expect(textosVetados("a.ts", 'const t = "score del objetivo";')).toHaveLength(1);
    expect(textosVetados("a.ts", 'const t = "conserva el modo con el que se sorteó.";')).toHaveLength(1);
    expect(textosVetados("a.ts", 'switch (id) { case "sorteo": break; }')).toEqual([]);
    expect(textosVetados("a.ts", 'type E = "sorteo" | "marco";')).toEqual([]);
    expect(textosVetados("a.ts", 'const e = { id: "sorteo" };')).toEqual([]);
    expect(textosVetados("a.ts", "const r = /balance del sorteo/i; const metodoParaSortear = 1;")).toEqual([]);
    expect(textosVetados("a.ts", "// el sorteo\nconst a = 1;")).toEqual([]);
  });

  it("ningún texto de aulas dice sorteo, sortear ni score", () => {
    const hallazgos = fuentes(CARPETA).flatMap((f) => textosVetados(rel(f), readFileSync(f, "utf8")));
    expect(hallazgos, 'Escribe "selección aleatoria", "seleccionar" o "puntaje".').toEqual([]);
  });

  it("la cifra calibrada no se rotula con año/CH", () => {
    expect(readFileSync(path.join(CARPETA, "CertificacionFacultadCard.tsx"), "utf8")).not.toMatch(/\}\/CH\b/);
  });

  it("el porcentaje de cobertura lleva espacio antes de %", () => {
    expect(readFileSync(path.join(CARPETA, "CoberturaObjetivoStrip.tsx"), "utf8")).toMatch(/pctConEspacio|\} %/);
  });
});
