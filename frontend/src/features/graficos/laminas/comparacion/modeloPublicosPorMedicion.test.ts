import { describe, expect, it } from "vitest";
import type { PreguntaElegible, PublicoComparado } from "../../../../api/graficosMediciones";
import { apagadosDe, conVariosPaneles, publicosDelGrafico, publicosTrasApagar } from "./modeloPublicosPorMedicion";

const p = (clave: string, rotulo: string, visible = true): PublicoComparado => ({ clave, rotulo, visible, total: !visible, casos: 50 });
const todos = [p("b|perfil=1", "Docentes"), p("b|perfil=2", "Egresados"), p("b", "Total", false), p("c", "Familias")];

describe("públicos de Resultado por medición", () => {
  it("ofrece los de las bases que nombran las preguntas, y todos si no nombran ninguna", () => {
    expect(publicosDelGrafico(todos, ["b$p1"]).map((x) => x.rotulo)).toEqual(["Docentes", "Egresados", "Total"]);
    expect(publicosDelGrafico(todos, ["p1"])).toHaveLength(4);
  });
  it("sin elección rigen los del informe; con ella, los suyos por clave o por nombre", () => {
    expect(apagadosDe(todos, undefined)).toEqual(["Total"]);
    expect(apagadosDe(todos, ["b|perfil=2", "Familias"])).toEqual(["Docentes", "Total"]);
  });
  it("guarda las claves que quedan y nada si son las del informe", () => {
    expect(publicosTrasApagar(todos, ["Docentes", "Total", "Familias"])).toEqual(["b|perfil=2"]);
    expect(publicosTrasApagar(todos, ["Total"])).toEqual([]);
    expect(publicosTrasApagar(todos, [])).toEqual(["b|perfil=1", "b|perfil=2", "b", "c"]);
  });
  it("pide un solo público con varias preguntas o con varias respuestas de una múltiple; las de una escala se suman", () => {
    const c = (variable: string, tipo: "una" | "varias") => ({ variable, tipo }) as PreguntaElegible;
    const candidatas = [c("p1", "una"), c("m", "varias")];
    expect(conVariosPaneles(candidatas, ["b$p1", "c$p1"], "3,4")).toBe(false);
    expect(conVariosPaneles(candidatas, ["m"], "1")).toBe(false);
    expect(conVariosPaneles(candidatas, ["m"], ["1", "2"])).toBe(true);
    expect(conVariosPaneles(candidatas, ["p1", "p2"], "4")).toBe(true);
  });
});
