// H6 (0.11.3): start y end se prueban con fecha y hora, separadas 25 minutos; max y min de varios valores no son una
// repetición.
import { describe, expect, test } from "vitest";
import { evaluarCalculo } from "../logic/probarCalculo";
import { ejemploPorTipo, valoresDePrueba } from "./probarCalculoModelo";
import { motivosEnTelefono } from "./calculoTelefono";

const MOMENTO = new Date(2026, 11, 8, 10, 0, 0);

describe("fechas y horas de prueba", () => {
  test("start y end: fecha y hora con 25 minutos entre una y otra", () => {
    const v = valoresDePrueba(["inicio", "fin"], {}, (n) => ({ base: n === "inicio" ? "start" : "end", opciones: [] }), MOMENTO);
    expect(v.inicio).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    expect(v.fin).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    const r = evaluarCalculo("round((decimal-date-time(${fin}) - decimal-date-time(${inicio})) * 1440, 0)", v);
    expect(r).toEqual({ estado: "ok", valor: "25" });
  });
  test("datetime, time y date tienen su forma", () => {
    expect(ejemploPorTipo("datetime", [], undefined, MOMENTO)).toBe("2026-12-08T10:00:00");
    expect(ejemploPorTipo("time", [], undefined, MOMENTO)).toBe("10:00");
    expect(ejemploPorTipo("date", [], undefined, MOMENTO)).toBe("2026-12-08");
  });
});

describe("max y min", () => {
  test("de varios valores se evalúan aquí", () => {
    expect(motivosEnTelefono("max(${n1}, ${n2}, ${n3})")).toEqual([]);
    expect(motivosEnTelefono("min(${a}, 3)")).toEqual([]);
  });
  test("de una pregunta de repetición siguen en el teléfono", () => {
    expect(motivosEnTelefono("max(${edad_m})")).toEqual(["compara las filas de una repetición"]);
  });
});
