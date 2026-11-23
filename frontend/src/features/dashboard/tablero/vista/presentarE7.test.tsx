// @vitest-environment happy-dom
/**
 * Presentar, vista del expositor, lectura por láminas e impresión (E7, segunda oleada). Las láminas se
 * dibujan con un marcador propio: aquí se prueba lo que monta cada superficie, no la maqueta.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import type { Recorrido } from "../modelo/tipos";
import { ImpresionDeLaminas, ESPERA_ANTES_DE_IMPRIMIR_MS } from "./ImpresionDeLaminas";
import { LecturaPorLaminas } from "./LecturaPorLaminas";
import { Presentacion, type OpcionesDeDibujo } from "./Presentacion";

const NOTA = "Recordar el dato de Ate";
const recorrido: Recorrido = {
  id: "r1",
  nombre: "Resumen",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  graficos: [],
  pasos: [
    pasoNuevo("s1", "portada", { titular: "Portada", construir: false }),
    pasoNuevo("s2", "grafico", { titular: "Confianza", construir: true, nota: NOTA, duracion: 4 }),
    pasoNuevo("s3", "cierre", { titular: "Cierre", construir: false }),
  ],
};

/** Una lámina de mentira con tres partes, que dice con qué opciones se dibujó. */
const dibujar = (i: number, o: OpcionesDeDibujo) => (
  <div className="tb-lam-marco" data-mini={o.mini ? "si" : undefined}>
    <div className="tb-lam" data-hasta={o.hasta !== undefined && o.hasta < 5 ? o.hasta : undefined} data-i={i}>
      <h2 data-parte="1">{recorrido.pasos[i].titular}</h2>
      <div data-parte="2">bloque</div>
      <p data-parte="3">texto</p>
    </div>
  </div>
);

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const boton = (nombre: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(nombre));
const lamina = () => document.querySelector<HTMLElement>(".tb-pres-lamina:not(.is-saliendo) .tb-lam");

describe("presentar", () => {
  it("sin nota ni exploración que ofrecer (el visor), no hay vista del expositor ni Explorar el tablero", () => {
    act(() => root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />));
    expect(boton("Vista del expositor")).toBeUndefined();
    expect(boton("Explorar el tablero")).toBeUndefined();
    expect(document.body.textContent).not.toContain(NOTA);
  });

  it("una lámina que construye entra con el titular y el bloque, y avanza parte por parte", () => {
    act(() => root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />));
    expect(lamina()?.dataset.hasta).toBe("2");
    act(() => boton("Lámina siguiente")?.click());
    expect(lamina()?.dataset.i).toBe("1");
    expect(lamina()?.dataset.hasta).toBe("3");
    act(() => boton("Lámina siguiente")?.click());
    expect(lamina()?.dataset.i).toBe("2");
    expect(lamina()?.dataset.hasta).toBeUndefined();
  });

  it("la vista del expositor muestra la nota, la lámina siguiente en miniatura y el reloj", () => {
    const alExpositor = vi.fn();
    act(() =>
      root.render(
        <Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} notaDe={(i) => recorrido.pasos[i].nota} alExpositor={alExpositor} />,
      ),
    );
    act(() => boton("Vista del expositor")?.click());
    expect(alExpositor).toHaveBeenCalledWith(true);
    const aside = document.querySelector(".tb-pres-expositor")!;
    expect(aside.textContent).toContain(NOTA);
    expect(aside.textContent).toContain("2 de 3");
    expect(aside.querySelector("[data-mini='si'] .tb-lam")?.getAttribute("data-i")).toBe("2");
    expect(aside.textContent).toContain("00:00");
    act(() => vi.advanceTimersByTime(3100));
    expect(aside.textContent).toContain("00:03");
  });

  it("la reproducción automática reparte la duración de la lámina entre sus pasos", () => {
    act(() => root.render(<Presentacion recorrido={recorrido} desde={1} movimientoReducido dibujar={dibujar} alSalir={() => undefined} />));
    act(() => boton("Automática")?.click());
    expect(boton("Automática")?.getAttribute("aria-pressed")).toBe("true");
    // 4 segundos entre dos pasos (el texto y la lámina siguiente): 2 s cada uno.
    act(() => vi.advanceTimersByTime(2100));
    expect(lamina()?.dataset.hasta).toBe("3");
  });

  it("Explorar el tablero lleva la lámina actual a quien monta", () => {
    const alExplorar = vi.fn();
    act(() => root.render(<Presentacion recorrido={recorrido} desde={2} movimientoReducido dibujar={dibujar} alSalir={() => undefined} alExplorar={alExplorar} />));
    act(() => boton("Explorar el tablero")?.click());
    expect(alExplorar).toHaveBeenCalledWith(2);
  });
});

describe("lectura por láminas", () => {
  it("dibuja todas las láminas con su número y Explorar el tablero en cada una", () => {
    const alExplorar = vi.fn();
    act(() => root.render(<LecturaPorLaminas recorrido={recorrido} dibujar={(i) => dibujar(i, {})} alExplorar={alExplorar} />));
    expect(host.querySelectorAll(".tb-lectura-rec-item")).toHaveLength(3);
    expect(host.textContent).toContain("Lámina 3 de 3");
    act(() => host.querySelectorAll<HTMLButtonElement>(".tb-lectura-rec-explorar")[1].click());
    expect(alExplorar).toHaveBeenCalledWith(1);
  });
});

describe("impresión", () => {
  it("una página por lámina, sin la interfaz, y el diálogo se abre solo cuando todas tienen sus cifras", () => {
    const imprimir = vi.fn();
    const alTerminar = vi.fn();
    const pintar = (lista: boolean) =>
      act(() => root.render(<ImpresionDeLaminas total={3} dibujar={(i) => dibujar(i, {})} lista={lista} alTerminar={alTerminar} imprimir={imprimir} />));
    pintar(false);
    expect(document.querySelectorAll(".tb-impresion .tb-impresion-pagina")).toHaveLength(3);
    expect(document.body.classList.contains("tb-imprimiendo")).toBe(true);
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS * 2));
    expect(imprimir).not.toHaveBeenCalled();
    pintar(true);
    act(() => vi.advanceTimersByTime(ESPERA_ANTES_DE_IMPRIMIR_MS + 10));
    expect(imprimir).toHaveBeenCalledTimes(1);
    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(alTerminar).toHaveBeenCalled();
  });
});
