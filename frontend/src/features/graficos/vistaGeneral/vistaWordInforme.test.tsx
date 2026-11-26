// I11 del rediseño (2026-10-14). Mata: una página de gráficos sin «Gráfico N», sin la pregunta o sin la fuente al pie,
// o un encabezado corrido que no nombra el capítulo.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StateCreator } from "zustand";
import type { PaginaWord } from "./paginasWord";

// renderToStaticMarkup lee el estado inicial del store: sin esto, el formato elegido en el test no llega a la maqueta
// (mismo arreglo que word/DetalleDocumento.test.tsx).
vi.mock("zustand", async (importOriginal) => {
  const real = await importOriginal<typeof import("zustand")>();
  const create = <T,>(init: StateCreator<T, [], []>) => {
    const api = real.createStore<T>()(init);
    api.getInitialState = api.getState;
    return Object.assign(<U,>(selector: (s: T) => U) => real.useStore(api, selector), api);
  };
  return { ...real, create };
});
const { usePlanStore } = await import("../store");

const paginas: PaginaWord[] = [
  { clase: "portada", titulo: "Acreditación", sub: "", fecha: "" },
  { clase: "como-leer", numero: 1, secciones: ["Top Two Box"], figuras: [1, 2], folio: 3 },
  { clase: "capitulo", encabezado: "Perfil", titulos: ["2. Perfil"], texto: false, figuras: [{ numero: 3, graficador: "p_pie", pregunta: "Sexo", base: "Base: 172 estudiantes" }], folio: 4 },
  { clase: "contraportada" },
];

describe("vista Word del Informe", () => {
  beforeEach(() => usePlanStore.getState().setDocumentoWord({}));

  // Mata: una maqueta del formato Original (el de fábrica) con el encabezado escrito del Moderno o con las pautas como
  // capítulo propio.
  it("formato Original: los logos encabezan cada página y las pautas van como apartado, sin encabezado escrito", async () => {
    const { VistaWordInforme } = await import("./VistaWordInforme");
    const originales: PaginaWord[] = [paginas[0],
      { clase: "como-leer", numero: 2, apartado: "2.3", secciones: ["Top Two Box"], figuras: [1], folio: 5 }, paginas[2], paginas[3]];
    const html = renderToStaticMarkup(createElement(VistaWordInforme, { paginas: originales }));
    expect(html).not.toContain("pulso-f6-vg-pag-enc");
    expect(html.match(/pulso-f6-vg-pag-logos/g)?.length).toBe(3);   // portada, pautas y capítulo; la contraportada no
    expect(html).toContain("2.3. Pautas para la lectura del informe");
    expect(html).toContain("2.3.1. Top Two Box");
    expect(html).not.toContain("Cómo leer este informe");
  });

  it("formato Moderno: cada figura con «Gráfico N», su pregunta y base y fuente al pie; encabezado corrido con el capítulo", async () => {
    usePlanStore.getState().setDocumentoWord({ formato: "moderno" });
    const { VistaWordInforme } = await import("./VistaWordInforme");
    const html = renderToStaticMarkup(createElement(VistaWordInforme, { paginas }));
    expect(html).toContain("Gráfico 3");
    expect(html).toContain("1. Cómo leer este informe");
    expect(html).toContain("Gráficos de ejemplo: Gráfico 1, Gráfico 2");
    expect(html).toContain('<span class="pulso-f6-vg-fig-q">Sexo</span>');
    expect(html).toContain("Base: 172 estudiantes. Fuente: PULSO PUCP.");
    expect(html).toMatch(/pulso-f6-vg-pag-enc"><span>Acreditación<\/span><b>Perfil<\/b>/);
    expect(html.match(/pulso-f6-vg-pagina /g)?.length).toBe(4);
  });
});
