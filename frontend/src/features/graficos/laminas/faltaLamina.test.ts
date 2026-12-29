// Lo que le falta a una lámina para dibujarse (Q4-2/Q4-4): mientras falte, ni «Sale como imagen» ni vista previa del motor.
import { describe, expect, it } from "vitest";
import type { Slide } from "../../../api/graficos";
import { FALTAN_GRUPOS } from "./brecha/modeloBrechaGrupos";
import { FALTAN_TIPOS, FALTA_INDICADOR, faltaEnLamina } from "./faltaLamina";

const conGrafico = (graficador: string, args: Record<string, unknown>): Slide => ({
  id: "s1", tipo: "p_slide_1_grafico", payload: { titulo: "", grafico: { graficador, args } },
});

describe("lo que le falta a una lámina", () => {
  const aperturas = { estilo: "resumen", vars: ["docentes$*"], regla: { tipo: "mayor_diferencia", n: 10 }, corte: "4,5" };

  it("las aperturas piden, en orden, la pregunta que divide y los grupos", () => {
    expect(faltaEnLamina(conGrafico("p_dumbbell", aperturas))).toMatch(/pregunta que divide a los grupos/);
    expect(faltaEnLamina(conGrafico("p_dumbbell", { ...aperturas, cruce: "docentes$p3", grupos: [] }))).toBe(FALTAN_GRUPOS);
    expect(faltaEnLamina(conGrafico("p_dumbbell", { ...aperturas, cruce: "docentes$p3", grupos: ["1", "2"] }))).toBeNull();
  });

  it("el contraste con su indicador, los demás gráficos y una lámina sin gráfico no piden nada", () => {
    expect(faltaEnLamina(conGrafico("p_dumbbell", { estilo: "resumen", cruce: null, bases: ["a", "b"], corte: "4,5" }))).toBeNull();
    expect(faltaEnLamina(conGrafico("p_panorama", { corte: ["4", "5"] }))).toBeNull();
    expect(faltaEnLamina(conGrafico("p_barras_divergentes", {}))).toBeNull();
    expect(faltaEnLamina({ id: "p", tipo: "p_slide_portada", payload: { titulo: "Informe" } })).toBeNull();
  });

  it("la combinación de respuestas pide sus tipos después de la pregunta", () => {
    expect(faltaEnLamina(conGrafico("p_tipos_respuesta", { vars: ["fuentes"] }))).toBe(FALTAN_TIPOS);
    expect(faltaEnLamina(conGrafico("p_tipos_respuesta", { vars: ["fuentes"], grupos: [{ rotulo: "A", codigos: [] }] }))).toBe(FALTAN_TIPOS);
    expect(faltaEnLamina(conGrafico("p_tipos_respuesta", { vars: ["fuentes"], grupos: [{ rotulo: "A", codigos: ["1"] }] }))).toBeNull();
    expect(faltaEnLamina(conGrafico("p_tipos_respuesta", {}))).toBeNull();
  });

  it("R5-2: sin indicador, el contraste, el panorama y las fortalezas lo piden (el motor no los dibuja sin `corte`)", () => {
    expect(faltaEnLamina(conGrafico("p_dumbbell", { estilo: "resumen", cruce: null, bases: ["a", "b"] }))).toBe(FALTA_INDICADOR);
    expect(faltaEnLamina(conGrafico("p_dumbbell", { estilo: "resumen", cruce: null, bases: ["a", "b"], corte: "" }))).toBe(FALTA_INDICADOR);
    expect(faltaEnLamina(conGrafico("p_panorama", {}))).toBe(FALTA_INDICADOR);
    expect(faltaEnLamina(conGrafico("p_fortalezas", { vars: ["a$*"], corte: [] }))).toBe(FALTA_INDICADOR);
  });
});
