import { describe, expect, test } from "vitest";

import { normalizarCronogramaDeEnvios } from "./materialCorreoCronograma";

describe("normalizarCronogramaDeEnvios", () => {
  test("lee la forma completa del backend", () => {
    const c = normalizarCronogramaDeEnvios({
      titulo: "Cronograma",
      estudio: "DCI",
      rango: { desde: "2026-12-07", hasta: "2026-12-20" },
      semanas: [{ numero: 1, desde: "2026-12-07", hasta: "2026-12-13", rotulo: "Semana 1" }],
      dias: [{ fecha: "2026-12-07", letra: "L", dia: 7, mes: "dic", cambia_mes: true, fin_de_semana: false }],
      fases: [{
        numero: 1, titulo: "I. Pregrado", nombre: "Pregrado", publico: "Estudiantes",
        actividades: [
          { codigo: "1.1", label: "Invitación", fecha: "2026-12-07", sin_fecha: false, destinatarios: "Destinatarios: todos", alcance: { tipo: "todos_los_publicos", rotulo: "Envío a todos los públicos" }, dias: "2026-12-07" },
          { codigo: "1.2", label: "Recordatorio 1", sin_sin: 1, sin_fecha: true, destinatarios: "", dias: {} },
        ],
      }],
      calendario_academico: { disponible: false, aviso: "Falta el calendario académico." },
      resumen: { campanas: 1, invitaciones: 1, recordatorios: 1, envios: 2, sin_fecha: 1, a_algunos_publicos: 0 },
      avisos: [{ code: "envios_sin_fecha", n: 1, detail: "Un recordatorio sin fecha." }],
    });
    expect(c.fases[0].actividades[0].dias).toEqual(["2026-12-07"]);
    expect(c.fases[0].actividades[0].alcance?.tipo).toBe("todos_los_publicos");
    expect(c.fases[0].actividades[1]).toMatchObject({ sin_fecha: true, fecha: null, alcance: null, dias: [] });
    expect(c.calendario_academico).toEqual({ disponible: false, aviso: "Falta el calendario académico.", eventos: [], revision: 0 });
    expect(c.avisos).toEqual(["Un recordatorio sin fecha."]);
    expect(c.dias[0].cambia_mes).toBe(true);
  });

  test("lee los eventos y la revisión del calendario, con un evento suelto como escalar de R", () => {
    const c = normalizarCronogramaDeEnvios({
      calendario_academico: { disponible: true, revision: 3, eventos: [{ id: "a", nombre: "Exámenes", desde: "2026-12-14", hasta: "2026-12-18" }] },
    });
    expect(c.calendario_academico).toEqual({
      disponible: true, aviso: null, revision: 3,
      eventos: [{ id: "a", nombre: "Exámenes", desde: "2026-12-14", hasta: "2026-12-18" }],
    });
  });

  test("una respuesta vacía no rompe", () => {
    const c = normalizarCronogramaDeEnvios({ rango: {}, semanas: {}, dias: {}, fases: {} });
    expect(c.rango).toBeNull();
    expect(c.fases).toEqual([]);
    expect(c.calendario_academico.disponible).toBe(false);
  });
});
