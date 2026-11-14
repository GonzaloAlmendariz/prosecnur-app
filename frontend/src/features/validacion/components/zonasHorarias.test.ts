import { describe, expect, test } from "vitest";
import { opcionesDeZona, ZONAS_HORARIAS } from "./zonasHorarias";

describe("opcionesDeZona", () => {
  test("ofrece la lista con Lima primero", () => {
    expect(opcionesDeZona("America/Lima")[0]).toEqual({ value: "America/Lima", label: "Lima" });
    expect(opcionesDeZona("")).toHaveLength(ZONAS_HORARIAS.length);
  });

  test("conserva una zona guardada que no está en la lista", () => {
    const opciones = opcionesDeZona("Asia/Tokyo");
    expect(opciones[0]).toEqual({ value: "Asia/Tokyo", label: "Asia/Tokyo" });
    expect(opciones).toHaveLength(ZONAS_HORARIAS.length + 1);
  });

  test("los valores no se repiten", () => {
    const valores = ZONAS_HORARIAS.map((z) => z.value);
    expect(new Set(valores).size).toBe(valores.length);
  });
});
