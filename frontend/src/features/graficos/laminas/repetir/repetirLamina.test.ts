import { describe, expect, test } from "vitest";

import type { Slide } from "../../../../api/graficos";
import type { VarWithSource } from "../../useVariables";
import { candidatas, escalaDePremisa, insertarCopias, laminasPorPregunta, payloadConPregunta, premisaDeLamina, rotuloLaminas } from "./repetirLamina";

const v = (source: string, name: string, label: string, extra: Partial<VarWithSource> = {}): VarWithSource =>
  ({ source, name, label, tipo: "select_one", seccion: "Gestión", list_name: "acuerdo", ...extra } as VarWithSource);

const lamina: Slide = {
  id: "s1",
  tipo: "p_slide_1_grafico",
  payload: {
    titulo: "La Facultad informa a tiempo",
    grafico: { graficador: "p_barras_multiapiladas", args: { vars: ["doc$p1", "est$p1"], modo: "var", decimales: 1 } },
  },
} as Slide;

const variables = [
  v("doc", "p1", "La Facultad informa a tiempo"), v("est", "p1", "La Facultad informa a tiempo"),
  v("doc", "p2", "Los trámites son ágiles"), v("est", "p2", "Los trámites son ágiles"),
  v("doc", "p3", "Solo en docentes"),
  v("doc", "p4", "Otra escala", { list_name: "si_no" }), v("est", "p4", "Otra escala", { list_name: "si_no" }),
];

describe("repetir una lámina para otras preguntas", () => {
  test("la premisa es la pregunta que dibuja, con sus públicos", () => {
    expect(premisaDeLamina(lamina)).toEqual({ ok: true, premisa: { nombre: "p1", bases: ["doc", "est"] } });
  });

  test("una lámina de varias preguntas o sin gráfico no se repite, y dice por qué", () => {
    const varias = { ...lamina, payload: { grafico: { graficador: "x", args: { vars: ["doc$p1", "doc$p2"] } } } } as Slide;
    expect(premisaDeLamina(varias)).toMatchObject({ ok: false });
    expect(premisaDeLamina({ ...lamina, payload: {} } as Slide)).toMatchObject({ ok: false, motivo: "La lámina no tiene gráficos." });
  });

  test("candidatas: en todos los públicos y con la misma escala", () => {
    const premisa = { nombre: "p1", bases: ["doc", "est"] };
    expect(candidatas(premisa, variables).map((c) => c.nombre)).toEqual(["p2"]);
  });

  test("la copia cambia sólo la pregunta; el título que era la pregunta la sigue", () => {
    const premisa = { nombre: "p1", bases: ["doc", "est"] };
    const p = payloadConPregunta(lamina, premisa, { nombre: "p2", rotulo: "Los trámites son ágiles" }, "La Facultad informa a tiempo");
    expect(p.grafico).toEqual({ graficador: "p_barras_multiapiladas", args: { vars: ["doc$p2", "est$p2"], modo: "var", decimales: 1 } });
    expect(p.titulo).toBe("Los trámites son ágiles");
    expect((lamina.payload.grafico as { args: { vars: string[] } }).args.vars).toEqual(["doc$p1", "est$p1"]);
  });

  test("un título propio del analista se conserva", () => {
    const propia = { ...lamina, payload: { ...lamina.payload, titulo: "Comunicación" } } as Slide;
    const p = payloadConPregunta(propia, { nombre: "p1", bases: ["doc", "est"] }, { nombre: "p2", rotulo: "Los trámites son ágiles" }, "La Facultad informa a tiempo");
    expect(p.titulo).toBe("Comunicación");
  });

  test("las copias van justo después de la original", () => {
    const otra = { id: "s2", tipo: "p_slide_1_grafico", payload: {} } as Slide;
    const c1 = { id: "c1", tipo: "p_slide_1_grafico", payload: {} } as Slide;
    const c2 = { id: "c2", tipo: "p_slide_1_grafico", payload: {} } as Slide;
    expect(insertarCopias([lamina, otra], "s1", [c1, c2]).map((s) => s.id)).toEqual(["s1", "c1", "c2", "s2"]);
  });

  test("dice en qué láminas ya está cada pregunta, sin contar la que se repite", () => {
    const otra = { id: "s2", tipo: "p_slide_1_grafico", payload: { grafico: { graficador: "p_barras", args: { var: "doc$p2" } } } } as Slide;
    const m = laminasPorPregunta([lamina, otra], "s1");
    expect(m.get("p2")).toEqual([2]);
    expect(m.has("p1")).toBe(false);
    expect(rotuloLaminas([20])).toBe("En la lámina 20");
    expect(rotuloLaminas([20, 24, 31])).toBe("En las láminas 20, 24 y 31");
  });

  test("la escala se lee de las opciones de la pregunta", () => {
    const conOpciones = [v("doc", "p1", "x", { choices: [{ name: "1", label: "Nada" }, { name: "2", label: "Algo" }, { name: "3", label: "Mucho" }, { name: "9", label: "No sabe o no responde" }] })];
    expect(escalaDePremisa({ nombre: "p1", bases: ["doc"] }, conOpciones)).toBe('3 opciones, de "Nada" a "Mucho"');
    expect(escalaDePremisa({ nombre: "p1", bases: ["doc"] }, variables)).toBeNull();
  });
});
