// "Ítems de sentido opuesto" (tipo `items_opuestos`): la escala que se calcula
// desde las opciones de cada pregunta, la validación, el cuerpo exacto que se
// guarda (contrato con el motor), la ida y vuelta de una regla guardada, la
// frase y lo que se lee de cada caso del conteo previo.
import { describe, expect, it } from "vitest";
import { normalizarLecturaDeOpuestos, normalizarResumenDeOpuestos } from "../../../api/itemsOpuestos";
import { fraseDeReglaPropia, fraseEnTexto } from "../customRuleNarrative";
import type { ExploradorVariable } from "../types";
import { borradorInicial, cuerpoAGuardar, cuerpoParaProbar, reducirBorrador, validarBorrador, variablesEfectivas } from "./borradorDeRegla";
import {
  causaSinEscala,
  codigosFueraDeEscala,
  ejemploDeOpuestos,
  escalaDeOpciones,
  escalasCalculadas,
  extremosDeEscala,
  preguntasEnRango,
  textoDeEjemploDeOpuestos,
  textoDeEscala,
  validarOpuestos,
  variablesDeOpuestos,
  type EstadoDeEscala,
} from "./modeloOpuestos";
import { metaDeTipo, tiposDelGrupo } from "./tiposDeRegla";
import type { ReglaPropia } from "./tiposDelMotor";

const opciones = (...codigos: string[]) => codigos.map((code) => ({ code }));

const LIKERT_7 = { min: 1, max: 7 };

describe("escala desde las opciones", () => {
  it("Likert 1 a 7 con 88: la escala es 1 a 7 y 88 queda fuera para proponerlo en No cuentan", () => {
    const e = escalaDeOpciones(opciones("1", "2", "3", "4", "5", "6", "7", "88"), []);
    expect(e).toEqual({ estado: "ok", escala: { min: 1, max: 7 }, fuera: ["88"] });
  });

  it("88 ya en No cuentan sigue fuera de la escala y sigue listado para poder quitarlo", () => {
    const e = escalaDeOpciones(opciones("88", "7", "1", "2", "3", "4", "5", "6"), ["88"]);
    expect(e).toEqual({ estado: "ok", escala: { min: 1, max: 7 }, fuera: ["88"] });
  });

  it("1 a 4 sin códigos sueltos", () => {
    expect(escalaDeOpciones(opciones("1", "2", "3", "4"), [])).toEqual({ estado: "ok", escala: { min: 1, max: 4 }, fuera: [] });
  });

  it("88 y 99 sueltos van fuera, en orden numérico", () => {
    const e = escalaDeOpciones(opciones("99", "1", "2", "3", "4", "5", "88"), []);
    expect(e).toEqual({ estado: "ok", escala: { min: 1, max: 5 }, fuera: ["88", "99"] });
  });

  it("un código de la serie marcado como que no cuenta corta la escala desde ahí", () => {
    const e = escalaDeOpciones(opciones("0", "1", "2", "3", "4", "5"), ["0"]);
    expect(e).toEqual({ estado: "ok", escala: { min: 1, max: 5 }, fuera: ["0"] });
  });

  it("una lista no numérica no tiene escala", () => {
    expect(escalaDeOpciones(opciones("si", "no", "ns"), [])).toEqual({ estado: "no_numerica" });
  });

  it("sin lista, todavía cargando, o con un solo valor seguido", () => {
    expect(escalaDeOpciones([], [])).toEqual({ estado: "sin_lista" });
    expect(escalaDeOpciones(undefined, [])).toEqual({ estado: "cargando" });
    expect(escalaDeOpciones(opciones("1", "3", "5"), [])).toEqual({ estado: "corta" });
  });

  it("la causa distingue la pregunta sin lista de la que no se pudo leer", () => {
    expect(causaSinEscala("sin_lista", "so")).toBe("No se pudo leer su lista de opciones.");
    expect(causaSinEscala("sin_lista", "num")).toMatch(/^No tiene lista de opciones/);
    expect(causaSinEscala("no_numerica")).toBe("Sus opciones no tienen códigos numéricos.");
  });

  it("los extremos según el tramo y el texto que muestra el editor", () => {
    expect(extremosDeEscala(LIKERT_7, 1)).toEqual({ bajo: [1], alto: [7] });
    expect(extremosDeEscala(LIKERT_7, 2)).toEqual({ bajo: [1, 2], alto: [6, 7] });
    expect(textoDeEscala(LIKERT_7, 1)).toBe("1 a 7 (bajo 1, alto 7)");
    expect(textoDeEscala(LIKERT_7, 2)).toBe("1 a 7 (bajo 1 y 2, alto 6 y 7)");
  });

  it("las escalas del borrador: la calculada, la previa mientras carga y ninguna si no hay escala", () => {
    const estados = new Map<string, EstadoDeEscala>([
      ["p8_4", { estado: "ok", escala: LIKERT_7, fuera: ["88"] }],
      ["p13_1", { estado: "cargando" }],
      ["p13_2", { estado: "no_numerica" }],
    ]);
    const previas = { p13_1: { min: 1, max: 4 }, p13_2: { min: 1, max: 5 }, quitada: LIKERT_7 };
    expect(escalasCalculadas(["p8_4", "p13_1", "p13_2"], estados, previas)).toEqual({ p8_4: LIKERT_7, p13_1: { min: 1, max: 4 } });
    expect(codigosFueraDeEscala(estados.values())).toEqual(["88"]);
  });
});

describe("preguntas", () => {
  const inventario = ["p16_6", "p16_7", "p16_8", "p16_9", "p17"].map((name) => ({ name, label: name, tipo: "so", n_validos: 1, n_nulos: 0 }) as ExploradorVariable);

  it("el rango de … a … va en el orden del formulario aunque se elija al revés", () => {
    expect(preguntasEnRango("p16_9", "p16_7", inventario)).toEqual(["p16_7", "p16_8", "p16_9"]);
    expect(preguntasEnRango("p16_7", "nada", inventario)).toEqual([]);
  });

  it("la referencia va primero, las opuestas sin repetir ni repetir la referencia", () => {
    expect(variablesDeOpuestos("p8_6", ["p16_7", "p8_6", "p16_7", "p16_8"])).toEqual(["p8_6", "p16_7", "p16_8"]);
    expect(variablesDeOpuestos("", ["p16_7"])).toEqual(["", "p16_7"]);
  });
});

describe("tesela y validación", () => {
  it("la tesela está en Coherencia de la encuesta", () => {
    expect(metaDeTipo("items_opuestos")?.rotulo).toBe("Ítems de sentido opuesto");
    expect(tiposDelGrupo("coherencia", null).map((t) => t.key)).toContain("items_opuestos");
  });

  it("pide la pregunta, una opuesta y la escala de cada una", () => {
    const escalas = { p8_4: LIKERT_7, p13_1: LIKERT_7 };
    expect(validarOpuestos({ tramo: 1, escalas }, ["p8_4"])).toMatch(/al menos una de sentido opuesto/);
    expect(validarOpuestos({ tramo: 1, escalas }, ["", "p13_1"])).toMatch(/Elige la pregunta/);
    expect(validarOpuestos({ tramo: 1, escalas: { p8_4: LIKERT_7 } }, ["p8_4", "p13_1"])).toBe("p13_1 no tiene una escala numérica para comparar.");
    expect(validarOpuestos({ tramo: 3, escalas }, ["p8_4", "p13_1"])).toMatch(/Elige si cuenta como extremo/);
    expect(validarOpuestos({ tramo: 1, escalas }, ["p8_4", "p13_1"])).toBe("");
  });

  it("con los dos valores de cada punta, una escala de 3 valores no alcanza", () => {
    const escalas = { p8_4: LIKERT_7, p13_1: { min: 1, max: 3 } };
    expect(validarOpuestos({ tramo: 2, escalas }, ["p8_4", "p13_1"])).toMatch(/la escala de p13_1 necesita al menos 4 valores; tiene 3/);
    expect(validarOpuestos({ tramo: 1, escalas }, ["p8_4", "p13_1"])).toBe("");
  });
});

describe("borrador y cuerpo que se guarda", () => {
  const armar = () => {
    let b = borradorInicial({ inicial: null, pregunta: "p8_6" });
    b = reducirBorrador(b, { tipo: "elegir-tipo", valor: "items_opuestos" });
    return b;
  };

  it("arranca con tramo 1, sin códigos y sin escalas, y no se guarda sin opuestas", () => {
    const b = armar();
    expect(b.params).toEqual({ tramo: 1, no_cuentan: [], escalas: {} });
    expect(b.variables).toEqual(["p8_6"]);
    expect(validarBorrador(b)).toMatch(/al menos una de sentido opuesto/);
    expect(cuerpoParaProbar(b)).toBeNull();
  });

  it("arma el cuerpo exacto del contrato: referencia y opuestas, tramo, no_cuentan y una escala por variable", () => {
    let b = armar();
    b = reducirBorrador(b, { tipo: "variables", valor: variablesDeOpuestos("p8_6", ["p16_7", "p16_8", "p16_9"]) });
    b = reducirBorrador(b, {
      tipo: "params",
      valor: {
        tramo: 2,
        no_cuentan: ["88", "88"],
        // Una escala de una pregunta que se quitó no viaja.
        escalas: { p16_9: LIKERT_7, p8_6: LIKERT_7, p16_7: LIKERT_7, p16_8: LIKERT_7, p99: LIKERT_7 },
      },
    });
    expect(validarBorrador(b)).toBe("");
    expect(variablesEfectivas(b)).toEqual(["p8_6", "p16_7", "p16_8", "p16_9"]);
    const cuerpo = cuerpoAGuardar(b, null);
    expect(cuerpo?.tipo).toBe("items_opuestos");
    expect(cuerpo?.variables).toEqual(["p8_6", "p16_7", "p16_8", "p16_9"]);
    expect(JSON.stringify(cuerpo?.params)).toBe(
      JSON.stringify({
        tramo: 2,
        no_cuentan: ["88"],
        escalas: { p8_6: LIKERT_7, p16_7: LIKERT_7, p16_8: LIKERT_7, p16_9: LIKERT_7 },
      }),
    );
    expect(cuerpo?.nombre).toBe("Ítems de sentido opuesto: p8_6, p16_7, p16_8 y p16_9");
    const probar = cuerpoParaProbar(b);
    expect(probar?.params).toEqual(cuerpo?.params);
  });

  it("una regla guardada vuelve a abrir y a guardarse sin perder nada", () => {
    const guardada: ReglaPropia = {
      id: "r1",
      created_at: "2026-11-17T10:00:00Z",
      activa: true,
      nombre: "Familia frente a mamá",
      tipo: "items_opuestos",
      variables: ["p8_4", "p13_1"],
      params: { tramo: 1, no_cuentan: ["88"], escalas: { p8_4: LIKERT_7, p13_1: { min: 1, max: 4 } } },
      mensaje: "Familia frente a mamá",
      severidad: "advertencia",
      hallazgo_kind: "caso_validar",
      planned_action_type: "ignore_rule",
      recommended_scope: "single",
      gate_expr: "",
      gate_conditions: [],
    };
    const b = borradorInicial({ inicial: guardada });
    expect(validarBorrador(b)).toBe("");
    const cuerpo = cuerpoAGuardar(b, guardada);
    expect(cuerpo).toMatchObject({
      id: "r1",
      nombre: "Familia frente a mamá",
      tipo: "items_opuestos",
      variables: ["p8_4", "p13_1"],
      params: guardada.params,
    });
    expect(JSON.stringify(cuerpo?.params)).toBe(JSON.stringify(guardada.params));
  });

  it("cambiar a otro tipo y volver recupera las opuestas y los parámetros", () => {
    let b = armar();
    b = reducirBorrador(b, { tipo: "variables", valor: ["p8_6", "p16_7"] });
    b = reducirBorrador(b, { tipo: "param", clave: "tramo", valor: 2 });
    b = reducirBorrador(b, { tipo: "elegir-tipo", valor: "bateria" });
    b = reducirBorrador(b, { tipo: "elegir-tipo", valor: "items_opuestos" });
    expect(b.variables).toEqual(["p8_6", "p16_7"]);
    expect(b.params.tramo).toBe(2);
  });
});

describe("frase", () => {
  const frase = (variables: string[], params: Record<string, unknown>) => {
    const piezas = fraseDeReglaPropia({ tipo: "items_opuestos", variables, params });
    return piezas ? fraseEnTexto(piezas) : null;
  };

  it("una opuesta, solo la punta y 88 que no cuenta", () => {
    expect(frase(["p8_4", "p13_1"], { tramo: 1, no_cuentan: ["88"] })).toBe(
      "Se marca cuando p8_4 y p13_1 están en el mismo extremo de su escala: las dos en el alto o las dos en el bajo. Cuenta como extremo solo el valor de la punta. 88 no cuenta como respuesta.",
    );
  });

  it("varias opuestas y los dos valores de cada punta", () => {
    expect(frase(["p8_6", "p16_7", "p16_8", "p16_9"], { tramo: 2, no_cuentan: [] })).toBe(
      "Se marca cuando p8_6 y alguna de p16_7, p16_8 o p16_9 están en el mismo extremo de su escala: las dos en el alto o las dos en el bajo. Cuentan como extremo los dos valores de cada punta.",
    );
  });

  it("sin opuesta no hay frase", () => {
    expect(frase(["p8_4"], { tramo: 1 })).toBeNull();
  });
});

describe("conteo previo", () => {
  it("lee el extremo y las opuestas que chocan; un vector de largo uno llega suelto", () => {
    expect(normalizarResumenDeOpuestos({ extremo: "alto", choca_con: ["p16_7", "p16_9"] })).toEqual({ extremo: "alto", chocaCon: ["p16_7", "p16_9"] });
    expect(normalizarResumenDeOpuestos({ extremo: ["bajo"], choca_con: "p13_1" })).toEqual({ extremo: "bajo", chocaCon: ["p13_1"] });
    expect(normalizarResumenDeOpuestos({ extremo: "medio", choca_con: ["x"] })).toBeUndefined();
    expect(normalizarResumenDeOpuestos(undefined)).toBeUndefined();
    // Leer otra vez lo ya normalizado no lo pierde.
    expect(normalizarResumenDeOpuestos({ extremo: "alto", chocaCon: ["p13_1"] })).toEqual({ extremo: "alto", chocaCon: ["p13_1"] });
  });

  it("lee el tramo y las escalas de la prueba y descarta una escala mal formada", () => {
    expect(normalizarLecturaDeOpuestos({ tramo: [2], escalas: { p8_4: { min: 1, max: 7 }, malo: { min: 5, max: 5 } } })).toEqual({
      tramo: 2,
      escalas: { p8_4: LIKERT_7 },
    });
    expect(normalizarLecturaDeOpuestos({ tramo: 4, escalas: {} })).toBeUndefined();
  });

  it("el caso resalta la referencia y las opuestas que chocan, con su respuesta", () => {
    const valores = [
      { variable: "p8_6", valor: "7", papel: "revisada" },
      { variable: "p16_7", valor: "6", papel: "comparada" },
      { variable: "p16_8", valor: "3", papel: "comparada" },
      { variable: "p16_9", valor: "7", papel: "comparada" },
      { variable: "sexo", valor: "1", papel: "filtro" },
    ];
    const e = ejemploDeOpuestos({ extremo: "alto", chocaCon: ["p16_7", "p16_9"] }, valores);
    expect(e.preguntas).toEqual([
      { variable: "p8_6", valor: "7", referencia: true },
      { variable: "p16_7", valor: "6", referencia: false },
      { variable: "p16_9", valor: "7", referencia: false },
    ]);
    expect(textoDeEjemploDeOpuestos(e)).toBe("Extremo alto: p8_6 (7), p16_7 (6) y p16_9 (7)");
    expect(textoDeEjemploDeOpuestos(ejemploDeOpuestos({ extremo: "bajo", chocaCon: ["p13_1"] }, [
      { variable: "p8_4", valor: "1" },
      { variable: "p13_1", valor: "1" },
    ]))).toBe("Extremo bajo: p8_4 (1) y p13_1 (1)");
  });
});
