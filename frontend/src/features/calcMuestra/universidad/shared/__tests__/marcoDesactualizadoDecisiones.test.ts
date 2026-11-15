import { describe, expect, it } from "vitest";
import { marcoCriteriosDesactualizado } from "../frame";

/**
 * Ronda 2 del embudo (verificador, caso zzGateAlDia): confirmar facultades que
 * participan o una particularidad "excluir" cambia el marco, y la barra decía
 * "El marco está al día". El marco construido guarda su config (`frame.config`,
 * calc_muestra_aulas.R: `config = cfg`) con `filters.excluded_faculties` y
 * `particularidades_decisiones`; contra eso se compara.
 */
const sel = { byVariable: { modality: { mode: "include", values: ["presencial"] } } } as never;
const frameCon = (excluidas: string[], decisiones: Record<string, { decision: string }>) => ({
  criterios_seleccion: sel,
  teacher_type_orden: [],
  filters_echo: { require_faculty_prevalence: true, min_faculty_prevalence_pct: 0.7 },
  config: { filters: { excluded_faculties: excluidas }, particularidades_decisiones: decisiones },
  aula_frame: [],
}) as never;
const vigente = (excluidas: string[], decisiones: Record<string, { decision: string }>) => ({
  config: {
    criterios_seleccion: sel,
    require_faculty_prevalence: true,
    min_faculty_prevalence_pct: 0.7,
    excluded_faculties: excluidas,
    particularidades_decisiones: decisiones,
  } as never,
  opcionalesActivos: [],
});

describe("frescura del marco frente a facultades y particularidades", () => {
  it("una facultad excluida después de construir deja el marco desactualizado", () => {
    expect(marcoCriteriosDesactualizado(frameCon([], {}), sel, [], vigente(["Andres"], {}))).toBe(true);
  });

  it("la misma facultad escrita con otra grafía no cuenta como cambio", () => {
    expect(marcoCriteriosDesactualizado(frameCon(["ANDRÉS "], {}), sel, [], vigente(["andres"], {}))).toBe(false);
  });

  it("una particularidad marcada excluir deja el marco desactualizado", () => {
    expect(
      marcoCriteriosDesactualizado(frameCon([], {}), sel, [], vigente([], { "ch-1": { decision: "excluir" } })),
    ).toBe(true);
  });

  it("incluir o revisado solo documentan: no desactualizan el marco", () => {
    expect(
      marcoCriteriosDesactualizado(frameCon([], {}), sel, [], vigente([], { "ch-1": { decision: "revisado" } })),
    ).toBe(false);
  });

  it("un marco viejo sin config guardada no se declara desactualizado por esta vía", () => {
    const viejo = { criterios_seleccion: sel, teacher_type_orden: [], aula_frame: [] } as never;
    expect(marcoCriteriosDesactualizado(viejo, sel, [], vigente(["Andres"], { x: { decision: "excluir" } }))).toBe(false);
  });
});

describe("la decisión se lee como la lee el motor (tolower)", () => {
  it('"Excluir" con mayúscula también cambia el marco', () => {
    expect(
      marcoCriteriosDesactualizado(frameCon([], {}), sel, [], vigente([], { "ch-1": { decision: "Excluir" } })),
    ).toBe(true);
  });
});
