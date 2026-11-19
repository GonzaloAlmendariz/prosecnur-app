import { describe, expect, it } from "vitest";
import { agruparPorSeccion, ubicarPregunta } from "./preguntasPorSeccion";

const opciones = [
  { value: "Intro/Consent", label: "Intro/Consent" },
  { value: "Intro/testreal", label: "Intro/testreal" },
  { value: "Assistance/rep_servicios", label: "¿Qué servicios recibió?" },
  { value: "Assistance/services_other", label: "Assistance/services_other" },
  { value: "EDP", label: "EDP" },
  { value: "Intro/cierre", label: "Intro/cierre" },
];

describe("preguntas del filtro por sección", () => {
  it("separa la sección del nombre y usa el texto sólo si no repite el nombre", () => {
    expect(ubicarPregunta(opciones[0])).toEqual({ value: "Intro/Consent", seccion: "Intro", nombre: "Consent", etiqueta: "" });
    expect(ubicarPregunta(opciones[2]).etiqueta).toBe("¿Qué servicios recibió?");
    expect(ubicarPregunta({ value: "Hogar/Miembros/edad", label: "" }).seccion).toBe("Hogar / Miembros");
    expect(ubicarPregunta(opciones[4]).seccion).toBe("");
  });

  it("conserva el orden del formulario, no el alfabético, y una sección que vuelve aparece otra vez en su sitio", () => {
    const bloques = agruparPorSeccion(opciones);
    expect(bloques.map((b) => b.seccion)).toEqual(["Intro", "Assistance", "", "Intro"]);
    expect(bloques[0].preguntas.map((p) => p.nombre)).toEqual(["Consent", "testreal"]);
  });

  it("busca por nombre, texto o sección, sin tildes y en cualquier orden", () => {
    expect(agruparPorSeccion(opciones, "servicios recibio").flatMap((b) => b.preguntas.map((p) => p.value))).toEqual(["Assistance/rep_servicios"]);
    expect(agruparPorSeccion(opciones, "assistance").flatMap((b) => b.preguntas)).toHaveLength(2);
    expect(agruparPorSeccion(opciones, "nada que case")).toEqual([]);
  });
});
