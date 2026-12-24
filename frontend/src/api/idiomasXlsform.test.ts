import { describe, expect, test } from "vitest";
import { avisoDeIdiomas, cambiarIdiomaPrincipal, ordenarIdiomas } from "./idiomasXlsform";
import { normalizePersistedXlsformWorkbook } from "./multiIntegrado";

const libro = (idioma: string) => ({
  survey: {
    name: "survey",
    columns: ["type", "name", "label::English (en)", "label::Español (es)", "hint::English (en)"],
    rows: [["text", "p1", "Name", "Nombre", "As in ID"], ["integer", "p2", "Age", "", ""]],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label::English (en)", "label::Español (es)"], rows: [["sn", "1", "Yes", "Sí"]] },
  settings: { name: "settings", columns: ["form_id", "default_language"], rows: [["f", idioma]] },
});

describe("idiomas de un XLSForm", () => {
  test("el idioma por defecto queda sin sufijo y el otro conserva su columna", () => {
    const w = normalizePersistedXlsformWorkbook(libro("Español (es)"))!;
    expect(w.survey.columns).toEqual(["type", "name", "label::English (en)", "label", "hint", "hint::English (en)"]);
    expect(w.survey.rows).toEqual([["text", "p1", "Name", "Nombre", "", "As in ID"], ["integer", "p2", "Age", "", "", ""]]);
    expect(w.choices.rows).toEqual([["sn", "1", "Yes", "Sí"]]);
    expect(ordenarIdiomas(w)).toEqual(w);
  });

  test("respeta otro idioma por defecto y, sin declararlo, propone español", () => {
    expect(ordenarIdiomas(libro("English (en)")).survey.columns[2]).toBe("label");
    const sin = ordenarIdiomas(libro(""));
    expect(sin.survey.columns[3]).toBe("label");
    expect(sin.settings.rows[0]![1]).toBe("Español (es)");
    expect(ordenarIdiomas(libro("es")).settings.rows[0]![1]).toBe("Español (es)");
  });

  test("con label escrita y sin idioma declarado no mueve nada", () => {
    const w = { ...libro(""), survey: { columns: ["type", "name", "label", "label::Quechua (qu)"], rows: [["text", "p1", "Nombre", "Suti"]] } };
    expect(ordenarIdiomas(w)).toBe(w);
  });

  test("cambiar el idioma por defecto intercambia las columnas y vuelve", () => {
    const w = ordenarIdiomas(libro("Español (es)"));
    const antes = structuredClone(w);
    cambiarIdiomaPrincipal(w, "English (en)");
    expect(w.survey.columns).toEqual(["type", "name", "label", "label::Español (es)", "hint::Español (es)", "hint"]);
    expect(w.settings.rows[0]![1]).toBe("English (en)");
    cambiarIdiomaPrincipal(w, "Español (es)");
    expect(w).toEqual(antes);
    cambiarIdiomaPrincipal(w, "Français (fr)");
    expect(w).toEqual(antes);
  });

  test("avisa solo si hay más de un idioma", () => {
    expect(avisoDeIdiomas(ordenarIdiomas(libro("Español (es)")))).toContain("La traducción a English (en) se conserva");
    const uno = { ...libro(""), survey: { columns: ["type", "name", "label"], rows: [] }, choices: { columns: ["name", "label"], rows: [] } };
    expect(avisoDeIdiomas(uno)).toBeNull();
  });
});
