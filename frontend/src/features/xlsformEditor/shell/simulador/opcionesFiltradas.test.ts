// El filtro de opciones en "Probar". Mata: una pregunta de orden que muestra toda la lista aunque filtre por lo
// marcado antes, una respuesta que sigue marcada cuando su opción ya no se ve, y un filtro que no se sabe evaluar
// tratado como "no queda ninguna opción".
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../../api/multiIntegrado";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { filtrosDePrueba, filtrosSinAplicar, opcionesVisiblesEnPrueba, podarRespuestas } from "./opcionesFiltradas";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "choice_filter", "calculation"],
    rows: [
      ["select_multiple vias", "acude", "¿A dónde acudes?", "", ""],
      ["rank vias", "acude_orden", "Ordena las que marcaste", "selected(${acude}, name)", ""],
      ["select_one dep", "dep", "Departamento", "", ""],
      ["select_one prov", "prov", "Provincia", "dep = ${dep}", ""],
      ["select_one prov", "rara", "Con una función", "starts-with(name, ${dep})", ""],
      ["select_one dep", "libre", "Sin filtro", "", ""],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label", "dep"],
    rows: [
      ["vias", "1", "Medios oficiales", ""], ["vias", "2", "Mi facultad", ""], ["vias", "3", "Un docente", ""],
      ["vias", "4", "Mis colegas", ""], ["vias", "5", "La prensa", ""],
      ["dep", "a", "Lima", ""], ["dep", "b", "Cusco", ""],
      ["prov", "x", "Lima provincia", "a"], ["prov", "y", "Cusco provincia", "b"],
    ],
  },
  settings: { columns: [], rows: [] },
};
const structure = parseBuilderStructure(wb.survey);
const filtros = filtrosDePrueba(structure, wb.choices);
const fila = (nombre: string) => structure.outline.find((n) => n.name === nombre)!.rowIndex;
const sinCalculos = () => ({});
const visibles = (respuestas: Record<string, string | string[]>, nombre: string) => {
  const v = opcionesVisiblesEnPrueba(filtros, wb.choices, respuestas).get(fila(nombre));
  return v ? [...v] : null;
};

describe("qué filtros se aplican", () => {
  it("los de selección y los de orden; el que no se sabe evaluar y la pregunta sin filtro quedan fuera", () => {
    expect(filtros.map((f) => f.nombre)).toEqual(["acude_orden", "prov"]);
  });
});

describe("opciones visibles", () => {
  it("la pregunta de orden muestra sólo lo marcado en la pregunta anterior", () => {
    expect(visibles({ acude: ["1", "3", "4"] }, "acude_orden")).toEqual(["1", "3", "4"]);
  });
  it("antes de responder la anterior no queda ninguna opción", () => {
    expect(visibles({}, "acude_orden")).toEqual([]);
  });
  it("la cascada muestra las opciones de la respuesta dada", () => {
    expect(visibles({ dep: "b" }, "prov")).toEqual(["y"]);
  });
  it("sin filtro o con un filtro que no se sabe evaluar se muestran todas: no hay entrada", () => {
    expect(visibles({ dep: "a" }, "libre")).toBeNull();
    expect(visibles({ dep: "a" }, "rara")).toBeNull();
  });
});

describe("respuestas vigentes", () => {
  it("el orden pierde la opción que dejó de estar marcada y conserva el resto en su orden", () => {
    const r = podarRespuestas(filtros, wb.choices, { acude: ["1", "4", "5"], acude_orden: "3 1 4" }, sinCalculos);
    expect(r.acude_orden).toBe("1 4");
    expect(r.acude).toEqual(["1", "4", "5"]);
  });
  it("la selección única se vacía si su opción ya no se muestra", () => {
    expect(podarRespuestas(filtros, wb.choices, { dep: "b", prov: "x" }, sinCalculos).prov).toBe("");
  });
  it("si nada cambia devuelve las mismas respuestas", () => {
    const dadas = { acude: ["1", "3", "4"], acude_orden: "3 1 4", dep: "a", prov: "x", rara: "y", libre: "b" };
    expect(podarRespuestas(filtros, wb.choices, dadas, sinCalculos)).toBe(dadas);
  });
  it("un cálculo pisa a la respuesta del mismo nombre al evaluar el filtro", () => {
    const conCalculo: XlsformEditorWorkbook = {
      ...wb,
      survey: { ...wb.survey, rows: [
        ["select_one dep", "dep", "Departamento", "", ""],
        ["calculate", "dep_fijo", "", "", "'b'"],
        ["select_one prov", "prov", "Provincia", "dep = ${dep_fijo}", ""],
      ] },
    };
    const s = parseBuilderStructure(conCalculo.survey);
    const f = filtrosDePrueba(s, conCalculo.choices);
    expect(podarRespuestas(f, conCalculo.choices, { dep: "a", prov: "x" }, () => ({ dep_fijo: "b" })).prov).toBe("");
    expect(podarRespuestas(f, conCalculo.choices, { dep: "a", prov: "y" }, () => ({ dep_fijo: "b" })).prov).toBe("y");
  });
});

describe("filtro que Probar no aplica", () => {
  it("se señala la pregunta en vez de mostrar la lista entera en silencio", () => {
    const aplicados = opcionesVisiblesEnPrueba(filtros, wb.choices, { dep: "a" });
    const sin = filtrosSinAplicar(structure, aplicados);
    expect(sin.has(fila("rara"))).toBe(true);
    expect(sin.has(fila("prov"))).toBe(false);
    expect(sin.has(fila("libre"))).toBe(false);
  });
});
