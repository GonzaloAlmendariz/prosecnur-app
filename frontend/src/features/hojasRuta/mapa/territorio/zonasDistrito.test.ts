import { describe, expect, it } from "vitest";
import type { PiezaManzana } from "../lienzo/piezas";
import { puntosDeZona, tonosDeZonas } from "./zonasDistrito";

// Una manzana cuadrada de 50 m en la celda (fila, columna) de una cuadrícula de 100 m.
const mz = (zona: string, f: number, c: number): PiezaManzana => ({
  id: `${zona}-${f}-${c}`, ubigeo: "040109", zona, viviendas: 10, nse: 3,
  anillos: [], caja: [c * 100, f * 100, c * 100 + 50, f * 100 + 50], centro: [c * 100 + 25, f * 100 + 25],
});

describe("zonas censales en el mapa del distrito", () => {
  it("dos zonas vecinas nunca comparten tono", () => {
    // Tres zonas en fila, separadas por calles de 50 m: A toca a B, B toca a C, A no toca a C.
    const ms = [mz("00100", 0, 0), mz("00200", 0, 1), mz("00300", 0, 2)];
    const t = tonosDeZonas(ms, 60);
    expect(t.get("00100")).not.toBe(t.get("00200"));
    expect(t.get("00200")).not.toBe(t.get("00300"));
    expect(t.get("00100")).toBe(t.get("00300"));
  });

  it("con más vecinas que tonos igual asigna uno a cada zona", () => {
    const ms = Array.from({ length: 12 }, (_, i) => mz(`0${String(i).padStart(2, "0")}00`, 0, 0));
    const t = tonosDeZonas(ms);
    expect(t.size).toBe(12);
    expect(new Set(t.values()).size).toBe(8);
  });

  it("rotula cada zona sobre una de sus manzanas y deja fuera las manzanas sin zona", () => {
    const p = puntosDeZona([mz("00100", 0, 0), mz("00100", 0, 1), mz("00100", 0, 2), mz("", 5, 5)]);
    expect([...p.keys()]).toEqual(["00100"]);
    expect(p.get("00100")).toEqual([125, 25]);
  });
});

describe("del mapa al panel (L11)", () => {
  it("la manzana bajo el cursor dice su zona por su código INEI", async () => {
    const { zonaDeManzana } = await import("./FilaFoco");
    expect(zonaDeManzana("04010900300025A")).toBe("00300");
    expect(zonaDeManzana("070101045000490")).toBe("04500");
    expect(zonaDeManzana(null)).toBeNull();
    expect(zonaDeManzana("x")).toBeNull();
  });
});
