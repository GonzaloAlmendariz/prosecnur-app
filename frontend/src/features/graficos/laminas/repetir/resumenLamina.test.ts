import { describe, expect, test } from "vitest";

import type { GraficadorMetadata, Slide, SlideMetadata } from "../../../../api/graficos";
import { ajustesDeLamina, textosDeLamina } from "./resumenLamina";

const graficadores = {
  p_barras: {
    name: "p_barras",
    args: [
      { name: "decimales", label: "Decimales", default: 0 },
      { name: "orden", label: "Orden", default: "cuestionario", choices: [{ value: "desc", label: "De mayor a menor" }] },
      { name: "top2box", label: "Top Two Box", default: false },
      { name: "leyenda", label: "Leyenda", default: true },
    ],
  },
} as unknown as Record<string, GraficadorMetadata>;

const meta = { args: [{ name: "antetitulo", label: "Antetítulo" }, { name: "narrativa", label: "Narrativa" }] } as unknown as SlideMetadata;

const lamina = {
  id: "s1",
  tipo: "p_slide_1_grafico",
  payload: {
    titulo: "Pregunta",
    antetitulo: "Satisfacción",
    narrativa: "",
    clave_interna: "x",
    grafico: { graficador: "p_barras", args: { var: "p1", decimales: 1, orden: "desc", top2box: true, leyenda: true } },
  },
} as unknown as Slide;

describe("lo que hereda una copia", () => {
  test("solo los ajustes que difieren del valor de fábrica, con sus nombres", () => {
    expect(ajustesDeLamina(lamina, graficadores)).toEqual(["Decimales: 1", "Orden: De mayor a menor", "Top Two Box"]);
  });

  test("los textos llenos que declara el registro, sin el título", () => {
    expect(textosDeLamina(lamina, meta)).toEqual(["Antetítulo"]);
  });
});
