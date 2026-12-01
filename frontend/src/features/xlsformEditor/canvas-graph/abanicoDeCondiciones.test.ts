// Caso real (Encuesta de medios DCI, V3): p2 abre p2_otro, las 13 filas de la grilla p2_orden y las 13 preguntas de
// frecuencia p3_1…p3_88, cada una con su `selected(${p2}, 'N')`. El mapa dibujaba un riel y un color por expresión:
// decenas de líneas paralelas pegadas a la sección que cruzaban las tarjetas.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { buildLogicGraph } from "./buildGraph";
import { layoutLogicGraph } from "./autoLayout";

const CODIGOS = ["1", "2", "3", "4", "5", "88"];
const fila = (type: string, name: string, relevant = "") => [type, name, name, relevant];

const structure = parseBuilderStructure({
  columns: ["type", "name", "label", "relevant"],
  rows: [
    fila("begin_group", "encuesta"),
    fila("select_multiple medios", "p2"),
    fila("begin_group", "p2_orden", "count-selected(${p2}) > 1"),
    ...CODIGOS.map((c) => fila("select_one lugares", `p2_l${c}`, `selected(\${p2}, '${c}')`)),
    fila("end_group", ""),
    ...CODIGOS.map((c) => fila("select_one frecuencia", `p3_${c}`, `selected(\${p2}, '${c}')`)),
    fila("end_group", ""),
  ],
});
const graph = buildLogicGraph(structure, []);
const id = (name: string) => [...graph.byId.values()].find((n) => n.name === name)!.id;

describe("abanico de condiciones desde una misma pregunta", () => {
  it("las filas de un grupo que no contiene a la pregunta van en una sola arista hacia el grupo", () => {
    const haciaOrden = graph.edges.filter((e) => e.target === id("p2_orden"));
    expect(haciaOrden.some((e) => e.agrupadas === CODIGOS.length)).toBe(true);
    expect(graph.edges.some((e) => graph.byId.get(e.target)?.name?.startsWith("p2_l"))).toBe(false);
  });

  it("las hermanas abiertas por la misma pregunta comparten un riel y un color", () => {
    const todas = new Set([...graph.byId.values()].filter((n) => n.kind === "section").map((n) => n.id));
    const layout = layoutLogicGraph(graph, todas);
    const haciaP3 = layout.edges.filter((e) => graph.byId.get(e.resolvedTargetId)?.name?.startsWith("p3_"));
    expect(haciaP3).toHaveLength(CODIGOS.length);
    expect(new Set(haciaP3.map((e) => e.unitKey)).size).toBe(1);
    expect(new Set(haciaP3.map((e) => e.colorIndex)).size).toBe(1);
  });
});
