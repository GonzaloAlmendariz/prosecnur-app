// Checklist gráficos ACNUR lámina a lámina, ítems 5 y 6: el estilo aplicado al informe se reconoce igual por los dos
// caminos (Plantillas o Identidad) y sus dibujos toman los colores de ACNUR, no el coral de Pulso.
import { describe, expect, it } from "vitest";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { estiloVigente, varsComposicion } from "./estiloVigente";

const ACNUR: PptStyleProfileMeta = {
  name: "acnur_kobo_cruncher_plus", titulo_humano: "ACNUR institucional", descripcion: "", icono_ui: "",
  preview_colors: ["#0072BC", "#18375F"], presets: { base: { color_titulo_slide: "#1A1A1A" } },
  scope_rules: { global: { profile_id: "acnur_kobo_cruncher_plus", template_id: "acnur_16_9" } },
};

describe("estilo vigente del informe", () => {
  it("sin estilo aplicado no hay estilo ni variables: quedan los colores de siempre", () => {
    expect(estiloVigente({}, [ACNUR])).toBeNull();
    expect(varsComposicion(null)).toBeUndefined();
  });

  it("ACNUR aplicado desde Identidad o desde la plantilla: nombre del perfil, portada ACNUR y título sin coral", () => {
    for (const reglas of [{ global: { profile_id: "acnur_kobo_cruncher_plus" } }, { global: { template_id: "acnur_16_9" } }]) {
      const e = estiloVigente(reglas, [ACNUR]);
      expect(e).toMatchObject({ id: "acnur_kobo_cruncher_plus", esAcnur: true, nombre: "ACNUR institucional" });
      expect(e?.apariencia.portada).toBe("acnur");
      expect(e?.apariencia.tituloLamina).toBe("#1A1A1A");
      expect(varsComposicion(e)).toEqual({ "--composicion-titulo-estilo": "#1A1A1A", "--composicion-acento-estilo": "#0072BC" });
    }
  });

  it("mientras no llega el perfil, ACNUR se reconoce por su id con los colores del motor", () => {
    const e = estiloVigente({ global: { profile_id: "acnur_kobo_cruncher_plus" } }, []);
    expect(e).toMatchObject({ esAcnur: true, nombre: "ACNUR" });
    expect(e?.apariencia.tituloLamina).toBe("var(--plantilla-marca-acnur-texto)");
  });

  it("un estilo guardado a partir del de ACNUR conserva su portada; uno propio sin plantilla ACNUR, no", () => {
    const copia = { ...ACNUR, name: "lv-1", titulo_humano: "ACNUR Perú", scope_rules: { global: { profile_id: "lv-1", template_id: "acnur_16_9" } } };
    const propio = { ...ACNUR, name: "lv-2", titulo_humano: "Cliente", scope_rules: { global: { profile_id: "lv-2" } } };
    expect(estiloVigente({ global: { profile_id: "lv-1" } }, [copia])).toMatchObject({ esAcnur: true, nombre: "ACNUR Perú" });
    expect(estiloVigente({ global: { profile_id: "lv-2" } }, [propio])).toMatchObject({ esAcnur: false, nombre: "Cliente" });
  });
});
