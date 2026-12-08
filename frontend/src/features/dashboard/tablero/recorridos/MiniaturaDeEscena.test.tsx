// @vitest-environment happy-dom
/**
 * Una miniatura del guion nunca se queda con el esqueleto para siempre (QA del 2026-12-08): si el escenario no le da paso,
 * se monta igual pasada su espera; y si sus cifras no llegan, la cubre el vacío con su causa dentro de la misma caja.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ESCENAS_DEL_ARNES, fuenteDelArnes } from "../arnes/escenasDelArnes";
import { ESPERA_POR_MINIATURA_MS, MINIATURA_SIN_CIFRAS, TOPE_DEL_ESQUELETO_MS } from "../escenas/esperaDeMiniaturas";
import type { CargasDeGrupos, FuenteDeEscenas } from "../escenas/fuente";
import { MiniaturaDeEscena, RETARDO_MS } from "./MiniaturaDeEscena";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  // Sin IntersectionObserver la miniatura cuenta como vista desde el principio.
  vi.stubGlobal("IntersectionObserver", undefined);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const conGraficos = ESCENAS_DEL_ARNES.findIndex((e) => e.id === "dos_lado");
const escena = ESCENAS_DEL_ARNES[conGraficos];
/** Una fuente cuyas cifras no llegan nunca. */
const atascada = (): FuenteDeEscenas => ({ ...fuenteDelArnes(), useCargas: (): CargasDeGrupos => ({ porGrupo: {}, calculando: true }) });
const avanzar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const esqueleto = () => host.querySelector(".tablero-arm-mini-espera:not(.tablero-arm-mini-sin-cifras)");
const vacio = () => host.querySelector(".tablero-arm-mini-sin-cifras");

describe("miniatura de una escena en el guion", () => {
  it("con cifras dibuja su escena, sin esqueleto ni vacío", () => {
    act(() => root.render(<MiniaturaDeEscena fuente={fuenteDelArnes()} escena={escena} indice={conGraficos} pedir />));
    avanzar(RETARDO_MS);
    expect(host.querySelector(".tb-esc-marco")).not.toBeNull();
    expect(esqueleto()).toBeNull();
    expect(vacio()).toBeNull();
  });

  it("si el escenario no le da paso, se monta igual pasada su espera", () => {
    act(() => root.render(<MiniaturaDeEscena fuente={fuenteDelArnes()} escena={escena} indice={conGraficos} pedir={false} />));
    expect(host.querySelector(".tb-esc-marco")).toBeNull();
    expect(esqueleto()).not.toBeNull();
    avanzar(ESPERA_POR_MINIATURA_MS);
    expect(host.querySelector(".tb-esc-marco")).not.toBeNull();
    expect(esqueleto()).toBeNull();
  });

  it("si sus cifras no llegan, pasado el tope la cubre el vacío y no el esqueleto", () => {
    act(() => root.render(<MiniaturaDeEscena fuente={atascada()} escena={escena} indice={conGraficos} pedir />));
    expect(esqueleto()).not.toBeNull();
    avanzar(TOPE_DEL_ESQUELETO_MS);
    expect(esqueleto()).toBeNull();
    expect(vacio()?.textContent).toBe(MINIATURA_SIN_CIFRAS);
    expect(host.querySelector(".tablero-arm-mini")?.getAttribute("aria-busy")).toBeNull();
  });
});
