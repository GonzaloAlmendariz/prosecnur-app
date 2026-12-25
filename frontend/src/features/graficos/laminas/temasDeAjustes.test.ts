import { describe, expect, it } from "vitest";
import { dibujoDeOpcion, rotuloDeOpcion } from "./opcionesDibujadas/dibujos";
import { seDibujan } from "./opcionesDibujadas/OpcionesConDibujo";
import { largosDeBarra } from "./modeloSelectorCategorias";
import { ajusteALaVista, camposSinTema, temaDeCampo, tituloDelDibujo } from "./temasDeAjustes";

describe("ajustes por tema", () => {
  it("todo campo de Forma y de Detalle tiene su tema", () => {
    expect(camposSinTema()).toEqual([]);
  });
  it("lo que cambia el dibujo y lo que se cuenta van a la vista; lo poco usado, plegado", () => {
    expect(ajusteALaVista("premisa_posicion")).toBe(true);
    expect(ajusteALaVista("corte")).toBe(true);
    expect(ajusteALaVista("orden_por")).toBe(true);
    expect(ajusteALaVista("normalizar_etiquetas")).toBe(false);
    expect(temaDeCampo("linea")).toBe("ejes");
  });
  it("la tarjeta del dibujo se llama como lo que el tipo dibuja", () => {
    expect(tituloDelDibujo("p_barras_multiapiladas")).toBe("Barras");
    expect(tituloDelDibujo("p_radar")).toBe("Radar");
    expect(tituloDelDibujo("p_mapa_distribucion")).toBe("Mapa");
  });
});

describe("opciones que se eligen por su dibujo", () => {
  const de = (...v: string[]) => v.map((value) => ({ value, label: value }));
  it("solo si todas tienen dibujo: con una nueva sin él, el ajuste conserva su control", () => {
    expect(seDibujan("p_histograma", "marca_mediana", de("linea", "triangulo", "ninguna"))).toBe(true);
    expect(seDibujan("p_histograma", "marca_mediana", de("linea", "triangulo", "ninguna", "nueva"))).toBe(false);
    expect(seDibujan("p_numerico", "metrica", de("mean", "median"))).toBe(false);
  });
  it("el mismo ajuste se dibuja según el tipo, y el rótulo largo del registro tiene su corto", () => {
    expect(dibujoDeOpcion("p_ranking", "estilo", "pares")).not.toBeNull();
    expect(dibujoDeOpcion("p_barras_divergentes", "estilo", "pares")).toBeNull();
    expect(rotuloDeOpcion("p_radar", "forma", "auto", "Automática: radar con 5 a 8 criterios")).toBe("Automática");
    expect(rotuloDeOpcion("p_radar", "forma", "radar", "Radar")).toBe("Radar");
  });
});

describe("barra de cada respuesta", () => {
  it("va sobre la mayor de las que salen, con el % de la lámina", () => {
    expect(largosDeBarra([{ fuera: false, n: 10, cifra: "20%" }, { fuera: false, n: 90, cifra: "40%" }, { fuera: true, n: 500, cifra: "Excluida" }])).toEqual([50, 100, 0]);
  });
  it("si a una le falta el %, todas van con sus casos", () => {
    expect(largosDeBarra([{ fuera: false, n: 10, cifra: "20%" }, { fuera: false, n: 40, cifra: null }])).toEqual([25, 100]);
    expect(largosDeBarra([{ fuera: false, n: 0, cifra: null }])).toEqual([0]);
  });
});
