import { describe, expect, it } from "vitest";
import { admiteFiltro, claseDeFiltro, codigosDe, fraseDeRegla, leerReglas, operadorPara, reglaCompleta, reglasAGuardar, valorDeCodigos } from "./modeloFiltros";

describe("modelo de Filtrar respuestas", () => {
  it("lee las reglas guardadas y une los valores en lista", () => {
    const r = leerReglas([{ id: "a", variable: "region", op: "in", value: ["lima", "cusco"] }]);
    expect(r).toEqual([{ id: "a", variable: "region", op: "in", value: "lima,cusco" }]);
  });

  it("el filtro con nombre de la lámina de un servicio queda fijo y no se convierte en reglas", () => {
    expect(leerReglas({ current_code: "acnur" })).toEqual({ fijo: [{ variable: "current_code", valores: ["acnur"] }] });
  });

  it("una pregunta con lista se filtra por varias respuestas a la vez", () => {
    expect(claseDeFiltro("select_one region", true)).toBe("lista");
    expect(claseDeFiltro("integer", false)).toBe("numero");
    expect(claseDeFiltro("text", false)).toBe("texto");
    expect(operadorPara("lista", "eq")).toBe("in");
    expect(operadorPara("lista", "neq")).toBe("notin");
    expect(operadorPara("numero", "in")).toBe("gte");
  });

  it("la opción múltiple no se ofrece: guarda varias respuestas en la misma celda", () => {
    expect(admiteFiltro("select_multiple")).toBe(false);
    expect(admiteFiltro("select_one")).toBe(true);
  });

  it("dice la regla en prosa con las etiquetas", () => {
    const et = (c: string) => ({ lima: "Lima", cusco: "Cusco", piura: "Piura" })[c] ?? c;
    expect(fraseDeRegla({ id: "1", variable: "region", op: "in", value: "lima,cusco,piura" }, "Región", et)).toBe("Región: Lima, Cusco o Piura");
    expect(fraseDeRegla({ id: "1", variable: "region", op: "notin", value: "lima,cusco" }, "Región", et)).toBe("Región: ni Lima ni Cusco");
    expect(fraseDeRegla({ id: "1", variable: "edad", op: "gte", value: "30" }, "Edad")).toBe("Edad: 30 o más");
  });

  it("una regla sin pregunta o sin valor no acota; quitar todas guarda null", () => {
    expect(reglaCompleta({ id: "1", variable: "region", op: "in", value: "" })).toBe(false);
    expect(reglaCompleta({ id: "1", variable: "region", op: "in", value: "lima" })).toBe(true);
    expect(reglasAGuardar([])).toBeNull();
  });

  it("un código con coma se guarda en lista y se lee entero", () => {
    const facultad = "Letras, Artes y Diseño";
    const regla = { id: "1", variable: "facultad", op: "in" as const, ...valorDeCodigos([facultad, "Derecho"]) };
    expect(regla).toMatchObject({ value: [facultad, "Derecho"], literal: true });
    const [leida] = leerReglas(JSON.parse(JSON.stringify(reglasAGuardar([regla])))) as (typeof regla)[];
    expect(codigosDe(leida)).toEqual([facultad, "Derecho"]);
    expect(fraseDeRegla(leida, "Facultad")).toBe("Facultad: Letras, Artes y Diseño o Derecho");
    // Sin comas, la forma de siempre: al quitar esa respuesta la regla deja de ser literal.
    expect(JSON.parse(JSON.stringify({ ...regla, ...valorDeCodigos(["Derecho", "Arte"]) }))).toEqual({ id: "1", variable: "facultad", op: "in", value: "Derecho,Arte" });
  });
});
