/**
 * Tinta de la cifra sobre un color por APCA (decisión de Gonzalo del 2026-11-27). Caso que la motivó: Distrito por
 * columnas, base 379, "Lima" con 9.2 % sobre una escala hasta 12.7 %: la celda queda al 76 % de la secuencia 4 y la
 * regla WCAG 2 le ponía tinta oscura aunque el ojo la lee como azul oscuro.
 */
import { describe, expect, it } from "vitest";
import { tintaSobre } from "./tintaDelCalor";

type Rgb = [number, number, number];
const SEQ_4: Rgb = [0x24, 0x57, 0xd6];
const BLANCO: Rgb = [255, 255, 255];
const mezcla = (a: Rgb, b: Rgb, p: number): Rgb => [0, 1, 2].map((i) => a[i] * p + b[i] * (1 - p)) as Rgb;

describe("tinta por APCA sobre la celda del mapa de calor", () => {
  it("la celda de 9.2 % (76 % de la secuencia 4 sobre blanco) pide tinta blanca", () => {
    expect(tintaSobre(mezcla(SEQ_4, BLANCO, 0.76))).toBe("clara");
  });
  it("una celda al 30 % pide tinta oscura", () => {
    expect(tintaSobre(mezcla(SEQ_4, BLANCO, 0.3))).toBe("oscura");
  });
});
