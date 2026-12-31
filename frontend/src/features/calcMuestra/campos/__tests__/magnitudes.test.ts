import { describe, expect, it } from "vitest";

import { enUnidad, leer, leerNumero, magnitudDe } from "../magnitudes";

const e = magnitudDe("e");
const tasa = magnitudDe("tasa_respuesta");

describe("magnitudes del Cálculo de muestra", () => {
  it("lee el número con o sin unidad, con punto o coma", () => {
    for (const t of ["7", "7 %", "7%", " 7 puntos "]) expect(leerNumero(t)).toBe(7);
    expect(leerNumero("7,5")).toBe(7.5);
    for (const t of ["", "0.", "7,", "abc", "1.2.3"]) expect(leerNumero(t)).toBeNull();
  });

  it("muestra lo guardado en la unidad del campo, sin restos del cálculo binario", () => {
    expect(enUnidad(0.07, e)).toBe("7");
    expect(enUnidad(0.025, e)).toBe("2.5");
    expect(enUnidad(null, e)).toBe("");
  });

  it("7 puntos de margen se guardan como 0.07", () => {
    expect(leer("7", e)).toEqual({ estado: "bien", guardar: 0.07, aviso: null, probable: null });
  });

  it("propone el valor probable cuando se escribió como proporción", () => {
    expect(leer("0.6", tasa)).toMatchObject({ estado: "imposible", aviso: "0.6 % es inferior a 1 %", probable: 60 });
    expect(leer("0.07", e)).toMatchObject({ estado: "imposible", probable: 7 });
  });

  it("un valor inusual pero posible se guarda tal como se escribió", () => {
    expect(leer("30", e)).toMatchObject({ estado: "inusual", guardar: 0.3, probable: null });
    expect(leer("30", e)).toHaveProperty("aviso", "30 puntos son superiores a 20 puntos");
  });

  it("700 puntos no se envía al motor", () => {
    expect(leer("700", e)).toMatchObject({ estado: "imposible", probable: 7 });
  });

  it("cero sobremuestra es una decisión, no un error de unidad", () => {
    expect(leer("0", magnitudDe("oversample_pct"))).toMatchObject({ estado: "bien", guardar: 0 });
  });
});
