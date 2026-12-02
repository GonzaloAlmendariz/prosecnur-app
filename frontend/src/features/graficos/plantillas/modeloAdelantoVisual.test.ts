import { describe, expect, it } from "vitest";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { plantillaPorId } from "./catalogoPlantillas";
import { formatoDePlantilla, textosDelAdelanto } from "./modeloAdelantoVisual";
import { formatoPulso } from "../formato/modeloFormato";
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

describe("formato de la plantilla en su detalle", () => {
  const vigente = { ...formatoPulso(), id: "lv-1", nombre: "Cliente", origen: "propio" as const };

  it("ACNUR toma el perfil cuando llega: portada, títulos y barras del perfil, sobre el maestro de ACNUR", () => {
    const f = formatoDePlantilla(acnur, perfilAcnur, vigente);
    expect(f).toMatchObject({ nombre: "ACNUR", plantilla: "acnur_16_9" });
    expect(f.portada).toMatchObject({ fondo: "#0072bc", titulo: "#ffffff", acento: "#faeb00", mayus: true });
    expect(f.lamina.titulo.color).toBe("#1a1a1a");
    expect(f.graf.principal).toBe("#0072bc");
  });

  it("sin perfil todavía, ACNUR sale del maestro de ACNUR y no del de Pulso", () => {
    const f = formatoDePlantilla(acnur, null, vigente);
    expect(f).toMatchObject({ nombre: "ACNUR", plantilla: "acnur_16_9" });
    expect(f.portada.fondo).toBe("#0072bc");
  });

  it("Pulso sale con el formato de Pulso y En blanco conserva el vigente", () => {
    expect(formatoDePlantilla(pulso, null, vigente)).toMatchObject({ id: "pulso", nombre: "Pulso", plantilla: "generic_16_9" });
    expect(formatoDePlantilla(blanco, perfilAcnur, vigente)).toBe(vigente);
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
  it("dice el formato, los mapas o el motivo cuando la plantilla no se puede usar", () => {
    expect(detalleDePlantilla(acnur, true, "")).toBe("Formato ACNUR");
    expect(detalleDePlantilla(plantillaPorId("acnur-territorial")!, true, "")).toBe("Formato ACNUR, con mapas");
    expect(detalleDePlantilla(plantillaPorId("acnur-territorial")!, false, "Pide Hojas de ruta")).toBe("Pide Hojas de ruta");
    expect(detalleDePlantilla(pulso, true, "")).toBe("Formato Pulso");
    expect(detalleDePlantilla(blanco, true, "")).toBe("Portada e índice");
  });
});
