import { describe, expect, test } from "vitest";
import type { GraficadorMetadata, Slide } from "../../../api/graficos";
import { faltaEnLamina, FALTA_PREGUNTA, FALTAN_INDICADORES } from "../laminas/faltaLamina";
import { validarPlan, type EntradaValidarPlan } from "../usePlanValidator";

// Un gráfico elegido sin su pregunta salía en blanco, con "0 por revisar" y sin aviso al exportar.
const ficha = (...nombres: string[]) => ({ args: nombres.map((name) => ({ name })) }) as unknown as GraficadorMetadata;
const fichas = { p_pie: ficha("var"), p_radar: ficha("var", "vars"), p_cobertura: ficha("titulo"), p_panorama: ficha("vars"), p_tabla_indicadores: ficha("vars") };
const lamina = (graficador: string, args: Record<string, unknown>): Slide => ({
  id: "s", tipo: "p_slide_1_grafico", payload: { titulo: "Servicios", grafico: { graficador, args } },
});
const entrada = (slide: Slide): EntradaValidarPlan => ({
  slides: [slide], presets: {}, wPresets: {}, overridesReusables: [], paletas: {}, iconos: [],
  slidesById: { p_slide_1_grafico: { titulo_humano: "Un gráfico", slots: ["grafico"] } },
  graficadoresById: fichas, presetsByName: {}, multi: false,
  variables: [{ name: "p1", label: "P1", tipo: "select_one", seccion: "", list_name: "l", source: "default" }],
});
const sinPregunta = (s: Slide) => validarPlan(entrada(s)).issues.filter((i) => i.code === "sin-pregunta");

describe("gráfico sin pregunta", () => {
  test("se cuenta por revisar, dice lo que pasa y no detiene la exportación", () => {
    const s = lamina("p_pie", {});
    expect(sinPregunta(s)).toHaveLength(1);
    expect(sinPregunta(s)[0].message).toContain("falta elegir la pregunta del gráfico. Sin ella la lámina sale en blanco.");
    expect(validarPlan(entrada(s)).canExport).toBe(true);
    expect(faltaEnLamina(s, fichas)).toBe(FALTA_PREGUNTA);
  });

  test("una tabla sin indicadores nombra los indicadores", () => {
    const s = lamina("p_tabla_indicadores", {});
    expect(sinPregunta(s)[0].message).toContain("faltan los indicadores del gráfico. Sin ellos la lámina sale en blanco.");
    expect(faltaEnLamina(s, fichas)).toBe(FALTAN_INDICADORES);
  });

  test.each([
    ["con pregunta", lamina("p_pie", { var: "p1" })],
    ["con una lista de preguntas", lamina("p_radar", { vars: { tema: ["p1"] } })],
    ["un tipo que no lee preguntas", lamina("p_cobertura", {})],
    ["el panorama, que toma las de escala", lamina("p_panorama", { corte: ["4", "5"] })],
  ])("no avisa %s", (_, s) => {
    expect(sinPregunta(s)).toHaveLength(0);
    expect(faltaEnLamina(s, fichas)).toBeNull();
  });
});
