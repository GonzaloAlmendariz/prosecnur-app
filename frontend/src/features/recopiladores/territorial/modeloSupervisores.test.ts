import { describe, expect, it } from "vitest";

import { normalizarAsignacionTerritorial, type AsignacionTerritorial } from "../../../api/materialTerritorial";
import {
  avisoFueraDeLaMuestra,
  bloqueoDeSupervisores,
  borradorDeSupervisores,
  cuerpoDeSupervisores,
  hayCambiosDeSupervisores,
  personalDeFicha,
  problemaDeSupervisores,
} from "./modeloSupervisores";

const leida = (extra: Record<string, unknown> = {}): AsignacionTerritorial =>
  normalizarAsignacionTerritorial({
    equipo: [{ codigo: "P844", nombre: "Encuestador Uno" }],
    asignacion: [{ id_manzana: "m1", role: "titular", codigo: "P844", ambito_supervision: "150132", supervisor_campo: "Luis" }],
    asignacion_revision: 3,
    supervisores: { mesa: "Ana", campo: { "150132": "Luis", "150101": "Viejo" } },
    ambitos_supervision: [
      { clave: "150132", rotulo: "San Juan de Lurigancho", tipo: "distrito", unidades: 6, supervisor: "Luis" },
      { clave: "150110", rotulo: "Comas", tipo: "distrito", unidades: 4, supervisor: "" },
    ],
    supervisores_fuera_de_la_muestra: ["150101"],
    ...extra,
  });

const ump = { unit_id: "m1", ubigeo: "150132", distrito: "SAN JUAN DE LURIGANCHO" };

describe("supervisores del Plan de campo", () => {
  it("el borrador sólo trae los ámbitos de la muestra: una clave vieja no vuelve al PUT", () => {
    expect(borradorDeSupervisores(leida())).toEqual({ mesa: "Ana", campo: { "150132": "Luis" } });
  });

  it("el cuerpo quita espacios y deja fuera el ámbito sin nombre", () => {
    const a = leida();
    expect(cuerpoDeSupervisores({ mesa: "  Ana ", campo: { "150132": " Luis ", "150110": "   " } }, a.ambitos_supervision)).toEqual({
      mesa: "Ana", campo: { "150132": "Luis" },
    });
  });

  it("detecta cambios contra lo guardado, no contra espacios", () => {
    expect(hayCambiosDeSupervisores({ mesa: "Ana ", campo: { "150132": "Luis" } }, leida())).toBe(false);
    expect(hayCambiosDeSupervisores({ mesa: "Ana", campo: { "150132": "Luis", "150110": "Rosa" } }, leida())).toBe(true);
  });

  it("un nombre de más de 80 caracteres se avisa antes de mandarlo", () => {
    const a = leida();
    expect(problemaDeSupervisores({ mesa: "x".repeat(81), campo: {} }, a.ambitos_supervision)).toMatch(/supervisor de mesa/);
    expect(problemaDeSupervisores({ mesa: "", campo: { "150110": "x".repeat(81) } }, a.ambitos_supervision)).toMatch(/Comas/);
    expect(problemaDeSupervisores({ mesa: "Ana", campo: {} }, a.ambitos_supervision)).toBeNull();
  });

  it("la clave guardada de otra muestra se avisa con su concordancia", () => {
    expect(avisoFueraDeLaMuestra(leida())).toMatch(/^1 supervisor de campo guardado es/);
    expect(avisoFueraDeLaMuestra(leida({ supervisores_fuera_de_la_muestra: ["a", "b"] }))).toMatch(/^2 supervisores de campo guardados son/);
    expect(avisoFueraDeLaMuestra(leida({ supervisores_fuera_de_la_muestra: [] }))).toBeNull();
  });

  it("con la muestra cambiada o sin envío no se guardan", () => {
    expect(bloqueoDeSupervisores(leida())).toBeNull();
    expect(bloqueoDeSupervisores(leida({ stale: true }))).toMatch(/reenvíala/);
    expect(bloqueoDeSupervisores(leida({ sin_fuente: true }))).toMatch(/ya no está/);
  });
});

describe("lo que la ficha de una UMP imprime en la sección A", () => {
  it("encuestador con su código, el de mesa y el de campo de su distrito", () => {
    expect(personalDeFicha(leida(), ump)).toEqual({ encuestador: "Encuestador Uno (P844)", supervisorMesa: "Ana", supervisorCampo: "Luis" });
  });

  it("una UMP sin encuestador toma el de campo por su ubigeo", () => {
    const sinFila = { unit_id: "m9", ubigeo: "150132", distrito: "SAN JUAN DE LURIGANCHO" };
    expect(personalDeFicha(leida(), sinFila)).toEqual({ encuestador: "", supervisorMesa: "Ana", supervisorCampo: "Luis" });
  });

  it("un código fuera del equipo de Monitoreo no se imprime, como en el PDF", () => {
    const a = leida({ asignacion: [{ id_manzana: "m1", role: "titular", codigo: "P999" }] });
    expect(personalDeFicha(a, ump)?.encuestador).toBe("");
  });

  it("con la asignación de otra muestra, la ficha queda para llenarse a mano", () => {
    expect(personalDeFicha(leida({ desactualizada: true }), ump)).toBeNull();
    expect(personalDeFicha(leida({ stale: true }), ump)).toBeNull();
    expect(personalDeFicha(null, ump)).toBeNull();
  });
});
