// @vitest-environment happy-dom
/**
 * El movimiento del escenario entre escenas (inventario y plan del 2026-11-25): a otra página, primero la vista general
 * de la página nueva y después el vuelo a su encuadre (con movimiento reducido, fundido); la base del pie nunca se
 * apaga (mientras espera, la anterior atenuada) y cuenta; los textos del marco que no cambian no se repiten en la capa que
 * sale. Las cifras salen de una fuente de mentira: el escenario no calcula ninguna.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { Escena } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { CIFRAS_QUE_ESPERAN } from "./cifrasQueEsperan";
import { escenasDelRecorrido } from "./entradas";
import { Escenario } from "./Escenario";
import type { CargaDeEscena, CargasDeGrupos, FuenteDeEscenas, UsarCargasDeEscena } from "./fuente";
import { DURACION_DE_LA_VISTA_GENERAL_MS } from "./vistaGeneral";

const t = tableroDePrueba();
const recorrido = t.recorridos[0];
const delFixture = escenasDelRecorrido(t, recorrido);
const porId = (id: string) => delFixture.find((e) => e.id === id) as Escena;
// Una escena de otra página con su propio encuadre (el fixture solo trae la vista general de esa página).
const deOtraPagina: Escena = { ...porId("e_uno_ancho"), id: "e_otra_pagina", titular: "El empleo en la otra página", encuadre: { pagina: "p_comparaciones", bloques: [{ bloque: "b_empleo", lado: null, filtro: [], forma: null, item: null, tramo: null }], principal: null } };
const escenas = [porId("e_dos_principal"), porId("e_tres_principal"), deOtraPagina, porId("e_uno_texto")];

const resultado = (base: number) =>
  resultadoDePrueba("frecuencia", base, [
    ["1", "Nada", 0.1, 128, "publicable"],
    ["2", "Poco", 0.2, 257, "publicable"],
    ["3", "Algo", 0.3, 385, "publicable"],
    ["4", "Mucho", 0.25, 321, "publicable"],
    ["5", "Totalmente", 0.15, 192, "publicable"],
  ]);

/** Fuente de mentira: `estado` decide, para cada escena (por los bloques del grupo), si sus cifras están o se esperan. */
function fuenteDePrueba(estado: () => { cargando: boolean; base: number }): FuenteDeEscenas {
  const useCargas: UsarCargasDeEscena = (grupos): CargasDeGrupos => {
    const e = estado();
    const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
    for (const g of grupos) porGrupo[g.clave] = Object.fromEntries(g.pagina.bloques.map((b) => [b.id, e.cargando ? { estado: "cargando" } : { estado: "listo", resultado: resultado(e.base) }]));
    return { porGrupo, calculando: e.cargando };
  };
  return { tablero: t, recorrido, estudio: { casos: 1283, ambito: "6 distritos", periodo: null }, ficha: { estado: "listo", resultado: null }, useCargas };
}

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

const pintar = (indice: number, fuente: FuenteDeEscenas, movimientoReducido = false, alListo?: (l: boolean) => void) =>
  act(() => root.render(<Escenario fuente={fuente} escenas={escenas} indice={indice} movimientoReducido={movimientoReducido} alListo={alListo} />));
const visible = () => host.querySelector<HTMLElement>(".tb-esc-capa:not(.is-saliendo) > .tb-esc");
const marco = () => host.querySelector<HTMLElement>(".tb-esc-marco");

describe("a otra página, vista general y después el encuadre", () => {
  it("primero la página nueva entera, con los gráficos de la escena encendidos; al rato, el vuelo a su encuadre", () => {
    const fuente = fuenteDePrueba(() => ({ cargando: false, base: 1283 }));
    const listo = vi.fn();
    pintar(0, fuente, false, listo);
    pintar(2, fuente, false, listo);
    expect(marco()?.hasAttribute("data-vista-general")).toBe(true);
    expect(marco()?.dataset.escena).toBe("e_otra_pagina");
    expect(visible()?.dataset.composicion).toBe("pagina");
    const tenues = [...(visible()?.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-tenue]") ?? [])];
    expect(tenues.length).toBeGreaterThan(0);
    expect(visible()?.querySelector('.tb-esc-bloque[data-esc-clave="u~b_empleo"]')?.hasAttribute("data-tenue")).toBe(false);
    // Mientras se ve la vista general la escena no está lista (la readiness espera al encuadre).
    expect(listo).toHaveBeenLastCalledWith(false);
    act(() => vi.advanceTimersByTime(DURACION_DE_LA_VISTA_GENERAL_MS));
    expect(marco()?.hasAttribute("data-vista-general")).toBe(false);
    expect(visible()?.dataset.composicion).toBe("uno-ancho");
    expect(host.querySelector(".tb-esc-capa.is-saliendo")?.getAttribute("data-llegada")).toBe("viaje");
    expect(listo).toHaveBeenLastCalledWith(true);
  });

  it("con movimiento reducido, otra página llega con fundido y sin vista general", () => {
    const fuente = fuenteDePrueba(() => ({ cargando: false, base: 1283 }));
    pintar(0, fuente, true);
    pintar(2, fuente, true);
    expect(marco()?.hasAttribute("data-vista-general")).toBe(false);
    expect(visible()?.dataset.composicion).toBe("uno-ancho");
    expect(host.querySelector(".tb-esc-capa.is-saliendo")?.getAttribute("data-llegada")).toBe("fundido");
  });

  it("con movimiento reducido la escena anterior se desvanece (solo opacidad), no se corta al retirarse", () => {
    const fuente = fuenteDePrueba(() => ({ cargando: false, base: 1283 }));
    const pedidas: { el: Element; cuadros: Keyframe[] }[] = [];
    const previo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value(this: Element, cuadros: Keyframe[]) {
        pedidas.push({ el: this, cuadros });
        return { cancel: () => undefined, finished: Promise.resolve(), playState: "running", startTime: 0 } as unknown as Animation;
      },
    });
    try {
      pintar(0, fuente, true);
      pintar(1, fuente, true);
      const capa = host.querySelector(".tb-esc-capa.is-saliendo");
      const fundido = pedidas.find((p) => p.el === capa);
      expect(fundido?.cuadros).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    } finally {
      if (previo) Object.defineProperty(HTMLElement.prototype, "animate", previo);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).animate;
    }
  });
});

describe("la base no se apaga", () => {
  it("mientras la escena nueva espera sus cifras, el pie muestra la base anterior atenuada; al llegar, la nueva", () => {
    let e = { cargando: false, base: 1283 };
    const fuente = fuenteDePrueba(() => e);
    pintar(0, fuente);
    expect(visible()?.querySelector(".tb-esc-base")?.textContent).toBe("Base: 1,283 casos.");
    e = { cargando: true, base: 0 };
    pintar(1, fuente);
    const base = visible()?.querySelector<HTMLElement>(".tb-esc-base");
    expect(base?.textContent).toBe("Base: 1,283 casos.");
    expect(base?.hasAttribute("data-esperando")).toBe(true);
    e = { cargando: false, base: 612 };
    pintar(1, { ...fuente });
    expect(visible()?.querySelector(".tb-esc-base")?.textContent).toBe("Base: 612 casos.");
    expect(visible()?.querySelector(".tb-esc-base")?.hasAttribute("data-esperando")).toBe(false);
  });

  it("la base cuenta con las cifras del gráfico", () => {
    expect(CIFRAS_QUE_ESPERAN.split(",").map((s) => s.trim())).toContain(".tb-esc-base");
  });
});

describe("textos del marco que no cambian", () => {
  it("la ceja que sigue igual no se repite en la capa que sale; el titular que cambia sí sale", () => {
    const fuente = fuenteDePrueba(() => ({ cargando: false, base: 1283 }));
    pintar(0, fuente);
    pintar(1, fuente);
    const sale = host.querySelector<HTMLElement>(".tb-esc-capa.is-saliendo");
    expect(sale?.getAttribute("data-llegada")).toBe("viaje");
    const iguales = (sale?.dataset.iguales ?? "").split(" ");
    expect(iguales).toContain("ceja");
    expect(iguales).not.toContain("titular");
  });
});
