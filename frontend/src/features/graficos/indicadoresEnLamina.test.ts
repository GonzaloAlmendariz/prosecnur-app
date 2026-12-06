import { describe, expect, it } from "vitest";
import { GRAFICADORES_SOLO_INDICADORES, indicadoresDeRanura } from "./indicadoresEnLamina";

describe("indicadoresEnLamina", () => {
  it("la cifra destacada admite indicadores en `var`, junto con preguntas, sin clasificación", () => {
    expect(indicadoresDeRanura("p_cifra", "var")).toEqual({
      admiteIndicadores: true, soloIndicadores: false, excluirTiposIndicador: ["clasificacion"],
    });
  });

  it("las barras de indicadores sólo citan indicadores en `vars` y no ofrecen el neto", () => {
    expect(indicadoresDeRanura("p_barras_indicadores", "vars")).toEqual({
      admiteIndicadores: true, soloIndicadores: true, excluirTiposIndicador: ["neto"],
    });
  });

  it("el cruce y los demás graficadores no admiten indicadores", () => {
    const no = { admiteIndicadores: false, soloIndicadores: false, excluirTiposIndicador: undefined };
    expect(indicadoresDeRanura("p_barras_indicadores", "cruce")).toEqual(no);
    expect(indicadoresDeRanura("p_cifra", "vars")).toEqual(no);
    expect(indicadoresDeRanura("p_barras_categoricas", "var")).toEqual(no);
    expect(indicadoresDeRanura(null, "var")).toEqual(no);
  });

  it("la lista de graficadores con `vars` sólo de indicadores sale del mapa", () => {
    expect(GRAFICADORES_SOLO_INDICADORES).toEqual(["p_barras_indicadores"]);
  });
});
