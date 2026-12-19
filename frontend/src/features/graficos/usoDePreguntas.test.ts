// GI5 (19-12): el selector de preguntas marca en qué láminas se grafica cada una.
import { describe, expect, it } from "vitest";
import type { Slide } from "../../api/graficos";
import { laminasDePregunta, laminasPorPregunta, preguntasDeLamina, rotuloUso } from "./usoDePreguntas";

const lamina = (tipo: Slide["tipo"], payload: Record<string, unknown>) => ({ tipo, payload }) as Pick<Slide, "tipo" | "payload">;
const g = (args: Record<string, unknown>) => ({ graficador: "p_barras_categoricas", args });

describe("usoDePreguntas", () => {
  it("cuenta lo que el gráfico dibuja (var y vars), no los cruces ni las bases enteras", () => {
    const s = lamina("p_slide_2_graficos", {
      izquierda: g({ var: "docentes$p1", cruce: "sexo" }),
      derecha: g({ vars: ["docentes$p2", "docentes$*"] }),
    });
    expect(preguntasDeLamina(s).sort()).toEqual(["docentes$p1", "docentes$p2"]);
  });

  it("lista las láminas de cada pregunta en orden, sin repetir, y casa la ref sin base con la base suelta", () => {
    const mapa = laminasPorPregunta([
      lamina("p_slide_1_grafico", { grafico: g({ var: "p5" }) }),
      lamina("p_slide_portada", {}),
      lamina("p_slide_2_graficos", { izquierda: g({ var: "est$p5" }), derecha: g({ var: "p5" }) }),
    ]);
    expect(mapa.get("p5")).toEqual([1, 3]);
    expect(laminasDePregunta(mapa, "est$p5", "est")).toEqual([1, 3]);
    expect(laminasDePregunta(mapa, "doc$p5", "est")).toEqual([]);
  });

  it("rotula una, dos, tres y más de cuatro láminas", () => {
    expect(rotuloUso([])).toBe("");
    expect(rotuloUso([8])).toBe("Usada en la lámina 8");
    expect(rotuloUso([3, 8])).toBe("Usada en las láminas 3 y 8");
    expect(rotuloUso([3, 5, 8])).toBe("Usada en las láminas 3, 5 y 8");
    expect(rotuloUso([1, 2, 3, 4, 5])).toBe("Usada en las láminas 1, 2, 3 y 2 más");
  });
});
