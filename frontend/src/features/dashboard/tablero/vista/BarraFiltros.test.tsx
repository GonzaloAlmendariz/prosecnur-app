// @vitest-environment happy-dom
/**
 * Barra de filtros del lector: tres formas, hasta dos filtros y ningún número
 * de casos por categoría (ADR 0151 §7).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FiltroActivo } from "../modelo/contratoVista";
import { BarraFiltros, filtrosFuera, formaDe, rotuloDelFiltro, siguienteFiltro, type FiltroDeLaBarra } from "./BarraFiltros";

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

const sexo: FiltroDeLaBarra = {
  variable: "E2_sex",
  rotulo: "Sexo",
  forma: "segmentado",
  categorias: [
    { codigo: "1", etiqueta: "Hombre" },
    { codigo: "2", etiqueta: "Mujer" },
  ],
};
const edu: FiltroDeLaBarra = {
  variable: "M3_edu",
  rotulo: "Nivel educativo",
  forma: "fichas",
  categorias: [
    { codigo: "1", etiqueta: "Primaria o menos" },
    { codigo: "2", etiqueta: "Secundaria" },
  ],
};
const distrito: FiltroDeLaBarra = {
  variable: "M5_district",
  rotulo: "Distrito",
  categorias: ["smp", "sjl", "chorrillos", "olivos", "ate", "sjm"].map((codigo) => ({ codigo, etiqueta: codigo.toUpperCase() })),
};

let ultimo: FiltroActivo = [];
function pintar(activo: FiltroActivo, cruzarDos = false) {
  act(() => root.render(<BarraFiltros filtros={[sexo, edu, distrito]} activo={activo} cruzarDos={cruzarDos} alCambiar={(f) => (ultimo = f)} />));
}
const boton = (nombre: string) => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === nombre);

describe("BarraFiltros", () => {
  it("forma de partida según cuántas categorías tiene", () => {
    expect(formaDe({ ...sexo, forma: undefined })).toBe("segmentado");
    expect(formaDe({ ...edu, forma: undefined, categorias: [...edu.categorias, ...edu.categorias] })).toBe("fichas");
    expect(formaDe(distrito)).toBe("desplegable");
  });

  it("dibuja las tres formas con su semántica: radios, botones con estado y un desplegable con rótulo", () => {
    pintar([]);
    const radios = [...host.querySelectorAll('[role="radiogroup"] [role="radio"]')];
    expect(radios.map((r) => r.textContent)).toEqual(["Todos", "Hombre", "Mujer"]);
    expect(radios[0].getAttribute("aria-checked")).toBe("true");
    expect(host.querySelector('[role="radiogroup"]')?.getAttribute("aria-labelledby")).toBe(
      [...host.querySelectorAll(".tb-filtro-rot")].find((x) => x.textContent === "Sexo")?.id,
    );
    expect(boton("Secundaria")?.getAttribute("aria-pressed")).toBe("false");
    const select = host.querySelector("select");
    expect(host.querySelector(`label[for="${select?.id}"]`)?.textContent).toBe("Distrito");
    expect(boton("Quitar filtros")).toBeUndefined();
  });

  it("no muestra el número de casos de ninguna categoría", () => {
    pintar([]);
    expect(host.textContent).not.toMatch(/\d/);
  });

  it("con un solo filtro permitido, elegir otro reemplaza al anterior", () => {
    pintar([{ variable: "E2_sex", codigo: "1" }]);
    act(() => boton("Secundaria")?.click());
    expect(ultimo).toEqual([{ variable: "M3_edu", codigo: "2" }]);
  });

  it("con dos permitidos se combinan y el tercero queda apagado con su causa", () => {
    pintar([{ variable: "E2_sex", codigo: "1" }], true);
    act(() => boton("Secundaria")?.click());
    expect(ultimo).toEqual([
      { variable: "E2_sex", codigo: "1" },
      { variable: "M3_edu", codigo: "2" },
    ]);
    pintar(ultimo, true);
    const select = host.querySelector("select");
    expect(select?.disabled).toBe(true);
    expect(select?.title).toBe("Hasta dos filtros a la vez");
  });

  it("una ficha elegida se quita al pulsarla otra vez, y Quitar filtros vacía todo", () => {
    pintar([{ variable: "M3_edu", codigo: "2" }]);
    expect(boton("Secundaria")?.getAttribute("aria-pressed")).toBe("true");
    act(() => boton("Secundaria")?.click());
    expect(ultimo).toEqual([]);
    pintar([{ variable: "M3_edu", codigo: "2" }]);
    act(() => boton("Quitar filtros")?.click());
    expect(ultimo).toEqual([]);
  });

  it("el segmentado se recorre con las flechas", () => {
    pintar([]);
    const todos = boton("Todos");
    act(() => todos?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
    expect(ultimo).toEqual([{ variable: "E2_sex", codigo: "1" }]);
  });

  it("siguienteFiltro: quitar, reemplazar y el tope de dos", () => {
    const a = { variable: "a", codigo: "1" };
    const b = { variable: "b", codigo: "2" };
    expect(siguienteFiltro([a], "a", null, true)).toEqual([]);
    expect(siguienteFiltro([a], "a", "3", true)).toEqual([{ variable: "a", codigo: "3" }]);
    expect(siguienteFiltro([a, b], "c", "9", true)).toEqual([b, { variable: "c", codigo: "9" }]);
  });

  it("un enunciado largo se muestra recortado y el completo queda en el puntero y para el lector de pantalla", () => {
    const negativos: FiltroDeLaBarra = {
      variable: "C1_negative",
      rotulo: "En comparación con el año pasado, ¿cree que los mensajes negativos sobre personas refugiadas han aumentado, disminuido o se mantienen igual?",
      forma: "segmentado",
      categorias: [{ codigo: "Han_aumentado", etiqueta: "Han aumentado" }],
    };
    expect(rotuloDelFiltro(negativos).corto).toBe("Mensajes negativos sobre personas");
    act(() => root.render(<BarraFiltros filtros={[negativos]} activo={[]} cruzarDos={false} alCambiar={() => undefined} />));
    const rot = host.querySelector(".tb-filtro-rot");
    expect(rot?.getAttribute("title")).toBe(negativos.rotulo);
    expect(rot?.querySelector(".tb-solo-lector")?.textContent).toBe(`: ${negativos.rotulo}`);
    expect(rotuloDelFiltro(sexo)).toEqual({ corto: "Sexo", completo: null });
  });

  it("dos filtros de preguntas distintas no comparten rótulo (QA E1, hallazgo 4)", () => {
    const enunciado = (resto: string) => ({
      rotulo: `La mayoría de las personas ${resto}`,
      forma: "segmentado" as const,
      categorias: [{ codigo: "1", etiqueta: "De acuerdo" }],
    });
    const huyen: FiltroDeLaBarra = { variable: "A1", ...enunciado("refugiadas suelen huir de la violencia o la persecución") };
    const llegan: FiltroDeLaBarra = { variable: "A2", ...enunciado("que llegan como refugiadas lo hacen por razones económicas") };
    expect(rotuloDelFiltro(huyen).corto).toBe(rotuloDelFiltro(llegan).corto);
    act(() => root.render(<BarraFiltros filtros={[huyen, llegan, sexo]} activo={[]} cruzarDos={false} alCambiar={() => undefined} />));
    const rotulos = [...host.querySelectorAll(".tb-filtro-rot")].map((r) => r.firstChild?.textContent ?? "");
    expect(new Set(rotulos).size).toBe(3);
    expect(rotulos[2]).toBe("Sexo");
  });

  it("una sola fila: desde el primer control que no cabe, el resto pasa a Más filtros", () => {
    const anchos = [
      { variable: "a", ancho: 300 },
      { variable: "b", ancho: 400 },
      { variable: "c", ancho: 250 },
    ];
    expect(filtrosFuera(anchos, 1100)).toEqual([]);
    expect(filtrosFuera(anchos, 900)).toEqual(["c"]);
    expect(filtrosFuera(anchos, 500)).toEqual(["b", "c"]);
    expect(filtrosFuera(anchos, 300)).toEqual(["a", "b", "c"]);
  });

  it("los controles que no caben se abren desde Más filtros, que cuenta los activos y se cierra con Escape", () => {
    const ancho = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
    const cliente = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 300 });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 600 });
    try {
      pintar([{ variable: "M5_district", codigo: "ate" }]);
      const slots = [...host.querySelectorAll<HTMLElement>("[data-slot]")];
      expect(slots.map((x) => x.hidden)).toEqual([false, true, true]);
      const mas = boton("Más filtros1");
      expect(mas?.getAttribute("aria-expanded")).toBe("false");
      act(() => mas?.click());
      const panel = host.querySelector(".tb-filtros-mas-panel");
      expect(panel?.querySelector("select")).not.toBeNull();
      expect(panel?.getAttribute("role")).toBeNull();
      act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
      expect(host.querySelector(".tb-filtros-mas-panel")).toBeNull();
    } finally {
      if (ancho) Object.defineProperty(HTMLElement.prototype, "offsetWidth", ancho);
      else delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth;
      if (cliente) Object.defineProperty(HTMLElement.prototype, "clientWidth", cliente);
      else delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    }
  });
});
