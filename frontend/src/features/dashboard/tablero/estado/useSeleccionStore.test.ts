import { beforeEach, describe, expect, it } from "vitest";

import { conSeleccion, seleccionVigente, useSeleccionStore } from "./useSeleccionStore";

describe("reglas de la selección", () => {
  it("un clic deja solo ese bloque; con Mayús agrega o quita", () => {
    expect(conSeleccion(["a", "b"], "c")).toEqual(["c"]);
    expect(conSeleccion(["a"], "b", true)).toEqual(["a", "b"]);
    expect(conSeleccion(["a", "b"], "a", true)).toEqual(["b"]);
  });

  it("un clic en el fondo suelta todo, salvo con Mayús", () => {
    expect(conSeleccion(["a", "b"], null)).toEqual([]);
    expect(conSeleccion(["a", "b"], null, true)).toEqual(["a", "b"]);
  });

  it("lo que ya no existe sale de la selección", () => {
    expect(seleccionVigente(["a", "b", "c"], new Set(["c", "a"]))).toEqual(["a", "c"]);
  });
});

describe("useSeleccionStore", () => {
  beforeEach(() => useSeleccionStore.getState().reiniciar());

  it("seleccionar con el mismo resultado no cambia la referencia", () => {
    useSeleccionStore.getState().seleccionar("a");
    const antes = useSeleccionStore.getState().ids;
    useSeleccionStore.getState().seleccionar("a");
    expect(useSeleccionStore.getState().ids).toBe(antes);
  });

  it("seleccionarVarios quita repetidos y depurar quita lo borrado", () => {
    useSeleccionStore.getState().seleccionarVarios(["a", "b", "a"]);
    expect(useSeleccionStore.getState().ids).toEqual(["a", "b"]);
    useSeleccionStore.getState().depurar(new Set(["b"]));
    expect(useSeleccionStore.getState().ids).toEqual(["b"]);
  });

  it("la biblioteca se abre y se cierra; la última página se recuerda", () => {
    useSeleccionStore.getState().alternarBiblioteca();
    expect(useSeleccionStore.getState().bibliotecaAbierta).toBe(true);
    useSeleccionStore.getState().alternarBiblioteca(false);
    expect(useSeleccionStore.getState().bibliotecaAbierta).toBe(false);
    useSeleccionStore.getState().recordarPagina("p2");
    expect(useSeleccionStore.getState().ultimaPagina).toBe("p2");
  });
});
