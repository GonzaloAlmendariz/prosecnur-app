import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { normalizarAsignacionTerritorial, normalizarUnidadesTerritoriales } from "../../../api/materialTerritorial";
import { UNIDADES_DECLARADAS } from "./unidadesDeclaradas.fixture";
import { recorridoTerritorial } from "./recorridoTerritorial";
import { ZonasAsignadas } from "./ZonasAsignadas";
import { ZonasDeCuotas } from "./ZonasDeCuotas";

const unidades = normalizarUnidadesTerritoriales(UNIDADES_DECLARADAS);

describe("Material › territorial con dimensiones declaradas", () => {
  it("Unidades: una columna por celda del catálogo, la edad como filtro y las fichas con su rango", () => {
    const html = renderToStaticMarkup(<ZonasDeCuotas campaignId="territorial.principal" unidades={unidades} />);
    for (const t of ["Cuota por zona", "1 zona, 2 fichas y 16 entrevistas", "Hombre, cursa", "Mujer, no cursa",
      "Cuota por sexo y condición de estudio. Solo entran personas de 18 a 25 años.", "sobra 1 encuesta", "Fichas", "Ficha 1", "1 a 8", "9 a 16",
      "Hombre, cursa 2; Mujer, no cursa 2"]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain("Cuota por sexo<");
    expect(html).not.toMatch(/edad<\/th>|>Edad</);
  });

  it("Entrega: con fichas la asignación es encuestador y ficha", () => {
    const asignacion = normalizarAsignacionTerritorial({ equipo: [{ codigo: "P844", nombre: "Uno" }], asignacion: [{ id_manzana: "F002", role: "ficha", codigo: "P844" }] });
    const html = renderToStaticMarkup(<ZonasAsignadas zonas={unidades.zonas} fichas={unidades.fichas} asignacion={asignacion} />);
    expect(html).toContain("Quién lleva cada ficha");
    expect(html).toContain("1 de 2 fichas sin encuestador");
    expect(html).toContain("Uno (P844)");
    expect(recorridoTerritorial(unidades, [], asignacion)).toEqual({ porRevisar: 0, total: 2, asignadas: 1, sinAsignar: 1 });
  });
});
