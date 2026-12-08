import { describe, expect, test } from "vitest";
import type { LogicScope } from "../logic";
import type { BuilderNode, ChoiceItem } from "../types";
import { leerRegla } from "./leerRegla";
import { textoDePiezas } from "./piezas";
import { textoLegible } from "../pestanas/variablesLegibles";

// Caso real (Encuesta de medios DCI, V3): la restricción de una fila de la grilla de orden de p2 y la fórmula que saca
// el medio en 1.er lugar. La tarjeta "Regla" citaba entero el enunciado de p2 (con su HTML) y enumeraba las 12 filas;
// la fórmula ocupaba una pantalla.

const FILAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "88"];
const items = (pares: [string, string][]): ChoiceItem[] => pares.map(([name, label], i) => ({ rowIndex: i, name, label }));
const P2 = 'De los siguientes medios institucionales PUCP, ¿cuáles busca proactivamente (de forma intencional, sin esperar que el contenido le llegue)? Seleccione <span style="font-weight:bold">hasta 5</span> medios.';

const scope: LogicScope = {
  variables: [
    { name: "p2", label: P2, baseType: "select_multiple", listName: "medios" },
    ...FILAS.map((f) => ({ name: `p2_l${f}`, label: `Medio ${f}`, baseType: "select_one", listName: "lugares5" })),
  ],
  catalogsByListName: new Map([["lugares5", { listName: "lugares5", items: items([["1", "1.º"], ["2", "2.º"], ["3", "3.º"]]) }]]),
};
const nodo = (name: string) => ({ name, typeInfo: { raw: "select_one lugares5", base: "select_one", listName: "lugares5" } }) as BuilderNode;

describe("grilla de orden", () => {
  test("la restricción de una fila se lee corta: cuántas filas y de cuál a cuál, sin el HTML del enunciado", () => {
    const raw = [". <= count-selected(${p2})", ...FILAS.filter((f) => f !== "3").map((f) => `. != \${p2_l${f}}`)].join(" and ");
    const l = leerRegla("constraint", raw, nodo("p2_l3"), scope);
    expect(l.tecnica).toBe(false);
    // En la pestaña, el enunciado largo de p2 se cita por su comienzo, no por su código (hallazgo 25, 2026-12-08).
    expect(textoLegible(l.piezas)).toBe("No puede superar cuántas opciones marcó en De los siguientes medios institucionales PUCP, ¿cuáles… y no puede repetir la respuesta de otras 12 preguntas (de p2_l1 a p2_l88)");
    expect(textoDePiezas(l.piezas)).not.toContain("<span");
  });

  test("tres comparaciones todavía se enumeran", () => {
    const l = leerRegla("constraint", ". != ${p2_l1} and . != ${p2_l2} and . != ${p2_l4}", nodo("p2_l3"), scope);
    expect(textoDePiezas(l.piezas)).toBe("No puede ser igual a Medio 1, Medio 2 ni Medio 4");
  });

  test("una fórmula que cita decenas de preguntas pasa a técnica, con sus dependencias", () => {
    const lugar = (yo: string) => `if(\${p2_l${yo}} != '' and (1 + ${FILAS.filter((f) => f !== yo).map((f) => `if(\${p2_l${f}} != '' and \${p2_l${f}} < \${p2_l${yo}}, 1, 0)`).join(" + ")}) = 1, '${yo}', '')`;
    const raw = `if(count-selected(\${p2}) = 1, selected-at(\${p2}, 0), concat(${FILAS.map(lugar).join(", ")}))`;
    const l = leerRegla("calculation", raw, { name: "p2_1ra", typeInfo: { raw: "calculate", base: "calculate", listName: "" } } as BuilderNode, scope);
    expect(l.tecnica).toBe(true);
    expect(l.depende.map((d) => d.name)).toContain("p2_l88");
  });
});
