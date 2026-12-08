import { describe, expect, it } from "vitest";
import { enunciadoComun, partesQueDistinguen, esEnunciado, rotuloCorto, rotuloCortoEntero, rotuloDePregunta, rotulosQueDistinguen, rotulosSinRepetir, titularDeEnunciado, tituloDePregunta, tituloDeVariasPreguntas } from "./rotulos";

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

  it("enunciados reales de una encuesta de servicio: sin punto final, sin palabra suelta y, si no hay recorte bueno, el enunciado", () => {
    // Antes: "Unidad", "Tan satisfecho" y "Los espacios de estudio son suficientes." con su punto.
    expect(rotuloCorto("La Unidad cuenta con servicios de tutoría académica.")).toBe("La Unidad cuenta con servicios de tutoría académica");
    expect(rotuloCorto("En general, ¿qué tan satisfecho está con la atención en la Unidad?")).toBe("En general, ¿qué tan satisfecho está con la atención en la Unidad?");
    expect(rotuloCorto("Los espacios de estudio son suficientes.")).toBe("Espacios de estudio");
    expect(rotuloCorto("Los procesos administrativos de la Unidad son ágiles.")).toBe("Procesos administrativos");
    expect(rotuloCorto("Los requisitos para trámites académicos son claros.")).toBe("Requisitos para trámites académicos");
    expect(rotuloCorto("Edad (años).")).toBe("Edad (años)");
    // Sin verbo que la corte, la oración va entera: el tope de palabras le quitaba lo que la distingue.
    expect(rotuloCorto("La formación desarrolla la competencia: Tributación.")).toBe("La formación desarrolla la competencia: Tributación");
    for (const t of ["La Unidad cuenta con servicios de tutoría académica.", "Los espacios de estudio son suficientes.", "La biblioteca cuenta con el material que necesito."]) {
      expect(rotuloCorto(t)).not.toMatch(/\.$/);
    }
  });

  it("una sola palabra que sí nombra la pregunta se queda", () => {
    expect(rotuloCorto("¿Qué edad tiene usted?")).toBe("Edad");
    expect(rotuloCorto("¿Cuántos hijos tiene usted?")).toBe("Hijos");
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

describe("rótulo corto entero y titular (prueba con un estudio real, D5)", () => {
  it("un recorte que deja la frase cortada no sirve de titular: va el enunciado", () => {
    const casos = [
      "Además de tus estudios universitarios ¿trabajas de forma remunerada?",
      "¿En dónde vives actualmente?",
      "Confío en que las decisiones que toma el rectorado favorecen el buen funcionamiento de la universidad",
      "En el último mes ¿qué medios de transporte utilizas con mayor frecuencia?",
      "¿Cómo consideras que es la calidad de la educación en la Facultad?",
    ];
    for (const c of casos) {
      expect(rotuloCortoEntero(c), c).toBeNull();
      expect(titularDeEnunciado(c), c).toBe(c);
    }
  });

  it("un recorte que se lee entero sí: el mismo de rotuloCorto", () => {
    const casos: [string, string][] = [
      ["¿Cuál es el nivel educativo más alto que ha completado?", "Nivel educativo más alto"],
      ["¿En qué distrito vive actualmente?", "Distrito"],
      ["¿Cuál es su sexo?", "Sexo"],
      ["¿Qué ciclo de la carrera está cursando actualmente? Si está matriculado en dos, el más alto", "Ciclo de la carrera"],
      ["¿Cuál describe mejor su situación laboral actual?", "Situación laboral actual"],
      ["Lugar de nacimiento", "Lugar de nacimiento"],
    ];
    for (const [e, r] of casos) {
      expect(rotuloCortoEntero(e), e).toBe(r);
      expect(titularDeEnunciado(e), e).toBe(r);
    }
  });

  it("el enunciado común de varias preguntas, sin colgar de una preposición", () => {
    expect(enunciadoComun(["Nivel de confianza en la policía", "Nivel de confianza en el municipio"])).toBe("Nivel de confianza");
    expect(enunciadoComun(["¿Con qué frecuencia usas WhatsApp?", "¿Con qué frecuencia usas Instagram?"])).toBe("¿Con qué frecuencia usas");
    expect(enunciadoComun(["Confío en que las decisiones", "Los cargos de las autoridades"])).toBeNull();
    expect(enunciadoComun(["Una sola"])).toBeNull();
  });
});

describe("título de partida de un bloque de varias preguntas (D5)", () => {
  const p = (etiqueta: string, seccion: string | null, contexto: string | null = null) => ({ etiqueta, seccion: seccion ? { id: seccion, etiqueta: seccion.toUpperCase() } : null, contexto });

  it("la sección del instrumento si todas están en ella; si no, la nota común; si no, el enunciado común", () => {
    expect(tituloDeVariasPreguntas([p("Confío en el rectorado", "Módulo C"), p("Los cargos se otorgan", "Módulo C")])).toBe("MÓDULO C");
    expect(tituloDeVariasPreguntas([p("A", "Módulo B", "¿Qué tan de acuerdo estás?"), p("B", "Laboral", "¿Qué tan de acuerdo estás?")])).toBe("¿Qué tan de acuerdo estás?");
    expect(tituloDeVariasPreguntas([p("Nivel de confianza en la policía", "x"), p("Nivel de confianza en el municipio", "y")])).toBe("Nivel de confianza");
    expect(tituloDeVariasPreguntas([p("Confío", "x"), p("Los cargos", "y")])).toBeNull();
    expect(tituloDeVariasPreguntas([p("Sola", "x")])).toBeNull();
  });
});

describe("la parte que distingue a cada pregunta de una batería", () => {
  it("con partes de una y de dos palabras tras los dos puntos, todas pierden el tronco común", () => {
    const nombres = ["Estados financieros", "Tributación", "Auditoría", "Finanzas", "Visión empresarial", "Costos y presupuestos"];
    const entradas = nombres.map((x, i) => ({ clave: `c${i}`, enunciado: `La formación desarrolla la competencia: ${x}.` }));
    expect([...(partesQueDistinguen(entradas) ?? new Map()).values()]).toEqual(nombres);
  });
});
