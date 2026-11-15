/**
 * Oleada 3b, ítem 3 (C5): "Alumnos por facultad" compara elegibles contra el
 * universo de la facultad.
 *
 * En el QA de HSVG2026 el proyecto guardado no trae `population` ni
 * `population_pool` (el `.pulso` los poda) y la tarjeta tomaba los elegibles
 * del perfil como total: 100 % y "4,512 de 4,512" en las quince facultades, con
 * la leyenda "No elegibles" sin un solo dato. El perfil publica ahora
 * `cobertura_facultades` con el universo y los elegibles de cada facultad.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CalcMuestraAulasState } from "../../../../api/client";
import type { PerfilInstitucional } from "../../dominio";
import { TabCobertura } from "../pestanas/TabCobertura";

const perfil = { etiquetaUnidad: "facultad", marcoAulas: 2561 } as PerfilInstitucional;

function estado(conCobertura: boolean): CalcMuestraAulasState {
  return {
    frame: {
      aula_frame: [
        { classroom_id: "a1", faculty: "Karina E Karina", included: true },
        { classroom_id: "b1", faculty: "Nestor DE POSGRADO", included: false },
      ],
      perfil: {
        schema: "calc_muestra_aulas_perfil_v1",
        poblacion_n: 4512,
        universo: 6100,
        facultades: [{ id: "karina_e_karina", nombre: "Karina E Karina", n: 4512 }],
        ...(conCobertura
          ? {
              cobertura_facultades: [
                { nombre: "Karina E Karina", universo_n: 5300, elegibles_n: 4512, no_elegibles_n: 788 },
                { nombre: "Nestor DE POSGRADO", universo_n: 800, elegibles_n: 0, no_elegibles_n: 800 },
              ],
            }
          : {}),
      },
    },
  } as unknown as CalcMuestraAulasState;
}

describe("Cobertura: alumnos por facultad contra el universo", () => {
  it("cada facultad dice sus elegibles sobre su universo y el no elegible tiene dato", () => {
    const html = renderToStaticMarkup(<TabCobertura perfil={perfil} aulasState={estado(true)} />);
    expect(html).toContain("<b>4,512</b><em>de 5,300</em>");
    expect(html).not.toContain("de 4,512");
    // La facultad sin elegibles aparece entera como no elegible.
    expect(html).toContain("Nestor DE POSGRADO");
    expect(html).toContain("<b>0</b><em>de 800</em>");
    // KPI: 4,512 de 6,100, nunca 100 %.
    expect(html).toContain("4,512 / 6,100");
    expect(html).not.toMatch(/100\.0\s?%/);
  });

  it("CONTROL: sin universo por facultad no se pinta un 100 % fabricado", () => {
    const html = renderToStaticMarkup(<TabCobertura perfil={perfil} aulasState={estado(false)} />);
    expect(html).not.toMatch(/100\.0\s?%/);
    expect(html).not.toContain("de 4,512");
    expect(html).toContain("Reconstruye el marco");
  });
});

describe("Cobertura: misma palabra que Población (M3)", () => {
  it("la cifra de 21,362 se llama población objetivo, igual que en Población", () => {
    const html = renderToStaticMarkup(<TabCobertura perfil={perfil} aulasState={estado(true)} />);
    expect(html).toContain("Población objetivo");
    expect(html).not.toMatch(/data-kind="in"><i><\/i>[^<]*(<!-- -->)?Elegibles<\/span>/);
  });
});
