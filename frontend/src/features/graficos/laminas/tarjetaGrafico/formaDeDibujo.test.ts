import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GraficadorMetadata } from "../../../../api/graficos";
import { camposDeDatos } from "../argsDatosGrafico";
import { conFormaDeDibujo, formaDeDibujo } from "./formaDeDibujo";

const ficha = (name: string, args: string[]) => ({ name, args: args.map((a) => ({ name: a })) }) as unknown as GraficadorMetadata;
const DE_LA_LISTA = ["var", "excluir_opciones", "orden", "top_n", "resaltar", "residuales_gris", "dibujo", "rotulo_niveles", "titulo", "overrides", "filtros", "base"];
const metas = {
  p_barras_categoricas: ficha("p_barras_categoricas", ["var", "orden_barras", "max_categorias", "excluir_opciones", "residuales_gris", "rotulo_niveles", "titulo", "overrides", "filtros", "base"]),
  p_lollipop: ficha("p_lollipop", DE_LA_LISTA),
};
const barras = { graficador: "p_barras_categoricas", args: { var: "a$p1", orden_barras: "instrumento", max_categorias: 5, excluir_opciones: ["99"], filtros: [{ var: "sexo" }] } };

describe("forma de dibujo de Barras", () => {
  it("lee la forma de una lámina guardada sin cambiarla", () => {
    expect(formaDeDibujo({ graficador: "p_lollipop", args: { var: "p1" } })).toBe("lista");
    expect(formaDeDibujo({ graficador: "p_lollipop", args: { var: "p1", dibujo: "puntos" } })).toBe("puntos");
    expect(formaDeDibujo({ graficador: "p_lollipop", args: { overrides: { dibujo: "puntos" } } })).toBe("puntos");
    expect(formaDeDibujo(barras)).toBe("barras");
  });

  it("pasar a lista conserva la pregunta, el filtro, lo excluido y el máximo, y ordena de mayor a menor", () => {
    expect(conFormaDeDibujo(barras, "lista", metas)).toEqual({ graficador: "p_lollipop",
      args: { var: "a$p1", top_n: 5, excluir_opciones: ["99"], filtros: [{ var: "sexo" }], dibujo: "barras" } });
  });

  it("entre lista y líneas y círculos solo cambia el dibujo, también si estaba en los ajustes de estilo", () => {
    const g = { graficador: "p_lollipop", args: { var: "p1", resaltar: ["Agua"], top_n: 3, overrides: { dibujo: "puntos", color: "#123456" } } };
    expect(conFormaDeDibujo(g, "lista", metas)).toEqual({ graficador: "p_lollipop", args: { var: "p1", resaltar: ["Agua"], top_n: 3, dibujo: "barras", overrides: { color: "#123456" } } });
  });

  it("volver a barras lleva el orden y el máximo con su nombre", () => {
    const g = conFormaDeDibujo({ graficador: "p_lollipop", args: { var: "p1", orden: "declarado", top_n: 4 } }, "barras", metas);
    expect(g).toEqual({ graficador: "p_barras_categoricas", args: { var: "p1", orden_barras: "instrumento", max_categorias: 4 } });
  });

  it("la lista conserva en su panel todos los ajustes que el registro declara; el dibujo se elige en Forma de dibujo", () => {
    const args = DE_LA_LISTA.filter((a) => ["orden", "top_n", "residuales_gris", "rotulo_niveles", "excluir_opciones"].includes(a))
      .map((name) => ({ name, label: name, tipo_input: "string" }));
    expect(camposDeDatos(args as never, {}, "p_lollipop").map((c) => c.arg.name).sort()).toEqual(args.map((a) => a.name).sort());
    expect(readFileSync(new URL("../DatosGrafico.tsx", import.meta.url), "utf8")).toContain("<DibujoDeBarras");
  });
});
