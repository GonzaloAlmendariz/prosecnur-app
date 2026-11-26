/**
 * La tarjeta en foco: la cabecera no cambia de letra con los grupos; solo el cuerpo se ajusta, y la letra entera baja
 * únicamente si ni con el cuerpo menor entra.
 */
import { describe, expect, it } from "vitest";
import { letraDePartida, letraEnFoco, pisoDeLetra } from "./letraEnFoco";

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
    expect(pocos).toMatchObject({ letra: 15, cuerpo: 1.2, cabe: true, sinNota: false });
    expect(muchos.letra).toBe(15);
    expect(muchos.cuerpo).toBeLessThan(1.2);
  });
  it("solo si ni con el cuerpo menor entra, baja la letra entera, hasta 11", () => {
    expect(letraEnFoco(1.063, tarjeta(44, 464))).toMatchObject({ letra: 13, cuerpo: 0.8 });
    expect(letraEnFoco(1.063, tarjeta(400, 464))).toMatchObject({ letra: 11, cuerpo: 0.8, cabe: false });
  });
  it("el piso es de pantalla: a escala 0.62 no baja de 16.2 de lámina (10 px); si no entra, suelta la nota", () => {
    expect(pisoDeLetra(1)).toBe(11);
    expect(pisoDeLetra(0.62)).toBe(16.2);
    let conNota = true;
    let letra = 0;
    const r = letraEnFoco(0.62, { cabe: () => letra * (conNota ? 30 : 24) <= 464, poner: (l) => void (letra = l), soltarNota: () => void (conNota = false) });
    // Sin la nota vuelve a la letra de partida, que ahora entra.
    expect(r).toMatchObject({ letra: 17.5, cabe: true, sinNota: true });
  });
  it("fuera del tamaño de lectura (miniatura, Armar) el piso es el de lámina, con cualquier escala", () => {
    expect(pisoDeLetra(0.095, false)).toBe(11);
    expect(pisoDeLetra(0.39, false)).toBe(11);
    expect(pisoDeLetra(0.095)).toBe(105.3);
  });
});
