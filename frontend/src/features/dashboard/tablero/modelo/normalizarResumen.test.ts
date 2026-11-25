/**
 * Brecha entre grupos y pregunta filtro con su subpregunta (`dashboard_tablero_brecha.R`, `dashboard_tablero_salto.R`):
 * la consulta con las mismas reglas de R y la lectura de lo que publica el motor, con los ejemplos reales de acnur_acg
 * (2026-11-25).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CLAVES_DEL_MODELO, ErrorDeTablero, normalizarConsulta, normalizarResultado } from "./normalizar";
import { BRECHA_GRUPOS } from "./tipos";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
const BRECHA_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_brecha.R"), "utf8");
const SALTO_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_salto.R"), "utf8");

const falla = (x: unknown, code: string, campo?: string) => {
  try {
    normalizarConsulta(x, "b1");
  } catch (e) {
    expect(e).toBeInstanceOf(ErrorDeTablero);
    expect((e as ErrorDeTablero).code).toBe(code);
    if (campo !== undefined) expect((e as ErrorDeTablero).campo).toBe(campo);
    return;
  }
  throw new Error(`se esperaba ${code}`);
};

const CRUCE = { medida: "cruce", variables: ["A1_leg", "A7_trust"], cruce: "E5_unhcr" };
const SALTO = { medida: "frecuencia", variables: ["E5_unhcr"], salto: { subpregunta: "E6_impact", habilita: ["1"] } };

describe("consulta: listas iguales a las de R", () => {
  it("las claves del salto y el tope de grupos de la brecha son los de R", () => {
    const campos = SALTO_R.match(/\nTABLERO_SALTO_CAMPOS <- c\(([^)]*)\)/)?.[1];
    expect([...(campos ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort()).toEqual([...CLAVES_DEL_MODELO.salto].sort());
    const tope = BRECHA_R.match(/\nTABLERO_BRECHA_GRUPOS <- c\((\d+)L, (\d+)L\)/);
    expect([Number(tope?.[1]), Number(tope?.[2])]).toEqual([BRECHA_GRUPOS.minimo, BRECHA_GRUPOS.maximo]);
  });
});

describe("consulta: brecha", () => {
  it("solo se escribe si es verdadera", () => {
    expect(normalizarConsulta({ ...CRUCE, brecha: true })?.brecha).toBe(true);
    expect(normalizarConsulta({ ...CRUCE, brecha: [true] })?.brecha).toBe(true);
    expect(normalizarConsulta({ ...CRUCE, brecha: false })).not.toHaveProperty("brecha");
    expect(normalizarConsulta({ ...CRUCE, brecha: null })).not.toHaveProperty("brecha");
    expect(normalizarConsulta({ ...CRUCE, brecha: {} })).not.toHaveProperty("brecha");
    expect(normalizarConsulta(CRUCE)).not.toHaveProperty("brecha");
  });

  it("falla como R: no lógica, sin cruce, otra medida, con ítems", () => {
    falla({ ...CRUCE, brecha: "si" }, "E_TABLERO_CONSULTA", "brecha");
    falla({ ...CRUCE, cruce: null, brecha: true }, "E_TABLERO_CONSULTA", "brecha");
    falla({ ...CRUCE, medida: "promedio", brecha: true }, "E_TABLERO_CONSULTA", "brecha");
    falla({ ...CRUCE, items: [{ id: "i1", medida: "frecuencia", variables: ["A1_leg"] }], brecha: true }, "E_TABLERO_CONSULTA", "brecha");
  });
});

describe("consulta: salto", () => {
  it("la subpregunta y una respuesta que habilita; un código suelto o numérico vale como lista de uno", () => {
    expect(normalizarConsulta(SALTO)?.salto).toEqual({ subpregunta: "E6_impact", habilita: ["1"] });
    expect(normalizarConsulta({ ...SALTO, salto: { subpregunta: " E6_impact ", habilita: 1 } })?.salto).toEqual({ subpregunta: "E6_impact", habilita: ["1"] });
    expect(normalizarConsulta({ ...SALTO, salto: { subpregunta: "E6_impact", habilita: ["1", "1"] } })?.salto?.habilita).toEqual(["1"]);
    expect(normalizarConsulta({ ...SALTO, medida: "cruce", cruce: "E2_sex" })?.salto?.subpregunta).toBe("E6_impact");
    expect(normalizarConsulta({ ...SALTO, salto: null })).not.toHaveProperty("salto");
    expect(normalizarConsulta({ ...SALTO, salto: {} })).not.toHaveProperty("salto");
  });

  it("falla como R, con su código y su campo", () => {
    falla({ ...SALTO, salto: "E6_impact" }, "E_TABLERO_CONSULTA", "salto");
    falla({ ...SALTO, salto: { subpregunta: "E6_impact", habilita: ["1"], todas: true } }, "E_TABLERO_CONSULTA", "todas");
    falla({ ...SALTO, salto: { habilita: ["1"] } }, "E_TABLERO_CONSULTA", "salto.subpregunta");
    falla({ ...SALTO, salto: { subpregunta: "E6_impact", habilita: [] } }, "E_TABLERO_CONSULTA", "salto.habilita");
    falla({ ...SALTO, salto: { subpregunta: "E6_impact", habilita: ["1", "2"] } }, "E_TABLERO_CONSULTA", "salto.habilita");
    falla({ ...SALTO, salto: { subpregunta: "E6_impact", habilita: true } }, "E_TABLERO_INVALIDO", "salto.habilita");
    falla({ ...SALTO, salto: { subpregunta: "E6_impact", habilita: { a: "1" } } }, "E_TABLERO_INVALIDO", "salto.habilita");
    falla({ ...SALTO, variables: ["E5_unhcr", "E2_sex"] }, "E_TABLERO_CONSULTA", "variables");
    falla({ ...SALTO, salto: { subpregunta: "E5_unhcr", habilita: ["1"] } }, "E_TABLERO_CONSULTA", "salto.subpregunta");
    falla({ ...SALTO, medida: "multiple" }, "E_TABLERO_MEDIDA", "medida");
    falla({ ...SALTO, comparar_total: true }, "E_TABLERO_CONSULTA", "comparar_total");
    falla({ ...SALTO, filtro: { variable: "E2_sex", codigo: "1" } }, "E_TABLERO_CONSULTA", "filtro");
    falla({ ...SALTO, medida: "cruce", cruce: "E2_sex", brecha: true }, "E_TABLERO_CONSULTA", "brecha");
  });
});

// --- Resultado: los ejemplos reales del motor (acnur_acg, 2026-11-25) ----------------------------

const comun = { corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, avisos: [], grupos: [], total: null, codigos: [] };
const celda = (codigo: string, etiqueta: string, seg: string, segEti: string, valor: number, n: number, den: number) => ({
  codigo, etiqueta, segmento_codigo: seg, segmento_etiqueta: segEti, valor, n, denominador: den, estado: "publicable",
});

const BRECHA_DE_PARTE = (filas: unknown[]) => ({
  grupos: [{ codigo: "1", etiqueta: "Sí" }, { codigo: "0", etiqueta: "No" }],
  calculo: "primero_menos_segundo",
  sentido: "Sí menos No",
  filas,
});

const RESULTADO_BRECHA = {
  ...comun,
  medida: "cruce",
  variables: ["A1_leg", "A7_trust"],
  cruce: "E5_unhcr",
  base: null,
  celdas: [],
  brecha: {
    orden: [
      { tipo: "opcion", codigo: "5", etiqueta: "Totalmente de acuerdo", claves: ["A1_leg", "A7_trust"] },
      { tipo: "agrupacion", codigo: "favorable", etiqueta: "De acuerdo", claves: ["A7_trust", "A1_leg"] },
    ],
  },
  partes: [
    {
      clave: "A1_leg",
      resultado: {
        ...comun, medida: "cruce", variables: ["A1_leg"], cruce: "E5_unhcr", base: 1283,
        celdas: [celda("5", "Totalmente de acuerdo", "1", "Sí", 0.351, 13, 37), celda("5", "Totalmente de acuerdo", "0", "No", 0.26, 324, 1246)],
        grupos: [{ ...celda("favorable", "De acuerdo", "1", "Sí", 0.756756756756757, 28, 37), codigos: ["4", "5"] }],
        brecha: BRECHA_DE_PARTE([
          { codigo: "5", etiqueta: "Totalmente de acuerdo", tipo: "opcion", porcentajes: [35.1, 26], puntos: 9.1, estado: "publicable" },
          { codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion", porcentajes: [75.7, 77], puntos: -1.3, estado: "publicable" },
        ]),
      },
    },
    {
      clave: "A7_trust",
      resultado: {
        ...comun, medida: "cruce", variables: ["A7_trust"], cruce: "E5_unhcr", base: 1283, celdas: [],
        brecha: BRECHA_DE_PARTE([
          { codigo: "5", etiqueta: "Totalmente de acuerdo", tipo: "opcion", porcentajes: [0, 2.5], puntos: -2.5, estado: "publicable" },
          { codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion", porcentajes: [35.1, 17.8], puntos: 17.3, estado: "publicable" },
        ]),
      },
    },
  ],
};

describe("resultado: brecha", () => {
  it("lee la brecha de cada parte y el orden de arriba, con las cifras tal como llegan (escala de 0 a 100)", () => {
    const r = normalizarResultado(RESULTADO_BRECHA);
    expect(r?.brecha?.orden).toEqual([
      { tipo: "opcion", codigo: "5", etiqueta: "Totalmente de acuerdo", claves: ["A1_leg", "A7_trust"] },
      { tipo: "agrupacion", codigo: "favorable", etiqueta: "De acuerdo", claves: ["A7_trust", "A1_leg"] },
    ]);
    expect(r?.brecha?.filas).toEqual([]);
    const b = r?.partes[1].resultado.brecha;
    expect(b?.calculo).toBe("primero_menos_segundo");
    expect(b?.sentido).toBe("Sí menos No");
    expect(b?.grupos).toEqual([{ codigo: "1", etiqueta: "Sí" }, { codigo: "0", etiqueta: "No" }]);
    expect(b?.filas[1]).toEqual({ codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion", porcentajes: [35.1, 17.8], puntos: 17.3, estado: "publicable" });
    // Un cero publicado es una cifra, no un hueco.
    expect(b?.filas[0].porcentajes).toEqual([0, 2.5]);
  });

  it("fail-closed: solo una fila publicable lleva diferencia; un estado desconocido queda en error, sin cifras", () => {
    const r = normalizarResultado({
      ...comun, medida: "cruce", variables: ["P1"], cruce: "S", base: 40, celdas: [],
      brecha: BRECHA_DE_PARTE([
        { codigo: "1", etiqueta: "Sí", tipo: "opcion", porcentajes: [10, null], puntos: null, estado: "suprimida" },
        { codigo: "2", etiqueta: "No", tipo: "opcion", porcentajes: [50, 40], puntos: 10, estado: "otro_estado" },
        { codigo: null, etiqueta: "Sin código", tipo: "rara", porcentajes: [50, 40], puntos: 10, estado: "sin_casos" },
      ]),
    });
    const filas = r?.brecha?.filas ?? [];
    // El grupo que sí se publica conserva su porcentaje; el otro llega nulo desde R.
    expect(filas[0]).toMatchObject({ estado: "suprimida", porcentajes: [10, null], puntos: null });
    expect(filas[1]).toMatchObject({ estado: "error", porcentajes: [null, null], puntos: null });
    expect(filas[2]).toMatchObject({ codigo: null, tipo: "opcion", estado: "sin_casos", puntos: null });
  });

  it("un cálculo que esta versión no conoce se lee como null; sin brecha, la clave no aparece", () => {
    const r = normalizarResultado({ ...comun, medida: "cruce", variables: ["P1"], cruce: "S", base: 40, celdas: [], brecha: { ...BRECHA_DE_PARTE([]), calculo: "otro" } });
    expect(r?.brecha?.calculo).toBeNull();
    expect(normalizarResultado({ ...comun, medida: "cruce", variables: ["P1"], cruce: "S", base: 40, celdas: [] })).not.toHaveProperty("brecha");
  });
});

describe("resultado: salto", () => {
  // Ejemplo real: E5_unhcr ("¿Sabe qué es ACNUR?") y E6_impact, sin grupos.
  const RESULTADO_SALTO = {
    ...comun,
    medida: "frecuencia",
    variables: ["E5_unhcr", "E6_impact"],
    cruce: null,
    base: null,
    celdas: [],
    partes: [],
    salto: {
      variable: "E5_unhcr",
      subpregunta: "E6_impact",
      codigos: ["1"],
      etiquetas: ["Sí"],
      habilitan: [
        {
          codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: 0.0288386593920499, n: 37, denominador: 1283, estado: "publicable",
          texto: "Solo quienes respondieron \"Sí\": 37 casos (2.9 % del total)",
        },
      ],
      fuera_del_salto: 0,
    },
  };

  it("lee las celdas que habilitan con su texto y los casos fuera del salto", () => {
    const r = normalizarResultado(RESULTADO_SALTO);
    expect(r?.salto).toMatchObject({ variable: "E5_unhcr", subpregunta: "E6_impact", codigos: ["1"], etiquetas: ["Sí"], fuera_del_salto: 0 });
    expect(r?.salto?.habilitan[0]).toMatchObject({ codigo: "1", n: 37, denominador: 1283, texto: "Solo quienes respondieron \"Sí\": 37 casos (2.9 % del total)" });
  });

  it("una celda suprimida que habilita no conserva su valor; los casos fuera del salto negativos o ausentes son null", () => {
    const r = normalizarResultado({
      ...RESULTADO_SALTO,
      salto: { ...RESULTADO_SALTO.salto, fuera_del_salto: null, habilitan: [{ ...RESULTADO_SALTO.salto.habilitan[0], estado: "suprimida", texto: "Solo quienes respondieron \"Sí\"" }] },
    });
    expect(r?.salto?.habilitan[0]).toMatchObject({ valor: null, n: null, estado: "suprimida", texto: "Solo quienes respondieron \"Sí\"" });
    expect(r?.salto?.fuera_del_salto).toBeNull();
  });
});
