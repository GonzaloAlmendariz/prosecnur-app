import { describe, expect, it } from "vitest";
import { HOJAS_SOLICITUD, NOTAS_SOLICITUD_DTI, solicitudDtiPayload } from "../solicitudDti";

describe("solicitudDtiPayload: Excel de la solicitud de la base", () => {
  const payload = solicitudDtiPayload();
  const hojas = Object.values(HOJAS_SOLICITUD) as string[];

  it("emite una fila por ROL y hoja (sin claves duplicadas, regresión condicion_curso)", () => {
    const claves = payload.variables.map((v) => `${v.hoja}|${v.rol}`);
    expect(new Set(claves).size).toBe(claves.length);
    expect(payload.variables.filter((v) => v.rol === "condicion_curso")).toHaveLength(1);
    // Solo la llave del curso-horario se repite, y solo entre Estudiantes y Cursos-horario.
    const repetidos = payload.variables.map((v) => v.rol).filter((r, i, a) => a.indexOf(r) !== i);
    expect(new Set(repetidos)).toEqual(new Set(["course_schedule_id", "course_id", "section", "schedule"]));
  });

  it("la llave con que el motor une las hojas va primero en Estudiantes y en Cursos-horario, igual en las dos", () => {
    const llave = (hoja: string) => payload.variables.filter((v) => v.hoja === hoja).slice(0, 4)
      .map((v) => [v.rol, v.label, v.requerida]);
    const esperada = [
      ["course_schedule_id", "Código de curso-horario", false],
      ["course_id", "Código de curso", true],
      ["section", "Sección", false],
      ["schedule", "Horario", true],
    ];
    expect(llave(HOJAS_SOLICITUD.estudiantes)).toEqual(esperada);
    expect(llave(HOJAS_SOLICITUD.cursosHorario)).toEqual(esperada);
  });

  it("el criterio de unión nombra las mismas columnas de la llave", () => {
    const criterio = payload.notas[0].toLowerCase();
    for (const label of ["Código de curso-horario", "Código de curso", "Sección", "Horario"]) {
      expect(criterio).toContain(label.toLowerCase());
    }
  });

  it("la sede va en Cursos-horario porque el motor la toma del curso-horario", () => {
    const sede = payload.variables.filter((v) => v.rol === "campus");
    expect(sede).toHaveLength(1);
    expect(sede[0].hoja).toBe(HOJAS_SOLICITUD.cursosHorario);
    expect(sede[0].descripcion).toMatch(/curso-horario/);
  });

  it("cada variable trae rol, nombre, una de las tres hojas, requerida y descripción", () => {
    expect(payload.variables.length).toBeGreaterThan(10);
    for (const variable of payload.variables) {
      expect(variable.rol).toBeTruthy();
      expect(variable.label).toBeTruthy();
      expect(hojas).toContain(variable.hoja);
      expect(typeof variable.requerida).toBe("boolean");
      expect(variable.descripcion).toBeTruthy();
    }
  });

  it("la hoja Docentes pide nombre o código, correo, teléfono y tipo de docente, en ese orden", () => {
    const docentes = payload.variables.filter((v) => v.hoja === HOJAS_SOLICITUD.docentes);
    expect(docentes.map((v) => v.rol)).toEqual(["teacher", "teacher_email", "teacher_phone", "teacher_type"]);
    expect(docentes.map((v) => v.label)).toEqual(["Docente", "Correo del docente", "Teléfono del docente", "Tipo de docente"]);
  });

  it("matrícula va a Estudiantes y el catálogo de cursos a Cursos-horario", () => {
    const hojaDe = (rol: string) => payload.variables.find((v) => v.rol === rol)?.hoja;
    expect(hojaDe("student_id")).toBe(HOJAS_SOLICITUD.estudiantes);
    expect(hojaDe("faculty")).toBe(HOJAS_SOLICITUD.estudiantes);
    expect(hojaDe("course_name")).toBe(HOJAS_SOLICITUD.cursosHorario);
    expect(hojaDe("session_type")).toBe(HOJAS_SOLICITUD.cursosHorario);
  });

  it("marca como requeridas las variables estructurales del marco", () => {
    const requeridas = payload.variables.filter((v) => v.requerida).map((v) => v.rol);
    for (const rol of ["student_id", "faculty", "sex", "course_id", "schedule", "condition"]) {
      expect(requeridas).toContain(rol);
    }
  });

  it("ningún texto nombra a una institución ni usa vocabulario del motor, raya o punto medio", () => {
    const textos = [
      ...payload.variables.flatMap((v) => [v.label, v.descripcion, v.hoja]),
      ...payload.notas,
    ].join(" | ");
    expect(textos).not.toMatch(/\bDTI\b|PUCP/);
    expect(textos).not.toMatch(/motor|habilita el criterio|elige la columna|matriculados_población/i);
    expect(textos).not.toMatch(/[—·«»…]/);
  });

  it("las notas son los criterios propios del estudio (unión de hojas y datos del docente)", () => {
    expect(payload.notas).toEqual(NOTAS_SOLICITUD_DTI);
    const texto = payload.notas.join(" | ");
    expect(texto).toMatch(/Con ellas se unen las dos hojas/);
    expect(texto).toMatch(/datos del docente/);
  });

  it("es puro: dos llamadas producen payloads equivalentes e independientes", () => {
    const otro = solicitudDtiPayload();
    expect(otro).toEqual(payload);
    expect(otro.variables).not.toBe(payload.variables);
    otro.notas.push("mutación local");
    expect(solicitudDtiPayload().notas).toEqual(NOTAS_SOLICITUD_DTI);
  });
});
