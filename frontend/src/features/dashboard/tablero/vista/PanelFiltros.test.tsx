// @vitest-environment happy-dom
/**
 * Panel lateral de filtros del lector: abre y cierra con `aria-expanded`, Escape devuelve el foco a la franja, los
 * filtros activos se ven cerrado y "Comparar por" va dentro del panel.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { FiltroDeLaBarra } from "./BarraFiltros";
import { CompararPor, ROTULO_CON_FILTRO_PUBLICADO } from "./CompararPor";
import { altoDelPanel, filtrosALaVista } from "./filtrosALaVista";
import { PanelFiltros } from "./PanelFiltros";

let host: HTMLDivElement;
let root: Root;
let ultimo: FiltroActivo | null;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  ultimo = null;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const nivel: FiltroDeLaBarra = {
  variable: "nivel",
  rotulo: "Nivel curricular",
  categorias: [
    { codigo: "6", etiqueta: "Nivel 6" },
    { codigo: "9", etiqueta: "Nivel 9" },
  ],
};
const sexo: FiltroDeLaBarra = {
  variable: "sexo",
  rotulo: "Sexo",
  categorias: [
    { codigo: "1", etiqueta: "Hombre" },
    { codigo: "2", etiqueta: "Mujer" },
  ],
};
const preguntas = [{ variable: "sexo", rotulo: "Sexo" }];

function pintar(activo: FiltroActivo, apagado: string | null = null) {
  act(() =>
    root.render(
      <PanelFiltros
        filtros={[nivel, sexo]}
        activo={activo}
        cruzarDos={false}
        alCambiar={(f) => (ultimo = f)}
        comparar={<CompararPor preguntas={preguntas} elegida={null} filtro={activo} alElegir={() => undefined} apagado={apagado} />}
      />,
    ),
  );
}

const disparador = () => host.querySelector<HTMLButtonElement>(".tb-panel-filtros-disparador")!;
const panel = () => host.querySelector<HTMLElement>(".tb-panel-filtros")!;
const clic = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("PanelFiltros", () => {
  it("abre y cierra con aria-expanded en la franja", () => {
    pintar([]);
    expect(disparador().getAttribute("aria-expanded")).toBe("false");
    expect(panel().hasAttribute("data-abierto")).toBe(false);
    clic(disparador());
    expect(disparador().getAttribute("aria-expanded")).toBe("true");
    expect(panel().hasAttribute("data-abierto")).toBe(true);
    expect(document.getElementById(disparador().getAttribute("aria-controls") ?? "")?.classList.contains("tb-panel-filtros-hoja")).toBe(true);
    clic(disparador());
    expect(disparador().getAttribute("aria-expanded")).toBe("false");
  });

  it("Escape lo cierra y el foco vuelve a la franja", () => {
    pintar([]);
    clic(disparador());
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(disparador().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(disparador());
  });

  it("elegir una opción filtra, cierra el panel y devuelve el foco", () => {
    pintar([]);
    clic(disparador());
    const nueve = [...host.querySelectorAll<HTMLButtonElement>('.tb-panel-filtros-hoja [role="radio"]')].find((b) => b.textContent === "Nivel 9")!;
    clic(nueve);
    expect(ultimo).toEqual([{ variable: "nivel", codigo: "9" }]);
    expect(disparador().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(disparador());
  });

  it("un clic fuera lo cierra", () => {
    pintar([]);
    clic(disparador());
    act(() => document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })));
    expect(disparador().getAttribute("aria-expanded")).toBe("false");
  });

  it("cerrado, la franja muestra cuántos filtros hay activos y el lector de pantalla oye cuáles (ítem 5, 2026-11-27)", () => {
    pintar([{ variable: "nivel", codigo: "9" }]);
    expect(panel().hasAttribute("data-abierto")).toBe(false);
    // Sin el valor en la franja: en 72 px "Economía y Finanzas" se partía a mitad de palabra.
    expect(host.querySelector(".tb-panel-filtros-activo")).toBeNull();
    const cuenta = disparador().querySelector(".tb-panel-filtros-cuenta");
    expect(cuenta?.textContent).toBe("1");
    expect(cuenta?.getAttribute("aria-hidden")).toBe("true");
    expect(disparador().textContent).toBe("Filtros1, Nivel curricular: Nivel 9");
  });

  it("sin filtros activos, la franja no lleva cifra", () => {
    pintar([]);
    expect(disparador().querySelector(".tb-panel-filtros-cuenta")).toBeNull();
  });

  it("Comparar por va dentro del panel, también apagado en el publicado", () => {
    pintar([]);
    const hoja = host.querySelector(".tb-panel-filtros-hoja")!;
    expect(hoja.querySelector(".tb-comparar-por")?.textContent).toContain("Comparar por");
    expect(host.querySelector(".tb-panel-filtros-riel .tb-comparar-por")).toBeNull();
    pintar([{ variable: "nivel", codigo: "9" }], "Comparación no disponible con filtros activos.");
    expect(hoja.querySelector(".tb-comparar-por.is-apagado")?.textContent).toContain(ROTULO_CON_FILTRO_PUBLICADO);
  });

  it("sin filtros declarados no hay franja", () => {
    act(() => root.render(<PanelFiltros filtros={[]} activo={[]} cruzarDos={false} alCambiar={() => undefined} />));
    expect(host.querySelector(".tb-panel-filtros-disparador")).toBeNull();
  });
});

describe("filtrosALaVista y altoDelPanel", () => {
  it("nombra la opción elegida y, si no está declarada, su código", () => {
    const rotulos = new Map([["nivel", { corto: "Nivel curricular" }]]);
    expect(filtrosALaVista([nivel], [{ variable: "nivel", codigo: "9" }, { variable: "otra", codigo: "x" }], rotulos)).toEqual([
      { variable: "nivel", rotulo: "Nivel curricular", valor: "Nivel 9" },
      { variable: "otra", rotulo: "otra", valor: "x" },
    ]);
  });

  it("el alto llega al fondo de lo visible con margen y un mínimo", () => {
    expect(altoDelPanel(200, 1000)).toBe(788);
    expect(altoDelPanel(900, 1000)).toBe(160);
  });
});
