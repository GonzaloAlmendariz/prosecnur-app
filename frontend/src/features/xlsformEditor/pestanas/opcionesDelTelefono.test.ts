import { describe, expect, test } from "vitest";
import { opcionesDelTelefono } from "./opcionesDelTelefono";

const ops = ["1", "2", "3", "4", "5", "6", "7"].map((name) => ({ name }));

describe("opcionesDelTelefono", () => {
  test("la opción marcada fuera de las 5 primeras también se dibuja", () => {
    const r = opcionesDelTelefono(ops, "1 6");
    expect(r.visibles.map((o) => o.name)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(r.ocultas).toBe(1);
    expect([...r.marcadas]).toEqual(["1", "6"]);
  });
  test("sin marcadas quedan las 5 primeras", () => {
    const r = opcionesDelTelefono(ops, "");
    expect(r.visibles).toHaveLength(5);
    expect(r.ocultas).toBe(2);
  });
});
