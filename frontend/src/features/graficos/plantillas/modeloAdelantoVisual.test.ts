import { describe, expect, it } from "vitest";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { plantillaPorId } from "./catalogoPlantillas";
import { aparienciaDePlantilla, textosDelAdelanto } from "./modeloAdelantoVisual";
import { avisoDeReemplazoHecho, reemplazoEsElUltimoPaso } from "./deshacerReemplazo";
import { detalleDePlantilla } from "./MenuPlantillas";

const acnur = plantillaPorId("acnur")!;
const pulso = plantillaPorId("pulso")!;
const blanco = plantillaPorId("blanco")!;

const perfilAcnur: PptStyleProfileMeta = {
  name: "acnur_kobo_cruncher_plus",
  titulo_humano: "ACNUR",
  descripcion: "",
  icono_ui: "",
  preview_colors: ["#0072BC", "#18375F", "no-es-color", "#00B398"],
  presets: { base: { color_titulo_portada: "#FFFFFF", color_subtitulo_portada: "#FAEB00", color_titulo_slide: "#1A1A1A", color_titulo_seccion: "#0072BC" } },
};

describe("apariencia de la plantilla en su adelanto", () => {
  it("ACNUR toma los colores del perfil cuando llega: portada, títulos, barras y paleta sin valores que no son color", () => {
    const a = aparienciaDePlantilla(acnur, perfilAcnur);
    expect(a.portada).toBe("acnur");
    expect(a.portadaMayusculas).toBe(true);
    expect(a.tituloPortada).toBe("#FFFFFF");
    expect(a.acentoPortada).toBe("#FAEB00");
    expect(a.tituloLamina).toBe("#1A1A1A");
    expect(a.barras).toBe("#0072BC");
    expect(a.paleta).toEqual(["#0072BC", "#18375F", "#00B398"]);
  });

  it("sin perfil todavía, ACNUR usa los colores del motor y no los de Pulso", () => {
    const a = aparienciaDePlantilla(acnur, null);
    expect(a.portada).toBe("acnur");
    expect(a.barras).toBe("var(--plantilla-marca-acnur)");
  });

  it("Pulso lleva portada con logos, título de lámina coral y barras marino; en blanco, portada sin estilo de informe", () => {
    expect(aparienciaDePlantilla(pulso, null)).toMatchObject({ portada: "pulso", tituloLamina: "var(--plantilla-marca-coral)", barras: "var(--pulso-brand-navy)" });
    expect(aparienciaDePlantilla(blanco, perfilAcnur).portada).toBe("blanco");
  });
});

describe("textos del adelanto", () => {
  it("título del estudio, hasta cuatro secciones con preguntas dentro y la primera pregunta que entra", () => {
    const secciones = [
      { titulo: "Fuera", preguntas: [{ etiqueta: "p0", dentro: false }] },
      { titulo: "Hogar", preguntas: [{ etiqueta: "p1", dentro: false }, { etiqueta: "Tamaño del hogar", dentro: true }] },
      ...["A", "B", "C", "D"].map((t) => ({ titulo: t, preguntas: [{ etiqueta: t, dentro: true }] })),
    ];
    const t = textosDelAdelanto("  RMS 2026 ", secciones);
    expect(t).toEqual({ titulo: "RMS 2026", secciones: ["Hogar", "A", "B", "C"], pregunta: "Tamaño del hogar" });
  });

  it("no pone códigos en la miniatura: ni referencias de pregunta ni la sección de relleno", () => {
    const t = textosDelAdelanto("Arte", [
      { titulo: "Sin sección", preguntas: [{ etiqueta: "docentes$p10_1", dentro: true }, { etiqueta: "p11_2", dentro: true }, { etiqueta: "Edad", dentro: true }] },
    ]);
    expect(t).toEqual({ titulo: "Arte", secciones: [], pregunta: "Edad" });
  });

  it("sin nombre ni cuestionario leído: Informe, sin secciones ni pregunta", () => {
    expect(textosDelAdelanto("", [])).toEqual({ titulo: "Informe", secciones: [], pregunta: null });
  });
});

describe("deshacer el reemplazo", () => {
  const antes = { slides: [1, 2] };
  const aplicado = { slides: [3] };
  it("sólo cuando el reemplazo sigue siendo el último paso del historial", () => {
    expect(reemplazoEsElUltimoPaso({ plan: aplicado, past: [{ plan: antes }] }, antes, aplicado)).toBe(true);
    expect(reemplazoEsElUltimoPaso({ plan: { slides: [] }, past: [{ plan: antes }, { plan: aplicado }] }, antes, aplicado)).toBe(false);
    expect(reemplazoEsElUltimoPaso({ plan: aplicado, past: [] }, antes, aplicado)).toBe(false);
  });

  it("el aviso concuerda con el número", () => {
    expect(avisoDeReemplazoHecho(1, 38, "ACNUR general").detalle).toBe("1 lámina antes, 38 láminas con ACNUR general.");
    expect(avisoDeReemplazoHecho(1200, 1, "Informe Pulso").detalle).toBe("1,200 láminas antes, 1 lámina con Informe Pulso.");
  });
});

describe("detalle del menú", () => {
  it("dice el estilo, los mapas o el motivo cuando la plantilla no se puede usar", () => {
    expect(detalleDePlantilla(acnur, true, "")).toBe("Estilo ACNUR");
    expect(detalleDePlantilla(plantillaPorId("acnur-territorial")!, true, "")).toBe("Estilo ACNUR, con mapas");
    expect(detalleDePlantilla(plantillaPorId("acnur-territorial")!, false, "Pide Hojas de ruta")).toBe("Pide Hojas de ruta");
    expect(detalleDePlantilla(pulso, true, "")).toBe("Estilo Pulso");
    expect(detalleDePlantilla(blanco, true, "")).toBe("Portada e índice");
  });
});
