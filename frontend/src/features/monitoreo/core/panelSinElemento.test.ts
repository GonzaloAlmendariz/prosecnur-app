import { describe, expect, it } from "vitest";
import { debeRetirarPanel } from "./panelSinElemento";

describe("panel sin elemento", () => {
  it("se retira cuando está abierto, con datos y sin elemento", () => {
    expect(debeRetirarPanel({ abierto: true, listo: true, hayElemento: false })).toBe(true);
  });
  it("espera a los datos", () => {
    expect(debeRetirarPanel({ abierto: true, listo: false, hayElemento: false })).toBe(false);
  });
  it("se queda si hay elemento o si está cerrado", () => {
    expect(debeRetirarPanel({ abierto: true, listo: true, hayElemento: true })).toBe(false);
    expect(debeRetirarPanel({ abierto: false, listo: true, hayElemento: false })).toBe(false);
  });
});
