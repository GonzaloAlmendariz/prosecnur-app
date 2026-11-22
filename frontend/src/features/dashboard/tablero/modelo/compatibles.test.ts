import { describe, expect, it } from "vitest";
import { BLOQUE_DE_PREGUNTA, CATALOGO } from "./catalogo";
import { adaptarAlTipo, admite, bloqueDePregunta, medidaPara, perfilDe, tipoDePartida, tiposParaPregunta } from "./compatibles";
import { TIPOS_PREGUNTA, type Bloque } from "./tipos";

const una = { tipo: "unica" as const, preguntas: 1, esTerritorial: false };

describe("tipos que admite cada pregunta", () => {
  it("el tipo de partida coincide con el bloque que el catálogo asigna a cada tipo de pregunta", () => {
    for (const tipo of TIPOS_PREGUNTA) {
      expect(tipoDePartida({ tipo, preguntas: 1, esTerritorial: false })).toBe(BLOQUE_DE_PREGUNTA[tipo].tipo);
    }
  });

  it("cada tipo disponible está en el catálogo y acepta la pregunta o la admite por varias preguntas", () => {
    for (const tipo of TIPOS_PREGUNTA) {
      for (const t of tiposParaPregunta({ tipo, preguntas: 1, esTerritorial: false })) {
        expect(CATALOGO[t.tipo]).toBeDefined();
        if (t.causa === null && !CATALOGO[t.tipo].territorio) expect(CATALOGO[t.tipo].acepta).toContain(tipo);
      }
    }
  });

  it("una múltiple no se dibuja como dona ni como escala, y dice por qué", () => {
    const m = tiposParaPregunta({ tipo: "multiple", preguntas: 1, esTerritorial: false });
    expect(m.find((t) => t.tipo === "dona")?.causa).toBe("Las opciones suman más de 100 %");
    expect(admite({ tipo: "multiple", preguntas: 1, esTerritorial: false }, "escala")).toBe(false);
    expect(admite({ tipo: "multiple", preguntas: 1, esTerritorial: false }, "ranking")).toBe(true);
  });

  it("el mapa solo para la variable territorial; el radar y el mapa de calor piden varias preguntas de escala", () => {
    expect(admite(una, "mapa_cobertura")).toBe(false);
    expect(admite({ ...una, esTerritorial: true }, "mapa_cobertura")).toBe(true);
    expect(admite({ tipo: "escala", preguntas: 1, esTerritorial: false }, "radar")).toBe(false);
    expect(admite({ tipo: "escala", preguntas: 4, esTerritorial: false }, "radar")).toBe(true);
    expect(admite({ tipo: "unica", preguntas: 4, esTerritorial: false }, "radar")).toBe(false);
    expect(tipoDePartida({ tipo: "escala", preguntas: 4, esTerritorial: false })).toBe("escala");
  });

  it("toda causa es una frase sin punto final y sin vocabulario del motor", () => {
    for (const tipo of TIPOS_PREGUNTA) {
      for (const n of [1, 3]) {
        for (const t of tiposParaPregunta({ tipo, preguntas: n, esTerritorial: false })) {
          if (t.causa === null) continue;
          expect(t.causa).not.toMatch(/\.$|variable|suprim|consulta/i);
        }
      }
    }
  });
});

describe("bloque que crea una pregunta", () => {
  it("toma el tipo de partida, su medida, la pregunta y el enunciado como título", () => {
    const b = bloqueDePregunta({ variable: "D1_information", tipo: "multiple", etiqueta: "¿Dónde vio los mensajes?" }, null);
    expect(b.tipo).toBe("multiple");
    expect(b.consulta).toMatchObject({ medida: "multiple", variables: ["D1_information"], cruce: null, cortes: true, filtro: null, items: [] });
    expect(b.titulo).toBe("¿Dónde vio los mensajes?");
    expect(bloqueDePregunta({ variable: "edad", tipo: "numerica", etiqueta: "" }, null)).toMatchObject({ tipo: "cifra", titulo: "edad" });
    expect(bloqueDePregunta({ variable: "M5", tipo: "unica", etiqueta: "Distrito" }, "M5").tipo).toBe("barras");
    expect(perfilDe({ variable: "M5", tipo: "unica" }, "M5").esTerritorial).toBe(true);
  });
});

describe("cambiar de tipo sin perder lo elegido", () => {
  const escala: Bloque = {
    id: "b1",
    tipo: "escala",
    posicion: { col: 0, fila: 0, ancho: 8, alto: 6 },
    consulta: { medida: "frecuencia", variables: ["A1", "A2", "A3"], cruce: null, cortes: false, filtro: { variable: "E2_sex", codigo: "2" }, items: [], comparar_total: true, base_datos: null },
    aspecto: { titulo: "Actitudes", formato: { decimales: 0 } },
    interaccion: { modo: "resalta" },
    animacion: {},
  };

  it("a barras conserva la primera pregunta, el filtro fijo, la respuesta a los filtros, el título y el formato", () => {
    const b = adaptarAlTipo(escala, "barras", "escala");
    expect(b.tipo).toBe("barras");
    expect(b.consulta).toMatchObject({ medida: "frecuencia", variables: ["A1"], cortes: false, filtro: { variable: "E2_sex", codigo: "2" }, comparar_total: true, base_datos: null });
    expect(b.aspecto).toEqual(escala.aspecto);
    expect(b.interaccion).toEqual(escala.interaccion);
    expect(b.posicion).toEqual(escala.posicion);
  });

  it("a tabla conserva todas las preguntas", () => {
    expect(adaptarAlTipo(escala, "tabla", "escala").consulta?.variables).toEqual(["A1", "A2", "A3"]);
  });

  it("la medida sigue al tipo de pregunta y un tipo sin datos deja la consulta en null", () => {
    expect(medidaPara("ranking", "multiple")).toBe("multiple");
    expect(medidaPara("cifra", "numerica")).toBe("media");
    expect(medidaPara("mapa_calor", "escala")).toBe("cruce");
    expect(adaptarAlTipo(escala, "texto", "escala").consulta).toBeNull();
    expect(adaptarAlTipo({ ...escala, consulta: { ...escala.consulta!, medida: "conteo", variables: [] } }, "cifra", null).consulta?.medida).toBe("conteo");
  });
});

describe("preguntas que se suman a un bloque de varias", async () => {
  const { preguntasQueSeSuman, TOPE_DE_CIFRAS, TOPE_DE_PREGUNTAS } = await import("./compatibles");
  const v = (variable: string, tipo: "unica" | "escala" | "multiple" | "numerica", lista: string | null) => ({
    variable, etiqueta: variable, tipo, lista, opciones: [], sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, ordinal: null, contexto: null, bateria: 1,
  });
  const todas = [v("A1", "escala", "acuerdo"), v("A2", "escala", "acuerdo"), v("A3", "escala", "frecuencia"), v("D1", "multiple", null), v("edad", "numerica", null), v("A4", "escala", "acuerdo")];

  it("del mismo tipo y la misma lista, sin las que ya tiene ni las excluidas", () => {
    expect(preguntasQueSeSuman(todas[0], todas, ["A1"], ["A4"]).map((x) => x.variable)).toEqual(["A2"]);
  });
  it("sin primera pregunta, cualquiera que se pueda apilar", () => {
    expect(preguntasQueSeSuman(null, todas, [], []).map((x) => x.variable)).toEqual(["A1", "A2", "A3", "A4"]);
  });
  it("los topes son los del motor", () => {
    expect(TOPE_DE_PREGUNTAS).toBe(12);
    expect(TOPE_DE_CIFRAS).toBe(6);
  });
});

describe("promedio solo donde el motor lo admite (E3, decisión C)", async () => {
  const { admitePromedio } = await import("./compatibles");
  it("solo con admite_promedio verdadero; sin el campo, no", () => {
    expect(admitePromedio({ admite_promedio: true })).toBe(true);
    expect(admitePromedio({ admite_promedio: false })).toBe(false);
    expect(admitePromedio({})).toBe(false);
  });
});

describe("E4: tipos de comparación y completar", () => {
  it("una escala sola ofrece completar radar (faltan 2) y mapa de calor (falta 1); con tres, el radar se elige", () => {
    const sola = tiposParaPregunta({ tipo: "escala", preguntas: 1, esTerritorial: false });
    expect(sola.find((t) => t.tipo === "radar")).toMatchObject({ completar: 2 });
    expect(sola.find((t) => t.tipo === "mapa_calor")).toMatchObject({ completar: 1 });
    expect(sola.find((t) => t.tipo === "cruce")?.causa).toBeNull();
    const tres = tiposParaPregunta({ tipo: "escala", preguntas: 3, esTerritorial: false });
    expect(tres.find((t) => t.tipo === "radar")?.causa).toBeNull();
    expect(tres.find((t) => t.tipo === "dispersion")?.causa).not.toBeNull();
  });

  it("pasar a cruce o líneas pide la medida de cruce; a dispersión conserva dos preguntas", () => {
    expect(medidaPara("cruce", "unica")).toBe("cruce");
    expect(medidaPara("lineas", "escala")).toBe("cruce");
  });
});
