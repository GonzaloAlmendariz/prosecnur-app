import { describe, expect, it } from "vitest";

import type { CampoDeCampana } from "../../../api/materialCampanas";
import { direccionDeApertura, etapaDeApertura } from "./direccionDeCampanas";

const CAMPO: CampoDeCampana = { actual: 40, total: 100, unidad: "llamadas", corte: "2026-12-20" };
const TEL = { id: "telefonica.principal", tipo: "telefonica" as const };

describe("la etapa donde abre una campaña", () => {
  it("recién creada abre en la primera pestaña de Preparación de su tipo", () => {
    expect(["aulas", "correo", "telefonica", "territorial"].map((tipo) => direccionDeApertura({ id: "x", tipo: tipo as "aulas" }).pestana))
      .toEqual(["fuente", "contactos", "casos", "manzanas"]);
  });

  it("con el campo empezado abre en Seguimiento, y en Cierre cuando Seguimiento se cerró", () => {
    expect(direccionDeApertura({ ...TEL, en_campo: CAMPO })).toEqual({ modo: "telefonica", campana: TEL.id, seccion: "seguimiento", pestana: "cortes" });
    expect(etapaDeApertura({ ...TEL, en_campo: CAMPO, secciones_cerradas: ["seguimiento"] })).toBe("cierre");
  });

  it("sin campo abre en la primera etapa abierta", () => {
    expect(etapaDeApertura({ ...TEL, secciones_cerradas: ["preparacion"] })).toBe("revision");
    expect(etapaDeApertura({ ...TEL, secciones_cerradas: ["preparacion", "revision", "salida", "seguimiento", "cierre"] })).toBe("cierre");
  });

  it("una supervisión de antes lleva solo su id", () => {
    expect(direccionDeApertura({ id: "supervision.l1", tipo: "supervision" })).toEqual({ campana: "supervision.l1" });
  });
});
