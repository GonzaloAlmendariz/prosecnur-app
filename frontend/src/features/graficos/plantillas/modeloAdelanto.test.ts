import { describe, expect, it } from "vitest";
import { plantillaPorId } from "./catalogoPlantillas";
import { avisoDeReemplazo, estructuraDePlantilla, laminasDeEjemplo, rasgosDePlantilla, seleccionSinLeer } from "./modeloAdelanto";

const tipos = (id: string) => laminasDeEjemplo(plantillaPorId(id)!).map((l) => l.tipo);

describe("adelanto de la plantilla", () => {
  it("la territorial suma el mapa de cobertura y la en blanco sólo portada e índice", () => {
    expect(tipos("acnur")).toEqual(["portada", "indice", "seccion", "pregunta"]);
    expect(tipos("acnur-territorial")).toEqual(["portada", "indice", "mapa", "seccion", "pregunta"]);
    expect(tipos("blanco")).toEqual(["portada", "indice"]);
  });

  it("el estilo sale del perfil que declara la plantilla", () => {
    const estilo = (id: string) => rasgosDePlantilla(plantillaPorId(id)!).find((r) => r.clave === "estilo")?.valor;
    expect(estilo("acnur")).toBe("ACNUR");
    expect(estilo("pulso")).toBe("Pulso");
    expect(estilo("blanco")).toBeUndefined();
  });

  it("sin leer, la selección se dice con concordancia y el reemplazo sólo con láminas", () => {
    expect(seleccionSinLeer(0)).toBe("Entran todas las preguntas del cuestionario.");
    expect(seleccionSinLeer(1)).toBe("1 pregunta queda fuera del informe.");
    expect(seleccionSinLeer(3)).toBe("3 preguntas quedan fuera del informe.");
    expect(avisoDeReemplazo(0)).toBe("");
    expect(avisoDeReemplazo(1)).toBe(
      "El proyecto ya tiene un informe de 1 lámina. Reemplazarlo la borra; el informe aparte sale como un PowerPoint nuevo y la deja como está.",
    );
    expect(avisoDeReemplazo(1524)).toBe(
      "El proyecto ya tiene un informe de 1,524 láminas. Reemplazarlo las borra; el informe aparte sale como un PowerPoint nuevo y las deja como están.",
    );
  });
});

describe("estructura de la plantilla", () => {
  const nombres = (id: string, leido: { secciones: number; preguntas: number } | null) =>
    estructuraDePlantilla(plantillaPorId(id)!, leido).map((f) => f.nombre);

  it("sin leer el cuestionario, secciones y preguntas van sin número", () => {
    // H8 de la re-QA del formato: el motor ACNUR titula el índice "Contenido".
    expect(nombres("acnur", null)).toEqual(["Portada", "Ficha técnica", "Contenido", "Secciones", "Preguntas"]);
    expect(nombres("acnur-territorial", null)).toContain("Mapas de cobertura");
    expect(nombres("blanco", null)).toEqual(["Portada", "Índice"]);
  });

  it("Pulso: el índice sólo con dos secciones o más, como el plan (graficos_plan_informe_pulso.R)", () => {
    expect(nombres("pulso", null)).toEqual(["Portada", "Ficha técnica", "Índice", "Secciones", "Preguntas"]);
    expect(estructuraDePlantilla(plantillaPorId("pulso")!, null).find((f) => f.clave === "indice")?.detalle).toBe("con dos secciones o más");
    // Formulario sin grupos de una base: portada, ficha técnica y una sección, sin índice.
    expect(nombres("pulso", { secciones: 1, preguntas: 29 })).toEqual(["Portada", "Ficha técnica", "1 sección", "29 preguntas"]);
    expect(nombres("pulso", { secciones: 5, preguntas: 120 })).toContain("Índice");
    expect(nombres("acnur", { secciones: 1, preguntas: 3 })).toContain("Contenido");
  });

  it("leído, con su número y concordancia", () => {
    expect(nombres("pulso", { secciones: 6, preguntas: 62 }).slice(-2)).toEqual(["6 secciones", "62 preguntas"]);
    expect(nombres("pulso", { secciones: 1, preguntas: 1 }).slice(-2)).toEqual(["1 sección", "1 pregunta"]);
  });
});
