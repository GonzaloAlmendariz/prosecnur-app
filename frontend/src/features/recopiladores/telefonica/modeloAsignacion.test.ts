import { describe, expect, it } from "vitest";

import { normalizarConfigDelReparto, type ConfigDelReparto } from "../../../api/materialTelefonicaReparto";
import {
  avisoSinOperadores,
  cambiarCarga,
  cambiarVariable,
  cuotasDeLaVista,
  enumerar,
  filasDelReparto,
  hayCasosAsignados,
  marcarOperador,
  otraSemilla,
  quitarOperador,
} from "./modeloAsignacion";

const RESPONSABLES = ["Ana Flores", "Luis Paz", "Rosa Quispe"];

function config(asignacion: Record<string, unknown>, reparto: Record<string, unknown>): ConfigDelReparto {
  return normalizarConfigDelReparto({ revision: 2, estratos: ["Región"], responsables: RESPONSABLES, asignacion, reparto });
}

// Cifras que NO salen de repartir 10 casos por carga (con 1.0 y 1.0 serían 5 y 5): la vista debe mostrar
// las del backend tal cual.
const POR_REGION = config(
  { variable_cuota: "Región", semilla: 11, operadores_por_cuota: { Lima: ["Ana Flores", "Luis Paz"] }, carga: { "Ana Flores": 1, "Luis Paz": 1, "Rosa Quispe": 1 } },
  {
    disponible: true,
    cuotas: [{ valor: "Lima", casos: 10 }, { valor: "Norte", casos: 4 }, { valor: "Sur", casos: 3 }],
    por_operador: [
      { operador: "Ana Flores", carga: 1, casos: { Lima: 7 }, total: 7 },
      { operador: "Luis Paz", carga: 1, casos: { Lima: 3 }, total: 3 },
      { operador: "Rosa Quispe", carga: 1, casos: {}, total: 0 },
    ],
    sin_operadores: ["Norte", "Sur"],
    sin_asignar: 7,
  },
);

describe("Asignación a operadores, modelo", () => {
  it("la tabla muestra las cantidades del backend, sin recalcular, y 0 en la cuota que no se atiende", () => {
    const filas = filasDelReparto(POR_REGION.reparto, ["Lima", "Norte", "Sur"]);
    expect(filas).toEqual([
      { operador: "Ana Flores", carga: 1, casos: [7, 0, 0], total: 7 },
      { operador: "Luis Paz", carga: 1, casos: [3, 0, 0], total: 3 },
      { operador: "Rosa Quispe", carga: 1, casos: [0, 0, 0], total: 0 },
    ]);
  });

  it("avisa las cuotas sin operadores con sus nombres", () => {
    expect(avisoSinOperadores(POR_REGION.reparto)).toBe("Norte y Sur: sin operadores marcados; sus casos quedan sin asignar.");
    expect(enumerar(["Norte", "Sur", "Centro"])).toBe("Norte, Sur y Centro");
    const todas = config({ variable_cuota: "" }, { disponible: true, cuotas: [{ valor: "Todos los casos", casos: 3 }], sin_operadores: [] });
    expect(avisoSinOperadores(todas.reparto)).toBeNull();
  });

  it("elegir variable sin marcar operadores deja todo sin asignar: el aviso aparece y no hay casos asignados", () => {
    const sinMarcar = config(
      { variable_cuota: "Región", semilla: 11, operadores_por_cuota: {} },
      {
        disponible: true,
        cuotas: [{ valor: "Lima", casos: 10 }, { valor: "Norte", casos: 4 }],
        por_operador: RESPONSABLES.map((o) => ({ operador: o, carga: 1, casos: {}, total: 0 })),
        sin_operadores: ["Lima", "Norte"],
        sin_asignar: 14,
      },
    );
    expect(avisoSinOperadores(sinMarcar.reparto)).toBe("Lima y Norte: sin operadores marcados; sus casos quedan sin asignar.");
    expect(hayCasosAsignados(sinMarcar.reparto)).toBe(false);
    expect(cuotasDeLaVista(sinMarcar).map((q) => q.operadores)).toEqual([[], []]);
  });

  it("sin variable ni operadores marcados, la cuota única la atienden los del reparto", () => {
    const unica = config(
      { variable_cuota: "", semilla: 3, operadores_por_cuota: {} },
      {
        disponible: true,
        cuotas: [{ valor: "Todos los casos", casos: 9 }],
        por_operador: RESPONSABLES.map((o) => ({ operador: o, carga: 1, casos: { "Todos los casos": 3 }, total: 3 })),
      },
    );
    expect(cuotasDeLaVista(unica)).toEqual([{ valor: "Todos los casos", casos: 9, operadores: RESPONSABLES }]);
    // Quitar a uno escribe la cuota única entera, con los que quedan.
    expect(quitarOperador(unica, unica.asignacion, "Todos los casos", "Luis Paz")?.operadores_por_cuota).toEqual({ "Todos los casos": ["Ana Flores", "Rosa Quispe"] });
  });

  it("marcar agrega al final, no repite y no acepta a quien no es responsable", () => {
    const a = marcarOperador(POR_REGION, POR_REGION.asignacion, "Norte", "Rosa Quispe");
    expect(a?.operadores_por_cuota).toEqual({ Lima: ["Ana Flores", "Luis Paz"], Norte: ["Rosa Quispe"] });
    expect(marcarOperador(POR_REGION, POR_REGION.asignacion, "Lima", "Ana Flores")).toBeNull();
    expect(marcarOperador(POR_REGION, POR_REGION.asignacion, "Lima", "Otra Persona")).toBeNull();
  });

  it("otra variable descarta los operadores marcados; otra semilla no toca nada más", () => {
    expect(cambiarVariable(POR_REGION.asignacion, "")).toMatchObject({ variable_cuota: "", operadores_por_cuota: {} });
    expect(cambiarVariable(POR_REGION.asignacion, "Región")).toBeNull();
    const s = otraSemilla(POR_REGION.asignacion);
    expect(s).toEqual({ ...POR_REGION.asignacion, semilla: 12 });
  });

  it("la carga se redondea a décimos dentro de 0.1 a 2.0", () => {
    expect(cambiarCarga(POR_REGION.asignacion, "Luis Paz", 1.5)?.carga["Luis Paz"]).toBe(1.5);
    expect(cambiarCarga(POR_REGION.asignacion, "Luis Paz", 3)?.carga["Luis Paz"]).toBe(2);
    expect(cambiarCarga(POR_REGION.asignacion, "Luis Paz", 0.04)?.carga["Luis Paz"]).toBe(0.1);
    expect(cambiarCarga(POR_REGION.asignacion, "Luis Paz", 1.0000001)).toBeNull();
  });
});
