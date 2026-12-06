import { describe, expect, it } from "vitest";
import { baseDeRefIndicador, esRefIndicador, idDeRefIndicador, refDeIndicador } from "./refIndicador";
import { _checkVarRefs } from "./usePlanValidator";

describe("referencia a un indicador (ADR 0153 §5)", () => {
  it("se reconoce con y sin base, como en el motor", () => {
    expect(esRefIndicador("ind:tec")).toBe(true);
    expect(esRefIndicador("estudiantes$ind:tec")).toBe(true);
    expect(esRefIndicador("estudiantes$edad")).toBe(false);
    expect(esRefIndicador("indice_x")).toBe(false);
    expect(esRefIndicador(null)).toBe(false);
    expect(idDeRefIndicador("estudiantes$ind:tec")).toBe("tec");
    expect(baseDeRefIndicador("estudiantes$ind:tec")).toBe("estudiantes");
    expect(baseDeRefIndicador("ind:tec")).toBeNull();
  });

  it("se arma con la base solo cuando la lámina la necesita", () => {
    expect(refDeIndicador("tec", "estudiantes", true)).toBe("estudiantes$ind:tec");
    expect(refDeIndicador("tec", "estudiantes", false)).toBe("ind:tec");
  });

  it("el validador del plan no la cuenta como variable desconocida", () => {
    const graf = { graficador: "p_cifra", args: { var: "estudiantes$ind:tec" } };
    expect(_checkVarRefs(graf, new Set(["estudiantes$edad"]))).toEqual([]);
    expect(_checkVarRefs({ graficador: "p_cifra", args: { var: "estudiantes$nada" } }, new Set(["estudiantes$edad"]))).toEqual(["estudiantes$nada"]);
  });
});
