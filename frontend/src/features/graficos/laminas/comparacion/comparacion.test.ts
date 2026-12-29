// Ajustes de la comparación entre grupos: qué públicos se leen, cuándo sale cada ajuste y qué gráfico se sugiere.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ArgMetadata } from "../../../../api/graficos";
import { camposDeDatos } from "../argsDatosGrafico";
import { APILADAS, CALOR, DIFERENCIAS, graficosSugeridos, rotuloSugerencia, sugerenciaPara } from "../selectores/graficoSugerido";
import { ajusteALaVista } from "../temasDeAjustes";
import { CAMPOS_COMPARACION } from "./camposComparacion";
import { clavesComparadas, conValorDePublico, cuantasPreguntas, filaLibre, publicosComparados, seccionesDe } from "./publicosDeLaComparacion";

const DOS = { vars: { Trato: ["docentes$p1", "estudiantes$p1"], Aulas: ["docentes$p2", "estudiantes$p2"] } };
const TRES = { vars: { Trato: ["docentes$p1", "estudiantes$p1", "egresados$p1"] } };
const CINCO = { bases: ["a", "b", "c", "d", "e"] };
const arg = (name: string, extra: Partial<ArgMetadata> = {}) => ({ name, tipo_input: "string", ...extra }) as ArgMetadata;
const sale = (graficador: string, name: string, v: Record<string, unknown>, extra: Partial<ArgMetadata> = {}) =>
  camposDeDatos([arg(name, extra), arg("lados_diferencia", { tipo_input: "bool", default: true }), arg("leyenda_calor", { tipo_input: "bool", default: false })], v, graficador).find((c) => c.arg.name === name);

describe("públicos de la comparación", () => {
  it("son las bases de las preguntas, las declaradas o los grupos de la variable, sin repetir", () => {
    expect(clavesComparadas(DOS)).toEqual(["docentes", "estudiantes"]);
    expect(clavesComparadas({ vars: ["docentes$p1", "docentes$p2", "egresados$p1"] })).toEqual(["docentes", "egresados"]);
    expect(clavesComparadas(CINCO)).toHaveLength(5);
    expect(publicosComparados({ cruce: "docentes$ciclo", grupos: ["1", "2"], vars: ["docentes$p1"] }, [{ codigo: "1", etiqueta: "Primer ciclo" }]))
      .toEqual([{ clave: "1", nombre: "Primer ciclo" }, { clave: "2", nombre: "2" }]);
    expect(clavesComparadas({ bloques: [{ vars: TRES.vars }] })).toHaveLength(3);
  });
  it("cuenta temas o preguntas distintas; con base$* no se sabe cuántas saldrán", () => {
    expect(cuantasPreguntas(DOS)).toBe(2);
    expect(cuantasPreguntas({ vars: ["docentes$p1", "egresados$p1", "docentes$p2"] })).toBe(2);
    expect(cuantasPreguntas({ vars: ["docentes$*", "egresados$*"] })).toBeNull();
  });
  it("un valor por público: el vacío borra la clave y, sin ninguna, el ajuste", () => {
    expect(conValorDePublico({ a: "X" }, "b", "Y")).toEqual({ a: "X", b: "Y" });
    expect(conValorDePublico({ a: "X" }, "a", " ")).toBeNull();
  });
  it("los títulos entre filas van en orden y el siguiente toma la primera fila libre", () => {
    const s = seccionesDe([{ desde: 3, texto: "B" }, { desde: 1, texto: "A" }, { desde: 0, texto: "mal" }]);
    expect(s.map((x) => x.desde)).toEqual([1, 3]);
    expect(filaLibre(s, 4)).toBe(2);
    expect(filaLibre(s.slice(0, 1), 1)).toBeNull();
  });
});

describe("cuándo sale cada ajuste", () => {
  const dibujo = { tipo_input: "choice" as const, choices: ["auto", "extremos", "barras"].map((value) => ({ value, label: value })) };
  it("las barras de diferencia se ofrecen con dos públicos; los extremos, con tres o cuatro; con cinco no hay qué elegir", () => {
    expect(sale("p_dumbbell", "forma_diferencia", DOS, dibujo)?.opciones.map((o) => o.value)).toEqual(["auto", "barras"]);
    expect(sale("p_dumbbell", "forma_diferencia", TRES, dibujo)?.opciones.map((o) => o.value)).toEqual(["auto", "extremos"]);
    expect(sale("p_dumbbell", "forma_diferencia", CINCO, dibujo)).toBeUndefined();
  });
  it("los ajustes de las barras y de la paleta propia salen solo cuando se usan", () => {
    expect(sale("p_dumbbell", "texto_lado_derecho", DOS)).toBeUndefined();
    expect(sale("p_dumbbell", "texto_lado_derecho", { ...DOS, forma_diferencia: "barras" })).toBeDefined();
    expect(sale("p_dumbbell", "texto_lado_derecho", { ...DOS, forma_diferencia: "barras", lados_diferencia: false })).toBeUndefined();
    expect(sale("p_sintesis_calor", "color_bajo", {})).toBeUndefined();
    expect(sale("p_sintesis_calor", "color_bajo", { paleta_calor: "propia" })).toBeDefined();
    expect(sale("p_sintesis_calor", "titulo_leyenda", {})).toBeUndefined();
    expect(sale("p_sintesis_calor", "titulo_leyenda", { leyenda_calor: true })).toBeDefined();
    expect(sale("p_sintesis_calor", "casos_minimos", {})).toBeUndefined();
    expect(sale("p_sintesis_calor", "casos_minimos", { pocos_casos: "gris" })).toBeDefined();
  });
  it("todas las opciones del motor tienen control, y a la vista", () => {
    const r = readFileSync(new URL("../../../../../../api/R/graficos_comparacion_opciones.R", import.meta.url), "utf8");
    const motor = [...r.slice(r.indexOf(".CGR_OPCIONES <- list("), r.indexOf("# Opciones de cada gráfico")).matchAll(/^ {2}(\w+) = \.cgr_op\(/gm)].map((m) => m[1]);
    expect(motor.length).toBeGreaterThan(40);
    expect(motor.filter((n) => !(n in CAMPOS_COMPARACION)).sort()).toEqual(["color_calor", "paleta_calor"]);
    expect(motor.filter((n) => !ajusteALaVista(n))).toEqual([]);
  });
});

describe("gráfico sugerido", () => {
  it("según públicos y preguntas", () => {
    expect(graficosSugeridos(1, 5)).toEqual([]);
    for (const n of [2, 4, 9]) expect(graficosSugeridos(n, 1)).toEqual([APILADAS]);
    expect(graficosSugeridos(2, 12)).toEqual([DIFERENCIAS]);
    expect(graficosSugeridos(4, 6)).toEqual([DIFERENCIAS]);
    expect(graficosSugeridos(4, 9)).toEqual([CALOR]);
    expect(graficosSugeridos(6, 5)).toEqual([CALOR, DIFERENCIAS]);
    expect(graficosSugeridos(9, null)).toEqual([CALOR]);
  });
  it("sin públicos o sin preguntas no se sugiere nada", () => {
    expect(sugerenciaPara(null)).toBeNull();
    expect(sugerenciaPara({ graficador: "p_dumbbell", args: CINCO })).toBeNull();
    const s = sugerenciaPara({ graficador: "p_barras_multiapiladas", args: DOS });
    expect(s && rotuloSugerencia(s)).toBe("Sugerido para 2 públicos y 2 preguntas");
  });
});
