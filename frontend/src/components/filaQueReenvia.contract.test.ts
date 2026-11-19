/**
 * **La fila que elige es toda ella el botón** (2026-11-19; tercera corrección del mismo defecto, ver
 * `feedback_el_contenedor_entero_es_el_boton`). Una tabla cuya primera celda (`<th scope="row">`) lleva un
 * `<button onClick>` para elegir o abrir la fila promete, con el hover de fila, que toda la fila responde. Esa
 * promesa se cumple marcando el `<tbody>` con `data-filas-reenvian` y `onClick={alClicDeFilaQueReenvia}` (o la fila
 * con `data-clic-delegado` si atiende su clic por su cuenta, como `FilaDeCaso`).
 *
 * Este contrato cuenta, por archivo, las filas que tienen el botón en la primera celda y no declaran el reenvío.
 * Lo existente queda como línea base por archivo (`filaQueReenvia.lineaBase.json`, con el motivo de cada una: la
 * acción del botón es secundaria, o la fila tiene varias acciones del mismo peso) y solo puede bajar. Un archivo
 * nuevo entra en cero. Regenerar los conteos: `FILA_QUE_REENVIA_LINEA_BASE=<ruta> vitest run <este archivo>`.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { parseSource, readSources } from "../test/contractSourceScan";

const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

type Hallazgo = { archivo: string; linea: number };

function apertura(nodo: ts.Node): ts.JsxOpeningLikeElement | null {
  if (ts.isJsxElement(nodo)) return nodo.openingElement;
  if (ts.isJsxSelfClosingElement(nodo)) return nodo;
  return null;
}

function tieneAtributo(op: ts.JsxOpeningLikeElement, nombre: string): boolean {
  return op.attributes.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === nombre);
}

function esScopeRow(op: ts.JsxOpeningLikeElement): boolean {
  return op.attributes.properties.some(
    (p) => ts.isJsxAttribute(p) && p.name.getText() === "scope" && p.initializer !== undefined && /^["{']*row["}']*$/.test(p.initializer.getText()),
  );
}

/** Un `<button onClick>` que cuelga del `th` sin pasar por otro elemento (sí por fragmentos y expresiones). */
function tieneBotonQueActua(th: ts.JsxElement): boolean {
  let hay = false;
  const buscar = (n: ts.Node) => {
    if (hay) return;
    const op = apertura(n);
    if (op) {
      if (op.tagName.getText() === "button" && tieneAtributo(op, "onClick")) hay = true;
      // Un fragmento es transparente; cualquier otro elemento corta la búsqueda: el botón no es hijo directo.
      if (!(ts.isJsxElement(n) && n.openingElement.tagName.getText() === "")) return;
    }
    ts.forEachChild(n, buscar);
  };
  th.children.forEach(buscar);
  return hay;
}

/** Las filas con botón en su primera celda que ni el `tbody` ni la propia fila declaran como reenvío. */
export function filasQuePrometenSinCumplir(sf: ts.SourceFile, archivo: string): Hallazgo[] {
  const out: Hallazgo[] = [];
  const visitar = (nodo: ts.Node, tbodyReenvia: boolean) => {
    const op = apertura(nodo);
    let reenvia = tbodyReenvia;
    if (op) {
      const etiqueta = op.tagName.getText();
      if (etiqueta === "tbody") reenvia = tieneAtributo(op, "data-filas-reenvian");
      if (etiqueta === "tr" && ts.isJsxElement(nodo) && !reenvia && !tieneAtributo(op, "data-clic-delegado")) {
        const celda = nodo.children.find((h): h is ts.JsxElement => {
          if (!ts.isJsxElement(h)) return false;
          return h.openingElement.tagName.getText() === "th" && esScopeRow(h.openingElement);
        });
        if (celda && tieneBotonQueActua(celda)) {
          out.push({ archivo, linea: sf.getLineAndCharacterOfPosition(op.getStart(sf)).line + 1 });
        }
      }
    }
    ts.forEachChild(nodo, (h) => visitar(h, reenvia));
  };
  visitar(sf, false);
  return out;
}

function parsear(codigo: string): ts.SourceFile {
  return ts.createSourceFile("caso.tsx", codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

type LineaBase = Record<string, { n: number; motivo: string }>;
const RUTA_LINEA_BASE = path.join(SRC, "components", "filaQueReenvia.lineaBase.json");
const base = JSON.parse(fs.readFileSync(RUTA_LINEA_BASE, "utf8")) as LineaBase;

describe("la fila que elige es toda ella el botón: casos rojos vistos", () => {
  it("una fila con botón en la primera celda y sin reenvío se cuenta", () => {
    const sf = parsear(`export const T = () => (
      <table><tbody>
        <tr><th scope="row"><button type="button" onClick={elegir}>Ana</button></th><td>1</td></tr>
      </tbody></table>
    );`);
    expect(filasQuePrometenSinCumplir(sf, "caso.tsx").map((h) => h.linea)).toEqual([3]);
  });

  it("el tbody marcado, la fila con clic delegado, la fila sin botón y el botón de otra celda no se cuentan", () => {
    const sf = parsear(`export const T = () => (<>
      <table><tbody data-filas-reenvian="" onClick={alClicDeFilaQueReenvia}>
        <tr><th scope="row"><button type="button" onClick={elegir}>Ana</button></th><td>1</td></tr>
      </tbody></table>
      <table><tbody>
        <tr data-clic-delegado="la fila atiende su clic"><th scope="row"><button type="button" onClick={elegir}>Ana</button></th></tr>
        <tr><th scope="row">Total</th><td>3</td></tr>
        <tr><th scope="row">Luis</th><td><button type="button" onClick={quitar}>x</button></td></tr>
        <tr><th scope="row"><span><button type="button" onClick={copiar}>c</button></span></th></tr>
      </tbody></table>
    </>);`);
    expect(filasQuePrometenSinCumplir(sf, "caso.tsx")).toEqual([]);
  });
});

describe("la fila que elige es toda ella el botón: árbol de src/", () => {
  it("ningún archivo suma filas sin reenvío sobre su línea base", { timeout: 180_000 }, () => {
    const fuentes = readSources([".tsx"]);
    // Centinela: si el barrido deja de encontrar archivos, el guard pasaría en verde sin mirar nada.
    expect(fuentes.length).toBeGreaterThan(500);
    const hallazgos = fuentes
      .filter((f) => f.text.includes("scope=\"row\"") || f.text.includes("scope='row'"))
      .flatMap((f) => filasQuePrometenSinCumplir(parseSource(f), f.relative.split(path.sep).join("/")));
    const actual: Record<string, number> = {};
    for (const h of hallazgos) actual[h.archivo] = (actual[h.archivo] ?? 0) + 1;
    if (process.env.FILA_QUE_REENVIA_LINEA_BASE) {
      const salida: LineaBase = {};
      for (const [a, n] of Object.entries(actual).sort()) salida[a] = { n, motivo: base[a]?.motivo ?? "PENDIENTE" };
      fs.writeFileSync(process.env.FILA_QUE_REENVIA_LINEA_BASE, JSON.stringify(salida, null, 2) + "\n");
    }
    const excesos: string[] = [];
    for (const [archivo, n] of Object.entries(actual)) {
      const tope = base[archivo]?.n ?? 0;
      if (n > tope) {
        const lineas = hallazgos.filter((h) => h.archivo === archivo).map((h) => h.linea).join(", ");
        excesos.push(`${archivo}: ${n} (línea base ${tope}), filas en ${lineas}`);
      }
    }
    expect(excesos, "Marca el tbody con data-filas-reenvian y onClick={alClicDeFilaQueReenvia} (components/filaQueReenvia.ts).").toEqual([]);
    // Ratchet: la línea base no guarda conteos que ya bajaron.
    const viejos = Object.entries(base)
      .filter(([archivo, { n }]) => (actual[archivo] ?? 0) < n)
      .map(([archivo, { n }]) => `${archivo}: ${n} → ${actual[archivo] ?? 0}`);
    expect(viejos, "Baja filaQueReenvia.lineaBase.json a lo medido.").toEqual([]);
    const sinMotivo = Object.entries(base).filter(([, { motivo }]) => !motivo.trim() || motivo === "PENDIENTE").map(([a]) => a);
    expect(sinMotivo, "Cada archivo de la línea base lleva el motivo por el que su fila no reenvía.").toEqual([]);
  });
});
