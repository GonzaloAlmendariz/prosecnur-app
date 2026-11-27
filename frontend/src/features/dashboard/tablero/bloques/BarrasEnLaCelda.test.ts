// @vitest-environment happy-dom
/**
 * Barras en una celda fija del lienzo: las filas que el marco recorta salen enteras, desde abajo, y el cuerpo dice cuántas
 * y cuáles. Verificación final del 2026-11-25: un bloque de 6 opciones mostraba 4 y cortaba 2 sin decirlo.
 *
 * happy-dom no tiene geometría: cada caja se simula con su borde de abajo, y el cuerpo y el pie bajan con las filas que
 * se ven, como en el lienzo (el cuerpo no se encoge y el pie va después de él).
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { dejarFueraEnLaCelda, recortaEnSuCelda, useBarrasEnLaCelda } from "./BarrasEnLaCelda";

const ALTO_DE_FILA = 30;
const NOTA = 20;

function bloque(filas: string[], altoDelMarco: number, { conPie = true } = {}) {
  document.body.innerHTML = `
    <div class="tablero-celda-contenido">
      <article class="tb-bloque">
        <div class="tb-bloque-cuerpo">
          <ol class="tb-barras">
            ${filas.map((f) => `<li class="tb-barra"><span class="tb-barra-rot">${f}<small class="tb-barra-base">20 casos</small></span></li>`).join("")}
          </ol>
        </div>
        ${conPie ? `<footer class="tb-bloque-pie">Base: 1,283 casos.</footer>` : ""}
      </article>
    </div>`;
  const marco = document.querySelector<HTMLElement>(".tb-bloque")!;
  const cuerpo = document.querySelector<HTMLElement>(".tb-bloque-cuerpo")!;
  const lista = document.querySelector<HTMLElement>(".tb-barras")!;
  const lis = [...lista.querySelectorAll<HTMLElement>(".tb-barra")];
  const caja = (bottom: number) => ({ top: 0, left: 0, right: 300, bottom, width: 300, height: bottom, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  const vistas = () => lis.filter((l) => l.dataset.fuera !== "si").length;
  // Título de 40 px, filas de 30, la nota de 20 si hay filas fuera, el pie de 20.
  const fondoDelCuerpo = () => 40 + vistas() * ALTO_DE_FILA + (cuerpo.dataset.quedan ? NOTA : 0) + 8;
  Object.defineProperty(marco, "offsetHeight", { configurable: true, value: altoDelMarco });
  marco.getBoundingClientRect = () => caja(altoDelMarco);
  cuerpo.getBoundingClientRect = () => caja(fondoDelCuerpo());
  lis.forEach((l, i) => {
    l.getBoundingClientRect = () => {
      const antes = lis.slice(0, i).filter((x) => x.dataset.fuera !== "si").length;
      return caja(40 + (antes + 1) * ALTO_DE_FILA);
    };
  });
  const pie = document.querySelector<HTMLElement>(".tb-bloque-pie");
  if (pie) pie.getBoundingClientRect = () => caja(Math.max(fondoDelCuerpo() + 20, altoDelMarco));
  return { cuerpo, lista, lis };
}

afterEach(() => {
  document.body.innerHTML = "";
});

const SEIS = ["Formal", "Informal", "Busca trabajo", "No busca trabajo", "No sabe", "Prefiere no responder"];

describe("barras en una celda fija del lienzo", () => {
  it("si todas caben, ninguna sale y no hay nota", () => {
    const { cuerpo, lis } = bloque(SEIS, 40 + 6 * ALTO_DE_FILA + 8 + 20);
    expect(dejarFueraEnLaCelda(document.querySelector<HTMLElement>(".tb-barras")!)).toBe(0);
    expect(lis.some((l) => l.dataset.fuera === "si")).toBe(false);
    expect(cuerpo.dataset.quedan).toBeUndefined();
  });

  it("si la última fila entra pero el pie con la base no, salen filas hasta que el pie se vea (propuesta, 2026-11-27)", () => {
    // Marco de 228: las seis filas terminan en 220, pero el pie va después del cuerpo y terminaría en 248.
    const { cuerpo, lis } = bloque(SEIS, 40 + 6 * ALTO_DE_FILA + 8);
    expect(dejarFueraEnLaCelda(document.querySelector<HTMLElement>(".tb-barras")!)).toBe(2);
    expect(lis.filter((l) => l.dataset.fuera !== "si")).toHaveLength(4);
    expect(cuerpo.dataset.quedan).toBe("2");
  });

  it("las que la celda corta salen enteras desde abajo, y la nota dice cuántas y cuáles con el pie a la vista", () => {
    // Caben cuatro filas con su nota y el pie: 40 + 4 * 30 + 20 + 8 + 20 = 208.
    const { cuerpo, lista, lis } = bloque(SEIS, 210);
    expect(dejarFueraEnLaCelda(lista)).toBe(2);
    expect(lis.map((l) => l.dataset.fuera ?? "")).toEqual(["", "", "", "", "si", "si"]);
    expect(cuerpo.dataset.quedan).toBe("2");
    // happy-dom no mide texto: el ancho de la medida es 0 y los nombres caben.
    expect(cuerpo.dataset.cuales).toBe(": No sabe, Prefiere no responder");
  });

  it("al volver a medir con más alto, las filas regresan; una fila queda siempre", () => {
    const { cuerpo, lista, lis } = bloque(SEIS, 210);
    dejarFueraEnLaCelda(lista);
    Object.defineProperty(document.querySelector(".tb-bloque"), "offsetHeight", { configurable: true, value: 400 });
    document.querySelector<HTMLElement>(".tb-bloque")!.getBoundingClientRect = () => ({ top: 0, left: 0, right: 300, bottom: 400, width: 300, height: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    expect(dejarFueraEnLaCelda(lista)).toBe(0);
    expect(cuerpo.dataset.quedan).toBeUndefined();
    const chico = bloque(SEIS, 60);
    expect(dejarFueraEnLaCelda(chico.lista)).toBe(5);
    expect(chico.lis.filter((l) => l.dataset.fuera !== "si")).toHaveLength(1);
    expect(lis).toHaveLength(6);
  });

  it("si salen todas las filas de resumen, su separador sale con ellas", () => {
    const { lista, lis } = bloque([...SEIS.slice(0, 4), "Bastante o mucho", "Poco o nada"], 210);
    const separador = document.createElement("li");
    separador.className = "tb-barras-separador";
    lista.insertBefore(separador, lis[4]);
    expect(dejarFueraEnLaCelda(lista)).toBe(2);
    expect(separador.dataset.fuera).toBe("si");
    // Con alto para una de resumen, el separador se queda.
    const otro = bloque([...SEIS.slice(0, 4), "Bastante", "Algo", "Poco o nada"], 240);
    const sep2 = document.createElement("li");
    sep2.className = "tb-barras-separador";
    otro.lista.insertBefore(sep2, otro.lis[4]);
    expect(dejarFueraEnLaCelda(otro.lista)).toBe(2);
    expect(sep2.dataset.fuera).toBeUndefined();
  });

  it("con 43 filas lee pocas veces la geometría: no alterna una escritura y una lectura por fila (editor lento, 2026-11-26)", () => {
    // Un Distrito de 43 opciones hacía 14,889 lecturas en un trazo de redimensionar: cada fila que salía releía todas.
    const nombres = Array.from({ length: 43 }, (_, i) => `Distrito ${i + 1}`);
    const { cuerpo, lista, lis } = bloque(nombres, 40 + 9 * ALTO_DE_FILA + NOTA + 8 + 20);
    const marcos = [document.querySelector<HTMLElement>(".tb-bloque")!, cuerpo, document.querySelector<HTMLElement>(".tb-bloque-pie")!, ...lis];
    let lecturas = 0;
    for (const el of marcos) {
      const leer = el.getBoundingClientRect.bind(el);
      el.getBoundingClientRect = () => { lecturas += 1; return leer(); };
    }
    expect(dejarFueraEnLaCelda(lista)).toBe(34);
    expect(lis.filter((l) => l.dataset.fuera !== "si")).toHaveLength(9);
    expect(cuerpo.dataset.quedan).toBe("34");
    expect(lecturas).toBeLessThanOrEqual(30);
  });

  it("sin geometría (un marco sin alto) no marca nada", () => {
    const { cuerpo, lista } = bloque(SEIS, 0);
    expect(dejarFueraEnLaCelda(lista)).toBe(0);
    expect(cuerpo.dataset.quedan).toBeUndefined();
  });
});

describe("dónde se recorta la lista", () => {
  const lista = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector<HTMLElement>(".tb-barras")!;
  };
  it("en la celda del lienzo y en la de la página que se lee (Vista previa, visor): las dos miden lo declarado", () => {
    expect(recortaEnSuCelda(lista(`<div class="tablero-celda-contenido"><article class="tb-bloque"><ol class="tb-barras"></ol></article></div>`))).toBe(true);
    expect(recortaEnSuCelda(lista(`<div class="tb-celda"><article class="tb-bloque"><ol class="tb-barras"></ol></article></div>`))).toBe(true);
  });
  it("fuera de una celda (una lámina, una escena) no: cada una tiene su propio ajuste", () => {
    expect(recortaEnSuCelda(lista(`<div class="tb-lam-bloque"><article class="tb-bloque"><ol class="tb-barras"></ol></article></div>`))).toBe(false);
  });
});

describe("no se mide durante el gesto de redimensionar", () => {
  it("con la celda en gesto no marca nada; al soltar, mide", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const { cuerpo, lista } = bloque(SEIS, 210);
    const contenido = document.querySelector<HTMLElement>(".tablero-celda-contenido")!;
    const celda = document.createElement("div");
    celda.className = "tablero-celda is-redimensionando";
    contenido.replaceWith(celda);
    celda.appendChild(contenido);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    function Prueba() {
      useBarrasEnLaCelda({ current: lista }, true);
      return null;
    }
    await act(async () => root.render(createElement(Prueba)));
    expect(cuerpo.dataset.quedan).toBeUndefined();
    await act(async () => {
      celda.classList.remove("is-redimensionando");
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(cuerpo.dataset.quedan).toBe("2");
    act(() => root.unmount());
  });
});
