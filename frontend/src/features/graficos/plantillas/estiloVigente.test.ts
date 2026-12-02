// Checklist gráficos ACNUR lámina a lámina, ítems 5 y 6, sobre el modelo único del formato: las composiciones de "Tipo
// de lámina" toman los colores del formato vigente y, con Pulso, quedan las de la casa.
import { describe, expect, it } from "vitest";
import { formatoPulso, formatoVigente } from "../formato/modeloFormato";
import { varsComposicion } from "./estiloVigente";

describe("variables de las composiciones", () => {
  it("con Pulso no se tocan", () => {
    expect(varsComposicion(formatoPulso())).toBeUndefined();
    expect(varsComposicion(null)).toBeUndefined();
  });

  it("con ACNUR toman el título negro y el azul, no el coral de Pulso", () => {
    const f = formatoVigente({ scopeRules: { global: { profile_id: "acnur_kobo_cruncher_plus" } }, presets: {}, paletas: {} }, [], []);
    expect(varsComposicion(f)).toEqual({ "--composicion-titulo-estilo": "#1a1a1a", "--composicion-acento-estilo": "#0072bc" });
  });
});
