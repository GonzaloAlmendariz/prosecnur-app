// Referencias a las variables que genera la tabla de lugares. Mata: el aviso de "esa variable no existe" por
// `${p2_otro}` o `${p2_1ra}`, que existen en la base sin fila en el editor, y su contrario: dar por buena una variable
// que la tabla no genera (`${p2_4ta}` con un máximo de 3).
import { describe, expect, test } from "vitest";
import { alcanceDeLectura } from "../kit/alcanceLectura";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { buildDiagnostics } from "../parsing/diagnostics";
import { setCell } from "../parsing/sheetUtils";
import { workbookDelCaso } from "./casoCompartido.fixture";

function avisosDeRefs(relevant: string) {
  const wb = workbookDelCaso();
  const p10 = wb.survey.rows.findIndex((r) => r[1] === "p10");
  setCell(wb.survey, p10, "relevant", relevant);
  const idx = buildXlsformIndex(wb);
  return buildDiagnostics(wb, idx).filter((d) => d.id.startsWith("missing-ref-")).map((d) => d.id);
}

describe("referencias a variables de la tabla de lugares", () => {
  test("el caso compartido: p10 cita ${p2_otro} y ${p2_1ra} sin aviso", () => {
    const wb = workbookDelCaso();
    const idx = buildXlsformIndex(wb);
    expect(idx.missingReferences).toEqual([]);
    expect(avisosDeRefs("${p2_otro} != '' and ${p2_1ra} = '1' and ${p9_4ta} = '2'")).toEqual([]);
  });
  test("un puesto que la tabla no genera sigue avisando", () => {
    expect(avisosDeRefs("${p2_4ta} = '1'")).toEqual(["missing-ref-3-relevant-p2_4ta"]);
    expect(avisosDeRefs("${p9_otro} != ''")).toEqual(["missing-ref-3-relevant-p9_otro"]);
  });
  test("los selectores de variables las ofrecen con su rótulo, después de su pregunta", () => {
    const idx = buildXlsformIndex(workbookDelCaso());
    const nombres = alcanceDeLectura(idx.structure, idx.catalogs).variables.map((v) => v.name);
    expect(nombres).toEqual(["acepta", "p2", "p2_otro", "p2_1ra", "p2_2da", "p2_3ra", "p9", "p9_1ra", "p9_2da", "p9_3ra", "p9_4ta", "p10"]);
    const puesto = alcanceDeLectura(idx.structure, idx.catalogs).variables.find((v) => v.name === "p2_1ra");
    expect(puesto).toMatchObject({ baseType: "select_one", listName: "canales" });
    expect(puesto?.label).toContain("(1.er lugar)");
  });
});
