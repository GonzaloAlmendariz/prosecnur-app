// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tableroVacio } from "../../modelo/normalizar";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { FiltrosDelLector, hrefDeFiltros } from "./FiltrosDelLector";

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

const v = (variable: string, etiqueta: string, n: number): VariableDeFuente => ({
  variable, etiqueta, tipo: "unica", opciones: [], sirve_como_corte: true,
  categorias: Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `C${i + 1}`, n: 10, menos_del_minimo: false })),
  seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1,
});
const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 10, con_peso: 10 }, ponderado: false, avisos: [],
  variables: [v("dist", "¿En qué distrito vive actualmente?", 6), v("sexo", "¿Cuál es su sexo?", 1)],
};
const tablero = (variables: string[]): Tablero => ({ ...tableroVacio(), cortes: { variables, cruzar_dos: false, formas: {} } });
const pintar = (t: Tablero) => act(() => root.render(
  <MemoryRouter initialEntries={["/tablero?seccion=diseno&pestana=p1&foco=b1&vista=previa"]}>
    <FiltrosDelLector tablero={t} fuente={fuente} />
  </MemoryRouter>,
));

describe("filtros del lector en el inspector", () => {
  it("la dirección de Datos, Filtros no arrastra lo que solo vale en Diseño", () => {
    const href = hrefDeFiltros("/tablero?seccion=datos&pestana=p1&foco=b1&vista=previa");
    const q = new URLSearchParams(href.split("?")[1]);
    expect(q.get("seccion")).toBe("datos");
    expect(q.get("pestana")).toBe("filtros");
    expect(q.get("foco")).toBeNull();
    expect(q.get("vista")).toBeNull();
  });

  it("cada filtro lleva su orden y su forma; las preguntas que son filtro se cambian en Datos", () => {
    pintar(tablero(["dist", "sexo"]));
    const filas = [...host.querySelectorAll<HTMLElement>(".tablero-insp-filtro")];
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain("6 categorías");
    expect(filas[1].textContent, "concordancia de número").toContain("1 categoría");
    expect(filas[1].textContent).not.toContain("1 categorías");
    for (const f of filas) expect(f.querySelector(".tablero-formas")).not.toBeNull();
    expect([...host.querySelectorAll("button")].map((b) => b.textContent?.trim())).toContain("Cambiar filtros en Datos");
    expect(host.textContent).toContain("Mostrar el número de casos de cada opción");
  });

  it("sin filtros dice que no hay y ofrece declararlos; combinar dos queda apagado con su causa", () => {
    pintar(tablero([]));
    expect(host.textContent).toContain("El tablero no declara filtros.");
    expect([...host.querySelectorAll("button")].map((b) => b.textContent?.trim())).toContain("Declarar filtros en Datos");
    const combinar = [...host.querySelectorAll<HTMLButtonElement>("[role='switch']")][0];
    expect(combinar?.disabled || combinar?.getAttribute("aria-disabled") === "true").toBe(true);
    expect(host.textContent).toContain("Hace falta declarar dos filtros.");
    expect(host.textContent, "sin filtros no hay opciones que elegir a la vez").not.toContain("Varias opciones a la vez");
  });
});
