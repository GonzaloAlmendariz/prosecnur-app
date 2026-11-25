// @vitest-environment happy-dom
/**
 * Tabla comparada y fila comparada con muchos grupos (prueba con un estudio real, 2026-11-24): una tabla de 7 grupos se
 * salía a lo ancho de su caja y los rótulos de fila quedaban en una palabra con puntos. Ahora los rótulos se parten en
 * hasta tres líneas, la letra de las cifras baja por escalones y, si aun así no cabe, los grupos van en dos bloques de
 * columnas con la cabecera, el Total y los rótulos repetidos.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { repartirEnBloques, siguienteAjuste } from "./anchoDeTabla";
import { armarComparado } from "./comparado";
import { TablaComparada } from "./TablaComparada";

describe("la escalera", () => {
  it("reparte los grupos en bloques seguidos y parejos", () => {
    expect(repartirEnBloques([1, 2, 3, 4, 5, 6, 7], 2)).toEqual([[1, 2, 3, 4], [5, 6, 7]]);
    expect(repartirEnBloques([1, 2], 1)).toEqual([[1, 2]]);
    expect(repartirEnBloques([1], 2)).toEqual([[1]]);
  });

  it("baja la letra antes de partir; parte solo si ni con la menor cabe", () => {
    const uno = { escalon: 0, bloques: 1 };
    expect(siguienteAjuste(uno, (e) => e >= 1, 7).ajuste).toEqual({ escalon: 1, bloques: 1 });
    expect(siguienteAjuste(uno, () => false, 7).ajuste).toEqual({ escalon: 0, bloques: 2 });
    expect(siguienteAjuste({ escalon: 0, bloques: 2 }, () => false, 7).ajuste).toEqual({ escalon: 2, bloques: 2 });
    expect(siguienteAjuste(uno, () => true, 7).ajuste).toBe(uno);
    // Un solo grupo no se parte.
    expect(siguienteAjuste(uno, () => false, 1).ajuste).toEqual({ escalon: 2, bloques: 1 });
  });

  it("la hoja parte los rótulos de fila en hasta tres líneas, sin cortar palabras", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tabla.css"), "utf8");
    for (const clase of ["tb-tabla-cmp-rot", "tb-filacmp-rot"]) {
      const regla = new RegExp(`\\.${clase}\\s*\\{([^}]*)\\}`).exec(hoja)?.[1] ?? "";
      expect(regla).toMatch(/line-clamp:\s*3/);
      expect(regla).not.toMatch(/break-word|break-all/);
    }
    expect(hoja).toMatch(/data-escalon="2"\]/);
  });
});

const GRUPOS: [string, string][] = [["1", "Lima Norte"], ["2", "Lima Sur"], ["3", "Lima Este"], ["4", "Lima Centro"], ["5", "Callao"], ["6", "Lima Metropolitana y Lima provincias"], ["7", "Resto del país"]];

function cruce(): Resultado {
  const r = normalizarResultado({
    medida: "cruce", variables: ["P1"], cruce: "zona", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 1260, avisos: [],
    celdas: GRUPOS.flatMap(([sc, se]) => [["1", "De acuerdo"], ["2", "En desacuerdo"]].map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: 0.4 + i / 10, n: null, denominador: 180, estado: "publicable" }))),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

let host: HTMLDivElement;
let root: Root;
const desc = {
  scroll: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth"),
  client: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth"),
};
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // Caja de 600 px; cada columna de grupo pide 90 px y los rótulos 160: con 7 grupos más el Total no caben en una tabla
  // ni con la letra menor; en dos, caben con el primer escalón.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get(this: HTMLElement) { return this.classList.contains("tb-tabla-cmp-marco") ? 600 : 0; } });
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
    configurable: true,
    get(this: HTMLElement) {
      if (!this.classList.contains("tb-tabla-cmp-marco")) return 0;
      // Cada escalón de letra le quita 8 px a cada columna.
      const columna = 90 - 8 * Number(this.dataset.escalon ?? 0);
      const anchos = [...this.querySelectorAll("table")].map((t) => 160 + t.querySelectorAll("thead th.is-num").length * columna);
      return Math.max(...anchos);
    },
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  if (desc.scroll) Object.defineProperty(HTMLElement.prototype, "scrollWidth", desc.scroll);
  if (desc.client) Object.defineProperty(HTMLElement.prototype, "clientWidth", desc.client);
});

it("siete grupos que no caben van en dos tablas, cada una con su cabecera, el Total y los rótulos de fila", () => {
  const bloque = bloqueDePrueba("tabla", { medida: "cruce", cruce: "zona" });
  const r = cruce();
  const datos = armarComparado(r, null, bloque, { insuficiente: 30 });
  act(() => root.render(<TablaComparada bloque={bloque} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} datos={datos} />));
  const tablas = [...host.querySelectorAll("table.tb-tabla-cmp")];
  expect(tablas).toHaveLength(2);
  const cabeceras = tablas.map((t) => [...t.querySelectorAll("thead th.is-num .tb-tabla-cmp-nombre")].map((x) => x.textContent));
  expect(cabeceras[0]).toEqual(["Total", "Lima Norte", "Lima Sur", "Lima Este", "Lima Centro"]);
  expect(cabeceras[1]).toEqual(["Total", "Callao", "Lima Metropolitana y Lima provincias", "Resto del país"]);
  for (const t of tablas) expect([...t.querySelectorAll("tbody th")].map((x) => x.textContent)).toEqual(["De acuerdo", "En desacuerdo"]);
  expect(host.querySelector(".tb-tabla-cmp-marco")?.getAttribute("data-escalon")).toBe("1");
});
