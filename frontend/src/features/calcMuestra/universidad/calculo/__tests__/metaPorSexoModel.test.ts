/**
 * QA final de aulas, ítem 5: la meta por sexo dice su base.
 *
 * En hsvg2026 la P2 dimensiona cada facultad con su propio margen
 * (prob_estratificado_independiente). Sus cuotas suman 2,787 mujeres y 2,199
 * hombres: 55.9 % de mujeres en la muestra. La pantalla lo llamaba "la
 * proporción real de la población", y la población objetivo tiene 49.3 % de
 * mujeres (50.7 % de hombres): las facultades pequeñas, con más mujeres, pesan
 * más en las cuotas que en la población.
 */
import { describe, expect, it } from "vitest";
import type { CalcMuestraComponente } from "../../../../../api/client";
import { metaPorSexo } from "../metaPorSexoModel";

function comp(tecnica: string, subs: Array<[string, string, number, number]>): CalcMuestraComponente {
  return {
    tecnica,
    resultado: {
      distribucion_sub: subs.map(([estrato, sub, N, n]) => ({ estrato, sub, N, n })),
    },
  } as unknown as CalcMuestraComponente;
}

// Dos facultades: una grande y masculina, una chica y femenina.
const SUBS: Array<[string, string, number, number]> = [
  ["Grande", "M", 3000, 300], ["Grande", "F", 1000, 100],
  ["Chica", "M", 100, 50], ["Chica", "F", 300, 150],
];

describe("metaPorSexo", () => {
  it("separa el peso de las mujeres en las cuotas y en la población", () => {
    const m = metaPorSexo(comp("prob_estratificado_independiente", SUBS))!;
    expect(m.mujeres).toBe(250);
    expect(m.hombres).toBe(350);
    expect(m.pctMujeresCuotas).toBeCloseTo(250 / 600, 6);
    expect(m.pctMujeresPoblacion).toBeCloseTo(1300 / 4400, 6);
    expect(m.margenPropio).toBe(true);
  });

  it("sin subgrupos por sexo no afirma nada", () => {
    expect(metaPorSexo(comp("prob_estratificado", []))).toBeNull();
  });

  it("la afijación proporcional no declara margen propio", () => {
    expect(metaPorSexo(comp("prob_estratificado", SUBS))!.margenPropio).toBe(false);
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { CadenaAfijacion } from "../CadenaAfijacion";

describe("Cadena de afijación: la meta dice su base", () => {
  const c = {
    ...comp("prob_estratificado_independiente", SUBS),
    resultado: { n_teorico: 600, n_objetivo: 600, distribucion_sub: SUBS.map(([estrato, sub, N, n]) => ({ estrato, sub, N, n })) },
  } as unknown as CalcMuestraComponente;
  const rows = [
    { facultad: "Grande", N: 4000, mujeres: 100, hombres: 300, n: 400 },
    { facultad: "Chica", N: 400, mujeres: 150, hombres: 50, n: 200 },
  ];
  const texto = renderToStaticMarkup(createElement(CadenaAfijacion, { comp: c, rows })).replace(/<[^>]+>/g, "");

  it("no llama proporción de la población a la de las cuotas", () => {
    expect(texto).not.toContain("proporción real de la población");
    expect(texto).toContain("41.7 % de las cuotas");
    expect(texto).toContain("29.5 % de la población objetivo");
  });

  it("con margen propio por facultad no anuncia afijación proporcional", () => {
    expect(texto).not.toContain("N_fac / N");
    expect(texto).toContain("margen propio por facultad");
  });
});
