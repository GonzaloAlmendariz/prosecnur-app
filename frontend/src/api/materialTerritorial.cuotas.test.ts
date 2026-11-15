import { describe, expect, it } from "vitest";

import { normalizarAsignacionTerritorial, normalizarUnidadesTerritoriales } from "./materialTerritorial";

import { UNIDADES_DECLARADAS } from "../features/recopiladores/territorial/unidadesDeclaradas.fixture";

describe("Material territorial con dimensiones declaradas", () => {
  it("las fichas son lo que se asigna y la cuota por zona viaja aparte, con el rótulo del catálogo", () => {
    const u = normalizarUnidadesTerritoriales(UNIDADES_DECLARADAS);
    expect(u.declarado).toBe(true);
    expect(u.fichas.map((f) => [f.unit_id, f.rango_inicio, f.rango_fin, f.zona_o_area_nombre])).toEqual([["F001", 1, 8, "Comas"], ["F002", 9, 16, "Comas"]]);
    expect(u.zonas).toEqual([]);
    expect(u.unidades_cuota[0].cuotas.map((q) => q.rotulo)).toEqual(["Hombre, cursa", "Hombre, no cursa", "Mujer, cursa", "Mujer, no cursa"]);
    expect(u.unidades_cuota[0].cuotas[2].celda).toEqual({ sexo: "mujer", condicion: "cursa" });
    expect(u.dimensiones.map((d) => d.clave)).toEqual(["sexo", "condicion"]);
    expect(u.filtro_edad).toEqual({ min: 18, max: 25 });
    expect(u.avisos[0].mensaje).toContain("sobra 1 encuesta");
  });

  it("una sede con su cuota es una unidad de cuota de tipo sede", () => {
    const u = normalizarUnidadesTerritoriales({ ...UNIDADES_DECLARADAS, units: [{ unit_id: "cusco", unit_type: "territorial_sede", tipo_unidad: "sede", role: "zona", label: "Cusco", n: 200, cuotas: [{ celda: { sexo: "mujer" }, rotulo: "Mujer", n: 100 }] }], unidades_cuota: [] });
    expect(u.zonas[0]).toMatchObject({ id_zona: "cusco", tipo_unidad: "sede", ubigeo: "" });
    expect(u.unidades_cuota).toBe(u.zonas);
  });

  it("la asignación conserva las filas de zona y de ficha con su parte", () => {
    const a = normalizarAsignacionTerritorial({
      campaign_id: "territorial.principal", equipo: [{ codigo: "P844", nombre: "Uno" }],
      asignacion: [
        { id_zona: "F002", id_manzana: "F002", label: "Ficha 2", role: "ficha", codigo: "P844", origen: "explicita", parte: 8 },
        { id_zona: "150110", id_manzana: "150110", label: "Comas", role: "zona", codigo: "P845", origen: "explicita", parte: "NA" },
        { id_manzana: "X", role: "otro", codigo: "P1" },
      ],
    });
    expect(a.asignacion.map((f) => [f.id_manzana, f.role, f.parte])).toEqual([["F002", "ficha", 8], ["150110", "zona", null]]);
  });

  it("un envío heredado sigue igual: celda sexo y rango, rótulo armado y no declarado", () => {
    const u = normalizarUnidadesTerritoriales({
      campaign_id: "territorial.principal", fase: "field", kind: "cuotas", n_zonas: 1, n_entrevistas: 5,
      units: [{ unit_id: "150103", role: "zona", label: "ATE", n: 5, cuotas: [{ sexo: "Hombre", rango_id: "r1", rango_edad: "18-29", n: 2 }] }],
    });
    expect(u.declarado).toBe(false);
    expect(u.fichas).toEqual([]);
    expect(u.zonas[0].cuotas[0]).toMatchObject({ sexo: "Hombre", rango_id: "r1", rango_edad: "18-29", n: 2, rotulo: "Hombre, 18-29" });
    expect(u.unidades_cuota).toBe(u.zonas);
  });
});
