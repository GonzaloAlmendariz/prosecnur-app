import { describe, expect, it } from "vitest";
import type { CrucesPreviewTabla } from "../../../api/analitica";
import { tablasPorServicio } from "./VistaPreviaDeCruces";

const t = (variable: string, servicio: string | null) =>
  ({ variable, servicio: servicio ? { codigo: servicio, etiqueta: servicio.toUpperCase() } : null }) as unknown as CrucesPreviewTabla;

describe("Cruces de una pregunta de un grupo que se repite (ADR 0157)", () => {
  it("se ven todas sus tablas por servicio, en el orden en que llegan", () => {
    const aparte = [t("srv", "acnur"), t("srv", "snm"), t("otra", "acnur")];
    expect(tablasPorServicio(undefined, aparte, aparte[0]).map((x) => x.servicio?.codigo)).toEqual(["acnur", "snm"]);
  });

  it("una pregunta de la encuesta sigue con su única tabla", () => {
    const hoja = [t("sexo", null), t("edad", null)];
    expect(tablasPorServicio(hoja, undefined, hoja[0])).toEqual([hoja[0]]);
    expect(tablasPorServicio(hoja, undefined, null)).toEqual([]);
  });
});
