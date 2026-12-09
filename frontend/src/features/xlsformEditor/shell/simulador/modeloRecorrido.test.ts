// Mata: marcar como hecha una sección que la lógica saltó, contar preguntas ocultas o mostrar códigos en lo respondido.
import { describe, expect, it } from "vitest";
import type { BuilderNode } from "../../types";
import { calculosDados, respuestasDadas, seccionesDelRecorrido } from "./modeloRecorrido";

const n = (name: string, listName = "", base = "select_one") => ({ name, label: `¿${name}?`, paperNumber: "", typeInfo: { raw: base, base, listName } }) as unknown as BuilderNode;
const paginas = [
  { id: "a", title: "Inicio", nodes: [n("p1", "sn"), n("p2", "", "text")] },
  { id: "b", title: "Trabajo", nodes: [n("p3", "", "text")] },
  { id: "c", title: "Cierre", nodes: [n("p4", "", "text")] },
];

describe("recorrido de Probar formulario", () => {
  it("la sección que la lógica saltó queda omitida, no hecha ni pendiente", () => {
    const s = seccionesDelRecorrido(paginas, [{ id: "a" }, { id: "c" }], "c", () => true, () => true, { p1: "2", p2: "hola" });
    expect(s.map((x) => [x.id, x.estado, x.respondidas, x.total])).toEqual([["a", "hecha", 2, 2], ["b", "omitida", 0, 1], ["c", "actual", 0, 1]]);
  });
  it("no cuenta las preguntas ocultas por su condición", () => {
    const s = seccionesDelRecorrido(paginas, [{ id: "a" }], "a", () => true, (x) => x.name !== "p2", {});
    expect(s[0].total).toBe(1);
  });
  it("lo respondido lleva la etiqueta de la opción, no su código", () => {
    const r = respuestasDadas(paginas, { p1: "2", p2: "hola" }, () => [{ rowIndex: 0, name: "1", label: "Sí" }, { rowIndex: 1, name: "2", label: "No" }]);
    expect(r.map((x) => [x.name, x.texto])).toEqual([["p1", "No"], ["p2", "hola"]]);
  });
  it("cada respuesta lleva el número de su pregunta y nunca el código (2026-12-08)", () => {
    const sinNumero = respuestasDadas(paginas, { p2: "hola" }, () => []);
    expect(sinNumero[0]?.numero).toBe("");
    const conNumero = respuestasDadas(paginas, { p2: "hola" }, () => [], (n) => (n.name === "p2" ? "7" : ""));
    expect(conNumero[0]?.numero).toBe("7");
  });
});

describe("fechas con apariencia en lo respondido", () => {
  const fecha = (name: string, appearance: string) => ({ ...n(name, "", "date"), appearance }) as unknown as BuilderNode;
  it("Solo el año se lee como el año y Mes y año como mes/año", () => {
    const pags = [{ id: "a", title: "A", nodes: [fecha("anio", "year"), fecha("mes", "month-year"), fecha("dia", "")] }];
    const r = respuestasDadas(pags, { anio: "1998-01-01", mes: "2020-03-01", dia: "2024-05-17" }, () => []);
    expect(r.map((x) => x.texto)).toEqual(["1998", "03/2020", "2024-05-17"]);
  });
});

describe("cálculos en el panel de Respuestas", () => {
  const calc = (name: string, rowIndex: number, label = "") => ({ name, label, rowIndex, kind: "calculate" }) as unknown as BuilderNode;
  it("en el orden del formulario, solo los que dan valor y con el nombre si no hay texto", () => {
    const nodos = [calc("b", 5, "Ingreso por persona"), calc("a", 2), calc("vacio", 3), calc("nan", 4), calc("inf", 6), { ...n("p1"), kind: "question" } as unknown as BuilderNode];
    const r = calculosDados(nodos, { a: "3", b: "250", vacio: "", nan: "NaN", inf: "Infinity", p1: "1" });
    expect(r).toEqual([{ name: "a", enunciado: "a", texto: "3" }, { name: "b", enunciado: "Ingreso por persona", texto: "250" }]);
  });
});
