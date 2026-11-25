import { describe, expect, it } from "vitest";
import { esEnunciado, rotuloCorto, rotuloDePregunta, rotulosQueDistinguen, rotulosSinRepetir, tituloDePregunta } from "./rotulos";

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

describe("títulos y rótulos sin repetidos (QA E1, hallazgo 4)", () => {
  const huyen = "La mayoría de las personas refugiadas suelen huir de la violencia o la persecución";
  const llegan = "La mayoría de las personas que llegan como refugiadas lo hacen por razones económicas";

  it("el recorte por palabras da el mismo rótulo a dos preguntas distintas: por eso no titula bloques", () => {
    expect(rotuloCorto(huyen)).toBe(rotuloCorto(llegan));
  });

  it("el título de un bloque es el rótulo del documento o el enunciado completo", () => {
    expect(tituloDePregunta("A1", huyen, {})).toEqual({ titulo: huyen, completo: null });
    expect(tituloDePregunta("A1", huyen, { A1: "Huyen por violencia" })).toEqual({ titulo: "Huyen por violencia", completo: huyen });
    expect(tituloDePregunta("A1", huyen, {}).titulo).not.toBe(tituloDePregunta("A2", llegan, {}).titulo);
  });

  it("dos filtros no comparten rótulo: los repetidos se alargan hasta distinguirse", () => {
    const r = rotulosSinRepetir([
      { clave: "A1", enunciado: huyen },
      { clave: "A2", enunciado: llegan },
      { clave: "E2_sex", enunciado: "¿Cuál es su sexo?" },
    ]);
    expect(r.get("E2_sex")).toBe("Sexo");
    expect(r.get("A1")).not.toBe(r.get("A2"));
    expect(r.get("A1")?.startsWith("Mayoría de las personas")).toBe(true);
    for (const v of r.values()) expect(["de", "la", "las", "y", "que"]).not.toContain(v.split(" ").pop()?.toLowerCase());
  });

  it("el rótulo del analista no se alarga y dos enunciados idénticos se distinguen por la variable", () => {
    const r = rotulosSinRepetir([
      { clave: "p1", propio: "Sexo", enunciado: "¿Cuál es su sexo?" },
      { clave: "p2", enunciado: "¿Cuál es su sexo?" },
      { clave: "p3", enunciado: "¿Cuál es su sexo?" },
    ]);
    expect(r.get("p1")).toBe("Sexo (p1)");
    expect(r.get("p2")).not.toBe(r.get("p3"));
  });
});

describe("rótulos que distinguen preguntas con el mismo comienzo (radar, tanda 5)", () => {
  const confianza = [
    ["A1", "¿Cuánta confianza tiene usted en la policía nacional para atender una denuncia en la comisaría de su distrito?"],
    ["A2", "¿Cuánta confianza tiene usted en la municipalidad de su distrito para resolver los problemas del barrio?"],
    ["A3", "¿Cuánta confianza tiene usted en el poder judicial para resolver los conflictos de manera imparcial y oportuna?"],
    ["A4", "¿Cuánta confianza tiene usted en las juntas vecinales para organizar la seguridad de las calles de noche?"],
    ["A5", "¿Cuánta confianza tiene usted en los medios de comunicación locales para informar sin favorecer a nadie?"],
    ["A6", "¿Cuánta confianza tiene usted en las organizaciones de la sociedad civil que trabajan en su comunidad?"],
  ] as const;

  it("cada eje lleva la parte que lo distingue, no el tronco que comparten", () => {
    const r = rotulosQueDistinguen(confianza.map(([clave, enunciado]) => ({ clave, enunciado })));
    expect([...r.values()]).toEqual([
      "Policía nacional",
      "Municipalidad de su distrito",
      "Poder judicial",
      "Juntas vecinales",
      "Medios de comunicación locales",
      "Organizaciones de la sociedad civil",
    ]);
    // El recorte de siempre repetía el tronco en todos.
    expect(new Set(rotulosSinRepetir(confianza.map(([clave, enunciado]) => ({ clave, enunciado }))).values()).size).toBe(6);
    expect([...rotulosSinRepetir(confianza.map(([clave, enunciado]) => ({ clave, enunciado }))).values()].every((t) => t.startsWith("Confianza tiene usted en"))).toBe(true);
  });

  it("el rótulo del analista manda y sin tronco común va el recorte de siempre", () => {
    const r = rotulosQueDistinguen([
      { clave: "A1", enunciado: confianza[0][1], propio: "Policía" },
      { clave: "A2", enunciado: confianza[1][1] },
      { clave: "A3", enunciado: confianza[2][1] },
    ]);
    expect(r.get("A1")).toBe("Policía");
    expect(r.get("A2")).toBe("Municipalidad de su distrito");
    const sinTronco = rotulosQueDistinguen([
      { clave: "E2", enunciado: "¿Cuál es su sexo?" },
      { clave: "M5", enunciado: "¿En qué distrito vive actualmente?" },
    ]);
    expect([...sinTronco.values()]).toEqual(["Sexo", "Distrito"]);
  });
});
