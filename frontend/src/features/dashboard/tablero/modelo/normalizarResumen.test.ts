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
import { BRECHA_GRUPOS, EXTREMOS_N, LINEAS_NIVEL_SERIES, PANORAMA_REFERENCIA } from "./tipos";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
const BRECHA_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_brecha.R"), "utf8");
const SALTO_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_salto.R"), "utf8");
const PANORAMA_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_panorama.R"), "utf8");
const FORTALEZAS_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_fortalezas.R"), "utf8");
const LINEAS_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_lineas_nivel.R"), "utf8");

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
          { codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion", porcentajes: [35.1, 17.8], puntos: 17.3, total: 18.2, estado: "publicable" },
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
    expect(b?.filas[1]).toEqual({ codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion", porcentajes: [35.1, 17.8], puntos: 17.3, total: 18.2, estado: "publicable" });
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

  it("los estados de fila de R se leen todos; el grupo chico conserva su diferencia y el muy chico no", () => {
    const estadosR = [...(BRECHA_R.match(/\n\.TABLERO_BRECHA_ESTADOS <- c\(([^)]*)\)/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(estadosR.length).toBeGreaterThan(5);
    const filas = normalizarResultado({
      ...comun, medida: "cruce", variables: ["P1"], cruce: "S", base: 40, celdas: [],
      brecha: BRECHA_DE_PARTE(estadosR.map((estado) => ({ codigo: "1", etiqueta: "Sí", tipo: "opcion", porcentajes: [50, 40], puntos: 10, total: 45, estado }))),
    })?.brecha?.filas ?? [];
    expect(filas.map((f) => f.estado)).toEqual(estadosR);
    const de = (estado: string) => filas.find((f) => f.estado === estado);
    expect(de("grupo_chico")).toMatchObject({ puntos: 10, total: 45 });
    expect(de("base_pequena_grupo")).toMatchObject({ puntos: null, porcentajes: [50, 40] });
    expect(de("publicable")?.puntos).toBe(10);
  });

  it("el total llega tal cual o null; un estado desconocido no conserva el total", () => {
    const r = normalizarResultado({
      ...comun, medida: "cruce", variables: ["P1"], cruce: "S", base: 40, celdas: [],
      brecha: BRECHA_DE_PARTE([
        { codigo: "1", etiqueta: "Sí", tipo: "opcion", porcentajes: [50, 40], puntos: 10, total: 44.6, estado: "publicable" },
        { codigo: "2", etiqueta: "No", tipo: "opcion", porcentajes: [50, 40], puntos: 10, estado: "publicable" },
        { codigo: "3", etiqueta: "NS", tipo: "opcion", porcentajes: [50, 40], puntos: 10, total: 44.6, estado: "raro" },
      ]),
    });
    expect(r?.brecha?.filas.map((f) => f.total)).toEqual([44.6, null, null]);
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
          texto: "Respondieron \"Sí\": 37 (2.9 % del total)",
          texto_base: "Base de la subpregunta: 31 que la respondieron",
        },
      ],
      fuera_del_salto: 0,
    },
  };

  it("lee las celdas que habilitan con su texto y los casos fuera del salto", () => {
    const r = normalizarResultado(RESULTADO_SALTO);
    expect(r?.salto).toMatchObject({ variable: "E5_unhcr", subpregunta: "E6_impact", codigos: ["1"], etiquetas: ["Sí"], fuera_del_salto: 0 });
    expect(r?.salto?.habilitan[0]).toMatchObject({
      codigo: "1", n: 37, denominador: 1283, texto: "Respondieron \"Sí\": 37 (2.9 % del total)", texto_base: "Base de la subpregunta: 31 que la respondieron",
    });
  });

  it("una celda suprimida que habilita no conserva su valor; los casos fuera del salto negativos o ausentes son null", () => {
    const r = normalizarResultado({
      ...RESULTADO_SALTO,
      salto: {
        ...RESULTADO_SALTO.salto,
        fuera_del_salto: null,
        habilitan: [{ ...RESULTADO_SALTO.salto.habilitan[0], estado: "suprimida", texto: "Respondieron \"Sí\": sin cifra", texto_base: "Base de la subpregunta: no se publica" }],
      },
    });
    expect(r?.salto?.habilitan[0]).toMatchObject({ valor: null, n: null, estado: "suprimida", texto: "Respondieron \"Sí\": sin cifra", texto_base: "Base de la subpregunta: no se publica" });
    expect(r?.salto?.fuera_del_salto).toBeNull();
  });
});

// --- Panorama de públicos y fortalezas y alertas ---------------------------------------------------------------

const comillas = (texto: string | undefined) => [...(texto ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const BATERIA = { medida: "frecuencia", variables: ["A1_leg", "A3_int", "A4_eco"] };

describe("consulta: panorama y extremos", () => {
  it("claves, referencia y tope de n iguales a los de R", () => {
    expect(comillas(PANORAMA_R.match(/\nTABLERO_PANORAMA_CAMPOS <- c\(([^)]*)\)/)?.[1]).sort()).toEqual([...CLAVES_DEL_MODELO.panorama].sort());
    expect(comillas(FORTALEZAS_R.match(/\nTABLERO_EXTREMOS_CAMPOS <- c\(([^)]*)\)/)?.[1]).sort()).toEqual([...CLAVES_DEL_MODELO.extremos].sort());
    expect(Number(PANORAMA_R.match(/\nTABLERO_PANORAMA_REFERENCIA <- (\d+)/)?.[1])).toBe(PANORAMA_REFERENCIA);
    const n = FORTALEZAS_R.match(/\nTABLERO_EXTREMOS_N <- c\(defecto = (\d+)L, maximo = (\d+)L\)/);
    expect([Number(n?.[1]), Number(n?.[2])]).toEqual([EXTREMOS_N.defecto, EXTREMOS_N.maximo]);
  });

  it("se escriben con sus valores por defecto; un objeto vacío no se escribe", () => {
    expect(normalizarConsulta({ ...BATERIA, panorama: { referencia: 50, indicador: " favorable " } })?.panorama).toEqual({ referencia: 50, indicador: "favorable" });
    expect(normalizarConsulta({ ...BATERIA, panorama: { indicador: null, referencia: null } })?.panorama).toEqual({ referencia: 60 });
    expect(normalizarConsulta({ ...BATERIA, panorama: {} })).not.toHaveProperty("panorama");
    expect(normalizarConsulta({ ...BATERIA, extremos: { n: [3] } })?.extremos).toEqual({ n: 3 });
    expect(normalizarConsulta({ ...BATERIA, extremos: { n: null } })?.extremos).toEqual({ n: 5 });
  });

  it("fallan como R, con su código y su campo", () => {
    falla({ ...BATERIA, panorama: "si" }, "E_TABLERO_CONSULTA", "panorama");
    falla({ ...BATERIA, panorama: { referencia: 120 } }, "E_TABLERO_CONSULTA", "panorama.referencia");
    falla({ ...BATERIA, panorama: { referencia: 60, color: "x" } }, "E_TABLERO_CONSULTA", "color");
    falla({ ...BATERIA, panorama: { referencia: 60, indicador: " " } }, "E_TABLERO_CONSULTA", "panorama.indicador");
    falla({ ...BATERIA, cruce: "E2_sex", panorama: { referencia: 60 } }, "E_TABLERO_CONSULTA", "cruce");
    falla({ ...BATERIA, variables: ["A1_leg"], panorama: { referencia: 60 } }, "E_TABLERO_CONSULTA", "variables");
    falla({ ...BATERIA, medida: "media", panorama: { referencia: 60 } }, "E_TABLERO_MEDIDA", "medida");
    falla({ ...BATERIA, extremos: { n: 7 } }, "E_TABLERO_CONSULTA", "extremos.n");
    falla({ ...BATERIA, extremos: { n: 2.5 } }, "E_TABLERO_CONSULTA", "extremos.n");
    falla({ ...BATERIA, panorama: { referencia: 60 }, extremos: { n: 5 } }, "E_TABLERO_CONSULTA", "panorama");
  });
});

describe("resultado: panorama y extremos", () => {
  const punto = (clave: string, valor: number | null, estado = "publicable") => ({ clave, etiqueta: `Pregunta ${clave}`, valor, estado, base: 1283 });
  const PUNTOS = [punto("A1_leg", 76.3), punto("A3_int", 41.2), punto("A4_eco", null, "suprimida"), punto("A7_trust", 18.2), punto("X", 9, "otro")];

  it("lee la mediana y el conteo tal como llegan y solo un punto publicable lleva valor", () => {
    const r = normalizarResultado({
      ...comun, medida: "frecuencia", variables: [], base: null, celdas: [], partes: [],
      panorama: { indicador: { codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion" }, referencia: 60, mediana: 41.2, bajo: 2, preguntas: 3, puntos: PUNTOS },
    });
    expect(r?.panorama).toMatchObject({ indicador: { codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion" }, referencia: 60, mediana: 41.2, bajo: 2, preguntas: 3 });
    expect(r?.panorama?.puntos.map((p) => [p.estado, p.valor])).toEqual([["publicable", 76.3], ["publicable", 41.2], ["suprimida", null], ["publicable", 18.2], ["error", null]]);
  });

  it("una columna de extremos solo lleva preguntas con valor, sin repetir", () => {
    const r = normalizarResultado({
      ...comun, medida: "frecuencia", variables: [], base: null, celdas: [], partes: [],
      extremos: { indicador: null, n: 2, altas: ["A1_leg", "A4_eco"], bajas: ["A7_trust", "A1_leg", "X"], intermedias: 0, puntos: PUNTOS },
    });
    expect(r?.extremos).toMatchObject({ n: 2, altas: ["A1_leg"], bajas: ["A7_trust"], indicador: null });
  });
});

describe("consulta: línea por nivel, cobertura y panorama de varios públicos", () => {
  const LINEAS = { medida: "cruce", variables: ["A7_trust"], cruce: "M3_edu" };
  const VARIOS = {
    medida: "frecuencia",
    panorama: { referencia: 60 },
    comparar_bases: [
      { base_datos: "docentes", variable: "p15_1", variables: ["p15_1", "p15_2"] },
      { base_datos: "estudiantes", variable: "p13_1", variables: ["p13_1", "p13_2", "p13_3"] },
    ],
  };

  it("claves y tope de series iguales a los de R", () => {
    expect(comillas(LINEAS_R.match(/\nTABLERO_LINEAS_NIVEL_CAMPOS <- c\(([^)]*)\)/)?.[1]).sort()).toEqual([...CLAVES_DEL_MODELO.lineasNivel].sort());
    expect(Number(LINEAS_R.match(/\nTABLERO_LINEAS_NIVEL_SERIES <- (\d+)L/)?.[1])).toBe(LINEAS_NIVEL_SERIES);
  });

  it("se escriben como en R", () => {
    expect(normalizarConsulta({ ...LINEAS, lineas_nivel: { series: [" favorable ", "1"] } })?.lineas_nivel).toEqual({ series: ["favorable", "1"] });
    expect(normalizarConsulta({ ...LINEAS, lineas_nivel: { series: [] } })?.lineas_nivel).toEqual({ series: [] });
    expect(normalizarConsulta({ medida: "conteo", variables: [], cobertura: true })?.cobertura).toBe(true);
    expect(normalizarConsulta({ medida: "conteo", variables: [], cobertura: false })).not.toHaveProperty("cobertura");
    expect(normalizarConsulta(VARIOS)?.comparar_bases?.[1]).toEqual({ base_datos: "estudiantes", variable: "p13_1", variables: ["p13_1", "p13_2", "p13_3"] });
  });

  it("fallan como R, con su código y su campo", () => {
    falla({ ...LINEAS, lineas_nivel: { series: ["1", "2", "3", "4"] } }, "E_TABLERO_CONSULTA", "lineas_nivel.series");
    falla({ ...LINEAS, lineas_nivel: { series: ["1", "1"] } }, "E_TABLERO_CONSULTA", "lineas_nivel.series");
    falla({ ...LINEAS, variables: ["A7_trust", "A1_leg"], lineas_nivel: { series: [] } }, "E_TABLERO_CONSULTA", "variables");
    falla({ ...LINEAS, cruce: null, lineas_nivel: { series: [] } }, "E_TABLERO_CONSULTA", "lineas_nivel");
    falla({ ...LINEAS, brecha: true, lineas_nivel: { series: [] } }, "E_TABLERO_CONSULTA", "brecha");
    falla({ ...LINEAS, lineas_nivel: { series: [], otra: 1 } }, "E_TABLERO_CONSULTA", "otra");
    falla({ medida: "frecuencia", variables: [], cobertura: true }, "E_TABLERO_MEDIDA", "medida");
    falla({ medida: "conteo", variables: ["p5"], cobertura: true }, "E_TABLERO_CONSULTA", "variables");
    falla({ medida: "conteo", variables: [], filtro: { variable: "p5", codigo: "1" }, cobertura: true }, "E_TABLERO_CONSULTA", "filtro");
    falla({ ...VARIOS, panorama: undefined }, "E_TABLERO_CONSULTA", "comparar_bases.variables");
    falla({ ...VARIOS, comparar_bases: [VARIOS.comparar_bases[0], { base_datos: "estudiantes", variable: "p13_1" }] }, "E_TABLERO_CONSULTA", "comparar_bases.variables");
    falla({ ...VARIOS, comparar_bases: [{ ...VARIOS.comparar_bases[0], variable: "p15_2" }, VARIOS.comparar_bases[1]] }, "E_TABLERO_CONSULTA", "comparar_bases.variable");
    falla({ ...VARIOS, variables: ["p15_1", "p15_2"] }, "E_TABLERO_CONSULTA", "variables");
  });
});

describe("resultado: línea por nivel, cobertura, panorama de varios públicos y puntos de base pequeña", () => {
  it("la línea por nivel se lee tal como llega; solo un punto publicable o de grupo chico lleva valor", () => {
    const r = normalizarResultado({
      ...comun, medida: "cruce", variables: ["A7_trust"], base: 1283, celdas: [], partes: [],
      lineas_nivel: {
        niveles: [{ codigo: "1", etiqueta: "Primaria", base: 58 }, { codigo: "2", etiqueta: "Secundaria", base: 12 }, { codigo: "3", etiqueta: "Superior", base: 3 }],
        series: [
          { codigo: "favorable", etiqueta: "De acuerdo", tipo: "agrupacion", total: 18.3, estado: "base_pequena_grupo", puntos: [
            { nivel: "1", valor: 22.4, estado: "publicable" }, { nivel: "2", valor: 18.4, estado: "grupo_chico" }, { nivel: "3", valor: 50, estado: "base_pequena_grupo" }, { nivel: "9", valor: 1, estado: "publicable" }] },
          { codigo: "1", etiqueta: "No", tipo: "opcion", total: 5, estado: "otro", puntos: [{ nivel: "1", valor: 3, estado: "otro" }] },
        ],
      },
    });
    const ln = r?.lineas_nivel;
    expect(ln?.niveles.map((n) => n.base)).toEqual([58, 12, 3]);
    expect(ln?.series[0].puntos.map((p) => [p.nivel, p.valor, p.estado])).toEqual([["1", 22.4, "publicable"], ["2", 18.4, "grupo_chico"], ["3", null, "base_pequena_grupo"]]);
    expect(ln?.series[0].total).toBe(18.3);
    expect(ln?.series[1]).toMatchObject({ estado: "error", total: null, puntos: [{ nivel: "1", valor: null, estado: "error" }] });
  });

  it("la cobertura se lee tal como llega; un público suprimido no lleva casos ni tasa y solo uno publicable lleva tasa", () => {
    const pub = (clave: string, estado: string, casos: number | null, padron: number | null, tasa: number | null) => ({ clave, rotulo_base: `P${clave}`, casos, padron, padron_origen: "", tasa, meta: 60, meta_origen: "", estado, motivo: "" });
    const r = normalizarResultado({
      ...comun, medida: "conteo", variables: [], base: null, celdas: [], partes: [],
      cobertura: { con_tasa: true, con_meta: true, publicos: [pub("1", "publicable", 52, 80, 65), pub("2", "suprimida", 3, 40, 7.5), pub("3", "sin_padron", 178, null, 12), pub("4", "raro", 9, 10, 90)] },
    });
    expect(r?.cobertura?.publicos.map((p) => [p.estado, p.casos, p.padron, p.tasa])).toEqual([["publicable", 52, 80, 65], ["suprimida", null, 40, null], ["sin_padron", 178, null, null], ["error", null, null, null]]);
    expect(r?.cobertura?.con_tasa).toBe(true);
  });

  it("el panorama de varios públicos trae un público por base, con sus cifras tal como llegan", () => {
    const punto = (clave: string, valor: number | null, estado: string) => ({ clave, etiqueta: clave, valor, estado, base: 30 });
    const r = normalizarResultado({
      ...comun, medida: "frecuencia", variables: [], base: null, celdas: [], partes: [],
      panorama: { indicador: null, referencia: 60, mediana: null, bajo: null, preguntas: 0, puntos: [], publicos: [
        { base_datos: "b1", rotulo_base: "Docentes", mediana: 45.5, bajo: 3, preguntas: 3, puntos: [punto("p15_1", 33.3, "publicable"), punto("p15_2", 20, "grupo_chico"), punto("p15_3", 80, "base_pequena_grupo")] },
        { rotulo_base: "Sin base", mediana: 1, bajo: 0, preguntas: 1, puntos: [] },
      ] },
    });
    const p = r?.panorama?.publicos;
    expect(p).toHaveLength(1);
    expect(p?.[0]).toMatchObject({ base_datos: "b1", rotulo_base: "Docentes", mediana: 45.5, bajo: 3, preguntas: 3 });
    expect(p?.[0].puntos.map((x) => [x.estado, x.valor])).toEqual([["publicable", 33.3], ["grupo_chico", 20], ["base_pequena_grupo", null]]);
  });
});
