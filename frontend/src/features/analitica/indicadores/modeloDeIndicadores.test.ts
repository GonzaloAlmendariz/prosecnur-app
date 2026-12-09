import { describe, expect, it } from "vitest";

import {
  normalizarDocumentoDeIndicadores,
  normalizarResumenDeIndicador,
  type Indicador,
  type ResumenDeIndicador,
} from "../../../api/indicadores";
import {
  avisosDe,
  cambioFrenteAlAnterior,
  cifraConUnidad,
  corteInicial,
  definicionDe,
  filtrarGrupos,
  fraseDeCobertura,
  gruposDelCatalogo,
  ordenarDimension,
  pesosDePreguntas,
  pluralDeNivel,
  usosQueCuentan,
  type EtiquetasDeBase,
} from "./modeloDeIndicadores";

// El documento que devuelve GET /api/indicadores para la base "estudiantes" del
// recetario después de la migración (medido el 2026-12-01).
const crudo = {
  ok: true,
  base: "estudiantes",
  schema: "indicadores/v1",
  revision: 1,
  documento: {
    dimensiones: [{ id: "dim_comp", nombre: "Índice de competencias", sintesis: "comp" }],
    indicadores: [
      {
        id: "tec", nombre: "Competencias técnicas", tipo: "puntaje", columna: "ind_tec", cobertura: 0.333333333333333,
        lectura: { tipo: "semaforo", modo: "bandas", cortes: [60, 80], sentido: "mayor_mejor" },
        migracion: { origen: "dimensiones", columna_anterior: "sub_tec", cobertura: "una_respuesta", cobertura_defecto: 0.5 },
        cifra_anterior: { valor: 69.4444444444445, n: 172, columna: "sub_tec", ponderado: false },
        dimension: "dim_comp",
        caso: { regla: "puntaje", preguntas: [
          { variable: "comp_1", opciones: ["1", "2", "3", "4"], invertir: false },
          { variable: "comp_2", opciones: ["1", "2", "3", "4"], invertir: false },
          { variable: "comp_3", opciones: ["1", "2", "3", "4"], invertir: true },
        ], rango: [0, 100] },
      },
      {
        id: "fin", nombre: "Gestión financiera", tipo: "puntaje", columna: "ind_fin", cobertura: 0.5, dimension: "dim_comp",
        caso: { regla: "puntaje", preguntas: [{ variable: "comp_4" }, { variable: "comp_6" }], rango: [0, 100] },
      },
      {
        id: "neg", nombre: "Visión empresarial", tipo: "puntaje", columna: "ind_neg", cobertura: 1, dimension: "dim_comp",
        caso: { regla: "puntaje", preguntas: [{ variable: "comp_5" }], rango: [0, 100] },
      },
      {
        id: "comp", nombre: "Índice de competencias", tipo: "compuesto", columna: "ind_comp", cobertura: 0.333333333333333,
        componentes: [{ indicador: "tec", peso: 1 }, { indicador: "fin", peso: 1 }, { indicador: "neg", peso: 1 }],
        dimension: "dim_comp",
        cifra_anterior: { valor: 68.4646856158484, n: 172, ponderado: false },
      },
      { id: "roto", nombre: "Sin tipo conocido", tipo: "total" },
    ],
  },
  migracion: { migrado: true, avisos: [] },
};

const doc = normalizarDocumentoDeIndicadores(crudo);
const porId = new Map(doc.indicadores.map((i) => [i.id, i]));
const ind = (id: string): Indicador => {
  const x = porId.get(id);
  if (!x) throw new Error(id);
  return x;
};

const etiquetas: EtiquetasDeBase = {
  comp_1: { etiqueta: "Comunicación", opciones: {} },
  comp_2: { etiqueta: "Trabajo en equipo", opciones: {} },
  comp_3: { etiqueta: "Ética", opciones: {} },
  sexo: { etiqueta: "Sexo", opciones: { "1": "Mujer", "2": "Hombre" } },
};

function resumen(total: Record<string, unknown>, extra: Record<string, unknown> = {}): ResumenDeIndicador {
  return normalizarResumenDeIndicador({
    indicador: "comp", tipo: "compuesto", resumen: "promedio", unidad: "", decimales: null, ponderado: false,
    total: { columna: "total", etiqueta: "Total", excluidos: { sin_dato: 0, cobertura: 0, denominador_cero: 0, peso_cero: 0 }, ...total },
    grupos: [], letras: false, pie: "Desviación estándar del valor por caso.",
    ...extra,
  });
}

describe("normalizadores de /api/indicadores", () => {
  it("lee el documento migrado y descarta lo que no es un indicador de los nueve tipos", () => {
    expect(doc.revision).toBe(1);
    expect(doc.indicadores.map((i) => i.id)).toEqual(["tec", "fin", "neg", "comp"]);
    expect(ind("tec").lectura).toEqual({ tipo: "semaforo", modo: "bandas", cortes: [60, 80], sentido: "mayor_mejor" });
    expect(ind("tec").coberturaHeredada).toBe(true);
    expect(ind("tec").caso?.preguntas.map((p) => p.invertir)).toEqual([false, false, true]);
    expect(ind("comp").cifraAnterior?.valor).toBeCloseTo(68.4647, 3);
    expect(doc.migracion).toEqual({ migrado: true, avisos: [], error: "" });
  });

  it("una celda que no publica su cifra queda en null, nunca en cero", () => {
    const r = normalizarResumenDeIndicador({
      total: { estado: "insuf", n: 8, numerador: 5, denominador: null, valor: null, lectura: null, excluidos: { sin_dato: 2 } },
      grupos: [{ columna: "1", etiqueta: "1", estado: "sin", n: null, valor: {}, letras: "" }],
      pie: ["a", "b"],
    });
    expect(r.total).toMatchObject({ estado: "insuf", n: 8, numerador: 5, valor: null, denominador: null });
    expect(r.total.excluidos.sinDato).toBe(2);
    expect(r.grupos[0]).toMatchObject({ estado: "sin", n: null, valor: null });
    expect(r.pie).toEqual(["a", "b"]);
  });

  it("lee la distribución de una clasificación y el numerador de un neto", () => {
    const c = normalizarResumenDeIndicador({ total: { estado: "ok", n: 40, valor: [{ codigo: "1", valor: 25 }, { codigo: "2", valor: 75 }], numerador: [{ codigo: "1", n: 10 }] } });
    expect(c.total.distribucion).toEqual([{ codigo: "1", valor: 25 }, { codigo: "2", valor: 75 }]);
    expect(c.total.valor).toBeNull();
    const n = normalizarResumenDeIndicador({ total: { estado: "ok", n: 40, valor: 34, numerador: { positivo: 20, negativo: 6 } } });
    expect(n.total.numeradorNeto).toEqual({ positivo: 20, negativo: 6 });
    expect(n.total.numerador).toBeNull();
  });
});

describe("catálogo", () => {
  it("pone el índice antes de sus componentes, sangrados", () => {
    expect(ordenarDimension(doc.indicadores).map((f) => `${f.indicador.id}:${f.profundidad}`)).toEqual([
      "comp:0", "tec:1", "fin:1", "neg:1",
    ]);
  });

  it("agrupa por dimensión y deja los sueltos al final", () => {
    const sueltos = [...doc.indicadores, { ...ind("neg"), id: "suelto", dimension: null }];
    const grupos = gruposDelCatalogo(doc.dimensiones, sueltos);
    expect(grupos.map((g) => [g.clave, g.filas.length])).toEqual([["dim_comp", 4], ["__sin_dimension__", 1]]);
  });

  it("filtra por búsqueda, avisos y sin uso; un uso que no se leyó no cuenta como cero", () => {
    const grupos = gruposDelCatalogo(doc.dimensiones, doc.indicadores);
    const estado = (id: string) => ({ avisos: id === "fin" ? 1 : 0, usos: id === "neg" ? 0 : id === "tec" ? null : 2 });
    const ids = (g: ReturnType<typeof filtrarGrupos>) => g.flatMap((x) => x.filas.map((f) => f.indicador.id));
    expect(ids(filtrarGrupos(grupos, "gestión", "todos", estado))).toEqual(["fin"]);
    expect(ids(filtrarGrupos(grupos, "", "avisos", estado))).toEqual(["fin"]);
    expect(ids(filtrarGrupos(grupos, "", "sinuso", estado))).toEqual(["neg"]);
    expect(filtrarGrupos(grupos, "nada", "todos", estado)).toEqual([]);
  });

  it("pluraliza el nombre del nivel del estudio", () => {
    expect(pluralDeNivel("Dimensión")).toBe("dimensiones");
    expect(pluralDeNivel("Conductor")).toBe("conductores");
    expect(pluralDeNivel("Factor")).toBe("factores");
    expect(pluralDeNivel("Eje")).toBe("ejes");
  });

  it("no cuenta dos veces la calculada que es de otro indicador", () => {
    const usos = { indicadores: ["comp"], dimensiones: [], calculadas: ["ind_comp", "edad_tramos"], graficos: 0, tablero: 2, analisis: 0 };
    expect(usosQueCuentan(usos, doc.indicadores)).toEqual([
      "Indicador Índice de competencias",
      "Variable calculada edad_tramos",
      "2 bloques del tablero",
    ]);
  });
});

describe("ficha", () => {
  it("redacta la definición con las etiquetas y la cobertura explícita", () => {
    expect(definicionDe(ind("tec"), porId, etiquetas)).toBe(
      "Promedio del puntaje de 3 preguntas (Comunicación; Trabajo en equipo; Ética, invertida), con las opciones de cada pregunta, según su orden, llevadas a 0 a 100. Tiene valor quien respondió al menos 1 de 3 preguntas.",
    );
    expect(definicionDe(ind("comp"), porId, etiquetas)).toBe(
      "Promedio, por caso, de Competencias técnicas, Gestión financiera y Visión empresarial. Tiene valor quien respondió al menos 1 de 3 componentes.",
    );
  });

  it("un porcentaje cita la pregunta entre comillas: sin \"en En\" ni \"?.\" pegados", () => {
    const d = normalizarDocumentoDeIndicadores({ ...crudo, documento: { dimensiones: [], indicadores: [
      { id: "sat", nombre: "Satisfechos", tipo: "porcentaje", columna: "p5", codigos: ["4", "5"] },
    ] } });
    const sat = d.indicadores[0] as Indicador;
    const conP5: EtiquetasDeBase = { p5: { etiqueta: "En general, ¿qué tan satisfecho está con la atención?", opciones: { "4": "Satisfecho", "5": "Muy satisfecho" } } };
    const texto = definicionDe(sat, new Map([["sat", sat]]), conP5);
    expect(texto).toContain('en "En general, ¿qué tan satisfecho está con la atención?". Base:');
    expect(texto).not.toMatch(/en En|\?\./);
  });

  it("la cobertura dice cuántas partes hacen falta", () => {
    expect(fraseDeCobertura(0.5, 4, "preguntas")).toBe("Tiene valor quien respondió al menos 2 de 4 preguntas.");
    expect(fraseDeCobertura(1, 3, "preguntas")).toBe("Tiene valor quien respondió todas las preguntas.");
    expect(fraseDeCobertura(null, 1, "preguntas")).toBe("Tiene valor quien respondió la pregunta.");
  });

  it("reparte el peso nominal de cada pregunta entre los niveles del índice", () => {
    const pesos = pesosDePreguntas(ind("comp"), porId, etiquetas);
    // Visión empresarial tiene una sola pregunta: pesa un tercio; las de Gestión financiera, un sexto; las de técnicas, un noveno.
    expect(pesos.map((p) => [p.clave, Number(p.peso.toFixed(4))])).toEqual([
      ["p:comp_5", 0.3333],
      ["p:comp_4", 0.1667],
      ["p:comp_6", 0.1667],
      // Empatadas, por nombre: Comunicación, Ética, Trabajo en equipo.
      ["p:comp_1", 0.1111],
      ["p:comp_3", 0.1111],
      ["p:comp_2", 0.1111],
    ]);
    expect(pesos.reduce((s, p) => s + p.peso, 0)).toBeCloseTo(1, 10);
    expect(pesosDePreguntas(ind("neg"), porId, etiquetas)).toEqual([]);
  });

  it("solo avisa del cambio frente al cálculo anterior si se ve a los decimales que se muestran", () => {
    expect(cambioFrenteAlAnterior(ind("comp"), resumen({ estado: "ok", n: 172, valor: 68.4646856158512 }))).toBeNull();
    expect(cambioFrenteAlAnterior(ind("comp"), resumen({ estado: "ok", n: 172, valor: 69.01 }))).toBeCloseTo(68.4647, 3);
    expect(cambioFrenteAlAnterior(ind("comp"), resumen({ estado: "insuf", n: 12, valor: null }))).toBeNull();
  });

  it("avisa la base insuficiente y la mitad sin dato, con su causa", () => {
    expect(avisosDe(ind("comp"), resumen({ estado: "insuf", n: 12 }), null)).toEqual([
      "La base es de 12 casos con valor: no alcanza para publicar la cifra (hacen falta 30).",
    ]);
    expect(avisosDe(ind("comp"), resumen({ estado: "ok", n: 40, valor: 60, excluidos: { sin_dato: 50, cobertura: 1 } }), null)).toEqual([
      "Más de la mitad de los casos queda sin dato (51 de 91).",
    ]);
    expect(avisosDe(ind("comp"), null, "E_NO_RP_DATA")).toEqual(["No se pudo calcular la cifra: E_NO_RP_DATA"]);
  });

  it("escribe la cifra con su unidad y el signo del neto", () => {
    expect(cifraConUnidad({ ...ind("comp"), tipo: "porcentaje", unidad: "" }, 88.24)).toBe("88.2 %");
    expect(cifraConUnidad({ ...ind("comp"), tipo: "neto", unidad: "", decimales: 0 }, 34)).toBe("+34 puntos");
    expect(cifraConUnidad({ ...ind("comp"), unidad: "horas" }, 1234.5)).toBe("1,234.5 horas");
  });

  it("abre por la pregunta de Cruces del estudio o, si no, por una que no es del indicador", () => {
    const cortes = [{ variable: "comp_1" }, { variable: "sexo" }, { variable: "ciclo" }];
    expect(corteInicial(cortes, ["ciclo"], ["comp_1"])).toBe("ciclo");
    expect(corteInicial(cortes, ["no_existe"], ["comp_1"])).toBe("sexo");
    expect(corteInicial([], [], [])).toBeNull();
  });
});

describe("nombresDeBateria", () => {
  it("el enunciado común con dos puntos va una sola vez", async () => {
    const { nombresDeBateria } = await import("./modeloDeIndicadores");
    expect(nombresDeBateria([
      { etiqueta: "La formación desarrolla la competencia: Finanzas" },
      { etiqueta: "La formación desarrolla la competencia: Auditoría", nota: "invertida" },
    ])).toBe("La formación desarrolla la competencia: Finanzas; Auditoría, invertida");
  });

  it("sin enunciado común las etiquetas van enteras", async () => {
    const { nombresDeBateria } = await import("./modeloDeIndicadores");
    expect(nombresDeBateria([{ etiqueta: "Sexo" }, { etiqueta: "Edad: años" }])).toBe("Sexo; Edad: años");
    expect(nombresDeBateria([{ etiqueta: "Nota: uno" }])).toBe("Nota: uno");
  });
});

describe("usosConDestino", () => {
  it("las láminas llevan a Gráficos y el tablero al Dashboard; lo demás no lleva a ningún lado", async () => {
    const { usosConDestino } = await import("./modeloDeIndicadores");
    const usos = { indicadores: [], dimensiones: [], calculadas: ["edad_tramos"], graficos: 3, tablero: 1, analisis: 0 };
    expect(usosConDestino(usos, [])).toEqual([
      { texto: "Variable calculada edad_tramos", destino: null },
      { texto: "3 citas en láminas", destino: "/graficos?pestana=laminas" },
      { texto: "1 bloque del tablero", destino: "/tablero" },
    ]);
  });
});
