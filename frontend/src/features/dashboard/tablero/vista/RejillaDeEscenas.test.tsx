// @vitest-environment happy-dom
/**
 * La rejilla de Presentar monta sus miniaturas una tras otra; una escena cuyas cifras no llegan no deja a las demás sin
 * dibujar (QA del 2026-12-08): pasada su espera, entra la siguiente.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ESCENAS_DEL_ARNES, fuenteDelArnes } from "../arnes/escenasDelArnes";
import { ESPERA_POR_MINIATURA_MS } from "../escenas/esperaDeMiniaturas";
import type { CargasDeGrupos, FuenteDeEscenas } from "../escenas/fuente";
import { RejillaDeEscenas } from "./RejillaDeEscenas";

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

describe("rejilla de escenas", () => {
  it("con cifras que no llegan, cada miniatura entra pasada la espera de la anterior y al final todas se dibujan", () => {
    const fuente: FuenteDeEscenas = { ...fuenteDelArnes(), useCargas: (): CargasDeGrupos => ({ porGrupo: {}, calculando: true }) };
    const escenas = ESCENAS_DEL_ARNES.filter((e) => !e.clase).slice(0, 4);
    act(() => root.render(<RejillaDeEscenas fuente={fuente} escenas={escenas} actual={0} alElegir={() => undefined} alCerrar={() => undefined} />));
    const dibujadas = () => [...host.querySelectorAll(".tb-pres-rejilla-mini")].filter((m) => m.querySelector(".tb-esc-marco")).length;
    expect(dibujadas()).toBe(1);
    act(() => vi.advanceTimersByTime(ESPERA_POR_MINIATURA_MS));
    expect(dibujadas()).toBe(2);
    for (let i = 0; i < 3; i += 1) act(() => vi.advanceTimersByTime(ESPERA_POR_MINIATURA_MS));
    expect(dibujadas()).toBe(escenas.length);
  });
});
