import { describe, expect, it } from "vitest";
import type { GraficadorMetadata, Slide } from "../../../../api/graficos";
import type { VarWithSource } from "../../useVariables";
import { SLIDE_GRAF_SLOTS } from "../../store";
import { aplicarSugerencia, codigoDeSi, conOrdenPropio, llevaSugerencias, reunirSiNo, sugerenciaDePregunta, sugerenciaSiNo, yaEsElSugerido } from "./modeloSugerencia";

const p = (labels: string[], name = "x") =>
  ({ source: "E", name, label: name, tipo: "select_one l", choices: labels.map((label, i) => ({ name: String(i + 1), label })) }) as unknown as VarWithSource;
const META = { args: [{ name: "var", tipo_input: "variable" }] } as unknown as GraficadorMetadata;
const METAS = { p_dicotomica: META, p_barras_categoricas: META };
const CIUDADES = ["Lima", "Cusco", "Piura", "Tacna"];

describe("sugerencia de gráfico en el perfil", () => {
  it("reconoce las respuestas con orden y no las que solo son una lista", () => {
    expect(conOrdenPropio(p(["Menos de 18", "18 a 24", "25 a 34", "35 a 44", "Prefiere no decir"]))).toBe(true);
    expect(conOrdenPropio(p(["Quinto ciclo", "Sexto ciclo", "Séptimo ciclo"]))).toBe(true);
    expect(conOrdenPropio(p(CIUDADES))).toBe(false);
  });
  it("sin una regla para la pregunta no hay sugerencia", () => {
    expect(sugerenciaDePregunta(p(CIUDADES), "opcion_unica")).toBeNull();
    expect(sugerenciaDePregunta(p(["Menos de 18", "18 a 24", "25 a 34", "35 a 44"]), "opcion_unica")?.graficador).toBe("p_barras_categoricas");
    expect(sugerenciaDePregunta(p(["Mujer", "Hombre"]), "opcion_unica")?.graficador).toBe("p_barras_apiladas");
  });
  it("no propone lo que el gráfico ya es", () => {
    const s = sugerenciaDePregunta(p(["Mujer", "Hombre"]), "opcion_unica")!;
    expect(yaEsElSugerido({ graficador: "p_dicotomica", args: {} }, s)).toBe(true);
    expect(yaEsElSugerido({ graficador: "p_pie", args: {} }, s)).toBe(false);
  });
  it('solo una pregunta de Sí y No tiene código de "Sí"', () => {
    expect(codigoDeSi(p(["Sí", "No", "No responde"]))).toBe("1");
    expect(codigoDeSi(p(["Mujer", "Hombre"]))).toBeNull();
  });
  it("reúne las preguntas de Sí o No en un gráfico y ajusta la lámina a los que quedan", () => {
    const vars = [p(["Sí", "No"], "beca"), p(["Sí", "No"], "trabaja"), p(CIUDADES, "sede")];
    const g = (n: string) => ({ graficador: "p_barras_categoricas", args: { var: `E$${n}` } });
    const tipo = "p_slide_3_graficos_poblacion_corona" as Slide["tipo"];
    const [a, b, c] = SLIDE_GRAF_SLOTS[tipo] as readonly string[];
    const lamina = { tipo, payload: { [a]: g("sede"), [b]: g("beca"), [c]: g("trabaja") } } as Pick<Slide, "tipo" | "payload">;
    const s = sugerenciaSiNo(lamina, METAS, vars, null)!;
    expect(s.refs).toEqual(["E$beca", "E$trabaja"]);
    const texto = JSON.stringify(reunirSiNo(lamina, s));
    expect(texto).toContain("p_sintesis_premisas");
    expect(texto).toContain("E$sede");
    expect(sugerenciaSiNo({ tipo, payload: { [a]: g("beca") } }, METAS, vars, null)).toBeNull();
  });
  it("las respuestas con orden se proponen en columnas, también en los ajustes que lee la lámina", () => {
    const s = sugerenciaDePregunta(p(["Menos de 18", "18 a 24", "25 a 34", "35 a 44"]), "opcion_unica")!;
    const g = aplicarSugerencia({ graficador: "p_pie", args: { var: "E$edad", titulo: "Edad" } }, "E$edad", s, { ...METAS, p_pie: META });
    expect(g.args).toMatchObject({ titulo: "Edad", direccion_barras: "columnas", overrides: { direccion_barras: "columnas" } });
    expect(yaEsElSugerido(g, s)).toBe(true);
    expect(yaEsElSugerido({ graficador: "p_barras_categoricas", args: { orden_categorias: { modo: "instrumento" } } }, s)).toBe(false);
  });
  it("se ofrecen en las láminas de tres gráficos o más que hoy se insertan, no en las de uno o dos", () => {
    for (const t of ["p_slide_4_graficos", "p_slide_3_graficos_fila", "p_slide_6_graficos_poblacion", "p_slide_resumen_publico"] as const) expect(llevaSugerencias(t)).toBe(true);
    for (const t of ["p_slide_1_grafico", "p_slide_2_graficos", "p_slide_texto"] as const) expect(llevaSugerencias(t)).toBe(false);
  });
});
