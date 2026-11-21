import { describe, expect, it } from "vitest";
import {
  BLOQUE_DE_PREGUNTA,
  CATALOGO,
  FAMILIAS,
  catalogoPorFamilia,
  puedeCambiar,
  tamanoPermitido,
  tiposDisponibles,
} from "./catalogo";
import { TABLERO_COLUMNAS, TIPOS_BLOQUE, TIPOS_PREGUNTA } from "./tipos";

describe("catálogo de bloques", () => {
  it("cada tipo de bloque tiene su entrada, con su propio tipo", () => {
    for (const t of TIPOS_BLOQUE) expect(CATALOGO[t].tipo).toBe(t);
    expect(Object.keys(CATALOGO).sort()).toEqual([...TIPOS_BLOQUE].sort());
  });

  it("el tamaño de partida respeta los mínimos y la rejilla", () => {
    const malos = TIPOS_BLOQUE.filter((t) => {
      const e = CATALOGO[t];
      return e.minAncho < 1 || e.minAlto < 1 || e.ancho < e.minAncho || e.alto < e.minAlto || e.ancho > TABLERO_COLUMNAS;
    });
    expect(malos).toEqual([]);
  });

  it("cambiar de tipo solo lleva a tipos que existen, nunca al mismo, y entre bloques con datos", () => {
    const malos = TIPOS_BLOQUE.flatMap((t) =>
      CATALOGO[t].cambiaA
        .filter((h) => !(TIPOS_BLOQUE as readonly string[]).includes(h) || h === t || CATALOGO[h].conConsulta !== CATALOGO[t].conConsulta)
        .map((h) => `${t} a ${h}`),
    );
    expect(malos).toEqual([]);
    expect(puedeCambiar("barras", "ranking")).toBe(true);
    expect(puedeCambiar("texto", "barras")).toBe(false);
  });

  it("el bloque que crea cada tipo de pregunta acepta ese tipo", () => {
    for (const tp of TIPOS_PREGUNTA) {
      const { tipo } = BLOQUE_DE_PREGUNTA[tp];
      expect(CATALOGO[tipo].acepta, `${tp} crea ${tipo}`).toContain(tp);
    }
  });

  it("todas las familias tienen bloques y ningún bloque queda fuera de ellas", () => {
    const grupos = catalogoPorFamilia();
    expect(grupos.map((g) => g.familia)).toEqual([...FAMILIAS]);
    expect(grupos.flatMap((g) => g.tipos.map((e) => e.tipo)).sort()).toEqual([...TIPOS_BLOQUE].sort());
  });

  it("los mapas solo se ofrecen con variable territorial", () => {
    const sin = tiposDisponibles(false);
    expect(sin).not.toContain("mapa_cobertura");
    expect(sin).not.toContain("mapa_resultado");
    expect(sin).not.toContain("areas");
    expect(tiposDisponibles(true)).toEqual([...TIPOS_BLOQUE]);
  });

  it("los bloques sin cifras no se crean soltando una pregunta", () => {
    const malos = TIPOS_BLOQUE.filter((t) => !CATALOGO[t].conConsulta && CATALOGO[t].acepta.length > 0);
    expect(malos).toEqual([]);
  });

  it("tamanoPermitido lleva el tamaño a los mínimos del tipo y al ancho de la rejilla", () => {
    expect(tamanoPermitido("radar", 1, 1)).toEqual({ ancho: 4, alto: 6 });
    expect(tamanoPermitido("barras", 20, 4.4)).toEqual({ ancho: 12, alto: 4 });
  });
});
