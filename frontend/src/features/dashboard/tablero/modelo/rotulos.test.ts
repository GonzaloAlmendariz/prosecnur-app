import { describe, expect, it } from "vitest";
import { esEnunciado, rotuloCorto, rotuloDePregunta } from "./rotulos";

describe("rótulo corto de una pregunta", () => {
  it("enunciados reales de acnur_acg y acrconta", () => {
    expect(rotuloCorto("¿Cuál es el nivel educativo más alto que ha completado?")).toBe("Nivel educativo más alto");
    expect(rotuloCorto("¿En qué distrito vive actualmente?")).toBe("Distrito");
    expect(rotuloCorto("¿Cuál es su sexo?")).toBe("Sexo");
    expect(
      rotuloCorto("En comparación con el año pasado, ¿cree que los mensajes negativos sobre personas refugiadas han aumentado, disminuido o se mantienen igual?"),
    ).toBe("Mensajes negativos sobre personas");
    expect(rotuloCorto("Si respondió sí: ¿Dónde vio o escuchó esos mensajes?")).toBe("Vio o escuchó");
    expect(rotuloCorto("¿Qué ciclo de la carrera está cursando actualmente? Si está matriculado en dos, el más alto")).toBe("Ciclo de la carrera");
    expect(rotuloCorto("¿Sabe qué es ACNUR?")).toBe("Sabe qué es ACNUR");
    expect(rotuloCorto("¿Cuál describe mejor su situación laboral actual?")).toBe("Situación laboral actual");
  });

  it("nunca termina en preposición, artículo ni conjunción y deja hasta cuatro palabras", () => {
    for (const t of [
      "¿Conoce la misión y los propósitos de la universidad en la que estudia?",
      "La presencia de personas refugiadas puede enriquecer la vida social y cultural de su comunidad",
      "¿Ha participado en alguna actividad que promueva la integración de las personas refugiadas?",
    ]) {
      const r = rotuloCorto(t).split(" ");
      expect(r.length).toBeLessThanOrEqual(4);
      expect(["de", "la", "y", "en", "los", "las", "el", "que", "su"]).not.toContain(r[r.length - 1].toLowerCase());
      expect(rotuloCorto(t)).not.toMatch(/[¿?]/);
    }
  });

  it("un rótulo ya corto queda igual", () => {
    expect(rotuloCorto("Nivel educativo")).toBe("Nivel educativo");
    expect(rotuloCorto("Dónde vio los mensajes")).toBe("Dónde vio los mensajes");
    expect(esEnunciado("Casos")).toBe(false);
    expect(esEnunciado("¿Sabe qué es ACNUR?")).toBe(true);
  });

  it("el rótulo del documento manda y el enunciado completo queda para el puntero", () => {
    expect(rotuloDePregunta("E2_sex", "¿Cuál es su sexo?", { E2_sex: "Sexo" })).toEqual({ rotulo: "Sexo", completo: "¿Cuál es su sexo?" });
    expect(rotuloDePregunta("M5", "¿En qué distrito vive actualmente?", {})).toEqual({ rotulo: "Distrito", completo: "¿En qué distrito vive actualmente?" });
    expect(rotuloDePregunta("p5", "Género", {})).toEqual({ rotulo: "Género", completo: null });
    expect(rotuloDePregunta("p9", null, {})).toEqual({ rotulo: "p9", completo: null });
  });
});
