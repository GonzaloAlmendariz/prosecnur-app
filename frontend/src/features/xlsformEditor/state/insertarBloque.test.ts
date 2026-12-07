// Cableado de los bloques listos (flujos 2026-12-07). Mata: la cascada que espera el catálogo de lugares y luego
// escribe con el libro del clic, perdiendo lo que se editó durante la descarga o pisando otro formulario.
import { describe, expect, test, vi } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../types";
import { insertarBloque, type CableadoBloque } from "./insertarBloque";

let soltar: () => void = () => {};
vi.mock("../banco/useDatosBanco", () => ({
  cargarDatosBanco: () => new Promise((ok) => {
    soltar = () => ok({ datos: { territorio: [{ ubigeo: "150101", departamento: "Lima", provincia: "Lima", distrito: "Lima" }], paises: [] } });
  }),
}));

function libro(filas: string[][]): XlsformEditorWorkbook {
  return {
    survey: { name: "survey", columns: ["type", "name", "label"], rows: filas },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
    settings: { name: "settings", columns: [], rows: [] },
  };
}

/** Una página mínima: guarda el libro vigente y arma el cableado de cada "render" con él. */
function pagina(inicial: XlsformEditorWorkbook, formId = "f1") {
  const estado = { libro: inicial, formId };
  // Como en la página, cada cableado escribe sobre el libro de su propio render.
  const cableado = (): CableadoBloque => {
    const base = estado.libro;
    return {
    workbook: base,
    structure: parseBuilderStructure(estado.libro.survey),
    formId: estado.formId,
    updateWorkbook: (mutar) => { const d = structuredClone(base); mutar(d); estado.libro = d; },
    seleccionar: () => {},
    avisar: vi.fn(),
    ahora: () => cableado(),
    };
  };
  return { estado, cableado };
}

describe("insertarBloque con el catálogo en descarga", () => {
  test("lo editado durante la descarga se conserva y la cascada va al final", async () => {
    const pg = pagina(libro([["text", "q0", "Antes"], ["text", "q1", "Después"]]));
    const clic = pg.cableado();
    const hecho = insertarBloque(clic, "bloque:cascada_territorio", { despuesDeFila: 0, seccionFila: null });
    pg.estado.libro = { ...pg.estado.libro, survey: { ...pg.estado.libro.survey, rows: [...pg.estado.libro.survey.rows, ["text", "q2", "Agregada durante la descarga"]] } };
    soltar();
    await hecho;
    const nombres = pg.estado.libro.survey.rows.map((r) => r[1]);
    expect(nombres).toEqual(["q0", "q1", "q2", "departamento", "provincia", "distrito"]);
  });
  test("sin ediciones, la cascada va donde se pidió", async () => {
    const pg = pagina(libro([["text", "q0", "Antes"], ["text", "q1", "Después"]]));
    const hecho = insertarBloque(pg.cableado(), "bloque:cascada_territorio", { despuesDeFila: 0, seccionFila: null });
    soltar();
    await hecho;
    expect(pg.estado.libro.survey.rows.map((r) => r[1])).toEqual(["q0", "departamento", "provincia", "distrito", "q1"]);
  });
  test("si se cambió de formulario, no escribe y avisa", async () => {
    const pg = pagina(libro([["text", "q0", "Antes"]]));
    const clic = pg.cableado();
    const hecho = insertarBloque(clic, "bloque:cascada_territorio", null);
    pg.estado.formId = "f2";
    soltar();
    await hecho;
    expect(pg.estado.libro.survey.rows).toHaveLength(1);
    expect(clic.avisar).toHaveBeenCalled();
  });
});
