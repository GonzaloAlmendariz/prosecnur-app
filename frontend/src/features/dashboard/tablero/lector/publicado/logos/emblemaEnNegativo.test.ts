import { describe, expect, it } from "vitest";
import { buscarEmblema, EMBLEMA_RELLENO, tintaDe } from "./emblemaEnNegativo";

const LADO = 24;
/** Un logo de `alto` px: el emblema (`tinta` por celda) a 2 px del borde y un bloque de letras a su derecha. */
function logo(tinta: (k: number) => number, zoom = 4) {
  const lado = LADO * zoom;
  const ancho = lado * 2 + 20;
  const alto = lado + 4;
  const px = new Uint8ClampedArray(ancho * alto * 4);
  const pintar = (x: number, y: number, t: number) => px.set([4, 35, 84, Math.round(t * 255)], (y * ancho + x) * 4);
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) pintar(x + 2, y + 2, tinta(Math.floor(y / zoom) * LADO + Math.floor(x / zoom)));
    for (let x = lado + 14; x < ancho - 2; x += 1) pintar(x, y + 2, 1);
  }
  return { tinta: tintaDe(px), ancho, alto, lado };
}
const relleno = (k: number) => Number(EMBLEMA_RELLENO[k]) / 9;

describe("la estrella del emblema va siempre clara", () => {
  it("reconoce el emblema relleno al inicio del logo", () => {
    const l = logo(relleno);
    const caja = buscarEmblema(l.tinta, l.ancho, l.alto);
    expect(caja).not.toBeNull();
    expect(Math.abs((caja?.ancho ?? 0) - l.lado)).toBeLessThanOrEqual(8);
  });

  it("no toca otro logo: ni un círculo lleno, ni el emblema de contorno, que ya sale con la estrella clara", () => {
    const enCirculo = (k: number) => Math.hypot((k % LADO) - 11.5, Math.floor(k / LADO) - 11.5) <= 12;
    for (const tinta of [(k: number) => (enCirculo(k) ? 1 : 0), (k: number) => (enCirculo(k) ? 1 - relleno(k) : 0), () => 1]) {
      const l = logo(tinta);
      expect(buscarEmblema(l.tinta, l.ancho, l.alto)).toBeNull();
    }
  });
});
