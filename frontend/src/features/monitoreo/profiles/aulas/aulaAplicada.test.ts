import { describe, expect, it } from "vitest";
import { aulaAplicada, rotuloDeAplicada } from "./aulaAplicada";
import { cierrePorAgenda } from "./cierrePorAgenda";
import { colaDeContacto } from "./colaDeContacto";

const enCampo = {
  operational_code: "CH 11", faculty: "Sociales", sample_role: "titular", sample_status: "agendada",
  operational_status: "en_campo", scheduled_date: "2026-12-03", respuestas_validas: 7, expected_valid: 19.2,
};

describe("aula aplicada", () => {
  it("con respuestas está aplicada aunque su estado siga en campo, y dice cuántas lleva", () => {
    expect(aulaAplicada(enCampo)).toBe(true);
    expect(rotuloDeAplicada(enCampo)).toBe("Aplicado, 7 de 19");
    expect(rotuloDeAplicada({ ...enCampo, operational_status: "aplicada" })).toBe("Aplicado");
    expect(aulaAplicada({ ...enCampo, respuestas_validas: 0 })).toBe(false);
  });
  it("Contacto y Agenda coinciden", () => {
    const cola = colaDeContacto([enCampo as never]);
    expect(cola.citadas[0]).toMatchObject({ aplicada: true, estado: "Aplicado, 7 de 19" });
    expect(cierrePorAgenda([enCampo as never], "2026-12-03").dias).toEqual([]);
  });
});
