/**
 * `territorio.cuentas` trae los casos del mapa (motor del 2026-11-25): `casos_total`, `casos_en_mapa`, `casos_fuera` y
 * `casos_fuera_por_motivo`. El normalizador los lee tal como llegan; un estado desconocido se lee como suprimido y un
 * motor anterior (campos ausentes) deja las cuentas como estaban.
 */
import { describe, expect, it } from "vitest";
import { normalizarResultado } from "./normalizar";

const cuentas = { opciones: 6, opciones_en_mapa: 6, opciones_fuera: 0, areas_territorio: 6, areas_dibujadas: 6, areas_con_casos: 6, areas_con_cifra: 6, areas_base_pequena: 0, areas_excluidas: 0, umbral_base_pequena: 30 };
const resultado = (extra: Record<string, unknown>) =>
  normalizarResultado({
    corte: [], ponderado: false, avisos: [], medida: "conteo", variables: [], cruce: "DIST", escala: "conteo", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 1262, celdas: [],
    territorio: { variable: "DIST", nivel: "distrito", cifra: { tipo: "cobertura" }, areas: [], sin_area: [], umbral: 30, cuentas: { ...cuentas, ...extra } },
  })?.territorio?.cuentas; // prettier-ignore

describe("los casos del mapa en las cuentas del territorio", () => {
  it("lee el ejemplo real del motor tal como llega", () => {
    const c = resultado({
      casos_total: 1283, casos_en_mapa: 1262, casos_fuera: 21,
      casos_fuera_por_motivo: [{ motivo: "sin_respuesta", casos: 21, estado: "publicable" }, { motivo: "sin_ubigeo", casos: 0, estado: "publicable" }, { motivo: "sin_poligono", casos: 0, estado: "publicable" }],
    }); // prettier-ignore
    expect(c).toMatchObject({ casos_total: 1283, casos_en_mapa: 1262, casos_fuera: 21 });
    expect(c?.casos_fuera_por_motivo).toEqual([
      { motivo: "sin_respuesta", casos: 21, estado: "publicable" },
      { motivo: "sin_ubigeo", casos: 0, estado: "publicable" },
      { motivo: "sin_poligono", casos: 0, estado: "publicable" },
    ]);
  });
  it("en protección estricta un número puede venir nulo y una causa, suprimida: sin número", () => {
    const c = resultado({ casos_total: 1283, casos_en_mapa: null, casos_fuera: null, casos_fuera_por_motivo: [{ motivo: "sin_respuesta", casos: null, estado: "suprimida" }, { motivo: "sin_ubigeo", casos: 3, estado: "suprimida" }] });
    expect(c?.casos_en_mapa).toBeNull();
    expect(c?.casos_fuera).toBeNull();
    // Una causa suprimida no conserva su número aunque llegue.
    expect(c?.casos_fuera_por_motivo).toEqual([
      { motivo: "sin_respuesta", casos: null, estado: "suprimida" },
      { motivo: "sin_ubigeo", casos: null, estado: "suprimida" },
    ]);
  });
  it("un estado desconocido se lee como suprimido, y una causa desconocida no se descarta", () => {
    const c = resultado({ casos_fuera_por_motivo: [{ motivo: "sin_respuesta", casos: 21, estado: "por_revisar" }, { motivo: "fuera_del_pais", casos: 4, estado: "publicable" }, "basura"] });
    expect(c?.casos_fuera_por_motivo).toEqual([
      { motivo: "sin_respuesta", casos: null, estado: "suprimida" },
      { motivo: "otro", casos: 4, estado: "publicable" },
    ]);
  });
  it("un motor anterior no trae los campos y las cuentas quedan sin ellos", () => {
    const c = resultado({});
    expect(c).toBeDefined();
    for (const campo of ["casos_total", "casos_en_mapa", "casos_fuera", "casos_fuera_por_motivo"]) expect(c && campo in c, campo).toBe(false);
  });
});
