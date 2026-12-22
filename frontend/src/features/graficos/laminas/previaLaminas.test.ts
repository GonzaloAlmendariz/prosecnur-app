import { describe, expect, test } from "vitest";
import type { Slide } from "../../../api/graficos";
import {
  alternarPreviaLamina, alternarPreviaTodas, conTextos, laminaParaDibujo, llevaParrafo, PREVIA_APAGADA, previaActiva,
  previaAlCambiarDeLamina, soloCambianTextos, textosAlDia, textosDe,
} from "./previaLaminas";
import { useLaminasUi } from "./laminasStore";

const lamina = (payload: Record<string, unknown>, id = "a"): Slide => ({ id, tipo: "p_slide_1_grafico_narrativo", payload } as Slide);
const grafico = { graficador: "p_barras", args: { var: "p1" } };

describe("cuándo se ve el dibujo del motor", () => {
  test("de fábrica, maquetas", () => {
    expect(previaActiva(PREVIA_APAGADA, "a")).toBe(false);
  });

  test('"Previsualizar" enciende sólo la lámina abierta', () => {
    const p = alternarPreviaLamina(PREVIA_APAGADA, "a");
    expect(previaActiva(p, "a")).toBe(true);
    expect(previaActiva(p, "b")).toBe(false);
  });

  test("al pasar a otra lámina se apaga y al volver sigue apagada", () => {
    const p = previaAlCambiarDeLamina(alternarPreviaLamina(PREVIA_APAGADA, "a"), "b");
    expect(previaActiva(p, "b")).toBe(false);
    expect(previaActiva(previaAlCambiarDeLamina(p, "a"), "a")).toBe(false);
  });

  test('"Todas" sigue encendido al recorrer el informe', () => {
    const p = previaAlCambiarDeLamina(alternarPreviaTodas(PREVIA_APAGADA, "a"), "b");
    expect(previaActiva(p, "b")).toBe(true);
    expect(previaActiva(p, "c")).toBe(true);
  });

  test('apagar "Previsualizar" con "Todas" encendido vuelve a las maquetas', () => {
    const p = alternarPreviaLamina(alternarPreviaTodas(PREVIA_APAGADA, "a"), "a");
    expect(p).toEqual(PREVIA_APAGADA);
    expect(alternarPreviaTodas(alternarPreviaTodas(PREVIA_APAGADA, "a"), "a")).toEqual(PREVIA_APAGADA);
  });
});

describe("textos congelados", () => {
  test("cambiar sólo el texto no redibuja; cambiar el gráfico sí", () => {
    const antes = lamina({ texto: "Uno", grafico });
    expect(soloCambianTextos(antes, lamina({ texto: "Uno y dos", grafico }))).toBe(true);
    expect(soloCambianTextos(antes, lamina({ texto: "", grafico }))).toBe(true);
    expect(soloCambianTextos(antes, lamina({ texto: "Uno", grafico: { ...grafico, args: { var: "p2" } } }))).toBe(false);
    expect(soloCambianTextos(antes, lamina({ texto: "Otro", grafico: { ...grafico, args: { var: "p2" } } }))).toBe(false);
    expect(soloCambianTextos(antes, lamina({ texto: "Uno y dos", grafico }, "b"))).toBe(false);
  });

  test("el antetítulo de la lámina también es texto", () => {
    expect(soloCambianTextos(lamina({ grafico }), lamina({ grafico, meta: { antetitulo: "Docentes" } }))).toBe(true);
  });

  test("al motor va la lámina con los textos de antes y el gráfico de ahora", () => {
    const antes = lamina({ titulo: "Medios", texto: "Uno", grafico, meta: { antetitulo: "A" } });
    const ahora = lamina({ titulo: "Medios preferidos", grafico: { ...grafico, args: { var: "p2" } } });
    const dibujo = laminaParaDibujo(ahora, { a: textosDe(antes) });
    expect(dibujo.payload).toEqual({ titulo: "Medios", texto: "Uno", grafico: { ...grafico, args: { var: "p2" } }, meta: { antetitulo: "A" } });
    expect(laminaParaDibujo(ahora, {})).toBe(ahora);
  });

  test("un texto vacío en el dibujo no deja la clave escrita", () => {
    expect(conTextos(lamina({ texto: "x", grafico }), textosDe(lamina({ grafico }))).payload).toEqual({ grafico });
  });

  test("deshacer hasta el texto del dibujo no deja nada que confirmar", () => {
    const t = textosDe(lamina({ texto: "Uno", grafico }));
    expect(textosAlDia(lamina({ texto: "Uno", grafico }), t)).toBe(true);
    expect(textosAlDia(lamina({ texto: "Dos", grafico }), t)).toBe(false);
    expect(textosAlDia(lamina({ texto: "Dos", grafico }), undefined)).toBe(true);
  });

  test("las láminas con párrafo sugieren previsualizar", () => {
    expect(llevaParrafo([{ name: "texto" }, { name: "titulo" }])).toBe(true);
    expect(llevaParrafo([{ name: "titulo" }])).toBe(false);
  });
});

describe("store de Láminas", () => {
  test("apagar la vista previa o cambiar de lámina suelta los textos sin confirmar", () => {
    const s = useLaminasUi.getState();
    s.alternarPreviaLamina("a");
    s.congelarTextos("a", textosDe(lamina({ texto: "Uno" })));
    expect(useLaminasUi.getState().textosCongelados.a).toBeDefined();
    s.alCambiarDeLamina("b");
    expect(useLaminasUi.getState().textosCongelados).toEqual({});
    expect(useLaminasUi.getState().previa).toEqual(PREVIA_APAGADA);

    s.alternarPreviaTodas("b");
    s.congelarTextos("b", textosDe(lamina({ texto: "Uno" }, "b")));
    s.alternarPreviaTodas("b");
    expect(useLaminasUi.getState().textosCongelados).toEqual({});
  });

  test("congelar guarda los primeros textos y confirmar los suelta", () => {
    const s = useLaminasUi.getState();
    s.alternarPreviaLamina("c");
    s.congelarTextos("c", textosDe(lamina({ texto: "Uno" }, "c")));
    s.congelarTextos("c", textosDe(lamina({ texto: "Uno y" }, "c")));
    expect(useLaminasUi.getState().textosCongelados.c?.campos.texto).toBe("Uno");
    s.confirmarTextos("c");
    expect(useLaminasUi.getState().textosCongelados.c).toBeUndefined();
  });
});
