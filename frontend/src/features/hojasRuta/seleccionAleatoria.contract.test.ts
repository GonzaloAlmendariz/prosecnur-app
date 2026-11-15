// Z16 (a): CLAUDE.md pide el término del oficio, "selección aleatoria", y no "sorteo". Hojas de ruta decía "Sortea de
// nuevo", "Sorteo de manzanas" y "UMP sorteadas" en unas noventa cadenas visibles; pasaron a "selección" el 15 nov 2026.
// Recorre el AST de cada .ts/.tsx de producción del feature: literales de cadena, trozos de plantilla y texto JSX. Los
// comentarios no son nodos, así que no cuentan. Quedan fuera los identificadores: importaciones, claves de objeto,
// `case`, tipos literales, palabras sueltas en minúscula sin espacio ("sorteo", "sorteada": claves de estado y
// discriminantes) y listas de clases o rutas ("hr-sorteo-v1", "hojas-ruta/cifras-sorteo").
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const SORTEO = /sorte/i;

function fuentes(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : fuentes(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts") ? [p] : [];
  });
}

/** Palabra suelta en minúscula: clave de estado o discriminante, no texto. */
const esPalabraClave = (t: string) => /^[a-z0-9_]+$/.test(t);
/** Lista de clases CSS, rutas o claves con guion: todas sus piezas llevan "-", "_", "/" o ".". */
const esListaDeClaves = (t: string) =>
  /^[a-z0-9_\-/. ]+$/.test(t) && t.trim().split(/\s+/).every((w) => !/^[a-z0-9]+$/.test(w) && /[-_/.]/.test(w));

function esIdentificador(n: ts.Node): boolean {
  const p = n.parent;
  return (
    ts.isImportDeclaration(p) ||
    ts.isExportDeclaration(p) ||
    ts.isLiteralTypeNode(p) ||
    ts.isCaseClause(p) ||
    ts.isElementAccessExpression(p) ||
    ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p)) && p.name === n)
  );
}

/** Textos visibles con "sorte" en una fuente, como `línea: "texto"`. */
function textosConSorteo(fuente: string, archivo = "x.tsx"): string[] {
  const sf = ts.createSourceFile(archivo, fuente, ts.ScriptTarget.Latest, true, archivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const hallazgos: string[] = [];
  const visitar = (n: ts.Node): void => {
    let texto: string | null = null;
    let suelto = false;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (!esIdentificador(n)) texto = n.text;
      suelto = true;
    } else if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      texto = n.text;
    } else if (ts.isJsxText(n)) {
      texto = n.text;
    }
    if (texto && SORTEO.test(texto) && !esListaDeClaves(texto) && !(suelto && esPalabraClave(texto))) {
      const { line } = sf.getLineAndCharacterOfPosition(n.getStart());
      hallazgos.push(`${line + 1}: ${JSON.stringify(texto.replace(/\s+/g, " ").trim())}`);
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return hallazgos;
}

describe('Hojas de ruta dice "selección aleatoria", no "sorteo" (Z16)', () => {
  it("el detector ve el texto visible y deja pasar los identificadores", () => {
    const rojo = [
      'const a = <PulsoButton>Sortear de nuevo</PulsoButton>;',
      'const b = { titulo: "Sorteo de manzanas" };',
      "const c = `${n} UMP sorteada${n === 1 ? \"\" : \"s\"}`;",
      'const d = <section aria-label="Distritos sorteados" />;',
      'const e = "sin sorteo";',
    ].join("\n");
    expect(textosConSorteo(rojo)).toHaveLength(5);
    const verde = [
      'import { aplicarSorteo } from "./manzanas/sorteo";',
      'const f = { sorteo: "Selección aleatoria" };',
      'if (g === "sorteo") hacer();',
      'const h = <section className="hr-sorteo-v1 hr-regla-piloto" data-x="hojas-ruta/cifras-sorteo" />;',
      "// Sortea de nuevo: un comentario no se ve",
      'switch (k) { case "sorteada": break; }',
    ].join("\n");
    expect(textosConSorteo(verde)).toEqual([]);
  });

  it("el barrido ve el feature", () => {
    expect(fuentes(aqui).length).toBeGreaterThan(30);
  });

  it('ningún texto visible del feature dice "sorteo", "sortea" ni "sorteada"', () => {
    const hallazgos = fuentes(aqui).flatMap((f) =>
      textosConSorteo(fs.readFileSync(f, "utf8"), f).map((h) => `${path.relative(aqui, f).split(path.sep).join("/")}:${h}`),
    );
    expect(hallazgos, 'Sustantivo "selección aleatoria" o "selección"; verbo "seleccionar".').toEqual([]);
  });
});
