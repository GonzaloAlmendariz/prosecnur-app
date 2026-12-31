// El cambio de reparto antes de aplicarlo: su título, su resumen y lo que queda por resolver.
import { describe, expect, it } from "vitest";

import { normalizarRepartoPrevio } from "../../../api/materialTelefonicaRepartoVigente";
import { filasDelCambio, pendientesDelCambio, resumenDelCambio, tituloDelCambio } from "./modeloCambioDeReparto";

const fila = (operador: string, sigue: boolean, actuales: number, entrega: number, recibe: number) =>
  ({ operador: [operador], sigue: [sigue], actuales: [actuales], entrega: [entrega], recibe: [recibe], nuevos: [actuales - entrega + recibe] });

const RETIRO = {
  total: [358], cambian: [89], con_llamadas: [0], conservan_fuera: [0], sin_asignar: [0],
  por_operador: [fila("Ana", true, 90, 0, 30), fila("Carla", false, 89, 89, 0), fila("Diego", true, 179, 0, 59), fila("Elena", true, 0, 0, 0)],
  casos: { caso: ["L-1"], cuota: ["Lima"], de: ["Carla"], a: ["Ana"], intentos: [0], status: [""] },
};

describe("cambio de reparto", () => {
  it("quien sale va al final y quien no tiene casos no entra", () => {
    expect(filasDelCambio(normalizarRepartoPrevio(RETIRO)).map((o) => [o.operador, o.nuevos])).toEqual([["Ana", 120], ["Diego", 238], ["Carla", 0]]);
  });

  it("dice de quién son los casos cuando entrega una sola persona", () => {
    expect(resumenDelCambio(normalizarRepartoPrevio(RETIRO))).toBe("89 casos cambian de operador, todos de Carla. Los demás conservan los suyos.");
    const varios = normalizarRepartoPrevio({ ...RETIRO, con_llamadas: 1, por_operador: [fila("Ana", true, 90, 20, 0), fila("Diego", true, 90, 69, 0)] });
    expect(resumenDelCambio(varios)).toBe("89 casos cambian de operador. Los otros 269 se quedan con quien los tiene. 1 ya tiene llamadas.");
    expect(resumenDelCambio(normalizarRepartoPrevio({ total: 10, cambian: 0 }))).toBe("Ningún caso cambia de operador.");
  });

  it("avisa los casos llamados que siguen fuera de cuota y los que quedan sin operador", () => {
    expect(pendientesDelCambio(normalizarRepartoPrevio({ ...RETIRO, conservan_fuera: 12, sin_asignar: 1 }))).toEqual([
      "12 casos con llamadas siguen con quien deja de atender la cuota.", "1 caso queda sin operador.",
    ]);
  });

  it("nombra el cambio por quien entra o sale", () => {
    const antes = { Lima: ["Ana", "Carla"] };
    expect(tituloDelCambio(antes, { Lima: ["Ana"] }, false, false)).toBe("Retiro de Carla");
    expect(tituloDelCambio(antes, { Lima: ["Ana", "Carla", "Elena"] }, false, false)).toBe("Ingreso de Elena");
    expect(tituloDelCambio(antes, { Lima: ["Ana", "Elena"] }, true, false)).toBe("Cambio de operadores");
    expect(tituloDelCambio(antes, antes, true, false)).toBe("Nueva asignación aleatoria");
    expect(tituloDelCambio(antes, antes, false, false)).toBe("Cambio de carga");
  });
});
