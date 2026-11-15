import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { CriterioVariable } from "../../../../../api/client";
import {
  ORDEN_EMBUDO_MOTOR,
  ordenCriteriosEmbudo,
  ordenEmbudoDelMotor,
  ordenarPorEmbudo,
  posicionEnEmbudo,
} from "../ordenEmbudo";

/**
 * Un solo orden del embudo, el del motor (estudio del embudo 2026-11-15,
 * lista de lo que no puede desaparecer, punto 1).
 *
 * Había tres: el motor (`.cm_criterios_orden_motor`), la tarjeta de facultad
 * (docente antes que sesión) y el respaldo de `ordenEmbudo.ts` (matriculados
 * primero, el mínimo penúltimo). La lista del front se compara contra el
 * fuente del motor, no contra una copia escrita en el test.
 */
const raizRepo = new URL("../../../../../../../", import.meta.url);
const fuenteMotor = readFileSync(
  fileURLToPath(new URL("api/R/calc_muestra_aulas_criterios_cascada.R", raizRepo)),
  "utf8",
);

function ordenDelMotor(): string[] {
  const m = fuenteMotor.match(/\.cm_criterios_orden_motor\s*<-\s*c\(([\s\S]*?)\)/);
  if (!m) throw new Error("No se encontró .cm_criterios_orden_motor en el motor");
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

const v = (id: string, kind = "flat"): CriterioVariable =>
  ({ id, label: id, scope: "aula", kind } as never);

describe("orden del embudo: una sola fuente, la del motor", () => {
  it("la lista del front es idéntica a la del motor", () => {
    expect([...ORDEN_EMBUDO_MOTOR]).toEqual(ordenDelMotor());
  });

  it("tipo de sesión va antes que tipo de docente", () => {
    expect(ORDEN_EMBUDO_MOTOR.indexOf("session_type")).toBeLessThan(
      ORDEN_EMBUDO_MOTOR.indexOf("teacher_type"),
    );
  });

  it("el mínimo abre los criterios de curso-horario", () => {
    const aula = ordenarPorEmbudo(
      ["teacher_type", "modality", "course_level", "minEligible", "session_type", "condicion_curso"],
      null,
    );
    expect(aula).toEqual([
      "minEligible", "modality", "condicion_curso", "course_level", "session_type", "teacher_type",
    ]);
  });

  it("un criterio que el motor no ordena va al final, en su orden de llegada", () => {
    expect(ordenarPorEmbudo(["venue", "campus", "modality"], null)).toEqual([
      "modality", "campus", "venue",
    ]);
  });

  it("con cascada publicada manda la cascada", () => {
    const cascada = {
      steps: [
        { criterion_id: "faculty_curso" },
        { criterion_id: "minEligible" },
        { criterion_id: "session_type" },
        { criterion_id: "teacher_type" },
        { criterion_id: "manual_excluded" },
      ],
    } as never;
    expect(ordenEmbudoDelMotor(cascada, [])).toEqual([
      "faculty_curso", "minEligible", "session_type", "teacher_type", "manual_excluded",
    ]);
    expect(ordenarPorEmbudo(["teacher_type", "session_type", "minEligible"], cascada)).toEqual([
      "minEligible", "session_type", "teacher_type",
    ]);
  });

  it("sin cascada el respaldo es el orden del motor y cierra con las exclusiones manuales", () => {
    const orden = ordenCriteriosEmbudo([v("teacher_type"), v("session_type"), v("modality"), v("venue")]);
    expect(orden.indexOf("minEligible")).toBe(0);
    expect(orden.indexOf("session_type")).toBeLessThan(orden.indexOf("teacher_type"));
    expect(orden[orden.length - 1]).toBe("manual_excluded");
    expect(orden).toContain("venue");
    expect(orden).not.toContain("elegibles_por_aula");
    expect(orden).not.toContain("composition");
  });

  it("la composición se ubica en su primer paso para contar los que esperan", () => {
    const orden = ["minEligible", "modality", "c7", "c8_facultad", "c8", "manual_excluded"];
    expect(posicionEnEmbudo(orden, "composicion")).toBe(2);
    expect(posicionEnEmbudo(orden, "modality")).toBe(1);
    expect(posicionEnEmbudo(orden, "inexistente")).toBe(-1);
  });
});

describe("la tarjeta de facultad no guarda un orden propio", () => {
  it("FacultadDecisionBloque ordena con ordenEmbudo, no con una tabla local", () => {
    const fuente = readFileSync(
      fileURLToPath(new URL("../FacultadDecisionBloque.tsx", import.meta.url)),
      "utf8",
    );
    expect(fuente).not.toContain("ORDEN_EMBUDO_CRITERIO");
    expect(fuente).toContain("ordenarPorEmbudo");
  });
});
