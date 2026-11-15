/**
 * Oleada 3b, ítem 9 (C4): la cabecera de pestaña y el indicador de pasos se
 * desplazan con el contenido.
 *
 * Medido a 1024x600 sobre HSVG2026: la cabecera y el indicador quedaban fijos
 * encima de `.cmv2-tab-panel`, el único dueño del scroll, y a la pestaña le
 * quedaban 174 px de alto útil. En la maqueta el indicador se va con el
 * contenido. Este contrato falla si la cabecera vuelve a pintarse fuera de los
 * cinco paneles.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const here = path.dirname(fileURLToPath(import.meta.url));
const ruta = path.resolve(here, "UniversidadDesk.tsx");
const source = ts.createSourceFile(ruta, fs.readFileSync(ruta, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

function clases(tag: ts.JsxOpeningLikeElement): string[] {
  const attr = tag.attributes.properties.find(
    (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText(source) === "className",
  );
  return attr?.initializer && ts.isStringLiteral(attr.initializer) ? attr.initializer.text.split(/\s+/) : [];
}

function nombre(tag: ts.JsxOpeningLikeElement): string {
  return tag.tagName.getText(source);
}

const etiquetas: ts.JsxOpeningLikeElement[] = [];
(function visitar(nodo: ts.Node) {
  if (ts.isJsxOpeningElement(nodo) || ts.isJsxSelfClosingElement(nodo)) etiquetas.push(nodo);
  ts.forEachChild(nodo, visitar);
})(source);

/** Primer hijo con contenido (sin espacios en blanco) de un elemento JSX. */
function primerHijo(apertura: ts.JsxOpeningElement): ts.JsxChild | undefined {
  const elemento = apertura.parent as ts.JsxElement;
  return elemento.children.find((h) => !(ts.isJsxText(h) && !h.getText(source).trim()));
}

describe("UniversidadDesk: la cabecera de pestaña vive dentro del dueño del scroll", () => {
  const paneles = etiquetas.filter(
    (t): t is ts.JsxOpeningElement => ts.isJsxOpeningElement(t) && clases(t).includes("cmv2-tab-panel"),
  );

  it("hay cinco paneles y cada uno abre con la cabecera", () => {
    expect(paneles).toHaveLength(5);
    const variables = new Set<string>();
    for (const panel of paneles) {
      const hijo = primerHijo(panel);
      expect(hijo && ts.isJsxExpression(hijo), "el primer hijo del panel debe ser la cabecera").toBe(true);
      if (hijo && ts.isJsxExpression(hijo) && hijo.expression) variables.add(hijo.expression.getText(source));
    }
    expect(variables.size).toBe(1);
    const [variable] = [...variables];
    // La variable es la que guarda el UniversityTabHeader.
    const declaracion = source.statements.length
      ? source.getText().match(new RegExp(`const ${variable} =[^;]*UniversityTabHeader`, "s"))
      : null;
    expect(declaracion, `const ${variable} debe guardar el UniversityTabHeader`).not.toBeNull();
  });

  it("CONTROL: ningún UniversityTabHeader cuelga del desk fuera de los paneles", () => {
    const cabeceras = etiquetas.filter((t) => nombre(t) === "UniversityTabHeader");
    expect(cabeceras.length).toBeGreaterThan(0);
    for (const cabecera of cabeceras) {
      let n: ts.Node | undefined = cabecera.parent;
      let dentroDeDesk = false;
      while (n) {
        if (ts.isJsxElement(n) && clases(n.openingElement).includes("cmv2-desk")) dentroDeDesk = true;
        n = n.parent;
      }
      expect(dentroDeDesk, "la cabecera no puede ser hija directa del desk").toBe(false);
    }
  });
});
