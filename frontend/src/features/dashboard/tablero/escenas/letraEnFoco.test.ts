/**
 * La tarjeta en foco: la cabecera no cambia de letra con los grupos; solo el cuerpo se ajusta, y la letra entera baja
 * únicamente si ni con el cuerpo menor entra.
 */
import { describe, expect, it } from "vitest";
import { letraDePartida, letraEnFoco } from "./letraEnFoco";

/** Una tarjeta que pide `alto` píxeles por cada píxel de letra de cuerpo. */
const tarjeta = (porCuerpo: number, caja: number) => {
  let letra = 0;
  let cuerpo = 0;
  return { cabe: () => porCuerpo * letra * cuerpo <= caja, poner: (l: number, c: number) => void ([letra, cuerpo] = [l, c]) };
};

describe("la letra de la tarjeta en foco", () => {
  it("no baja de unos 12.5 px de pantalla, entre 15 y 17.5 de lámina", () => {
    expect(letraDePartida(1.063)).toBe(15);
    expect(letraDePartida(0.8)).toBe(15.6);
    expect(letraDePartida(0.711)).toBe(17.5);
  });
  it("con pocos y con muchos grupos la letra de la cabecera es la misma; cambia la del cuerpo", () => {
    const pocos = letraEnFoco(1.063, tarjeta(10, 464));
    const muchos = letraEnFoco(1.063, tarjeta(30, 464));
    expect(pocos).toEqual({ letra: 15, cuerpo: 1.2 });
    expect(muchos.letra).toBe(15);
    expect(muchos.cuerpo).toBeLessThan(1.2);
  });
  it("solo si ni con el cuerpo menor entra, baja la letra entera, hasta 11", () => {
    expect(letraEnFoco(1.063, tarjeta(44, 464))).toEqual({ letra: 13, cuerpo: 0.8 });
    expect(letraEnFoco(1.063, tarjeta(400, 464))).toEqual({ letra: 11, cuerpo: 0.8 });
  });
});
