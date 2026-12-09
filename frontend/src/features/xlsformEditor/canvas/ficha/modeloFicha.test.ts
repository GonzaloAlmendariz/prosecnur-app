// Modelo de la ficha. Mata: elegir una apariencia que borra los tokens que la ficha no maneja, una variante importada
// (`horizontal`) que no se reconoce como «En una fila», un cambio de tipo que no avisa que la lista queda sin uso y un
// conteo de referencias que no coincide con lo que reescribe el renombre.
import { describe, expect, test } from "vitest";
import { aparienciaActiva, aparienciaAjena, aparienciasDe, avisosDeFicha, conApariencia, contarReferencias, etiquetaEscrita, focoParaPestana, listaQueSePierde } from "./modeloFicha";

describe("apariencia en la plataforma", () => {
  test("cada tipo ofrece sus opciones; uno sin variantes, ninguna", () => {
    expect(aparienciasDe("select_one")?.map((o) => o.valor)).toEqual(["", "likert", "minimal", "columns-pack", "autocomplete", "label", "list-nolabel"]);
    expect(aparienciasDe("select_multiple")?.map((o) => o.valor)).toEqual(["", "minimal", "columns-pack", "autocomplete", "label", "list-nolabel"]);
    expect(aparienciasDe("integer")?.map((o) => o.valor)).toEqual(["", "thousands-sep"]);
    expect(aparienciasDe("geopoint")?.map((o) => o.valor)).toEqual(["", "placement-map"]);
    expect(aparienciasDe("begin_repeat")?.length).toBe(3);
    expect(aparienciasDe("note")).toBeNull();
  });
  test("reconoce variantes importadas", () => {
    expect(aparienciaActiva("select_one", "horizontal-compact")).toBe("columns-pack");
    expect(aparienciaActiva("select_one", "")).toBe("");
    expect(aparienciaActiva("text", "multiline")).toBe("multiline");
  });
  test("elegir otra conserva lo que la ficha no maneja", () => {
    expect(conApariencia("select_one", "minimal quick", "autocomplete")).toBe("quick autocomplete");
    expect(conApariencia("select_one", "minimal quick", "")).toBe("quick");
    expect(aparienciaAjena("select_one", "minimal quick")).toEqual(["quick"]);
    expect(conApariencia("select_one", "minimal quick", "likert")).toBe("quick likert");
  });
});

describe("cambiar el tipo y renombrar", () => {
  const nodo = { typeInfo: { raw: "select_one si_no", base: "select_one", listName: "si_no" } };
  test("dejar de ser selección pierde la lista", () => {
    expect(listaQueSePierde(nodo, "text", 1)).toEqual({ lista: "si_no", quedaSinUso: true });
    expect(listaQueSePierde(nodo, "text", 3)).toEqual({ lista: "si_no", quedaSinUso: false });
    expect(listaQueSePierde(nodo, "select_multiple", 1)).toBeNull();
  });
  test("cuenta las celdas que citan el código", () => {
    const survey = { name: "survey", columns: ["type", "name", "relevant", "label"], rows: [["integer", "edad", "", ""], ["text", "b", "${edad} > 18 and ${edad} < 60", "Tienes ${edad}"]] };
    expect(contarReferencias(survey, "edad")).toBe(2);
    expect(contarReferencias(survey, "nadie")).toBe(0);
  });
  test("la Lógica abre una sección por su fila", () => {
    expect(focoParaPestana("logica", { kind: "section", name: "s", rowIndex: 4 })).toBe("seccion:4");
    expect(focoParaPestana("restricciones", { kind: "question", name: "edad", rowIndex: 2 })).toBe("edad");
  });
});

describe("avisos de la ficha (E11b)", () => {
  const avisos = [{ id: "catalog-empty-3" }, { id: "catalog-missing-3" }, { id: "duplicate-name-p1" }];
  test("en una selección, la tarjeta de Respuesta ya dice que falta la lista o sus opciones", () => {
    expect(avisosDeFicha(avisos, "select_multiple").map((a) => a.id)).toEqual(["duplicate-name-p1"]);
  });
  test("en otro tipo se muestran todos", () => {
    expect(avisosDeFicha(avisos, "text")).toHaveLength(3);
  });
});

describe("etiqueta escrita en la fila", () => {
  test("no muestra el código como etiqueta cuando la fila no tiene", () => {
    const survey = { columns: ["type", "name", "label"], rows: [["calculate", "cj_t1A_edad", ""], ["text", "p1", "¿Nombre?"]] };
    expect(etiquetaEscrita(survey, { rowIndex: 0, label: "cj_t1A_edad" })).toBe("");
    expect(etiquetaEscrita(survey, { rowIndex: 1, label: "¿Nombre?" })).toBe("¿Nombre?");
    expect(etiquetaEscrita({ columns: ["type", "name", "label::English (en)"], rows: [["text", "p1", "Name?"]] }, { rowIndex: 0, label: "Name?" })).toBe("Name?");
  });
});

describe("vacío de la condición (recorrido 2026-12-08)", () => {
  test("con una condición heredada no dice que aparece siempre", async () => {
    const { vacioDeCondicion } = await import("./ReglasFicha");
    expect(vacioDeCondicion(false, true)).toBe("Sin condición propia: aparece cuando aparece su sección.");
    expect(vacioDeCondicion(true, true)).toBe("Sin condición propia: aparece cuando aparece la sección que la contiene.");
    expect(vacioDeCondicion(false, false)).toBe("Sin condición: aparece siempre.");
  });
});

test("sin texto: la ficha no repite el aviso si el campo de texto está a la vista", () => {
  const avisos = [{ id: "label-12" }, { id: "duplicate-name-p1" }];
  expect(avisosDeFicha(avisos, "text", true).map((a) => a.id)).toEqual(["duplicate-name-p1"]);
  // Pregunta de experimento: el texto se edita en Experimentos y el aviso se queda.
  expect(avisosDeFicha(avisos, "text", false).map((a) => a.id)).toEqual(["label-12", "duplicate-name-p1"]);
});
