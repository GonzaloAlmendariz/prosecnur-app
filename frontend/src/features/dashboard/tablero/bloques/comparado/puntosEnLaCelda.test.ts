// @vitest-environment happy-dom
//
// Carrera comparada por Sexo (2026-11-27): "Ciencia Política y Gobierno" y "Relaciones Internacionales", en dos líneas, se
// montaban sobre la fila de abajo porque la fila se apretaba por debajo del alto de su rótulo. Ahora cada fila mide al
// menos su rótulo y, si no caben todas, las de abajo salen enteras con "y N más".
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { dejarFueraLosPuntos, filasQueEntran } from "./puntosEnLaCelda";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("alto de fila de los puntos comparados", () => {
  it("cada fila mide al menos lo que su rótulo, sin o con la geometría medida", () => {
    const puntos = leer("puntos.css");
    const reparto = leer("reparto/reparto.css");
    expect(puntos).toMatch(/\.tb-puntos \{[^}]*grid-template-rows:\s*auto repeat\(var\(--tb-filas-vistas, var\(--tb-filas, 5\)\), minmax\(auto, 4\.2em\)\) auto;/);
    expect(reparto).toMatch(/\.tb-puntos\.is-medido \{ grid-template-rows:\s*auto repeat\(var\(--tb-filas-vistas, var\(--tb-filas, 5\)\), minmax\(auto, 4\.2em\)\) auto;/);
    expect(puntos).toMatch(/\.tb-puntos-fila \{[^}]*min-height:\s*clamp\(1\.9em/);
    expect(puntos).toMatch(/\.tb-celda:not\(:fullscreen\) \.tb-puntos > \[data-fuera="si"\] \{ display: none; \}/);
  });

  it("entran tantas filas como quepan, y al menos una", () => {
    expect(filasQueEntran(6, (v) => v <= 6)).toBe(6);
    expect(filasQueEntran(6, (v) => v <= 4)).toBe(4);
    expect(filasQueEntran(6, () => false)).toBe(1);
    expect(filasQueEntran(0, () => false)).toBe(0);
  });
});

describe("filas fuera en la celda de la página", () => {
  let celda: HTMLElement;
  afterEach(() => celda?.remove());

  /** Una celda con su cuerpo de 4 filas de alto: cada fila visible ocupa una, y la nota "y N más" media. */
  function montar(rotulos: string[]) {
    celda = document.createElement("div");
    celda.className = "tb-celda";
    celda.innerHTML = `<div class="tb-bloque"><div class="tb-bloque-cuerpo"><div class="tb-puntos">${rotulos
      .map((r) => `<div class="tb-puntos-fila"><span class="tb-puntos-rot">${r}</span></div>`)
      .join("")}</div></div></div>`;
    document.body.appendChild(celda);
    const cuerpo = celda.querySelector<HTMLElement>(".tb-bloque-cuerpo")!;
    const caja = celda.querySelector<HTMLElement>(".tb-puntos")!;
    Object.defineProperty(cuerpo, "clientHeight", { get: () => 120 });
    Object.defineProperty(cuerpo, "scrollHeight", {
      get: () => caja.querySelectorAll('.tb-puntos-fila:not([data-fuera="si"])').length * 30 + (cuerpo.dataset.quedan ? 15 : 0),
    });
    return { cuerpo, caja };
  }

  it("con seis carreras y lugar para tres, salen las tres de abajo, enteras, y el cuerpo dice cuántas", () => {
    const { cuerpo, caja } = montar(["Antropología", "Ciencia Política y Gobierno", "Economía", "Finanzas", "Relaciones Internacionales", "Sociología"]);
    expect(dejarFueraLosPuntos(caja)).toBe(3);
    const fuera = [...caja.querySelectorAll<HTMLElement>(".tb-puntos-fila")].map((f) => f.dataset.fuera ?? "");
    expect(fuera).toEqual(["", "", "", "si", "si", "si"]);
    expect(cuerpo.dataset.quedan).toBe("3");
    expect(caja.style.getPropertyValue("--tb-filas-vistas")).toBe("3");
  });

  it("si caben todas, no marca nada", () => {
    const { cuerpo, caja } = montar(["Mujer", "Hombre"]);
    expect(dejarFueraLosPuntos(caja)).toBe(0);
    expect(cuerpo.hasAttribute("data-quedan")).toBe(false);
    expect(caja.style.getPropertyValue("--tb-filas-vistas")).toBe("");
  });
});
