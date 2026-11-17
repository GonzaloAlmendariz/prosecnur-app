import { describe, expect, it } from "vitest";

import { resumenDeTarjeta } from "../campanas/modeloRegistro";
import type { CampanaMaterial } from "../../../api/materialCampanas";
import { criterioDeLote, nombreDeLote } from "./criterioDeLote";

describe("lote de supervisión en Material", () => {
  it("el criterio del motor se lee con operadores, no con enumeradores", () => {
    expect(criterioDeLote("10 % de 228 efectivas nuevas, por enumerador con mínimo 1"))
      .toBe("10 % de 228 efectivas nuevas, por operador con mínimo 1");
    expect(criterioDeLote("reparto entre enumeradores")).toBe("reparto entre operadores");
  });

  it("el id de la ronda se lee como nombre", () => {
    expect(nombreDeLote("ronda-1")).toBe("Ronda 1");
    expect(nombreDeLote("lote-a")).toBe("lote-a");
  });

  it("las tarjetas de telefónica y supervisión no muestran backup ni enumerador", () => {
    const base = { actor: "", created_at: null, archived: false, persisted: true };
    const tel: CampanaMaterial = { ...base, id: "telefonica.principal", tipo: "telefonica", name: "Barrido", ref: "principal",
      estado: { tipo: "telefonica", muestra: 1001, backup: 400, casos: 1401, llave: "Código", configurada: true } };
    const sup: CampanaMaterial = { ...base, id: "supervision.ronda-1", tipo: "supervision", name: "Supervisión", ref: "ronda-1",
      estado: { tipo: "supervision", lote_id: "ronda-1", casos: 23, sin_lote: false, criterio: "10 % de 228 efectivas nuevas, por enumerador con mínimo 1" } };
    expect(resumenDeTarjeta(tel).cifras.map((c) => c.rotulo)).toEqual(["muestra", "respaldo"]);
    expect(resumenDeTarjeta(sup).hechos).toEqual(["Ronda 1, 10 % de 228 efectivas nuevas, por operador con mínimo 1"]);
  });
});
