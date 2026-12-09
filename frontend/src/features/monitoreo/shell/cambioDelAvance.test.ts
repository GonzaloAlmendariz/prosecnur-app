import { describe, expect, it } from "vitest";
import { TOPE_DE_ESPERA_MS, avisoDelCambio, leerBaseDelAvance, pasoDeLaEspera } from "./cambioDelAvance";

describe("lo que la lectura le hizo al avance", () => {
  it("lee la base de la píldora, con o sin miles y espacios", () => {
    expect(leerBaseDelAvance({ valor: "106 %", base: "1,283/1,200" })).toEqual({ cuentan: 1283, meta: 1200 });
    expect(leerBaseDelAvance({ valor: "57 %", base: "226 / 400" })).toEqual({ cuentan: 226, meta: 400 });
    expect(leerBaseDelAvance("14")).toBeNull();
    expect(leerBaseDelAvance(null)).toBeNull();
  });

  it("avisa con las dos cifras cuando cambió", () => {
    expect(avisoDelCambio({ cuentan: 226, meta: 400 }, { cuentan: 238, meta: 400 })).toEqual({
      mensaje: "Avance: +12 con esta lectura",
      detalle: "Pasó de 226 a 238 de 400 para la meta.",
    });
    expect(avisoDelCambio({ cuentan: 240, meta: 400 }, { cuentan: 238, meta: null })?.mensaje).toBe("Avance: −2 con esta lectura");
  });

  it("calla cuando la cifra no se movió o no se conoce", () => {
    expect(avisoDelCambio({ cuentan: 226, meta: 400 }, { cuentan: 226, meta: 400 })).toBeNull();
    expect(avisoDelCambio(null, { cuentan: 226, meta: 400 })).toBeNull();
  });
});

describe("la espera tras Actualizar", () => {
  const a = { cuentan: 226, meta: 400 };
  const b = { cuentan: 238, meta: 400 };

  it("avisa cuando la cifra cambia después de terminar la lectura", () => {
    let paso = pasoDeLaEspera({ fase: "quieta" }, true, a, 0);
    paso = pasoDeLaEspera(paso.espera, false, a, 1000);
    expect(paso.aviso).toBeNull();
    paso = pasoDeLaEspera(paso.espera, false, b, 2000);
    expect(paso.aviso?.mensaje).toBe("Avance: +12 con esta lectura");
    expect(paso.espera.fase).toBe("quieta");
  });

  it("no avisa si la cifra cambia sin una lectura de por medio", () => {
    expect(pasoDeLaEspera({ fase: "quieta" }, false, b, 0).aviso).toBeNull();
  });

  it("vencido el tope, un cambio posterior ya no es de esta lectura", () => {
    let paso = pasoDeLaEspera({ fase: "quieta" }, true, a, 0);
    paso = pasoDeLaEspera(paso.espera, false, a, 1000);
    paso = pasoDeLaEspera(paso.espera, false, b, 1000 + TOPE_DE_ESPERA_MS + 1);
    expect(paso.aviso).toBeNull();
  });
});
