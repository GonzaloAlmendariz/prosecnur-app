import { describe, expect, test } from "vitest";
import type { BuilderNode } from "../../types";
import { alAplicarFormato, cambiosAlQuitarAtajo, reglaDirectaDe } from "./edicionValidacion";
import { modosPara } from "./QueAcepta";

describe("quitar un atajo", () => {
  test("quita la regla en un solo cambio; el mensaje sólo si era el sugerido", () => {
    expect(cambiosAlQuitarAtajo("El valor debe ser mayor que cero.", ["El valor debe ser mayor que cero."])).toEqual({ constraint: "", constraint_message: "" });
    expect(cambiosAlQuitarAtajo("Revisa con la persona", ["El valor debe ser mayor que cero."])).toEqual({ constraint: "" });
  });
});

describe("aplicar un formato", () => {
  test("con el mensaje de otra regla, avisa y ofrece la sugerencia nueva", () => {
    const r = alAplicarFormato("regex(., '^[0-9]{2}:[0-9]{2}$')", "The date format is MM/YYYY", "Escribe la respuesta como 08:30.");
    expect(r).toEqual({ cambios: { constraint: "regex(., '^[0-9]{2}:[0-9]{2}$')" }, ofrecer: "Escribe la respuesta como 08:30." });
  });
  test("sin mensaje, escribe la sugerencia junto con la regla", () => {
    expect(alAplicarFormato("x", "", "Escribe la respuesta como 1.").cambios).toEqual({ constraint: "x", constraint_message: "Escribe la respuesta como 1." });
  });
});

// Mata: "Fecha hasta hoy" que solo aparecía cuando la pregunta de fecha ya tenía una regla.
describe("una fecha hasta hoy, sin regla previa", () => {
  const fecha = { name: "f", constraint: "", typeInfo: { raw: "date", base: "date", listName: "" } } as unknown as BuilderNode;
  test("se ofrece al elegir qué acepta una fecha y escribe la regla con su mensaje", () => {
    expect(modosPara("date")).toContain("hoy");
    expect(modosPara("integer")).not.toContain("hoy");
    expect(reglaDirectaDe("hoy", fecha)).toEqual({ constraint: ". <= today()", constraint_message: "La fecha no puede ser posterior a hoy." });
    expect(reglaDirectaDe("condiciones", fecha)).toBeNull();
  });
});
