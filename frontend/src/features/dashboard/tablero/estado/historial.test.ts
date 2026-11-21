import { describe, expect, it } from "vitest";

import { deshacer, historialVacio, PASOS_DE_HISTORIAL, registrar, rehacer } from "./historial";

describe("historial de deshacer", () => {
  it("deshacer y rehacer recorren los estados en orden", () => {
    let h = historialVacio<string>();
    h = registrar(h, "a");
    h = registrar(h, "b");
    const atras = deshacer(h, "c");
    expect(atras?.estado).toBe("b");
    const otra = deshacer(atras!.historial, "b");
    expect(otra?.estado).toBe("a");
    const adelante = rehacer(otra!.historial, "a");
    expect(adelante?.estado).toBe("b");
    expect(rehacer(adelante!.historial, "b")?.estado).toBe("c");
  });

  it("sin pasos no hay a dónde volver", () => {
    expect(deshacer(historialVacio<string>(), "a")).toBeNull();
    expect(rehacer(historialVacio<string>(), "a")).toBeNull();
  });

  it("un cambio nuevo descarta lo deshecho", () => {
    const h = deshacer(registrar(historialVacio<string>(), "a"), "b")!.historial;
    expect(h.adelante).toEqual(["b"]);
    expect(registrar(h, "a").adelante).toEqual([]);
  });

  it("guarda hasta 80 pasos y descarta los más viejos", () => {
    let h = historialVacio<number>();
    for (let i = 0; i < PASOS_DE_HISTORIAL + 5; i += 1) h = registrar(h, i);
    expect(h.atras).toHaveLength(PASOS_DE_HISTORIAL);
    expect(h.atras[0]).toBe(5);
  });

  it("no muta el historial que recibe", () => {
    const h = registrar(historialVacio<string>(), "a");
    registrar(h, "b");
    deshacer(h, "b");
    expect(h).toEqual({ atras: ["a"], adelante: [] });
  });
});
