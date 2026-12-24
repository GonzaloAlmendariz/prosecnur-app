import { describe, expect, test } from "vitest";
import type { ArregloDiagnostico, XlsformEditorSheet, XlsformEditorWorkbook } from "../types";
import { crearManejadoresHojas } from "../state/manejadoresHojas";
import { buildXlsformIndex } from "./buildIndex";
import { CASOS_CONVERSOR, type CasoConversor } from "./casosConversor.fixture";
import { buildDiagnostics } from "./diagnostics";
import { conPendientes } from "./pendientes";
import { citasRotas, masParecido, motivoParametros } from "./reglasConversor";
import { leerXPath } from "./xpath";

const hoja = (name: string, columnas: string[], filas: Record<string, string>[]): XlsformEditorSheet => {
  const columns = [...new Set([...columnas, ...filas.flatMap((f) => Object.keys(f))])];
  return { name, columns, rows: filas.map((f) => columns.map((c) => f[c] ?? "")) };
};

function libro(caso: Pick<CasoConversor, "survey" | "choices" | "listaPropia">): XlsformEditorWorkbook {
  const yn = [{ list_name: "yn", name: "1", label: "Sí" }, { list_name: "yn", name: "2", label: "No" }];
  return {
    survey: hoja("survey", ["type", "name", "label"], caso.survey.map(([type, name, label, otras]) => ({ type, name, label, ...otras }))),
    choices: hoja("choices", ["list_name", "name", "label"], [...(caso.listaPropia ? [] : yn), ...(caso.choices ?? [])]),
    settings: hoja("settings", [], [{ form_title: "Prueba", form_id: "prueba", version: "1" }]),
  };
}

const revisar = (w: XlsformEditorWorkbook) => buildDiagnostics(w, buildXlsformIndex(w));
const b: CasoConversor["survey"] = [["integer", "edad", "Edad"], ["select_one yn", "si", "Sí o no"]];

/** Reglas propias, más estrictas que el conversor: nombres que después rompen el análisis y comillas de Word. */
const MAS_ESTRICTO = new Set([
  "nombre duplicado en grupos distintos", "nombre con tilde", "nombre con eñe", "nombre con guion", "nombre con punto",
  "comillas tipográficas",
]);
/** Los avisa el servidor (`xlsform_editor_validate`). */
const EN_EL_SERVIDOR = new Set(["sin nombre", "grupo sin nombre", "grupo sin cerrar", "cierre sin grupo", "cierre cruzado"]);

describe("la revisión coincide con el validador oficial", () => {
  test.each(CASOS_CONVERSOR.filter((c) => !EN_EL_SERVIDOR.has(c.caso)))("$caso", (caso) => {
    const errores = revisar(libro(caso)).filter((d) => d.level === "error");
    if (caso.acepta && !MAS_ESTRICTO.has(caso.caso)) expect(errores.map((d) => d.title)).toEqual([]);
    else expect(errores.length).toBeGreaterThan(0);
  });
});

function arreglar(w: XlsformEditorWorkbook, arreglo: ArregloDiagnostico | undefined): XlsformEditorWorkbook {
  expect(arreglo).toBeDefined();
  const copia = structuredClone(w);
  crearManejadoresHojas((mutar) => mutar(copia), () => {}).aplicarArreglo(arreglo!);
  return copia;
}

describe("correcciones de un clic", () => {
  test.each<[string, CasoConversor["survey"], CasoConversor["choices"]]>([
    ["sección vacía", [...b, ["begin_group", "g", "Vivienda"], ["end_group", "", ""]], []],
    ["código con espacio", [["select_multiple yn", "m", "M"], ["text", "z", "Z", { relevant: "selected(${m}, 'a b')" }]], [{ list_name: "yn", name: "a b", label: "Quizá" }]],
    ["cita con una letra de más", [...b, ["text", "z", "Hola ${edadd}"]], []],
    ["cita con espacios", [...b, ["text", "z", "Hola ${ edad }"]], []],
    ["cita sin cerrar", [...b, ["text", "z", "Hola ${edad"]], []],
    ["función mal escrita", [...b, ["text", "z", "Z", { relevant: "Selected(${si}, '1')" }]], []],
    ["operadores de otro lenguaje", [...b, ["text", "z", "Z", { relevant: "${edad} == 1 && ${si} <> '1'" }]], []],
    ["código como número", [...b, ["text", "z", "Z", { relevant: "selected(${si}, 1)" }]], []],
    ["nombre reservado", [...b, ["text", "meta", "Z"], ["text", "z", "Z", { relevant: "${meta} != ''" }]], []],
  ])("%s", (_, survey, choices) => {
    const w = libro({ survey, choices });
    const error = revisar(w).find((d) => d.level === "error")!;
    const corregido = arreglar(w, error.arreglo);
    expect(revisar(corregido).filter((d) => d.level === "error").map((d) => d.title)).toEqual([]);
  });

  test("un código sin comillas es un aviso y se corrige si está en la lista", () => {
    const w = libro({ survey: [["select_one yn", "si", "Sí"], ["text", "z", "Z", { relevant: "${si} = acepta" }]], choices: [{ list_name: "yn", name: "acepta", label: "Acepta" }] });
    const d = revisar(w).find((x) => x.id.startsWith("codigo-sin-comillas"))!;
    expect(d.level).toBe("warn");
    expect(arreglar(w, d.arreglo).survey.rows[1]).toContain("${si} = 'acepta'");
  });
});

describe("orden de las condiciones", () => {
  test("el ciclo que pasa por una sección nombra lo que interviene", () => {
    const w = libro({ survey: [
      ["select_one yn", "consentimiento", "C", { relevant: "${distrito} != ''" }],
      ["begin_group", "datos", "Datos", { relevant: "${consentimiento} = '1'" }], ["text", "distrito", "D"], ["end_group", "", ""],
    ] });
    const ciclos = revisar(w).filter((d) => d.id.startsWith("cycle-"));
    expect(ciclos).toHaveLength(1);
    expect(ciclos[0]!.detail).toContain("consentimiento depende de distrito, distrito está en la sección datos, datos depende de consentimiento");
  });

  test("una condición posterior avisa, se corrige colocándola después y se puede dar por revisada", () => {
    const w = libro({ survey: [["text", "motivo", "Motivo", { relevant: "${edad} > 17" }], ["text", "x", "X"], ["integer", "edad", "Edad"], ["text", "fin", "Fin"]] });
    const d = revisar(w).find((x) => x.id.startsWith("condicion-posterior"))!;
    expect(d.level).toBe("warn");
    const movida = arreglar(w, d.arreglo);
    expect(movida.survey.rows.map((f) => f[1])).toEqual(["x", "edad", "motivo", "fin"]);
    const pendiente = (l: XlsformEditorWorkbook) => revisar(l).some((x) => x.id.startsWith("condicion-posterior"));
    expect(pendiente(movida)).toBe(false);
    const revisada = arreglar(w, d.revisar);
    expect(pendiente(revisada)).toBe(false);
    // Si la condición pasa a depender de otra pregunta, el aviso vuelve.
    revisada.survey.rows[0]![revisada.survey.columns.indexOf("relevant")] = "${fin} != ''";
    expect(pendiente(revisada)).toBe(true);
  });

  test("depender de un cálculo posterior no avisa", () => {
    const w = libro({ survey: [...b, ["text", "z", "Z", { relevant: "${k} > 1" }], ["calculate", "k", "", { calculation: "${edad} + 1" }]] });
    expect(revisar(w).filter((d) => d.level !== "info")).toEqual([]);
  });
});

describe("pendientes de la pregunta abierta", () => {
  test("lo que falta en la abierta no cuenta como error, y sí al dejarla", () => {
    const w = libro({ survey: [...b, ["select_one", "nueva", ""]] });
    const index = buildXlsformIndex(w);
    const d = buildDiagnostics(w, index);
    expect(d.filter((x) => x.level === "error")).toHaveLength(2);
    const abierta = conPendientes(d, index.structure.byRow.get(2)!);
    expect(abierta.filter((x) => x.level === "error")).toHaveLength(0);
    expect(abierta.filter((x) => x.pendiente)).toHaveLength(2);
    expect(conPendientes(d, index.structure.byRow.get(0)!)).toEqual(d);
  });
});

describe("piezas", () => {
  test("lee la gramática de ODK", () => {
    for (const e of ["-(${a} + 1) * 2 div 3 mod 4", "../p1 = 'x' or not(${b})", "instance('x')/root/item[name = ${a}]/label", ". >= 0 and . <= 100", "count(${r}[a > 1])", "position(..)", "* | @id"]) {
      expect([e, leerXPath(e).error]).toEqual([e, null]);
    }
    expect(leerXPath("${a} > 1 y ${b}").error?.texto).toBe("y ${b}");
    expect(leerXPath("if(${a}, 1, )").error).not.toBeNull();
  });

  test("propone solo un candidato claro", () => {
    expect(masParecido("edda", ["edad", "sexo"])).toBeNull();
    expect(masParecido("distritos", ["distrito", "provincia"])).toBe("distrito");
    expect(masParecido("pregunta_9", ["pregunta_1", "pregunta_2"])).toBeNull();
  });

  test("parámetros y citas", () => {
    expect(motivoParametros("range", "start=1, end=5; step=1")).toBeNull();
    expect(motivoParametros("integer", "cualquiera=1")).toBeNull();
    expect(motivoParametros("select_one", "randomize=si")).toContain("true o false");
    expect(citasRotas("Vale ${last-saved#edad} y ${edad}", (n) => n === "edad")).toEqual([]);
  });
});
