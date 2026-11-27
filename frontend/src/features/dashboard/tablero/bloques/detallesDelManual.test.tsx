// @vitest-environment happy-dom
/**
 * Cuatro detalles del manual de estética del tablero (2026-11-26) que quedaban pendientes tras la primera aplicación:
 * 1. la cifra de una barra va pegada a su extremo, no en una columna a la derecha (sección 9);
 * 2. "Otros", "No sabe" y "No responde" van al final y en el gris residual (sección 3, regla 6);
 * 3. la cifra destacada lleva la unidad más chica al lado ("54.0 %", "21.7 años"; ajuste 8);
 * 4. el título de sección se apoya al pie de su celda de una fila, con el filete a 16 px de los bloques que encabeza.
 * La alineación a la izquierda de la cifra la vigila `cifraCentrada.test.ts`.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import type { Bloque } from "../modelo/tipos";
import { Barras } from "./Barras";
import { Cifra } from "./Cifra";
import { esResidual, residualesAlFinal } from "./opcionesResiduales";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const estilos = readFileSync(path.join(aqui, "manual.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Cuerpo de las reglas cuyo selector contiene `trozo` (también dentro de `@container`). */
function reglasCon(trozo: string): string {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = re.exec(estilos); m; m = re.exec(estilos)) if (m[1].includes(trozo)) out.push(m[2]);
  return out.join(" ");
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(elemento: React.ReactElement) {
  act(() => root.render(elemento));
}
const contexto = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba(), ...extra });

const vivienda = bloqueDePrueba("barras", { variables: ["A7"] }, { titulo: "Vivienda actual", formato: { orden: "mayor" } });
const r = resultadoDePrueba("frecuencia", 400, [
  ["1", "En casa de mis padres", 0.6825, 273, "publicable"],
  ["98", "No sabe", 0.12, 48, "publicable"],
  ["2", "En una pensión", 0.115, 46, "publicable"],
  ["70", "Otro (especifique)", 0.0825, 33, "publicable"],
]);

describe("1. cifra al extremo de la barra", () => {
  it("cada fila dice hasta dónde llega su barra y la lista reserva el largo de su cifra más larga", () => {
    pintar(<Barras bloque={vivienda} carga={{ estado: "listo", resultado: r }} contexto={contexto()} resaltado={null} />);
    const lista = host.querySelector<HTMLElement>(".tb-barras");
    expect(lista?.dataset.cifra).toBe("extremo");
    expect(Number(lista?.style.getPropertyValue("--tb-cifra-ch"))).toBe(`68.3${E}%`.length);
    const primera = host.querySelector<HTMLElement>(".tb-barra");
    expect(Number(primera?.style.getPropertyValue("--tb-extremo"))).toBeCloseTo(0.6825, 4);
  });

  it("la hoja pone la cifra en la columna de la pista, tras el extremo, y quita la columna de cifras", () => {
    const valor = reglasCon('.tb-barras[data-cifra="extremo"] > .tb-barra > .tb-barra-valor');
    expect(valor).toMatch(/grid-column:\s*-2 \/ -1/);
    expect(valor).toMatch(/margin-left:\s*calc\(var\(--tb-extremo, 0\) \* \(100% - var\(--tb-cifra-reserva\)\) \+ 6px\)/);
    expect(reglasCon('.tb-barras[data-cifra="extremo"] > .tb-barra > .tb-barra-pista')).toMatch(/margin-right:\s*var\(--tb-cifra-reserva\)/);
    const columnas = reglasCon('.tb-barras[data-cifra="extremo"]:not(.is-ranking)');
    expect(columnas).toMatch(/grid-template-columns:\s*fit-content\(50%\) minmax\(40px, 1fr\);/);
    expect(columnas).not.toMatch(/minmax\(48px, auto\)/);
  });
});

describe("2. opciones residuales al final y en gris", () => {
  it("las no sustantivas de la pregunta y los rótulos de residual van al final, en su orden, con la clase del gris", () => {
    const ctx = contexto({ listas: { A7: { lista: "vivienda", escala: false, opciones: ["1", "2", "70", "98"], noSustantivas: ["98"] } } });
    pintar(<Barras bloque={vivienda} carga={{ estado: "listo", resultado: r }} contexto={ctx} resaltado={null} />);
    const filas = [...host.querySelectorAll<HTMLElement>(".tb-barra")];
    expect(filas.map((f) => f.querySelector(".tb-barra-rot")?.textContent)).toEqual(["En casa de mis padres", "En una pensión", "No sabe", "Otro (especifique)"]);
    expect(filas.map((f) => f.classList.contains("is-residual"))).toEqual([false, false, true, true]);
    expect(reglasCon(".tb-barra.is-residual")).toMatch(/--tb-barra:\s*var\(--pulso-tablero-cat-residual\)/);
  });

  it("reúsa la regla del motor: el patrón de residual con contenido y la agrupación Otros", () => {
    const ninguna = new Set<string>();
    expect(esResidual({ codigo: "5", etiqueta: "Ninguna de las anteriores" }, ninguna)).toBe(true);
    expect(esResidual({ codigo: "_otros", etiqueta: "Otros" }, ninguna)).toBe(true);
    expect(esResidual({ codigo: "3", etiqueta: "Otorrinolaringología" }, ninguna)).toBe(false);
    expect(residualesAlFinal([{ codigo: "9", etiqueta: "Otra" }, { codigo: "1", etiqueta: "Sí" }], ninguna).map((c) => c.codigo)).toEqual(["1", "9"]);
  });
});

describe("3. unidad más chica al lado de la cifra", () => {
  it("un porcentaje escribe el número y la unidad aparte; el texto accesible es la cifra entera", () => {
    const mujeres: Bloque = bloqueDePrueba("cifra", { variables: ["sexo"] }, { titulo: "Sexo", codigo: "1" });
    const rs = resultadoDePrueba("frecuencia", 400, [["1", "Mujer", 0.54, 216, "publicable"], ["2", "Hombre", 0.46, 184, "publicable"]]);
    pintar(<Cifra bloque={mujeres} carga={{ estado: "listo", resultado: rs }} contexto={contexto()} resaltado={null} />);
    expect(host.querySelector(".tb-cifra-cuenta")?.textContent).toBe("54.0");
    expect(host.querySelector(".tb-cifra-unidad")?.textContent).toBe(`${E}%`);
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe(`54.0${E}%`);
    expect(host.querySelector(".tb-cifra-cuenta")?.getAttribute("aria-label")).toBe(`54.0${E}%`);
  });

  it("un promedio lleva la unidad que escribió el analista", () => {
    const edad: Bloque = bloqueDePrueba("cifra", { medida: "media", variables: ["A4"] }, { titulo: "Edad", unidad: "años" });
    const rm = resultadoDePrueba("media", 400, [["media", "Media", 21.74, 400, "publicable", 400]]);
    pintar(<Cifra bloque={edad} carga={{ estado: "listo", resultado: rm }} contexto={contexto()} resaltado={null} />);
    expect(host.querySelector(".tb-cifra-unidad")?.textContent).toBe(`${E}años`);
    expect(host.querySelector(".tb-cifra-cuenta")?.getAttribute("aria-label")).toBe(`21.7${E}años`);
  });
});

describe("4. aire bajo el título de sección", () => {
  // Decisión del 2026-11-27: el título y su filete van al pie de la celda, que mide una fila; el aire libre queda arriba
  // y bajo el filete quedan 16 px (4 dentro de la celda y 12 entre filas), no los 40 que dejaba el título arriba en dos filas.
  it("el encabezado se apoya al pie de su celda, sin aire propio encima", () => {
    const seccion = reglasCon(":where(.tb-celda, .tablero-celda-contenido) > .tb-bloque.tb-seccion");
    expect(seccion).toMatch(/align-self:\s*flex-end/);
    // 16 px del filete a la tarjeta: 4 px dentro de la celda y 12 entre filas.
    expect(seccion).toMatch(/margin-bottom:\s*4px/);
    expect(seccion).toMatch(/padding-block:\s*0 8px/);
    expect(seccion).not.toMatch(/--tb-aire-sobre-seccion/);
    // La hoja se carga en el editor y en el visor publicado.
    expect(readFileSync(path.join(aqui, "../TableroModulo.tsx"), "utf8")).toContain('import "./bloques/manual.css";');
    expect(readFileSync(path.join(aqui, "../../../../visor-tablero/main.tsx"), "utf8")).toContain('import "../features/dashboard/tablero/bloques/manual.css";');
  });
});
