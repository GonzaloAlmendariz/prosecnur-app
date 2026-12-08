// P38: la base interna `default` no se muestra por su identificador en la maqueta ("Default, todas las de escala").
import { describe, expect, it } from "vitest";
import { nombreBase } from "./modeloMaqueta";

describe("nombreBase", () => {
  it("la base default lleva el nombre de Carga", () => {
    expect(nombreBase("default")).toBe("Base principal");
  });
  it("las demás, con la primera letra en mayúscula", () => {
    expect(nombreBase("docentes_2024")).toBe("Docentes 2024");
  });
});
