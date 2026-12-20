// @vitest-environment happy-dom
/**
 * La letra con que quedó cada gráfico (el vuelo siguiente sale de ella), la vista general de una escena de otra página y
 * los textos que salen antes de que el gráfico crezca al pasar al foco.
 */
import { afterEach, describe, expect, it } from "vitest";

import type { Escena } from "../modelo/tipos";
import { anotarLetras, letrasAnotadas } from "./letraAnotada";
import { esVistaGeneral, vistaGeneralDe } from "./vistaGeneral";
import { SALEN } from "./vueloDeFoco";

afterEach(() => document.body.replaceChildren());

describe("letra anotada", () => {
  it("anota la escala del dibujo de cada gráfico en su lugar y la devuelve por su clave, aunque después cambie el estilo", () => {
    const raiz = document.createElement("div");
    raiz.innerHTML = `<div class="tb-esc-bloque" data-esc-clave="u~a"><div class="tb-lam-bloque" style="--lam-zoom: 1.39"></div></div><div class="tb-esc-bloque" data-esc-clave="u~b"><div class="tb-lam-bloque"></div></div>`;
    document.body.appendChild(raiz);
    anotarLetras(raiz);
    // React pone la escala de partida de la escena nueva: lo anotado sigue diciendo la que se veía.
    raiz.querySelector<HTMLElement>(".tb-lam-bloque")?.style.setProperty("--lam-zoom", "1.08");
    const { letras } = letrasAnotadas(raiz);
    expect(letras.get("u~a")).toBe(1.39);
    expect(letras.has("u~b")).toBe(false);
  });
});

describe("vista general de otra página", () => {
  it("es la misma página y el mismo titular, sus gráficos encendidos, sin capa de presentación, resaltado ni tarjeta", () => {
    const e = {
      id: "s-distritos",
      clase: null,
      encuadre: { pagina: "p2", bloques: [{ bloque: "b1", lado: null, filtro: [], forma: null, item: null, tramo: null }], principal: null },
      composicion: "dos-lado",
      division: 0.6,
      antetitulo: "",
      titular: "En Villa Aurora se sienten seguros el doble",
      subtitulo: "",
      apoyo: "Frase",
      puntos: [],
      alinear: null,
      lectura: "",
      elementos: [{ id: "c", tipo: "cifra", bloque: "b1", lado: null, codigo: "1", item: null, vista: "numero", texto: "", lugar: "texto" }],
      estado: { filtro: [], resaltada: "1", comparar: null, diferencias: null },
      movimiento: { llegada: null, por_partes: null, segundos: null },
      saltar_sin_cifra: false,
      nota: "",
    } as Escena;
    const g = vistaGeneralDe(e);
    expect(g.id).not.toBe(e.id);
    expect(esVistaGeneral(g.id)).toBe(true);
    expect(esVistaGeneral(e.id)).toBe(false);
    expect(g).toMatchObject({ composicion: "pagina", titular: e.titular, apoyo: "", elementos: [], division: null, encuadre: e.encuadre });
    expect(g.estado.resaltada).toBeNull();
  });
});

describe("al pasar al foco, los textos sobre el gráfico salen antes de que crezca", () => {
  it("la cifra destacada, la frase y la llamada salen en 60 ms; el titular en 150", () => {
    const de = (sel: string) => SALEN.find(([s]) => s.split(",").map((x) => x.trim()).includes(sel))?.[1];
    expect(de(".tb-esc-columna")).toBeLessThanOrEqual(60);
    expect(de(".tb-lam-anots")).toBeLessThanOrEqual(60);
    expect(de(".tb-esc-franja")).toBeLessThanOrEqual(60);
    expect(de(".tb-esc-cab")).toBe(150);
  });
});
