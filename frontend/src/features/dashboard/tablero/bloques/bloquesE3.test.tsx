// @vitest-environment happy-dom
/**
 * Bloques con lo que el motor calcula desde E3 (contrato-e3.md): agrupaciones,
 * promedio, comparación con el total, avisos y el formato del bloque (orden,
 * primeras, etiquetas, referencia y color por valor). Cifras de acnur_acg.
 * Nada se calcula en el navegador: los tests comprueban que se escribe lo que
 * R trae y que lo que no trae no se dibuja.
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E, formatoDiferencia } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Filtro, Resultado } from "../modelo/tipos";
import { Barras } from "./Barras";
import { Cifra } from "./Cifra";
import { FilaCifras } from "./FilaCifras";
import { notasDeAvisos } from "./causas";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { Tabla } from "./Tabla";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const pintar = (C: (p: BloqueProps) => JSX.Element, bloque: Bloque, r: Resultado, filtro: Filtro[] = []) =>
  act(() => root.render(<C bloque={bloque} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contextoDePrueba(filtro, { A7_trust: "Confía en que respetan las normas" })} resaltado={null} />));
const texto = () => host.textContent ?? "";
const celda = (codigo: string, etiqueta: string, valor: number | null, n: number | null, estado: string, base: number | null, extra: Record<string, unknown> = {}) => ({
  codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n, denominador: n === null ? null : base, estado, ...extra,
});
const resultado = (o: Record<string, unknown>): Resultado => {
  const r = normalizarResultado({ medida: "frecuencia", variables: ["A7_trust"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [], celdas: [], ...o });
  if (!r) throw new Error("vacío");
  return r;
};

const mujer = [{ variable: "E2_sex", codigo: "2" }];
// Ejemplo del contrato: extremos y comparar_total con dos filtros (81 casos).
const conTotal = resultado({
  corte: [{ variable: "M3_edu", codigo: "3" }, { variable: "M5_district", codigo: "ate" }],
  base: 81,
  celdas: [
    celda("1", "Totalmente en desacuerdo", 0.2346, 19, "publicable", 81, { valor_total: 0.1652, diferencia: 0.0693 }),
    celda("2", "En desacuerdo", 0.3333, 27, "publicable", 81, { valor_total: 0.3547, diferencia: -0.0214 }),
    celda("3", "Ni de acuerdo ni en desacuerdo", 0.2593, 21, "publicable", 81, { valor_total: null, diferencia: null }),
    celda("4", "De acuerdo", null, null, "suprimida", 81, { valor_total: 0.159 }),
    celda("5", "Totalmente de acuerdo", null, null, "suprimida", 81, { valor_total: 0.0242 }),
  ],
  grupos: [
    celda("favorable", "De acuerdo", 0.1728, 14, "publicable", 81, { codigos: ["4", "5"], valor_total: 0.1832, diferencia: -0.0103 }),
    celda("desfavorable", "En desacuerdo", 0.5679, 46, "publicable", 81, { codigos: ["1", "2"], valor_total: 0.5199, diferencia: 0.048 }),
  ],
});

describe("Barras con agrupaciones, total y formato", () => {
  it("los extremos van debajo como filas de resumen, sin quitar las opciones", () => {
    pintar(Barras, bloqueDePrueba("barras", { variables: ["A7_trust"], comparar_total: true, base_datos: null }), conTotal);
    const rotulos = [...host.querySelectorAll(".tb-barra-rot")].map((x) => x.textContent);
    expect(rotulos).toEqual(["Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo", "De acuerdo", "En desacuerdo"]);
    expect(host.querySelectorAll(".tb-barra.is-grupo")).toHaveLength(2);
    expect(host.querySelector(".tb-barras-separador")).not.toBeNull();
  });

  it("con filtro: la marca del total donde R lo publica y la diferencia que R escribió; donde no, lo dice", () => {
    pintar(Barras, bloqueDePrueba("barras", { variables: ["A7_trust"], comparar_total: true, base_datos: null }), conTotal);
    const filas = [...host.querySelectorAll(".tb-barra")];
    expect(filas[0].querySelector(".tb-marca-total")).not.toBeNull();
    expect(filas[0].querySelector(".tb-barra-dif")?.textContent).toBe("+6.9 puntos");
    expect(filas[1].querySelector(".tb-barra-dif")?.textContent).toBe("−2.1 puntos");
    expect(filas[2].querySelector(".tb-marca-total")).toBeNull();
    expect(texto()).toContain("La marca en cada barra es el total del estudio; la diferencia, en puntos");
    expect(texto()).toContain("Sin marca donde el total del estudio no se publica");
    expect(texto()).toContain("Base: 81 casos");
  });

  it("sin filtro no hay marca del total aunque se haya pedido", () => {
    const sinFiltro = { ...conTotal, corte: [] };
    pintar(Barras, bloqueDePrueba("barras", { variables: ["A7_trust"], comparar_total: true, base_datos: null }), sinFiltro);
    expect(host.querySelector(".tb-marca-total")).toBeNull();
    expect(texto()).not.toContain("total del estudio");
  });

  it("Otras respuestas ocupa el lugar de las opciones que reúne (la etiqueta guardada \"Otros\" se lee con el rótulo nuevo)", () => {
    const r = resultado({
      celdas: [celda("1", "Sí", 0.5, 640, "publicable", 1283), celda("98", "No sabe", null, null, "suprimida", 1283), celda("99", "Prefiere no responder", 0.046, 59, "publicable", 1283)],
      grupos: [celda("_otros", "Otros", 0.0491, 63, "publicable", 1283, { codigos: ["98", "99"] })],
    });
    pintar(Barras, bloqueDePrueba("barras", { variables: ["A7_trust"] }), r);
    expect([...host.querySelectorAll(".tb-barra-rot")].map((x) => x.textContent)).toEqual(["Sí", "Otras respuestas"]);
    expect(texto()).toContain(`4.9${E}%`);
  });

  it("orden, primeras, etiquetas, referencia y color por valor salen del formato", () => {
    const b = bloqueDePrueba("barras", { variables: ["A7_trust"] }, {
      orden: "mayor",
      primeras: 2,
      formato: { etiquetas: "ambos", decimales: 0, referencia: { valor: 0.3, rotulo: "la meta" }, condicional: { bajo_hasta: 0.25, alto_desde: 0.3 } },
    });
    pintar(Barras, b, { ...conTotal, corte: [], grupos: [] });
    const filas = [...host.querySelectorAll(".tb-barra")];
    expect(filas.map((f) => f.querySelector(".tb-barra-rot")?.textContent)).toEqual(["En desacuerdo", "Ni de acuerdo ni en desacuerdo"]);
    expect(filas[0].querySelector(".tb-barra-valor")?.textContent).toBe(`27 (33${E}%)`);
    expect(filas[0].querySelector(".tb-barra-relleno")?.getAttribute("data-tono")).toBe("alto");
    expect(filas[1].querySelector(".tb-barra-relleno")?.getAttribute("data-tono")).toBe("medio");
    expect(host.querySelectorAll(".tb-referencia")).toHaveLength(2);
    expect(texto()).toContain(`La línea marca la meta: 30${E}%`);
    expect(texto()).toContain("Mostrando 2 de 5 opciones");
  });
});

describe("Cifra con promedio, agrupación y comparación", () => {
  it("promedio publicado: su valor con dos decimales, la escala que entró y su base, la de la celda", () => {
    const r = resultado({
      medida: "promedio", escala: "media", proporciones_suman_uno: null, base: 1283, codigos: ["1", "2", "3", "4", "5"],
      celdas: [celda("promedio", "Promedio", 3.2441, 1270, "publicable", 1270)],
    });
    pintar(Cifra, bloqueDePrueba("cifra", { medida: "promedio", variables: ["A7_trust"] }, { titulo: "Confianza" }), r);
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("3.24");
    expect(texto()).toContain("Promedio, de 1 a 5");
    expect(texto()).toContain("Base: 1,270 casos con respuesta");
    expect(texto()).not.toContain("1,283");
  });

  it("promedio protegido: sin cifra y la causa en llano, sin nombres internos", () => {
    const r = resultado({
      medida: "promedio", escala: "media", proporciones_suman_uno: null, base: 210, corte: [{ variable: "M5_district", codigo: "ate" }], codigos: ["1", "2", "3", "4", "5"],
      avisos: [{ codigo: "promedio_con_opcion_oculta", mensaje: "El promedio de 'A7_trust' no se publica" }],
      celdas: [celda("promedio", "Promedio", null, null, "suprimida", 210, { valor_total: 2.5222 })],
    });
    pintar(Cifra, bloqueDePrueba("cifra", { medida: "promedio", variables: ["A7_trust"] }, { titulo: "Confianza" }), r);
    expect(texto()).toContain("El promedio no se publica: con él y su base se podría calcular una opción sin cifra.");
    expect(texto()).not.toContain("A7_trust");
  });

  it("promedio con base de 5 a 29: sin cifra y cuántos casos hay", () => {
    const r = resultado({ medida: "promedio", escala: "media", proporciones_suman_uno: null, base: 22, codigos: ["1", "5"], celdas: [celda("promedio", "Promedio", null, 22, "base_insuficiente", 22)] });
    pintar(Cifra, bloqueDePrueba("cifra", { medida: "promedio", variables: ["A7_trust"] }, { titulo: "Confianza" }), r);
    expect(texto()).toContain("Hay 22 casos con respuesta; el promedio se publica desde 30.");
  });

  it("la cifra de una agrupación (por su id) con la diferencia frente al total y el total con su base", () => {
    pintar(Cifra, bloqueDePrueba("cifra", { variables: ["A7_trust"], comparar_total: true, base_datos: null }, { titulo: "Confía", codigo: "favorable" }), conTotal);
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe(`17.3${E}%`);
    expect(host.querySelector(".tb-cifra-dif")?.textContent).toBe("−1.0 punto frente al total");
    expect(texto()).toContain("Base: 81 casos");
    expect(texto()).toContain(`Total del estudio: 18.3${E}%`);
  });

  it("un promedio dice su diferencia y su total con los decimales de la cifra", () => {
    const r = resultado({
      medida: "promedio",
      escala: "media",
      proporciones_suman_uno: null,
      corte: [{ variable: "M3_edu", codigo: "3" }],
      base: 125,
      codigos: ["1", "5"],
      celdas: [celda("promedio", "Promedio", 10.1, 125, "publicable", 125, { valor_total: 13.9, diferencia: -3.8 })],
    });
    pintar(Cifra, bloqueDePrueba("cifra", { medida: "promedio", variables: ["A7_trust"], comparar_total: true, base_datos: null }, { titulo: "Horas", decimales: 1 }), r);
    expect(host.querySelector(".tb-cifra-dif")?.textContent).toBe("−3.8 frente al total");
    expect(texto()).toContain("Total del estudio: 13.9");
    expect(texto()).not.toContain("13.90");
  });

  it("si R no trae la diferencia, no se escribe y se dice por qué", () => {
    pintar(Cifra, bloqueDePrueba("cifra", { variables: ["A7_trust"], comparar_total: true, base_datos: null }, { titulo: "Confía", codigo: "3" }), conTotal);
    expect(host.querySelector(".tb-cifra-dif")).toBeNull();
    expect(texto()).toContain("Sin comparación: el total del estudio no se publica");
  });
});

describe("avisos del motor redactados desde su código", () => {
  it("sin nombres internos ni vocabulario del motor", () => {
    const notas = notasDeAvisos([
      { codigo: "filtro_fijo_prevalece", mensaje: "Esta cifra tiene un filtro fijo en 'E2_sex'", etiquetas: [], codigos: [], casos: null },
      { codigo: "agrupaciones_no_calculadas", mensaje: "x", etiquetas: [], codigos: ["favorable"], casos: null },
      { codigo: "grupo_protege_opcion", mensaje: "x", etiquetas: [], codigos: ["favorable"], casos: null },
      { codigo: "promedio_sin_no_numericos", mensaje: "x", etiquetas: [], codigos: ["ns"], casos: null },
      { codigo: "base_suprimida", mensaje: "x", etiquetas: [], codigos: [], casos: null },
    ]);
    expect(notas).toHaveLength(4);
    for (const n of notas) expect(n).not.toMatch(/E2_sex|favorable|suprim|_/);
  });

  it("el filtro fijo que prevalece se dice al pie del bloque", () => {
    const r = resultado({
      corte: mujer, base: 641,
      avisos: [{ codigo: "filtro_fijo_prevalece", mensaje: "x", variables: ["E2_sex"] }],
      celdas: [celda("1", "Sí", 0.6, 385, "publicable", 641), celda("2", "No", 0.4, 256, "publicable", 641)],
    });
    pintar(Tabla, bloqueDePrueba("tabla", { variables: ["A7_trust"] }), r);
    expect(texto()).toContain("Su filtro fijo prevalece sobre el del lector.");
  });

  it("una fila de cifras con un promedio ya lo dibuja", () => {
    const items = [{ id: "i_p", medida: "promedio" as const, variables: ["A7_trust"], codigo: null }];
    const r = resultado({
      medida: "conteo", variables: [], escala: "conteo", base: null, celdas: [],
      partes: [{ clave: "i_p", resultado: { medida: "promedio", variables: ["A7_trust"], cruce: null, corte: [], ponderado: false, escala: "media", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283, avisos: [], codigos: ["1", "2", "3", "4", "5"], celdas: [celda("promedio", "Promedio", 2.5222, 1283, "publicable", 1283)] } }],
    });
    pintar(FilaCifras, bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items }), r);
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe("2.52");
    expect(texto()).toContain("Confía en que respetan las normas: promedio, de 1 a 5");
    expect(texto()).toContain("Base: 1,283 casos con respuesta");
  });
});

describe("diferencia en la unidad de su escala", () => {
  it("puntos, unidad de la escala o casos", () => {
    expect(formatoDiferencia(0.0693, "proporcion")).toBe("+6.9 puntos");
    expect(formatoDiferencia(-0.0103, "proporcion")).toBe("−1.0 punto");
    expect(formatoDiferencia(0.1234, "media")).toBe("+0.12");
    expect(formatoDiferencia(-12, "conteo")).toBe("−12 casos");
    expect(formatoDiferencia(null, "conteo")).toBe("");
  });
});

describe("cierre de E3: avisos nuevos en todos los bloques y nota sin su propio filtro", () => {
  const segundo = { codigo: "sin_segundo_filtro", mensaje: "x", etiquetas: ["Nivel educativo"], codigos: ["3"], casos: null };
  const conSegundo = (medida: "frecuencia" | "promedio" = "frecuencia") =>
    resultado({
      medida,
      escala: medida === "promedio" ? "media" : "proporcion",
      proporciones_suman_uno: medida === "promedio" ? null : true,
      avisos: [segundo],
      codigos: medida === "promedio" ? ["1", "5"] : [],
      celdas: medida === "promedio" ? [celda("promedio", "Promedio", 3.1, 1283, "publicable", 1283)] : [celda("1", "Sí", 0.6, 770, "publicable", 1283), celda("2", "No", 0.4, 513, "publicable", 1283)],
    });
  const frase = "No aplica el filtro de Nivel educativo: admite hasta dos preguntas.";

  it("el aviso sin_segundo_filtro se dice al pie de Barras, Cifra, Dona, Escala y Tabla", async () => {
    const { Dona } = await import("./Dona");
    const { Escala } = await import("./Escala");
    for (const [C, b, r] of [
      [Barras, bloqueDePrueba("barras", { variables: ["A7_trust"] }), conSegundo()],
      [Cifra, bloqueDePrueba("cifra", { variables: ["A7_trust"] }, { titulo: "Confía" }), conSegundo()],
      [Dona, bloqueDePrueba("dona", { variables: ["A7_trust"] }), conSegundo()],
      [Escala, bloqueDePrueba("escala", { variables: ["A7_trust"] }), conSegundo()],
      [Tabla, bloqueDePrueba("tabla", { variables: ["A7_trust"] }), conSegundo()],
    ] as const) {
      pintar(C, b, r);
      expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain(frase);
    }
  });

  it("y al pie de la Fila de cifras, que junta los avisos de sus partes", () => {
    const items = [{ id: "i_p", medida: "promedio" as const, variables: ["A7_trust"], codigo: null }];
    const r = resultado({ medida: "conteo", variables: [], escala: "conteo", base: null, celdas: [], partes: [{ clave: "i_p", resultado: { ...JSON.parse(JSON.stringify(conSegundo("promedio"))), avisos: [segundo] } }] });
    pintar(FilaCifras, bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items }), r);
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain(frase);
  });

  it("fila_sin_comparacion se redacta en llano", () => {
    expect(notasDeAvisos([{ codigo: "fila_sin_comparacion", mensaje: "x", etiquetas: [], codigos: [], casos: 2 }])).toEqual([
      "Las opciones sin código propio no se comparan con el total.",
    ]);
  });

  it("una parte sin su propio filtro dice la pregunta y la base que trae su aviso, leyendo la parte", () => {
    const items = [{ id: "i_m", medida: "frecuencia" as const, variables: ["E2_sex"], codigo: "2" }];
    const parte = {
      medida: "frecuencia", variables: ["E2_sex"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283,
      avisos: [{ codigo: "sin_su_propio_filtro", mensaje: "x", variables: ["E2_sex"], filtro: { variable: "E2_sex", codigo: "2" }, base: 1283 }],
      celdas: [celda("2", "Mujer", 0.4996, 641, "publicable", 1283)],
    };
    const r = resultado({ medida: "conteo", variables: [], escala: "conteo", base: null, celdas: [], corte: mujer, partes: [{ clave: "i_m", resultado: parte }] });
    act(() => root.render(<FilaCifras bloque={bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items })} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba(mujer, { E2_sex: "Sexo" })} resaltado={null} />));
    expect(texto()).toContain("Sin el filtro de Sexo: total del estudio (1,283 casos)");
    // Sin rótulo ni enunciado guardado, el nombre interno no se ve.
    act(() => root.render(<FilaCifras bloque={bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items })} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba(mujer, {})} resaltado={null} />));
    expect(texto()).toContain("Sin el filtro de esta pregunta: total del estudio (1,283 casos)");
    expect(host.querySelector(".tb-cifra-nota")?.textContent).not.toContain("E2_sex");
  });

  it("la base del promedio es su base de casos válidos, nunca base_tabla", () => {
    const r = resultado({
      medida: "promedio", escala: "media", proporciones_suman_uno: null, base: 1270, base_tabla: 1283, codigos: ["1", "5"],
      celdas: [celda("promedio", "Promedio", 3.2, 1270, "publicable", 1270)],
    });
    pintar(Cifra, bloqueDePrueba("cifra", { medida: "promedio", variables: ["A7_trust"] }, { titulo: "Confianza" }), r);
    expect(texto()).toContain("Base: 1,270 casos con respuesta");
    expect(texto()).not.toContain("1,283");
  });
});
