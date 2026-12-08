// H27 (0.11.3): una escala de 5 puntos se pasa a puntaje con un clic.
import { describe, expect, it } from "vitest";
import { faltanOpciones, unaPorOpcion } from "./equivalencias";

const escala = ["1", "2", "3", "4", "5"].map((v) => ({ valor: v, rotulo: `Punto ${v}` }));

describe("una por opción", () => {
  it("llena una equivalencia por opción con su código como valor", () => {
    expect(unaPorOpcion(escala, [{ ops: [], v: 0 }])).toEqual(escala.map((o) => ({ ops: [o.valor], v: Number(o.valor) })));
  });
  it("conserva lo armado y no repite opciones", () => {
    const r = unaPorOpcion(escala, [{ ops: ["5", "4"], v: 1 }]);
    expect(r[0]).toEqual({ ops: ["5", "4"], v: 1 });
    expect(r.slice(1).map((e) => e.ops[0])).toEqual(["1", "2", "3"]);
  });
  it("un código que no es número toma su lugar en la lista", () => {
    expect(unaPorOpcion([{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }], [])).toEqual([{ ops: ["si"], v: 1 }, { ops: ["no"], v: 2 }]);
  });
  it("sabe cuándo ya no falta ninguna", () => {
    expect(faltanOpciones(escala, [])).toBe(true);
    expect(faltanOpciones(escala, unaPorOpcion(escala, []))).toBe(false);
    expect(faltanOpciones([], [])).toBe(false);
  });
});
