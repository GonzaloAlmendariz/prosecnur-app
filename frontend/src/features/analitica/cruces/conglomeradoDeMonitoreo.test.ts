import { describe, expect, it } from "vitest";
import { normalizarConglomerado } from "../../../api/analiticaConglomerado";
import { textoDelConglomerado } from "./ConglomeradoDeMonitoreo";

const oferta = { columna: "ump", llave: "_uuid", casos: 560, coinciden: 548, conglomerados: 70 };

describe("la manzana o el aula traída de Monitoreo", () => {
  it("antes de traerla dice qué pasa sin ella y cuántos casos coinciden", () => {
    const e = normalizarConglomerado({ ok: true, base: "default", falta: true, oferta, traida: false });
    expect(textoDelConglomerado(e)).toBe("La base no trae la manzana o el aula de cada entrevista. Sin ella salen más diferencias de las debidas. Monitoreo tiene la columna \"ump\". Coinciden 548 de 560 casos, en 70 manzanas o aulas.");
  });

  it("sin nada que traer, solo advierte; si la muestra no es por manzanas o la base ya la trae, no aparece", () => {
    expect(textoDelConglomerado(normalizarConglomerado({ falta: true, oferta: null }))).toBe("La base no trae la manzana o el aula de cada entrevista. Sin ella salen más diferencias de las debidas.");
    expect(textoDelConglomerado(normalizarConglomerado({ falta: false, oferta: {} }))).toBeNull();
    expect(normalizarConglomerado(null)).toEqual({ base: "", falta: false, traida: false, oferta: null });
  });

  it("ya traída, dice de dónde viene", () => {
    expect(textoDelConglomerado(normalizarConglomerado({ falta: false, traida: true, oferta }))).toContain("La columna \"ump\" viene de Monitoreo.");
  });
});
