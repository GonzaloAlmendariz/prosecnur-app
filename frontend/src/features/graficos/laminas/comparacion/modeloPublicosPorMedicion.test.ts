import { describe, expect, it } from "vitest";
import type { PublicoComparado } from "../../../../api/graficosMediciones";
import { apagadosDe, publicosDelGrafico, publicosTrasApagar } from "./modeloPublicosPorMedicion";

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
});
