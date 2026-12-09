import { describe, expect, it } from "vitest";
import { direccionDeFrecuencias } from "./VerEnFrecuencias";

describe("del bloque a su tabla en Procesamiento", () => {
  it("abre Frecuencias con la pregunta elegida", () => {
    const d = direccionDeFrecuencias("turno");
    const url = new URL(d, "http://x");
    expect(url.pathname).toBe("/analitica");
    expect(url.searchParams.get("pestana")).toBe("frecuencias");
    expect(url.searchParams.get("foco")).toBe("turno");
  });
});
