import { describe, expect, it } from "vitest";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { comprobacionesTelefonicas } from "./modeloComprobaciones";

function config(parcial: Partial<ConfigTelefonica>): ConfigTelefonica {
  return {
    muestra: 1001, backup: 400, responsables: ["Ana", "Luis"], fecha_campo: "2026-12-12", enlace_encuesta: "https://x",
    status: [{ codigo: "1", status: "Contesta", clase: "efectiva", definicion: "Atiende la llamada" }],
    barrido: { construido: true, url: null, pestana: null, actualizado_en: null, conectado_en_monitoreo: false, monitoreo_lo_toma: null, del_cliente: false, de_monitoreo: null },
    ...parcial,
  } as ConfigTelefonica;
}

describe("Revisión de la campaña telefónica (ADR 0161)", () => {
  it("con todo en orden, cada punto dice lo que hay", () => {
    const filas = comprobacionesTelefonicas(config({}));
    expect(filas.every((f) => f.ok)).toBe(true);
    expect(filas.find((f) => f.id === "casos")?.detalle).toBe("1,001 casos de muestra y 400 de respaldo");
    expect(filas.find((f) => f.id === "operadores")?.detalle).toBe("2 operadores");
  });

  it("cada falta dice su causa y lleva a la pestaña de Preparación que la resuelve", () => {
    const filas = comprobacionesTelefonicas(config({
      muestra: 0, backup: 0, responsables: [], fecha_campo: "", enlace_encuesta: " ",
      status: [{ codigo: "1", status: "Contesta", clase: "efectiva", definicion: "" }],
      barrido: { construido: false, url: null, pestana: null, actualizado_en: null, conectado_en_monitoreo: false, monitoreo_lo_toma: null, del_cliente: false, de_monitoreo: null },
    }));
    expect(filas.filter((f) => !f.ok).map((f) => [f.id, f.pestana])).toEqual([
      ["casos", "casos"], ["operadores", "operadores"], ["status", "estados"], ["informacion", "plantilla"], ["libro", "plantilla"],
    ]);
    expect(filas.find((f) => f.id === "informacion")?.detalle).toBe("Falta la fecha de campo y el enlace de la encuesta");
    expect(filas.every((f) => f.seccion === "preparacion")).toBe(true);
  });

  it("un catálogo de estados vacío no pasa por bueno", () => {
    expect(comprobacionesTelefonicas(config({ status: [] })).find((f) => f.id === "status")?.ok).toBe(false);
  });
});
