// Revamp del formato: elegir otro formato es UN paso del historial; deshacer una vez vuelve al formato anterior.
import { beforeEach, describe, expect, it } from "vitest";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { usePlanStore } from "../store";
import { elegir } from "./ListaDeFormatos";
import { aparienciaDePerfil, formatoPulso } from "./modeloFormato";
import type { OpcionFormato } from "./useFormatos";

const ACNUR: PptStyleProfileMeta = {
  name: "acnur_kobo_cruncher_plus", titulo_humano: "ACNUR institucional", descripcion: "", icono_ui: "", preview_colors: [],
  presets: { base: { color_titulo_slide: "#1A1A1A" } },
  paletas: { yesno: { "Sí": "#0072BC", No: "#CBCBCB" } },
  scope_rules: { global: { profile_id: "acnur_kobo_cruncher_plus", template_id: "acnur_16_9" } },
};
const OPCIONES: OpcionFormato[] = [
  { id: "pulso", apariencia: formatoPulso(), perfil: null },
  { id: "acnur_kobo_cruncher_plus", apariencia: aparienciaDePerfil(ACNUR, "app"), perfil: ACNUR },
];
const perfil = () => (usePlanStore.getState().scopeRules.global as { profile_id?: string } | undefined)?.profile_id;

beforeEach(() => {
  usePlanStore.setState({ presets: {}, paletas: {}, overridesReusables: [], scopeRules: {}, past: [], future: [] });
});

describe("elegir un formato", () => {
  it("de Pulso a ACNUR y de vuelta: cada cambio es un paso y deshacer una vez vuelve al anterior", () => {
    elegir(OPCIONES[1], OPCIONES);
    expect(perfil()).toBe("acnur_kobo_cruncher_plus");
    expect(usePlanStore.getState().past).toHaveLength(1);

    elegir(OPCIONES[0], OPCIONES);
    expect(perfil()).toBeUndefined();
    expect(usePlanStore.getState().paletas.yesno).toBeUndefined();
    expect(usePlanStore.getState().past).toHaveLength(2);

    usePlanStore.getState().undo();
    expect(perfil()).toBe("acnur_kobo_cruncher_plus");
    usePlanStore.getState().undo();
    expect(perfil()).toBeUndefined();
  });

  it("elegir el vigente no suma un paso", () => {
    elegir(OPCIONES[0], OPCIONES);
    expect(usePlanStore.getState().past).toHaveLength(0);
  });
});
