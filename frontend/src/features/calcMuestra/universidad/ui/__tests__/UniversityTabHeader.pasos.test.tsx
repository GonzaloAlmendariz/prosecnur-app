/**
 * Oleada 3b, 5.5: la cabecera de pestaña de aulas pinta el indicador de pasos
 * debajo del TabHeading cuando la sección tiene más de un paso.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CALC_MUESTRA_UNIVERSIDAD_PESTANAS } from "../../../../../lib/navegacion/catalogos/calcMuestra";
import { pasosDeAulas } from "../pasosAulas";
import { UniversityTabHeader } from "../UniversityTabHeader";

const MARCO = CALC_MUESTRA_UNIVERSIDAD_PESTANAS.marco.map((tab) => ({
  ...tab,
  status: tab.id === "marco-criterios-alumno" ? ("ready" as const) : ("pending" as const),
}));

describe("UniversityTabHeader con pasos", () => {
  it("pinta los pasos debajo de la cabecera, con el actual en aria-current y sin navegar", () => {
    const tab = MARCO[4];
    const html = renderToStaticMarkup(
      <UniversityTabHeader tab={tab} seccion="Marco" pestanaN={5} pestanaDe={6} pasos={pasosDeAulas("marco", tab.id, MARCO)} />,
    );
    const titulo = html.indexOf("Cursos-horario</");
    const lista = html.indexOf('aria-label="Pasos de Marco"');
    expect(titulo).toBeGreaterThan(-1);
    expect(lista).toBeGreaterThan(titulo);
    const pasos = html.slice(lista, html.indexOf("</ol>", lista));
    expect(pasos).toContain('data-qa-geometry-group="calc-muestra/pasos-de-seccion"');
    expect(pasos).toContain('data-qa-geometry-contract="equal"');
    expect(pasos).toMatch(/aria-current="step"[^>]*>[\s\S]*Lecturas/);
    expect(pasos.match(/aria-current="step"/g)).toHaveLength(1);
    expect(pasos).toContain(", hecho");
    expect(pasos).not.toContain("<button");
    expect(pasos).not.toContain("<a ");
  });

  it("sin pasos o con uno solo no pinta el indicador", () => {
    const sin = renderToStaticMarkup(<UniversityTabHeader tab={MARCO[0]} seccion="Marco" />);
    expect(sin).not.toContain("cmg-pasos");
    const explorador = CALC_MUESTRA_UNIVERSIDAD_PESTANAS.definicion[4];
    const datos = CALC_MUESTRA_UNIVERSIDAD_PESTANAS.definicion.map((t) => ({ ...t, status: "ready" as const }));
    const html = renderToStaticMarkup(
      <UniversityTabHeader tab={{ ...explorador, status: "ready" }} seccion="Datos" pasos={pasosDeAulas("definicion", explorador.id, datos)} />,
    );
    expect(html).not.toContain("cmg-pasos");
  });
});
