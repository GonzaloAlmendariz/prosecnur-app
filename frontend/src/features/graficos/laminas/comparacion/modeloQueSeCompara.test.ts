// Qué compara un gráfico: bases o grupos de una pregunta, qué grupos van y en qué orden, y qué respuestas suman.
import { describe, expect, it } from "vitest";
import type { VarWithSource } from "../../useVariables";
import { camposDeDatos } from "../argsDatosGrafico";
import type { ArgMetadata } from "../../../../api/graficos";
import { textoDeUso } from "../usoDelGrafico";
import {
  aBases, aGrupos, alternarGrupo, conRespuesta, conVariableDeGrupo, escalaDelGrafico, gruposComparados, moverGrupo, porGrupos, seEligeEnLaComparacion, topeDeGrupos,
} from "./modeloQueSeCompara";
import { publicosComparados } from "./publicosDeLaComparacion";

const CALOR = "p_sintesis_calor", COLUMNAS = "p_sintesis_columnas";
const ZONAS = [{ codigo: "n", etiqueta: "Norte" }, { codigo: "s", etiqueta: "Sur" }, { codigo: "r", etiqueta: "Rural" }];
const v = (source: string, name: string, ...c: string[]) => ({ source, name, label: name, tipo: "select_one x", choices: c.map((x) => ({ name: x, label: `R${x}` })) }) as unknown as VarWithSource;

describe("qué se compara", () => {
  it("pasar a grupos deja las preguntas de una sola base; las columnas llevan una", () => {
    expect(aGrupos(CALOR, { vars: ["docentes$p1", "docentes$p2", "egresados$p1"] })).toEqual({ cruce: "", grupos: null, vars: ["docentes$p1", "docentes$p2"] });
    expect(aGrupos(COLUMNAS, { vars: ["docentes$p1", "egresados$p1"] }).vars).toEqual(["docentes$p1"]);
    expect(porGrupos(aGrupos(CALOR, {}))).toBe(true);
    expect(porGrupos(aBases())).toBe(false);
  });
  it("una variable de grupo de otra base cambia las preguntas a las de esa base", () => {
    expect(conVariableDeGrupo(CALOR, { vars: ["docentes$p1"] }, "egresados$anio")).toEqual({ cruce: "egresados$anio", grupos: null, vars: ["egresados$*"] });
    expect(conVariableDeGrupo(COLUMNAS, { vars: ["docentes$p1"] }, "egresados$anio", ["1", "2"])).toEqual({ cruce: "egresados$anio", grupos: ["1", "2"], vars: [] });
    expect(topeDeGrupos(COLUMNAS)).toBe(5);
  });
  it("sin lista guardada van todos los grupos con casos; lo guardado manda y conserva su orden", () => {
    const casos = new Map([["n", 40], ["s", 12], ["r", 0]]);
    expect(gruposComparados({}, ZONAS, casos).map((g) => [g.codigo, g.incluido])).toEqual([["n", true], ["s", true], ["r", false]]);
    const g = gruposComparados({ grupos: ["s", "x"] }, ZONAS, casos);
    expect(g.map((x) => x.codigo)).toEqual(["s", "x", "n", "r"]);
    expect(alternarGrupo(g, "n")).toEqual(["s", "x", "n"]);
    expect(alternarGrupo(g, "x")).toEqual(["s"]);
    expect(moverGrupo(g, "x", -1)).toEqual(["x", "s"]);
    expect(moverGrupo(g, "s", -1)).toEqual(["s", "x"]);
  });
  it("los ajustes por grupo ven a todos cuando no hay lista guardada", () => {
    expect(publicosComparados({ cruce: "a$zona" }, ZONAS).map((p) => p.clave)).toEqual(["n", "s", "r"]);
  });
  it("las respuestas salen de la pregunta o, con todas las de una base, de una escala que tenga las elegidas", () => {
    const vars = [v("a", "sexo", "1", "2"), v("a", "q1", "1", "2", "3", "4"), v("b", "q1", "7", "8", "9")];
    expect(escalaDelGrafico(vars, { vars: ["b$q1"] }, []).map((o) => o.codigo)).toEqual(["7", "8", "9"]);
    const e = escalaDelGrafico(vars, { vars: ["a$*"] }, ["1", "2"]);
    expect(e).toHaveLength(4);
    // Sin ninguna elegida queda la escala que más preguntas comparten, no la primera variable.
    const otras = [v("a", "zona", "1", "2", "3"), ...vars, v("a", "q2", "1", "2", "3", "4")];
    expect(escalaDelGrafico(otras, { vars: ["a$*"] }, []).map((o) => o.codigo)).toEqual(["1", "2", "3", "4"]);
    expect(conRespuesta({ corte: "2" }, e, "1", true)).toEqual({ corte: "1,2" });
    expect(conRespuesta({ corte: "1,2" }, e, "1", false)).toEqual({ corte: "2" });
  });
  it("con una variable de grupo los rótulos dicen grupo", () => {
    const rotulo = (args: Record<string, unknown>) => camposDeDatos([{ name: "nombres_publicos", tipo_input: "base_labels" } as ArgMetadata], args, CALOR)[0]?.rotulo;
    expect(rotulo({})).toBe("Nombre de cada público");
    expect(rotulo({ cruce: "a$zona" })).toBe("Nombre de cada grupo");
  });
  it("lo que se elige aquí no se repite en la lista general", () => {
    expect(seEligeEnLaComparacion(CALOR, "corte")).toBe(true);
    expect(seEligeEnLaComparacion("p_heatmap_cruce", "cruce")).toBe(false);
  });
});

it("el uso de un gráfico se lee en dos frases", () => {
  expect(textoDeUso({ responde: "Qué cambia.", no_conviene: "Con una pregunta." })).toBe("Responde qué cambia. No conviene con una pregunta.");
  expect(textoDeUso(undefined)).toBe("");
});
