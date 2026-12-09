import { describe, expect, it } from "vitest";

import { parteDelTotal, rotuloDeCarga } from "./cargaDelOperador";

describe("la carga de un operador", () => {
  it("se dice en palabras", () => {
    expect(rotuloDeCarga(1)).toBe("Carga normal");
    expect(rotuloDeCarga(2)).toBe("Carga doble");
    expect(rotuloDeCarga(0.5)).toBe("Media carga");
    expect(rotuloDeCarga(1.5)).toBe("Carga 1.5 veces la normal");
    expect(rotuloDeCarga(0)).toBe("Sin carga");
  });

  it("la parte del total es entera y no existe sin total", () => {
    expect(parteDelTotal(11, 60)).toEqual({ pct: 18, texto: "18 % de los casos" });
    expect(parteDelTotal(3, 0)).toBeNull();
  });
});
