import { describe, expect, it } from "vitest";

import { avisoMatrizMarco, pasosDeFacultad, puntoDePartida } from "../embudoCursosHorarioModel";

const paso = (
  criterion_id: string,
  scope: "alumno" | "aula",
  gate: boolean,
  before: number,
  after: number,
  label = criterion_id,
) => ({
  order: 1, criterion_id, card_id: criterion_id, label, scope, gate, applies: true, status: "aplicado",
  faculties: [], total: { before_ch: before, after_ch: after, excluded_ch: before - after },
});

/** Cifras de qa_final (estudio del embudo, sección 3.2). */
const cascada = {
  steps: [
    paso("formation", "alumno", true, 5263, 5263),
    paso("age", "alumno", true, 5263, 5263),
    paso("faculty_curso", "aula", false, 5263, 4428, "Facultad del curso entre las 16 facultades declaradas"),
    paso("minEligible", "aula", true, 4428, 2934),
    paso("modality", "aula", true, 2934, 2934),
    paso("c8_facultad", "aula", true, 2934, 2568),
    paso("manual_excluded", "aula", false, 2568, 2561),
  ],
} as never;

describe("punto de partida del embudo de cursos-horario", () => {
  it("parte del universo y separa lo que pasa antes del primer criterio de curso-horario", () => {
    const p = puntoDePartida(cascada);
    expect(p?.universo).toBe(5263);
    expect(p?.alLlegarAlMinimo).toBe(4428);
    expect(p?.elegibles).toBe(2561);
    expect(p?.pasos.map((x) => x.id)).toEqual(["criterios_estudiante", "faculty_curso"]);
  });

  it("el paso de facultad del curso conserva el rótulo del motor y lo que quita", () => {
    const fc = puntoDePartida(cascada)?.pasos.find((x) => x.id === "faculty_curso");
    expect(fc?.rotulo).toBe("Facultad del curso entre las 16 facultades declaradas");
    expect(fc?.quita).toBe(835);
  });

  it("los criterios del estudiante se agregan en una fila con lo que vacían", () => {
    const ce = puntoDePartida(cascada)?.pasos.find((x) => x.id === "criterios_estudiante");
    expect(ce?.quita).toBe(0);
  });

  it("sin cascada no hay punto de partida (no se inventa un universo)", () => {
    expect(puntoDePartida(null)).toBeNull();
    expect(puntoDePartida({ steps: [] } as never)).toBeNull();
  });
});

describe("aviso de la matriz frente a las barras", () => {
  it("avisa cuando las barras leen el borrador y la matriz el último marco", () => {
    expect(avisoMatrizMarco({ previewVivo: true, hayBorrador: true })).toBe(true);
  });
  it("no avisa si no hay borrador o si las barras también son del marco", () => {
    expect(avisoMatrizMarco({ previewVivo: true, hayBorrador: false })).toBe(false);
    expect(avisoMatrizMarco({ previewVivo: false, hayBorrador: true })).toBe(false);
  });
});

describe("pasos de una facultad desde el primer criterio de curso-horario", () => {
  const fac = (key: string, before: number, after: number) => ({
    faculty_key: key, label: key.toUpperCase(), before_ch: before, after_ch: after, excluded_ch: before - after,
  });
  const conFacultades = {
    steps: [
      { ...paso("age", "alumno", true, 10, 10), faculties: [fac("andres", 10, 10)] },
      { ...paso("faculty_curso", "aula", false, 10, 10), faculties: [fac("andres", 10, 10)] },
      { ...paso("minEligible", "aula", true, 10, 6), faculties: [fac("andres", 10, 6)] },
      { ...paso("session_type", "aula", true, 6, 6), faculties: [fac("andres", 6, 6)] },
      { ...paso("enrolled_total", "aula", true, 6, 6), status: "inactivo", applies: false, faculties: [fac("andres", 6, 6)] },
      { ...paso("c8_facultad", "aula", true, 6, 5, "Composición: facultad del curso"), faculties: [fac("andres", 6, 5)] },
      { ...paso("manual_excluded", "aula", false, 5, 5), faculties: [fac("andres", 5, 5)] },
    ],
  } as never;

  it("empieza en el primer paso de curso-horario, sigue el orden del motor y cierra con las exclusiones manuales", () => {
    const pasos = pasosDeFacultad(conFacultades, "andres");
    expect(pasos.map((p) => p.id)).toEqual([
      "faculty_curso", "minEligible", "session_type", "enrolled_total", "c8_facultad", "manual_excluded",
    ]);
    expect(pasos[0].operativo).toBe(true);
  });

  it("cada paso dice lo que llega, lo que quita y si se aplicó", () => {
    const pasos = pasosDeFacultad(conFacultades, "andres");
    expect(pasos[1]).toMatchObject({ id: "minEligible", llegan: 10, quita: 4, quedan: 6, aplicado: true });
    expect(pasos.find((p) => p.id === "enrolled_total")?.aplicado).toBe(false);
    expect(pasos.find((p) => p.id === "c8_facultad")).toMatchObject({ quita: 1, rotulo: "Composición: facultad del curso" });
  });

  it("se encuentra la facultad por su clave o por su nombre", () => {
    expect(pasosDeFacultad(conFacultades, "ANDRES")).toHaveLength(6);
    expect(pasosDeFacultad(conFacultades, "otra")).toEqual([]);
  });
});
