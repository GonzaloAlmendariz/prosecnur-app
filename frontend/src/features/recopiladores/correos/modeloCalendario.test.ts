import { describe, expect, test } from "vitest";

import { fechasConEvento, nombresEnFecha, problemaDelEvento, puedeGuardar } from "./modeloCalendario";

const ev = { id: "a", nombre: "Exámenes", desde: "2026-12-14", hasta: "2026-12-18" };

describe("modeloCalendario", () => {
  test("valida nombre, fechas y orden", () => {
    expect(problemaDelEvento(ev)).toBeNull();
    expect(problemaDelEvento({ ...ev, nombre: " " })).toBe("Falta el nombre");
    expect(problemaDelEvento({ ...ev, desde: "" })).toBe("Falta la fecha de inicio");
    expect(problemaDelEvento({ ...ev, hasta: "" })).toBe("Falta la fecha de fin");
    expect(problemaDelEvento({ ...ev, hasta: "2026-12-01" })).toBe("El fin es anterior al inicio");
    expect(problemaDelEvento({ ...ev, nombre: "x".repeat(81) })).toContain("80");
    expect(puedeGuardar([ev, { ...ev, nombre: "" }])).toBe(false);
    expect(puedeGuardar([])).toBe(true);
  });

  test("ubica los días de la grilla dentro de un evento, bordes incluidos", () => {
    const dentro = fechasConEvento(["2026-12-13", "2026-12-14", "2026-12-18", "2026-12-19"], [ev]);
    expect([...dentro]).toEqual(["2026-12-14", "2026-12-18"]);
    expect(nombresEnFecha("2026-12-15", [ev])).toBe("Exámenes");
    expect(nombresEnFecha("2026-12-20", [ev])).toBe("");
  });
});
