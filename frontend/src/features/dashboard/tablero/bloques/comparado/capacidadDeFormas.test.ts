/**
 * La capacidad de las formas comparadas (`capacidadDeFormas.ts`) lee la regla de `formaComparada.ts` y la del reparto,
 * sin copiarlas: las frases son las mismas.
 */
import { describe, expect, it } from "vitest";
import { automatica, causaDe, verComo, type ContextoDeForma } from "../../escenas/formaComparada";
import { capacidadDeForma, capacidadDeReparto, ofertaDeFormas } from "./capacidadDeFormas";
import { motivoSinReparto } from "./reparto/reparto";

const ctx = (extra: Partial<ContextoDeForma>): ContextoDeForma => ({ tipo: "barras", g: 3, k: 4, w: 1136, h: 464, letras: [6, 6, 6], palabra: 6, opLetras: 8, palabraOp: 8, ...extra });
const SIETE = ctx({ g: 7, letras: [6, 6, 6, 6, 6, 6, 6] });

describe("la forma", () => {
  it("la causa es la misma frase de la regla", () => {
    expect(capacidadDeForma("puntos", SIETE)).toEqual({ cabe: false, causa: causaDe("puntos", SIETE) });
    expect(capacidadDeForma("puntos", SIETE).causa).toBe("Hasta 5 grupos.");
    expect(capacidadDeForma("pegadas", SIETE).causa).toBe("Hasta 4 grupos.");
  });
  it("la forma automática de un lugar siempre cabe, también la que no está en la lista Forma", () => {
    const casos = [ctx({}), SIETE, ctx({ tipo: "lineasVarias", series: 3 }), ctx({ tipo: "dispersion", g: 2, categorias: 6 }), ctx({ tipo: "cruce", g: 2, segmentos: 4 })];
    for (const c of casos) {
      const a = automatica(c).forma;
      if (a) expect(capacidadDeForma(a, c), `${c.tipo} ${a}`).toEqual({ cabe: true, causa: null });
    }
  });
  it("una forma que el tipo no ofrece no cabe y lo dice", () => {
    expect(capacidadDeForma("donas", ctx({ tipo: "ranking" }))).toEqual({ cabe: false, causa: "Este gráfico no se compara en esa forma." });
  });
  it("un gráfico que la regla deja sin forma dice la causa de la regla", () => {
    const sinForma = ctx({ tipo: "dispersion", g: 9, categorias: 6 });
    expect(automatica(sinForma)).toEqual({ forma: null, causa: "Hasta 6 grupos." });
    expect(capacidadDeForma("paneles", sinForma)).toEqual({ cabe: false, causa: "Hasta 6 grupos." });
  });
  it("la lista Forma es la de la regla, con cada causa y la automática marcada", () => {
    const oferta = ofertaDeFormas(SIETE);
    expect(oferta.map((o) => [o.forma, o.causa, o.automatica])).toEqual(verComo(SIETE).map((o) => [o.forma, o.causa, o.auto]));
    expect(oferta.filter((o) => o.automatica)).toHaveLength(1);
  });
});

describe("el reparto entre gráfico y tabla", () => {
  it("Gráfico siempre se puede", () => {
    expect(capacidadDeReparto("grafico", "calor", "barras")).toEqual({ cabe: true, causa: null });
    expect(capacidadDeReparto("grafico", null, null)).toEqual({ cabe: true, causa: null });
  });
  it("Ambos y Tabla, solo donde la forma tiene tabla al lado, con la frase del reparto", () => {
    expect(capacidadDeReparto("tabla", "puntos", "barras")).toEqual({ cabe: true, causa: null });
    expect(capacidadDeReparto("ambos", "calor", "barras")).toEqual({ cabe: false, causa: motivoSinReparto("calor", "barras") });
    expect(capacidadDeReparto("ambos", "calor", "barras").causa).toBe("Las cifras ya están en sus celdas.");
    const largos = ["Educación superior universitaria o técnica", "Primaria"];
    expect(capacidadDeReparto("tabla", "lista", "cifra", largos)).toEqual({ cabe: false, causa: "Los nombres de los grupos ocupan ese ancho." });
    expect(capacidadDeReparto("tabla", "lista", "cifra", ["Hombre", "Mujer"]).cabe).toBe(true);
  });
});
