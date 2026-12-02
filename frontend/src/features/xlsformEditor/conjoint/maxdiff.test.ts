// MaxDiff (best-worst), diseño aprobado por Gonzalo el 2026-12-02.
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { filtrosDePrueba, opcionesVisiblesEnPrueba } from "../shell/simulador/opcionesFiltradas";
import type { XlsformEditorWorkbook } from "../types";
import { armarDiseno, insertarMaxDiff, leerMaxDiff, maxDiffInicial, quitarMaxDiff, validarMaxDiff, vecesPorItem, type DisenoMaxDiff } from "./modeloMaxDiff";

const ITEMS = ["Precio", "Calidad", "Rapidez", "Atención", "Garantía", "Cercanía", "Marca", "Variedad"];
const diseno = (): DisenoMaxDiff => {
  const d = maxDiffInicial("md");
  const cods = ITEMS.map((_, i) => String(i + 1));
  return { ...d, items: [...ITEMS], pantallas: 6, versiones: 2, diseno: armarDiseno(cods, 4, 6, 2, 7) };
};
const vacio = (): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label"], rows: [["integer", "edad", "Edad"]] },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_title"], rows: [["Demo"]] },
});

describe("MaxDiff", () => {
  it("arma un diseño balanceado: cada ítem sale 3 veces por versión y nunca dos veces en una pantalla", () => {
    const d = diseno();
    expect(vecesPorItem(d.diseno, ITEMS.map((_, i) => String(i + 1)))).toEqual({ min: 3, max: 3 });
    for (const v of d.diseno) for (const p of v) expect(new Set(p).size).toBe(4);
    expect(validarMaxDiff(d, ITEMS.map((_, i) => String(i + 1)))).toEqual([]);
  });

  it("escribe las pantallas con su filtro y el menos que no acepta el más; se lee de vuelta", () => {
    const wb = vacio();
    const r = insertarMaxDiff(wb, buildXlsformIndex(wb).structure, { despuesDeFila: 0, seccionFila: null }, diseno());
    expect(r.ok).toBe(true);
    const col = (c: string) => wb.survey.columns.indexOf(c);
    const menos = wb.survey.rows.find((x) => x[col("name")] === "md_t1_menos")!;
    expect(menos[col("choice_filter")]).toBe("selected(${md_t1_set}, name)");
    expect(menos[col("constraint")]).toBe(". != ${md_t1_mas}");
    expect(wb.choices.rows.filter((c) => c[0] === "md_items")).toHaveLength(8);
    const [l] = leerMaxDiff(wb);
    expect(l!.diseno).toEqual(diseno());
    expect(quitarMaxDiff(wb, l!).ok).toBe(true);
    expect(wb.survey.rows.map((x) => x[col("name")])).toEqual(["edad"]);
    expect(wb.choices.rows).toEqual([]);
  });

  it("Probar muestra en cada pantalla solo los ítems de su conjunto", () => {
    const wb = vacio();
    insertarMaxDiff(wb, buildXlsformIndex(wb).structure, { despuesDeFila: 0, seccionFila: null }, diseno());
    const { structure } = buildXlsformIndex(wb);
    const filtros = filtrosDePrueba(structure, wb.choices);
    expect(filtros.map((f) => f.nombre)).toContain("md_t1_mas");
    const vis = opcionesVisiblesEnPrueba(filtros, wb.choices, { md_t1_set: "2 5 7 8" });
    const fila = structure.outline.find((n) => n.name === "md_t1_mas")!.rowIndex;
    expect([...vis.get(fila)!].sort()).toEqual(["2", "5", "7", "8"]);
  });
});
