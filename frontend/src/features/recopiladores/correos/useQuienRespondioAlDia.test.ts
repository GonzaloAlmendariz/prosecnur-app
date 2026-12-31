// @vitest-environment happy-dom
import { describe, expect, test } from "vitest";

import { normalizarEstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { paraActualizar } from "./useQuienRespondioAlDia";

const estado = (encuesta: Record<string, unknown>) => normalizarEstadoDeLaRuta({
  campaign_id: "c-sin-eleccion-local",
  conexiones: { mailchimp: { conectado: true } },
  audiencia: { list_id: "L1" },
  encuesta,
  seguimiento: { tag: "Respondió" },
});

describe("paraActualizar", () => {
  test("toma la encuesta resuelta por el backend (la elegida en Quién respondió), sin depender de la elección local", () => {
    const p = paraActualizar(estado({ plataforma: "surveymonkey", survey_id: "423872156" }));
    expect(p).toEqual({ puede: true, survey_id: "423872156", list_id: "L1", tag: "Respondió", archivar: false });
  });

  test("archivar es el ajuste del estudio, aunque en este equipo haya quedado otro", () => {
    localStorage.setItem("pulso.correos.sincronizacion.c-sin-eleccion-local", JSON.stringify({ archivar: false }));
    const e = estado({ plataforma: "surveymonkey", survey_id: "1" });
    expect(paraActualizar({ ...e, seguimiento: { ...e.seguimiento, archivar: true } })).toMatchObject({ archivar: true });
    localStorage.clear();
  });

  test("sin encuesta resuelta ni elección local, dice dónde se elige", () => {
    expect(paraActualizar(estado({ plataforma: "surveymonkey" }))).toEqual({ puede: false, motivo: "Falta elegir la encuesta en Quién respondió." });
  });
});
