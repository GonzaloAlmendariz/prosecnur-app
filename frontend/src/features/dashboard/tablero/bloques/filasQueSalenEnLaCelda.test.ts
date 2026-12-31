// @vitest-environment happy-dom
/**
 * Las listas que dejan filas enteras fuera de su celda con "y N más" (`BarrasEnLaCelda.ts`), además de las barras: el
 * cruce apilado (y el comparado en barras apiladas), el cruce agrupado (y las barras pegadas), la brecha por opción y la
 * ficha técnica. Revisión de la guía del Dashboard (2026-12-08): en su celda mínima, sus filas se desvanecían a media
 * altura y la base quedaba fuera, sin decir cuántas filas faltaban.
 *
 * happy-dom no tiene geometría: cada caja se simula con su borde de abajo, como en `BarrasEnLaCelda.test.ts`.
 */
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { dejarFueraEnLaCelda, FILAS, useBarrasEnLaCelda } from "./BarrasEnLaCelda";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const ALTO_DE_FILA = 30;
const NOTA = 20;
const NOMBRES = ["Lima Norte", "Lima Sur", "Lima Este", "Callao", "Lima Centro"];

/** Una lista de cinco filas con el marcado de cada forma; `fila(nombre)` escribe una. */
const FORMAS: Record<string, { lista: (filas: string) => string; fila: (nombre: string) => string }> = {
  "cruce apilado": {
    lista: (f) => `<ol class="tb-cruce">${f}</ol>`,
    fila: (n) => `<li class="tb-cruce-fila"><span class="tb-cruce-rot"><span class="tb-cruce-nombre">${n}</span><small>180 casos</small></span></li>`,
  },
  "cruce agrupado y barras pegadas": {
    lista: (f) => `<ol class="tb-agrupadas">${f}</ol>`,
    fila: (n) => `<li class="tb-agrupada"><span class="tb-agrupada-cab"><span class="tb-agrupada-rot">${n}</span><small>Total 37.1 %</small></span></li>`,
  },
  "brecha por opción": {
    lista: (f) => `<ol class="tb-brecha-op">${f}</ol>`,
    fila: (n) => `<li class="tb-brecha-op-fila"><span class="tb-agrupada-rot">${n}</span><span class="tb-brecha-op-cifras">17 % a 37 %</span></li>`,
  },
  "ficha técnica": {
    lista: (f) => `<dl class="tb-ficha-tecnica">${f}</dl>`,
    fila: (n) => `<div><dt>${n}</dt><dd>1,283 casos</dd></div>`,
  },
  "ficha técnica por base": {
    lista: (f) => `<table class="tb-ficha-tecnica is-bases"><tbody>${f}</tbody></table>`,
    fila: (n) => `<tr><th scope="row">${n}</th><td>1,283</td><td>1,193</td></tr>`,
  },
};

function bloque(forma: keyof typeof FORMAS, altoDelMarco: number) {
  const f = FORMAS[forma];
  document.body.innerHTML = `
    <div class="tb-celda">
      <article class="tb-bloque">
        <div class="tb-bloque-cuerpo">${f.lista(NOMBRES.map(f.fila).join(""))}</div>
        <footer class="tb-bloque-pie">Base: 1,283 casos.</footer>
      </article>
    </div>`;
  const marco = document.querySelector<HTMLElement>(".tb-bloque")!;
  const cuerpo = document.querySelector<HTMLElement>(".tb-bloque-cuerpo")!;
  const lista = (cuerpo.querySelector("tbody") ?? cuerpo.firstElementChild) as HTMLElement;
  const filas = [...lista.querySelectorAll<HTMLElement>(FILAS)];
  const caja = (bottom: number) => ({ top: 0, left: 0, right: 300, bottom, width: 300, height: bottom, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  const vistas = () => filas.filter((l) => l.dataset.fuera !== "si").length;
  const fondoDelCuerpo = () => 40 + vistas() * ALTO_DE_FILA + (cuerpo.dataset.quedan ? NOTA : 0) + 8;
  Object.defineProperty(marco, "offsetHeight", { configurable: true, value: altoDelMarco });
  marco.getBoundingClientRect = () => caja(altoDelMarco);
  cuerpo.getBoundingClientRect = () => caja(fondoDelCuerpo());
  filas.forEach((l, i) => {
    l.getBoundingClientRect = () => caja(40 + (filas.slice(0, i).filter((x) => x.dataset.fuera !== "si").length + 1) * ALTO_DE_FILA);
  });
  document.querySelector<HTMLElement>(".tb-bloque-pie")!.getBoundingClientRect = () => caja(Math.max(fondoDelCuerpo() + 20, altoDelMarco));
  return { cuerpo, lista, filas };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("filas que salen enteras de su celda, con su nota", () => {
  it.each(Object.keys(FORMAS))("%s: las cinco filas son filas de la lista", (forma) => {
    const { filas } = bloque(forma, 400);
    expect(filas).toHaveLength(5);
  });

  it.each(Object.keys(FORMAS))("%s: caben todas y nada sale", (forma) => {
    const { cuerpo, lista } = bloque(forma, 40 + 5 * ALTO_DE_FILA + 8 + 20);
    expect(dejarFueraEnLaCelda(lista)).toBe(0);
    expect(cuerpo.dataset.quedan).toBeUndefined();
  });

  it.each(Object.keys(FORMAS))("%s: las que no caben salen desde abajo y la nota dice cuántas y cuáles", (forma) => {
    // Tres filas con la nota y el pie: 40 + 3 * 30 + 20 + 8 + 20 = 178.
    const { cuerpo, lista, filas } = bloque(forma, 180);
    expect(dejarFueraEnLaCelda(lista)).toBe(2);
    expect(filas.map((l) => l.dataset.fuera ?? "")).toEqual(["", "", "", "si", "si"]);
    expect(cuerpo.dataset.quedan).toBe("2");
    expect(cuerpo.dataset.cuales).toBe(": Callao, Lima Centro");
  });

  it("una fila de otra lista no cuenta: un `div` sin dato (`dt`) no es fila de la ficha", () => {
    document.body.innerHTML = `<div class="tb-celda"><article class="tb-bloque"><div class="tb-bloque-cuerpo"><div class="x"><div>a</div><div>b</div></div></div></article></div>`;
    expect(document.querySelector<HTMLElement>(".x")!.querySelectorAll(FILAS)).toHaveLength(0);
  });
});

describe("al imprimir desde el menú del navegador", () => {
  it.each(Object.keys(FORMAS))("%s: vuelven todas las filas y la nota se retira; al cerrar el diálogo se mide otra vez", async (forma) => {
    const { lista } = bloque(forma, 150);
    const caja = document.body.appendChild(document.createElement("div"));
    const raiz = createRoot(caja);
    const ref = { current: lista };
    const Vigia = () => {
      useBarrasEnLaCelda(ref, true);
      return null;
    };
    act(() => raiz.render(createElement(Vigia)));
    const fuera = () => lista.querySelectorAll('[data-fuera="si"]').length;
    const cuerpo = lista.closest<HTMLElement>(".tb-bloque-cuerpo")!;
    const antes = fuera();
    expect(antes).toBeGreaterThan(0);
    window.dispatchEvent(new Event("beforeprint"));
    expect(fuera()).toBe(0);
    expect(cuerpo.dataset.quedan).toBeUndefined();
    window.dispatchEvent(new Event("afterprint"));
    await new Promise((r) => setTimeout(r, 50));
    expect(fuera()).toBe(antes);
    act(() => raiz.unmount());
  });
});
