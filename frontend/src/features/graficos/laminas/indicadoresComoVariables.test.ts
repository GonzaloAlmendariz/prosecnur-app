import { describe, expect, it } from "vitest";
import type { Slide } from "../../../api/graficos";
import type { VarWithSource } from "../useVariables";
import type { IndicadorDeLamina } from "../useIndicadoresDeBase";
import { basesDeIndicadores, refsDeIndicadorEnLaminas, variablesDeIndicadores } from "./indicadoresComoVariables";
import { ranurasDeMaqueta } from "./modeloMaqueta";
import { construirEstructura, preguntasDeLamina } from "./modeloEstructura";
import { nombreEnEstructura, tituloQueSale } from "./tituloQueSale";

// Hallazgo de la capacitación: una lámina con una cifra de indicador salía rotulada "ind:porcentaje_1" en la miniatura y
// en la Estructura; debe decir el nombre del indicador.
const cifra = (ref: string): Slide => ({ id: "c", tipo: "p_slide_1_grafico", payload: { grafico: { graficador: "p_cifra", args: { var: ref } } } });
const barras: Slide = {
  id: "b", tipo: "p_slide_1_grafico",
  payload: { grafico: { graficador: "p_barras_indicadores", args: { vars: ["estudiantes$ind:porcentaje_1", "estudiantes$ind:viejo"] } } },
};
const base: VarWithSource[] = [{ name: "p1", label: "Edad", tipo: "integer", seccion: "", source: "estudiantes" }];
const indicadores: IndicadorDeLamina[] = [{ id: "porcentaje_1", nombre: "Satisfacción", tipo: "porcentaje", unidad: "%" }];
const leidas = new Map([["estudiantes", indicadores]]);

function variablesCon(slides: Slide[], porBase: ReadonlyMap<string, readonly IndicadorDeLamina[]> = leidas): VarWithSource[] {
  return [...base, ...variablesDeIndicadores(refsDeIndicadorEnLaminas(slides), "estudiantes", porBase)];
}

describe("indicadores citados en una lámina", () => {
  it("junta las refs de indicador del plan y sus bases (una ref suelta va a la base activa)", () => {
    const refs = refsDeIndicadorEnLaminas([cifra("ind:porcentaje_1"), barras, cifra("docentes$ind:x")]);
    expect(refs).toEqual(["ind:porcentaje_1", "estudiantes$ind:porcentaje_1", "estudiantes$ind:viejo", "docentes$ind:x"]);
    expect(basesDeIndicadores(refs, "estudiantes")).toEqual(["estudiantes", "docentes"]);
  });

  it("la miniatura y la maqueta nombran la cifra por el indicador, no por su id", () => {
    const s = cifra("estudiantes$ind:porcentaje_1");
    const [r] = ranurasDeMaqueta(s, variablesCon([s]));
    expect(r.pregunta).toBe("Satisfacción");
    expect(r.preguntas.map((q) => q.titulo)).toEqual(["Satisfacción"]);
    expect(tituloQueSale(s, variablesCon([s]), "Un gráfico")).toBe("Satisfacción");
  });

  it("la Estructura titula la lámina con el indicador y no muestra el id en el subtítulo", () => {
    const s = cifra("ind:porcentaje_1");
    const vars = variablesCon([s]);
    expect(preguntasDeLamina(s, vars)).toEqual([{ nombre: "Indicador", etiqueta: "Satisfacción" }]);
    const e = construirEstructura([s], (sl, t) => nombreEnEstructura(sl, vars, t), (sl) => preguntasDeLamina(sl, vars));
    expect(e.laminas[0].titulo).toBe("Satisfacción");
    expect(JSON.stringify(e.laminas[0])).not.toContain("ind:");
  });

  it("un id que ya no existe en su base se rotula Indicador retirado", () => {
    const [r] = ranurasDeMaqueta(barras, variablesCon([barras]));
    expect(r.preguntas.map((q) => q.titulo)).toEqual(["Satisfacción", "Indicador retirado"]);
  });

  it("sin la lista de su base todavía, dice Indicador y nunca el id", () => {
    const s = cifra("estudiantes$ind:porcentaje_1");
    const [r] = ranurasDeMaqueta(s, variablesCon([s], new Map()));
    expect(r.pregunta).toBe("Indicador");
    // Aun sin las variables sumadas (otra superficie), el id no se muestra.
    expect(ranurasDeMaqueta(s, base)[0].pregunta).toBe("Indicador");
    expect(tituloQueSale(s, base, "Un gráfico")).toBe("Indicador");
  });
});
