// Modelo de la zona "Opciones que se muestran". Mata: una forma con el control de otra (la matriz de cascada en un filtro
// de marcadas, que escribía en `name`), la línea "según" con el código interno en vez de la pregunta, una opción
// asignada a un código que la pregunta no tiene leída como "con piur", y un umbral vacío leído como 0.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { analizarFiltro } from "./modeloFiltros";
import { algunaRespuesta, atajosNumero, controlDe, cuentaPorRespuesta, enumerar, notaCascada, segunDe, valoresAsignados } from "./modeloZona";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["select_one dep", "dep", "¿En qué departamento vive?", ""],
      ["select_one prov", "prov", "¿En qué provincia?", "dep = ${dep}"],
      ["select_multiple medios", "usa", "¿Qué medios usa?", ""],
      ["rank medios", "orden", "Ordene los medios que usa", "selected(${usa}, name) or name = 'otro'"],
      ["integer", "edad", "¿Cuántos años tiene?", ""],
      ["select_one programa", "programa", "¿A qué programa postula?", "edad_min <= ${edad}"],
      ["select_one sino", "trabaja", "¿Trabaja?", ""],
      ["select_one sino", "estudia", "¿Estudia?", ""],
      ["select_multiple apoyo", "apoyo", "¿Qué apoyos le interesan?", "selected(filter_trabaja, ${trabaja}) or selected(filter_estudia, ${estudia}) or name = 'ninguno'"],
      ["select_one pais", "pais", "¿Nacionalidad?", "frecuente = 'si'"],
      ["select_one medios", "medio_lima", "¿Por cuál medio se enteró?", "(${dep} = 'lima' and (name = 'boletin' or name = 'web'))"],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label", "dep", "edad_min", "filter_trabaja", "filter_estudia", "frecuente"],
    rows: [
      ["dep", "lima", "Lima", "", "", "", "", ""], ["dep", "cusco", "Cusco", "", "", "", "", ""], ["dep", "piura", "Piura", "", "", "", "", ""],
      ["prov", "lima_p", "Lima", "lima", "", "", "", ""], ["prov", "canete", "Cañete", "lima", "", "", "", ""],
      ["prov", "cusco_p", "Cusco", "cusco", "", "", "", ""], ["prov", "sullana", "Sullana", "piur", "", "", "", ""], ["prov", "suelta", "Suelta", "", "", "", "", ""],
      ["medios", "boletin", "Boletín", "", "", "", "", ""], ["medios", "web", "Web", "", "", "", "", ""], ["medios", "otro", "Otro", "", "", "", "", ""],
      ["programa", "jovenes", "Jóvenes", "", "18", "", "", ""], ["programa", "adultos", "Adultos", "", "30", "", "", ""], ["programa", "sin", "Sin número", "", "", "", "", ""],
      ["sino", "1", "Sí", "", "", "", "", ""], ["sino", "2", "No", "", "", "", "", ""],
      ["apoyo", "horario", "Horario", "", "", "1", "", ""], ["apoyo", "beca", "Beca", "", "", "", "1", ""], ["apoyo", "ninguno", "Ninguno", "", "", "", "", ""],
      ["pais", "per", "Perú", "", "", "", "", "si"], ["pais", "chl", "Chile", "", "", "", "", ""],
    ],
  },
  settings: { columns: [], rows: [] },
};
const structure = parseBuilderStructure(wb.survey);
const filtro = (n: string) => analizarFiltro({ structure, choices: wb.choices }, structure.outline.find((x) => x.name === n)!.rowIndex)!;
const op = (n: string, c: string) => filtro(n).opciones.find((o) => o.codigo === c)!;

describe("control y línea de cada forma", () => {
  it.each([
    ["prov", "cascada", "Según la respuesta a ¿En qué departamento vive?"],
    ["orden", "marcadas", "Lo marcado en ¿Qué medios usa?"],
    ["programa", "numero", "Según el número de ¿Cuántos años tiene?"],
    ["apoyo", "opcion", "Según 2 preguntas"],
    ["pais", "fijo", "Siempre las mismas opciones"],
    ["medio_lima", "ninguno", "Según ¿En qué departamento vive?"],
  ])("%s: %s", (n, control, segun) => {
    expect(controlDe(filtro(n))).toBe(control);
    expect(segunDe(filtro(n))).toBe(segun);
  });
});

describe("opciones de una cascada", () => {
  const madre = () => filtro("prov").entradas[0]!;
  it("dice con qué otra respuesta aparece, o que no tiene ninguna", () => {
    expect(valoresAsignados(filtro("prov"), wb.choices, op("prov", "cusco_p"))).toEqual(["cusco"]);
    expect(notaCascada(filtro("prov"), wb.choices, op("prov", "cusco_p"), "lima", madre())).toBe("con Cusco");
    expect(notaCascada(filtro("prov"), wb.choices, op("prov", "lima_p"), "lima", madre())).toBe("");
    expect(notaCascada(filtro("prov"), wb.choices, op("prov", "suelta"), "lima", madre())).toBe("sin respuesta asignada");
  });
  it("un código que la pregunta no tiene se dice como tal, no como una respuesta", () => {
    expect(notaCascada(filtro("prov"), wb.choices, op("prov", "sullana"), "lima", madre())).toBe('asignada a "piur", que no es una respuesta');
  });
  it("cuenta cuántas opciones deja ver cada respuesta", () => {
    const a = filtro("prov");
    expect([...cuentaPorRespuesta(a, wb.choices, a.entradas[0]!, { dep: "lima" })!]).toEqual([["lima", 2], ["cusco", 1], ["piura", 0]]);
  });
});

describe("pregunta numérica", () => {
  it("los atajos son los umbrales y el anterior al más bajo; una opción sin número no cuenta como 0", () => {
    expect(atajosNumero(filtro("programa"), wb.choices, "edad_min")).toEqual([17, 18, 30]);
  });
});

describe("piezas de texto", () => {
  it("enumera con coma e y", () => {
    expect(enumerar(["Lima"])).toBe("Lima");
    expect(enumerar(["Lima", "Cusco", "Piura"])).toBe("Lima, Cusco y Piura");
  });
  it("sabe si se respondió algo", () => {
    expect(algunaRespuesta(filtro("programa"), { edad: "" })).toBe(false);
    expect(algunaRespuesta(filtro("programa"), { edad: "35" })).toBe(true);
    expect(algunaRespuesta(filtro("orden"), { usa: [] })).toBe(false);
  });
});

describe("conteos con listas grandes (B4)", () => {
  it("una cascada de 200 provincias por 2000 distritos tiene conteos sin evaluar 400 mil veces", () => {
    const deps = Array.from({ length: 200 }, (_, i) => String(i + 1).padStart(4, "0"));
    const rows: string[][] = deps.map((d) => ["prov", d, `Provincia ${d}`, ""]);
    for (let i = 0; i < 2000; i += 1) rows.push(["dist", `${deps[i % 200]}${String(i).padStart(4, "0")}`, `Distrito ${i}`, deps[i % 200]!]);
    rows.push(["dist", "9999", "No sabe", ""]);
    const grande: XlsformEditorWorkbook = {
      survey: { columns: ["type", "name", "label", "choice_filter"], rows: [["select_one prov", "prov", "Provincia", ""], ["select_one dist", "dist", "Distrito", "prov = ${prov} or name = '9999'"]] },
      choices: { columns: ["list_name", "name", "label", "prov"], rows },
      settings: { columns: [], rows: [] },
    } as unknown as XlsformEditorWorkbook;
    const s = parseBuilderStructure(grande.survey);
    const a = analizarFiltro({ structure: s, choices: grande.choices }, s.outline.find((x) => x.name === "dist")!.rowIndex)!;
    const cuenta = cuentaPorRespuesta(a, grande.choices, a.entradas[0]!, {});
    expect(cuenta?.size).toBe(200);
    // 10 distritos por provincia más "No sabe", que se ve siempre.
    expect(cuenta?.get("0001")).toBe(11);
  });
});
