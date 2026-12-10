import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AulasFueraDeMuestra } from "./AulasFueraDeMuestra";
import { rotuloSinCursoHorario } from "./avance/resumenAulasModelo";

describe("Bloque fuera de la muestra en Monitoreo", () => {
  it("lista cada aula con sus respuestas válidas y dice que no suman al diseño", () => {
    const html = renderToStaticMarkup(
      <AulasFueraDeMuestra fuera={{
        total: 2, respuestas: 5, respuestas_validas: 4, frase: "",
        aulas: [
          { codigo: "ACR 1", curso: "Costos", facultad: "", docente: "Ana", horario: "", enlace: "", respuestas: 3, respuestas_validas: 3 },
          { codigo: "ACR 2", curso: "Auditoría", facultad: "", docente: "", horario: "", enlace: "", respuestas: 2, respuestas_validas: 1 },
        ],
      }} />,
    );
    expect(html).toContain("Fuera de la muestra");
    expect(html).toContain("2 agregadas en Material, 4 respuestas válidas");
    expect(html).toContain("ACR 1");
    expect(html).toContain("No suman al avance");
  });

  it("sin aulas fuera de la muestra no pinta nada", () => {
    expect(renderToStaticMarkup(<AulasFueraDeMuestra fuera={null} />)).toBe("");
    expect(renderToStaticMarkup(<AulasFueraDeMuestra fuera={{ total: 0, respuestas: 0, respuestas_validas: 0, frase: "", aulas: [] }} />)).toBe("");
  });

  it("el resumen dice cuántas respuestas sin curso-horario son de esas aulas", () => {
    expect(rotuloSinCursoHorario(0)).toBe("Sin curso-horario del plan");
    expect(rotuloSinCursoHorario(3)).toBe("Sin curso-horario del plan (3 fuera de la muestra)");
  });
});
