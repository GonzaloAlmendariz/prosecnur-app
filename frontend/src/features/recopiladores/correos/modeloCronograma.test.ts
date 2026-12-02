import { describe, expect, test } from "vitest";

import { normalizarCronogramaDeEnvios } from "../../../api/materialCorreoCronograma";
import { alcancesUsados, columnasDeLaActividad, enviosSinFecha, indiceDeDias, tramosDeSemanas } from "./modeloCronograma";

const c = normalizarCronogramaDeEnvios({
  semanas: [{ numero: 1, desde: "2026-12-07", hasta: "2026-12-09", rotulo: "Semana 1" }],
  dias: ["07", "08", "09"].map((d) => ({ fecha: `2026-12-${d}`, letra: "L", dia: Number(d), mes: "dic" })),
  fases: [{ numero: 1, titulo: "I. Pregrado", actividades: [
    { codigo: "1.1", label: "Invitación", fecha: "2026-12-08", destinatarios: "", alcance: { tipo: "algunos_publicos", rotulo: "x" }, dias: ["2026-12-08", "2026-12-30"] },
    { codigo: "1.2", label: "Recordatorio", sin_fecha: true, dias: [] },
  ] }],
});

describe("modeloCronograma", () => {
  test("una marca cae en su columna y una fecha fuera del rango no se dibuja", () => {
    expect(columnasDeLaActividad(c.fases[0].actividades[0], indiceDeDias(c.dias))).toEqual([1]);
  });
  test("los envíos sin fecha quedan a la vista con su fase", () => {
    expect(enviosSinFecha(c).map((x) => [x.fase, x.actividad.codigo])).toEqual([["I. Pregrado", "1.2"]]);
  });
  test("la leyenda solo trae los alcances que se usan", () => {
    expect(alcancesUsados(c)).toEqual(["algunos_publicos"]);
  });
  test("las semanas se miden en días", () => {
    expect(tramosDeSemanas(c)).toEqual([{ rotulo: "Semana 1", inicio: 0, largo: 3 }]);
  });
});
