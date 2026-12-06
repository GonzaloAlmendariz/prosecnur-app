import { describe, expect, it } from "vitest";
import { parseExpressionStrict as parseExpr } from "./parse";
import { serializeExpression as serializeExpr } from "./serialize";
import { expandCondition, tryFlattenCondition } from "./conditionAdapter";
import { predicatesForType } from "./operators";

const ida = (src: string) => {
  const flat = tryFlattenCondition(parseExpr(src));
  return { flat, vuelta: flat ? serializeExpr(expandCondition(flat)) : null };
};

describe("condiciones de fecha y de texto armables (D2)", () => {
  it("una fecha ofrece los días desde la fecha; una hora no", () => {
    expect(predicatesForType("date").some((p) => p.kind === "measure" && p.measure === "days")).toBe(true);
    expect(predicatesForType("time").some((p) => p.kind === "measure")).toBe(false);
  });

  it("un texto ofrece empieza con, contiene y el largo", () => {
    const k = predicatesForType("text").map((p) => p.label);
    expect(k).toEqual(expect.arrayContaining(["empieza con", "contiene", "tiene exactamente N caracteres"]));
  });

  it("días desde una fecha: ida y vuelta", () => {
    const { flat, vuelta } = ida("today() - ${fecha_visita} >= 30");
    expect(flat?.predicate).toMatchObject({ kind: "measure", measure: "days", op: ">=" });
    expect(flat?.value).toEqual({ kind: "literal", raw: "30" });
    expect(vuelta).toBe("today() - ${fecha_visita} >= 30");
  });

  it("largo de un texto: ida y vuelta", () => {
    const { flat, vuelta } = ida("string-length(${dni}) = 8");
    expect(flat?.predicate).toMatchObject({ kind: "measure", measure: "length", op: "=" });
    expect(vuelta).toBe("string-length(${dni}) = 8");
  });

  it("empieza con un número escrito como texto", () => {
    const { flat, vuelta } = ida("starts-with(${celular}, '9')");
    expect(flat?.predicate).toMatchObject({ kind: "text_fn", fn: "starts-with" });
    expect(vuelta).toBe("starts-with(${celular}, '9')");
    expect(ida("contains(${obs}, 'agua')").vuelta).toBe("contains(${obs}, 'agua')");
  });

  it("una comparación de largo que no se ofrece queda como escrita a mano", () => {
    expect(tryFlattenCondition(parseExpr("string-length(${dni}) > 8"))).toBeNull();
  });
});
