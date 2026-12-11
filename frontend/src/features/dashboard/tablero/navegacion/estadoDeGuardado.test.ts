import { describe, expect, it } from "vitest";

import { estadoEnLaBarra } from "./estadoDeGuardado";

describe("un solo estado de guardado en la barra (E17)", () => {
  it("dice Guardado solo si el tablero está en la sesión y el proyecto está guardado", () => {
    expect(estadoEnLaBarra("guardado", false)).toEqual({ clave: "guardado", texto: "Guardado" });
  });

  it("con el proyecto sin guardar dice lo mismo que la ficha del proyecto, aunque el tablero ya esté en la sesión", () => {
    expect(estadoEnLaBarra("guardado", true).texto).toBe("Sin guardar en el proyecto");
  });

  it("un cambio que todavía va camino de la sesión también está sin guardar", () => {
    expect(estadoEnLaBarra("pendiente", false).clave).toBe("sin-guardar");
    expect(estadoEnLaBarra("guardando", false).clave).toBe("sin-guardar");
    expect(estadoEnLaBarra("guardando", null).clave).toBe("sin-guardar");
  });

  it("el conflicto y el error se dicen aunque el proyecto esté guardado", () => {
    expect(estadoEnLaBarra("conflicto", false).texto).toBe("El tablero cambió");
    expect(estadoEnLaBarra("error", false).texto).toBe("No se pudo guardar");
  });

  it("sin proyecto que mirar, cuenta solo el tablero", () => {
    expect(estadoEnLaBarra("guardado", null).clave).toBe("guardado");
  });

  it("no usa el vocabulario de aplicar: la barra y la ficha del proyecto hablan de guardar", () => {
    for (const t of ["guardado", "pendiente", "guardando", "conflicto", "error"] as const) {
      for (const p of [true, false, null]) expect(estadoEnLaBarra(t, p).texto).not.toMatch(/aplica/i);
    }
  });
});
