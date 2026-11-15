import { describe, expect, it } from "vitest";

import {
  confirmarDecisionConfig,
  decisionesPendientesDe,
  descartarDecisionConfig,
} from "../borradorConfigMarco";

/**
 * Decisión de Gonzalo (2026-11-15): todo lo que cambia el marco pide confirmar.
 * Facultades que participan, jerarquía docente y particularidades se guardaban
 * al instante; ahora viven en el mismo borrador que la composición hasta que
 * se confirman, cada una por su lado.
 */
describe("borrador de las decisiones del marco que viven en la configuración", () => {
  it("cada clave pertenece a su decisión", () => {
    expect(decisionesPendientesDe({ excluded_faculties: ["X"] })).toEqual(["facultades_participan"]);
    expect(decisionesPendientesDe({ teacher_type_orden: ["a", "b"] })).toEqual(["jerarquia_docente"]);
    expect(decisionesPendientesDe({ particularidades_decisiones: {} })).toEqual(["particularidades"]);
    expect(decisionesPendientesDe({ min_faculty_prevalence_pct: 0.7 })).toEqual(["composicion"]);
    expect(
      decisionesPendientesDe({ excluded_faculties: [], require_faculty_prevalence: true }).sort(),
    ).toEqual(["composicion", "facultades_participan"]);
  });

  it("confirmar una decisión lleva solo sus claves y deja las demás en borrador", () => {
    const borrador = {
      excluded_faculties: ["Posgrado"],
      teacher_type_orden: ["principal", "jp"],
      require_faculty_prevalence: true,
    };
    const { patch, resto } = confirmarDecisionConfig(borrador, "facultades_participan");
    expect(patch).toEqual({ excluded_faculties: ["Posgrado"] });
    expect(resto).toEqual({ teacher_type_orden: ["principal", "jp"], require_faculty_prevalence: true });
  });

  it("descartar una decisión quita solo sus claves", () => {
    const borrador = { teacher_type_orden: ["a"], particularidades_decisiones: { x: { decision: "excluir" as const } } };
    expect(descartarDecisionConfig(borrador, "jerarquia_docente")).toEqual({
      particularidades_decisiones: { x: { decision: "excluir" as const } },
    });
  });

  it("confirmar una decisión sin cambios no produce parche", () => {
    const { patch, resto } = confirmarDecisionConfig({ teacher_type_orden: ["a"] }, "particularidades");
    expect(patch).toEqual({});
    expect(resto).toEqual({ teacher_type_orden: ["a"] });
  });
});
