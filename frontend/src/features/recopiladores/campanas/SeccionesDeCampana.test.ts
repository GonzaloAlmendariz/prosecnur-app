import { describe, expect, it } from "vitest";

import { conCierre } from "./SeccionesDeCampana";

describe("etapas cerradas en la barra de la campaña", () => {
  it("la etapa cerrada lleva el check y deja de contar pendientes; las demás no cambian", () => {
    const items = [
      { id: "preparacion", label: "Preparación", href: "#a", pendientes: 2 },
      { id: "salida", label: "Salida a campo", href: "#b", pendientes: 5 },
    ];
    const [preparacion, salida] = conCierre(items, ["preparacion"]);
    expect(preparacion).toMatchObject({ lista: true, pendientes: 0, nota: "Etapa cerrada" });
    expect(salida).toBe(items[1]);
  });
});
