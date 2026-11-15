import { describe, expect, it } from "vitest";

import { movimientoDelMenu } from "./tecladoDelMenu";

describe("movimientoDelMenu", () => {
  it("las flechas recorren en ciclo y entran desde fuera por el extremo que corresponde", () => {
    expect(movimientoDelMenu("ArrowDown", 0, 3)).toEqual({ tipo: "ir", indice: 1 });
    expect(movimientoDelMenu("ArrowDown", 2, 3)).toEqual({ tipo: "ir", indice: 0 });
    expect(movimientoDelMenu("ArrowUp", 0, 3)).toEqual({ tipo: "ir", indice: 2 });
    expect(movimientoDelMenu("ArrowDown", -1, 3)).toEqual({ tipo: "ir", indice: 0 });
    expect(movimientoDelMenu("ArrowUp", -1, 3)).toEqual({ tipo: "ir", indice: 2 });
  });
  it("Inicio y Fin van a los extremos", () => {
    expect(movimientoDelMenu("Home", 2, 3)).toEqual({ tipo: "ir", indice: 0 });
    expect(movimientoDelMenu("End", 0, 3)).toEqual({ tipo: "ir", indice: 2 });
  });
  it("Esc y Tab cierran aunque no haya ítems habilitados; otras teclas no hacen nada", () => {
    expect(movimientoDelMenu("Escape", 1, 3)).toEqual({ tipo: "cerrar" });
    expect(movimientoDelMenu("Tab", 1, 0)).toEqual({ tipo: "cerrar" });
    expect(movimientoDelMenu("ArrowDown", -1, 0)).toEqual({ tipo: "nada" });
    expect(movimientoDelMenu("a", 0, 3)).toEqual({ tipo: "nada" });
  });
});
