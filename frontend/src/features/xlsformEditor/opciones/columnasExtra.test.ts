import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { columnasExtra, conValorExtra, valorExtra } from "./columnasExtra";

const wb: XlsformEditorWorkbook = {
  survey: { columns: ["type", "name", "label"], rows: [] },
  choices: {
    columns: ["list_name", "name", "label", "label::English (en)", "image", "provincia", "region", "paper_skip"],
    rows: [
      ["distritos", "150101", "Lima", "Lima", "", "1501", "15", ""],
      ["distritos", "150102", "Ancón", "Ancon", "", "1501", "", "pase"],
      ["sn", "1", "Sí", "Yes", "si.png", "", "", ""],
    ],
  },
  settings: { columns: ["form_title"], rows: [["Demo"]] },
};

describe("columnas extra de choices (2026-12-02)", () => {
  it("solo las que tienen valor en esa lista, sin idiomas, imágenes ni papel", () => {
    expect(columnasExtra(wb.choices, "distritos")).toEqual(["provincia", "region"]);
    expect(columnasExtra(wb.choices, "sn")).toEqual([]);
  });
  it("se editan en la opción", () => {
    const next = conValorExtra(wb, 1, "region", " 15 ");
    expect(valorExtra(next.choices, 1, "region")).toBe("15");
    expect(valorExtra(wb.choices, 1, "region")).toBe("");
  });
});
