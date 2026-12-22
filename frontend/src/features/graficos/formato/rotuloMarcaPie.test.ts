// Gonzalo, 2026-12-21: la marca decía "Logos y pie" en una lámina de Pulso y resaltaba la base. El logo de Pulso viene
// del diseño de la plantilla (no está entre las formas de la lámina) y el pie del motor nativo lleva la base dentro.
import { describe, expect, it } from "vitest";
import type { PreviewForma } from "../../../api/graficos";
import { rotuloMarcaPie } from "./CapaPiezaFormato";
import { formatoPulso, PLANTILLA_ACNUR } from "./modeloFormato";

const forma = (nombre: string, rol: PreviewForma["rol"], grupo: string | null = null): PreviewForma =>
  ({ nombre, rol, x: 0.35, y: 6.75, w: 1, h: 0.3, ptMin: null, ptMax: null, lineas: null, recortado: null, grupo, ptEstandar: null });

const PIE = [forma("prosecnur:pie", "pie"), forma("Base lamina", "base", "prosecnur:pie"), forma("Folio lamina", "pie", "prosecnur:pie")];

describe("rótulo de la marca del pie", () => {
  it("Pulso con su logo arriba y número de lámina: logos y pie", () => {
    const f = formatoPulso();
    expect(f.lamina.logoCasa).toBe("arriba-der");
    expect(rotuloMarcaPie(f, PIE)).toBe("Logos y pie");
  });

  it("sin logo en el formato, el pie es sólo el número de lámina", () => {
    const f = formatoPulso();
    const sinLogo = { ...f, lamina: { ...f.lamina, logoCasa: "ninguno" as const } };
    expect(rotuloMarcaPie(sinLogo, PIE)).toBe("Número de lámina");
    expect(rotuloMarcaPie(sinLogo, [forma("Titulo lamina", "titulo")])).toBeNull();
  });

  it("en ACNUR mandan las formas: sus logos van en la lámina", () => {
    const f = { ...formatoPulso(), plantilla: PLANTILLA_ACNUR };
    expect(rotuloMarcaPie(f, [forma("prosecnur:slide_1:footer", "pie"), forma("logo unhcr", "pie")])).toBe("Logos y pie");
  });
});
