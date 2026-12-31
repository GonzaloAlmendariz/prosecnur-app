import { describe, expect, it } from "vitest";
import type { ExplorarUnivariadoResult } from "../../../../../api/validacion";
import { filasDeMedidas, resumenDeDiferencias } from "../diferenciasModelo";

const uni = (patch: Record<string, unknown>) =>
  ({ ok: true, base_nombre: "default", var: "x", label: "X", kpis: [], n_tras_filtro: 420, n_total: 420, filtros_aplicados: 0, ...patch }) as unknown as ExplorarUnivariadoResult;

const num = (media: number, max: number, n_atipicos = 2) =>
  uni({ tipo: "num", dist: { tipo: "num", base_n: 420, num: { media, mediana: 41, min: 18, max, n_atipicos, bins: [], valores: [] } } });

describe("medidas de la base recibida y la limpia", () => {
  it("marca solo las medidas que cambian", () => {
    const filas = filasDeMedidas(num(42.8, 400), num(41.9, 80, 1));
    expect(filas.filter((f) => f.cambia).map((f) => [f.medida, f.recibida, f.limpia])).toEqual([
      ["Media", "42.8", "41.9"],
      ["Máximo", "400", "80"],
      ["Atípicos", "2", "1"],
    ]);
    expect(filas.find((f) => f.medida === "Mínimo")?.cambia).toBe(false);
  });

  it("en una pregunta de opciones compara cada opción, también la que desaparece", () => {
    const so = (filas: unknown[]) => uni({ tipo: "so", dist: { tipo: "so", base_n: 420, filas } });
    const filas = filasDeMedidas(
      so([{ codigo: "1", etiqueta: "Mujer", n: 218, pct: 51.9 }, { codigo: "4", etiqueta: "4", n: 2, pct: 0.5 }]),
      so([{ codigo: "1", etiqueta: "Mujer", n: 218, pct: 52.2 }]),
    );
    expect(filas.find((f) => f.medida === "4")).toMatchObject({ recibida: "2 (0.5 %)", limpia: "0 (0.0 %)", cambia: true });
  });

  it("dice los valores y los casos excluidos con su número", () => {
    expect(resumenDeDiferencias({ n_cambios: 1, n_excluidos: 0 })).toBe("1 valor cambiado en esta pregunta.");
    expect(resumenDeDiferencias({ n_cambios: 0, n_excluidos: 3 })).toBe("Sin valores cambiados en esta pregunta. 3 casos excluidos de la base limpia.");
  });
});
