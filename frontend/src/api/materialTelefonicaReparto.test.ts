import { describe, expect, it } from "vitest";

import { cargaValida, normalizarConfigDelReparto, normalizarReparto } from "./materialTelefonicaReparto";

// La asignación por cuota tal como la serializa R: escalares en vectores de largo uno, listas con nombre
// vacías como `{}` o `[]`.
describe("materialTelefonicaReparto, normalización", () => {
  it("lee la asignación y el reparto con vectores de largo uno", () => {
    const c = normalizarConfigDelReparto({
      campaign_id: ["telefonica.principal"],
      revision: [4],
      estratos: ["Región", "Sexo"],
      responsables: ["Ana Flores", "Luis Paz"],
      asignacion: {
        variable_cuota: ["Región"],
        semilla: [20261201],
        operadores_por_cuota: { Lima: ["Ana Flores", "Luis Paz"], Norte: "Luis Paz" },
        carga: { "Ana Flores": [1], "Luis Paz": [0.5] },
      },
      reparto: {
        disponible: [true],
        causa: [""],
        cuotas: [{ valor: ["Lima"], casos: [576] }, { valor: ["Norte"], casos: [150] }],
        por_operador: [
          { operador: ["Ana Flores"], carga: [1], casos: { Lima: [384] }, total: [384] },
          { operador: ["Luis Paz"], carga: [0.5], casos: { Lima: [192], Norte: [150] }, total: [342] },
        ],
        sin_operadores: [],
        cuotas_sin_casos: [],
        sin_asignar: [0],
      },
    });
    expect(c.revision).toBe(4);
    expect(c.asignacion).toEqual({
      variable_cuota: "Región",
      semilla: 20261201,
      operadores_por_cuota: { Lima: ["Ana Flores", "Luis Paz"], Norte: ["Luis Paz"] },
      carga: { "Ana Flores": 1, "Luis Paz": 0.5 },
    });
    expect(c.reparto.cuotas).toEqual([{ valor: "Lima", casos: 576 }, { valor: "Norte", casos: 150 }]);
    expect(c.reparto.por_operador[1]).toEqual({ operador: "Luis Paz", carga: 0.5, casos: { Lima: 192, Norte: 150 }, total: 342 });
  });

  it("una lista con nombre vacía llega como [] o {} y se lee vacía", () => {
    const c = normalizarConfigDelReparto({ asignacion: { variable_cuota: "", semilla: 7, operadores_por_cuota: [], carga: {} } });
    expect(c.asignacion.operadores_por_cuota).toEqual({});
    expect(c.asignacion.carga).toEqual({});
  });

  it("sin reparto disponible conserva la causa del backend y no trae cifras", () => {
    const r = normalizarReparto({ disponible: [false], causa: ["La campaña no tiene una selección de Cálculo de muestra."], cuotas: [{ valor: "Lima", casos: 3 }] });
    expect(r).toMatchObject({ disponible: false, causa: "La campaña no tiene una selección de Cálculo de muestra.", cuotas: [], por_operador: [] });
  });

  it("una carga fuera de 0.1 a 2.0 o sin forma vuelve a 1.0", () => {
    expect(cargaValida(0.3)).toBe(0.3);
    expect(cargaValida([2])).toBe(2);
    expect(cargaValida(2.5)).toBe(1);
    expect(cargaValida(0.15)).toBe(1);
    expect(cargaValida(null)).toBe(1);
  });
});
