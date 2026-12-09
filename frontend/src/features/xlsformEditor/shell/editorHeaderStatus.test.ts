import { describe, expect, it, test } from "vitest";
import type { XlsformFormPublication } from "../../../api/xlsformEditor";
import type { BuilderDiagnostic } from "../types";
import { deriveEditorHeaderStatus } from "./editorHeaderStatus";
import { buildSuiteMetrics, countFieldsInOutline, formatFieldSectionPair } from "./editorMetrics";

function publication(blockers: XlsformFormPublication["blockers"]): XlsformFormPublication {
  return {
    status: blockers.length ? "blocked" : "draft",
    draft_content_sha256: "abc",
    latest_revision: null,
    blockers,
    warnings: [],
    bound_bases: [],
    can_publish: blockers.length === 0,
    can_delete: true,
  } as XlsformFormPublication;
}

const logicPending = {
  id: "logic_pending_manual_confirmation",
  title: "Lógica pendiente",
  detail: "Confirma la lógica",
} as XlsformFormPublication["blockers"][number];

describe("deriveEditorHeaderStatus (U10)", () => {
  it('no dice "Sin avisos" si la lógica está pendiente de confirmación', () => {
    const status = deriveEditorHeaderStatus([], publication([logicPending]));
    expect(status.label).toBe("Revisa la lógica");
    expect(status.tone).toBe("warn");
    expect(status.logicStepPending).toBe(true);
  });

  it("recién importado, sin publication cargada: la procedencia pendiente basta", () => {
    const source = { kind: "surveymonkey", original_name: "x", logic_status: "pending_manual_confirmation" };
    const status = deriveEditorHeaderStatus([], null, source);
    expect(status.label).toBe("Revisa la lógica");
    expect(status.tone).toBe("warn");
    // Con la publicación vigente y sin blocker, una lógica ya confirmada no avisa.
    expect(deriveEditorHeaderStatus([], publication([]), { ...source, logic_confirmed_at: "2026-10-14" }).label)
      .toBe("Sin avisos");
  });

  it('"Sin avisos" sólo sin diagnósticos ni pasos pendientes', () => {
    expect(deriveEditorHeaderStatus([], publication([])).label).toBe("Sin avisos");
    expect(deriveEditorHeaderStatus([], null).tone).toBe("ok");
  });

  it("un error local manda sobre el paso pendiente", () => {
    const diag = { id: "x", level: "error", title: "t", detail: "d" } as BuilderDiagnostic;
    const status = deriveEditorHeaderStatus([diag], publication([logicPending]));
    expect(status.tone).toBe("error");
    expect(status.label).toBe("1 error");
    expect(status.logicStepPending).toBe(true);
  });

  it("cuenta una corrección remota que no está entre los diagnósticos locales", () => {
    const remote = { id: "dup_names", title: "Nombres repetidos", detail: "d" } as XlsformFormPublication["blockers"][number];
    const status = deriveEditorHeaderStatus([], publication([remote]));
    expect(status.tone).toBe("error");
    expect(status.publicationErrors).toHaveLength(1);
  });
});

describe("editorMetrics (U8)", () => {
  it("cuenta secciones (grupos y repeticiones), nunca piezas", () => {
    const outline = [
      { kind: "section" }, { kind: "question" }, { kind: "note" }, { kind: "calculate" }, { kind: "repeat" },
    ];
    const metrics = buildSuiteMetrics({ outline } as never, 3, []);
    expect(metrics.sections).toBe(2);
    expect(formatFieldSectionPair(1, 1)).toBe("1 campo, 1 sección");
  });

  it("campos = variables que reciben respuesta: sin notas ni `_other` con madre (= import y campañas)", () => {
    const node = (kind: string, name: string, base = "text") => ({ kind, name, typeInfo: { base } });
    const outline = [
      node("section", "pag1", "begin_group"),
      node("note", "nota_pag1_1", "note"),
      node("question", "p1", "select_one"),
      node("question", "p3", "select_one"),
      node("question", "p3_other"),
      node("question", "p13_1", "select_one"),
      node("question", "p13_2", "select_one"),
      node("calculate", "c1", "calculate"),
    ];
    const metrics = buildSuiteMetrics({ outline } as never, 0, []);
    expect(countFieldsInOutline(outline as never)).toBe(5);
    expect(formatFieldSectionPair(5, metrics.sections)).toBe("5 campos, 1 sección");
  });

  it('preguntas (cabecera y Resumen): sin notas, cálculos ni metadatos, con el "Otro" que se pregunta', () => {
    const node = (kind: string, name: string, base = "text") => ({ kind, name, typeInfo: { base } });
    const outline = [
      node("question", "inicio", "start"),
      node("note", "n1", "note"),
      node("question", "p1", "select_one"),
      node("question", "p1_other"),
      node("calculate", "c1", "calculate"),
    ];
    expect(buildSuiteMetrics({ outline } as never, 0, []).fields).toBe(2);
  });
});

describe("conteos de la cabecera que el Resumen repite (E9)", () => {
  const d = (level: "error" | "warn" | "info", id: string) => ({ id, level, title: id, detail: "" });
  it("errores locales y avisos con el mismo número que el rótulo (lo informativo no cuenta como aviso)", () => {
    const status = deriveEditorHeaderStatus([d("error", "a"), d("error", "b"), d("warn", "c"), d("info", "e")] as never, null);
    expect(status.label).toBe("2 errores");
    expect(status.errorCount).toBe(2);
    expect(status.avisoCount).toBe(1);
  });
});

describe("deriveEditorHeaderStatus con la lógica hecha fuera", () => {
  const declarada = {
    kind: "surveymonkey",
    original_name: "x",
    logic_status: "external_declared",
    logic_confirmed_at: "2026-10-14",
    logic_external: { herramienta: "SPSS", nota: "", declarada_en: "2026-10-14" },
  };

  it('rótulo neutro con el programa, nunca "Revisa la lógica"', () => {
    const status = deriveEditorHeaderStatus([], publication([]), declarada);
    expect(status.tone).toBe("neutral");
    expect(status.label).toBe("Lógica: fuera de Prosecnur (SPSS)");
    expect(status.logicStepPending).toBe(false);
    expect(status.logicaExterna?.herramienta).toBe("SPSS");
  });

  it("una publicación cargada antes de declarar no reabre el paso de lógica", () => {
    const status = deriveEditorHeaderStatus([], publication([logicPending]), declarada);
    expect(status.label).not.toBe("Revisa la lógica");
    expect(status.logicStepPending).toBe(false);
  });

  it("los avisos del workbook siguen teniendo precedencia", () => {
    const warn = { id: "w1", level: "warn", message: "x" } as unknown as BuilderDiagnostic;
    const status = deriveEditorHeaderStatus([warn], publication([]), declarada);
    expect(status.label).toBe("1 aviso");
    expect(status.logicaExterna).not.toBeNull();
  });
});

describe("una sola revisión del formulario (F13 y F14 de la auditoría)", () => {
  const bloqueo = (id: string, rowIndex: number) =>
    ({ id, title: id, detail: "d", rowIndex }) as XlsformFormPublication["blockers"][number];
  const locales = [
    { id: "duplicate-name-sexo_m", level: "error", rowIndex: 4, title: "repetido", detail: "" },
    { id: "catalog-empty-6", level: "error", rowIndex: 6, title: "lista vacía", detail: "" },
    { id: "unmatched-end-9", level: "warn", rowIndex: 9, title: "cierre suelto", detail: "" },
  ] as BuilderDiagnostic[];

  test("las correcciones que repiten un diagnóstico local no se listan ni se cuentan dos veces", () => {
    const status = deriveEditorHeaderStatus(locales, publication([
      bloqueo("name-duplicate-sexo_m", 4),
      bloqueo("select-missing-list-6-lista_que_no_existe", 6),
      bloqueo("orphan-end-9", 9),
    ]));
    expect(status.publicationErrors).toEqual([]);
    expect(status.revision).toHaveLength(3);
    // El cierre suelto que el servidor bloquea sube a error: la cabecera y la lista dicen 3.
    expect(status.label).toBe("3 errores");
    expect(status.revision.filter((d) => d.level === "error")).toHaveLength(3);
  });

  test("una corrección sin par local se suma al mismo número de la cabecera y entra a la lista", () => {
    const status = deriveEditorHeaderStatus(locales.slice(0, 2), publication([bloqueo("mismatch-end-11", 11)]));
    expect(status.publicationErrors.map((b) => b.id)).toEqual(["mismatch-end-11"]);
    expect(status.label).toBe("3 errores");
    expect(status.revision.filter((d) => d.level === "error")).toHaveLength(3);
  });
});

describe("formulario recién creado (F18 de la auditoría)", () => {
  const sinId = { id: "settings-id", level: "error", title: "Falta el ID", detail: "" } as BuilderDiagnostic;
  test("sin preguntas y con solo los ajustes pendientes, la cabecera queda neutra", () => {
    const status = deriveEditorHeaderStatus([sinId], null, null, { vacio: true });
    expect(status.tone).toBe("neutral");
    expect(status.label).toBe("Formulario vacío");
    expect(status.revision).toHaveLength(1);
  });
  test("con preguntas, o con otro error, vuelve el rojo", () => {
    expect(deriveEditorHeaderStatus([sinId], null, null, { vacio: false }).label).toBe("1 error");
    const otro = { id: "unclosed-3", level: "error", title: "Sección sin cierre", detail: "" } as BuilderDiagnostic;
    expect(deriveEditorHeaderStatus([sinId, otro], null, null, { vacio: true }).label).toBe("2 errores");
  });
});

describe("revisión del servidor anterior a la última edición (ítem 82)", () => {
  const bloqueo = { id: "select-missing-list-6-estado", title: "Falta la lista", detail: "d", rowIndex: 6 } as XlsformFormPublication["blockers"][number];

  test("al elegir una lista, la corrección que trae la revisión vieja no se anuncia", () => {
    const status = deriveEditorHeaderStatus([], publication([bloqueo]), null, { revisionAlDia: false });
    expect(status.publicationErrors).toEqual([]);
    expect(status.label).not.toMatch(/corrección/);
  });

  test("si la revisión que llega después de guardar sigue con el error, sale", () => {
    const status = deriveEditorHeaderStatus([], publication([bloqueo]), null, { revisionAlDia: true });
    expect(status.label).toBe("1 corrección pendiente");
  });

  test("un error local se anuncia aunque la revisión esté por llegar", () => {
    const local = [{ id: "catalog-empty-6", level: "error", rowIndex: 6, title: "lista vacía", detail: "" }] as BuilderDiagnostic[];
    expect(deriveEditorHeaderStatus(local, publication([bloqueo]), null, { revisionAlDia: false }).label).toBe("1 error");
  });
});
