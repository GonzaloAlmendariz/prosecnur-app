import { afterEach, describe, expect, test, vi } from "vitest";
import { savedAtMs } from "../../../api/xlsformEditor";
import { apiXlsformFormSave, type ChoiceCodeMap, type SurveyMonkeyVisualLogicRule } from "../../../api/client";
import type { XlsformEditorWorkbook } from "../types";
import {
  createPersistenceScheduler,
  deleteForm,
  deriveFormName,
  fnv1a32Hex,
  getActiveForm,
  legacyScopeKey,
  listForms,
  loadForm,
  loadSnapshot,
  migrateLegacySingleForm,
  reconcileSnapshotWithBackend,
  renameForm,
  syncFormToBackend,
  guardarFormularioEnServidor,
  saveForm,
  saveSnapshot,
  scopeKey,
  setActiveForm,
  upsertLibraryEntry,
  type PersistedSnapshot,
  workbookHasSurveyMonkeyLogic,
} from "./persistence";

vi.mock("../../../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../api/client")>();
  return {
    ...actual,
    apiXlsformFormSave: vi.fn(async () => ({ ok: true })),
  };
});

function workbook(label: string, surveyMonkeyLogic: XlsformEditorWorkbook["surveyMonkeyLogic"] = null): XlsformEditorWorkbook {
  return {
    survey: {
      name: "survey",
      columns: ["type", "name", "label"],
      rows: [["text", "p1", label]],
    },
    choices: {
      name: "choices",
      columns: ["list_name", "name", "label"],
      rows: [],
    },
    settings: {
      name: "settings",
      columns: ["form_title", "form_id"],
      rows: [["Demo", "demo"]],
    },
    paper: null,
    diagnostico: null,
    surveyMonkeyLogic,
  };
}

function snapshot(
  book: XlsformEditorWorkbook,
  savedAt: number,
  sourceName = "XLSF_MECA.xlsx",
): PersistedSnapshot {
  return {
    workbook: book,
    savedAt,
    sourceName,
    sourceKind: "xlsform",
    hallazgos: [],
  };
}

function makeStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const advancedRule = {
  id: "a1",
  texto: "Q7 NOT IN [C4, C5] => Ocultar P8",
  texto_humano: "Si p7 no esta en esas opciones, ocultar p8.",
  kobo_expr: "selected(${p7}, '4') or selected(${p7}, '5')",
};

const visualRule: SurveyMonkeyVisualLogicRule = {
  id: "v1",
  variableRef: "Q0001",
  variableLabel: "p1: consentimiento",
  choices: [
    {
      choiceName: "2",
      choiceLabel: "No",
      choiceIndex: 2,
      action: { kind: "end" },
    },
  ],
};

const choiceMap: ChoiceCodeMap = {
  variable: "p27",
  label: "Actividades laborales",
  type: "select_multiple",
  list_name: "lst_p27",
  status: "manual_editor",
  high_confidence: true,
  requires_confirmation: false,
  mappings: [
    {
      source_code: "1",
      source_column: "",
      source_label: "No me encuentro laborando",
      xls_code: "8",
      xls_label: "No me encuentro laborando",
      match: "manual_editor",
    },
  ],
};

function logic({
  advanced = [advancedRule],
  visual = [visualRule],
  maps = [choiceMap],
  overrides = { "27": ["No me encuentro laborando"] },
}: {
  advanced?: (typeof advancedRule)[];
  visual?: SurveyMonkeyVisualLogicRule[];
  maps?: ChoiceCodeMap[];
  overrides?: Record<string, string[]>;
} = {}): NonNullable<XlsformEditorWorkbook["surveyMonkeyLogic"]> {
  return {
    rules: advanced,
    advanced_rules: advanced,
    visual_rules: visual,
    choice_order_overrides: overrides,
    choice_code_maps: maps,
  };
}

describe("SurveyMonkey logic persistence reconciliation", () => {
  test("trata surveyMonkeyLogic vacio serializado desde R como sin logica", () => {
    expect(workbookHasSurveyMonkeyLogic(workbook("local", {} as never))).toBe(false);
  });

  test("recupera la logica del .pulso cuando localStorage la perdio", () => {
    // Local más nuevo (edición sin subir) pero sin la lógica: se rellena del .pulso.
    const local = snapshot(workbook("local snapshot", {} as never), 300);
    const remote = snapshot(workbook("remote pulso", logic()), 200);

    const out = reconcileSnapshotWithBackend(local, remote);

    expect(out?.workbook.survey.rows[0][2]).toBe("local snapshot");
    expect(out?.savedAt).toBe(300);
    expect(out?.workbook.surveyMonkeyLogic?.advanced_rules).toHaveLength(1);
    expect(out?.workbook.surveyMonkeyLogic?.visual_rules).toHaveLength(1);
    expect(out?.workbook.surveyMonkeyLogic?.choice_code_maps?.[0].variable).toBe("p27");
  });

  test("no pisa reglas locales ya presentes, solo rellena piezas faltantes", () => {
    const localRule = {
      id: "local",
      texto: "Q1 = C2 => Fin de encuesta.",
      texto_humano: "Si responde no, termina.",
      kobo_expr: "${p1} != '2'",
    };
    const local = snapshot(workbook("local", logic({
      advanced: [localRule],
      visual: [],
      maps: [],
      overrides: {},
    })), 300);
    const remote = snapshot(workbook("remote", logic()), 200);

    const out = reconcileSnapshotWithBackend(local, remote);

    expect(out?.workbook.surveyMonkeyLogic?.advanced_rules[0].id).toBe("local");
    expect(out?.workbook.surveyMonkeyLogic?.visual_rules).toHaveLength(1);
    expect(out?.workbook.surveyMonkeyLogic?.choice_code_maps).toHaveLength(1);
  });
});

describe("XLSForm editor snapshot loading", () => {
  test("normaliza hojas opcionales incompletas antes de ofrecer restauracion", () => {
    const malformed = {
      ...workbook("restaurable"),
      paper: {},
      diagnostico: { rows: [["sin", "columnas"]] },
      surveyMonkeyLogic: {
        advanced_rules: {},
        visual_rules: [{ id: "v1", choices: [{}] }],
        choice_order_overrides: { Q1: "no-es-array" },
        choice_code_maps: [{ mappings: {} }],
      },
    };
    vi.stubGlobal("localStorage", makeStorage({
      "pulso.xlsformEditor.workbook.v2.no-project": JSON.stringify(malformed),
      "pulso.xlsformEditor.meta.v2.no-project": JSON.stringify({
        savedAt: 123,
        sourceName: "autosave.xlsx",
        sourceKind: "xlsform",
      }),
    }));
    vi.stubGlobal("sessionStorage", makeStorage());

    const out = loadSnapshot();

    expect(out?.sourceName).toBe("autosave.xlsx");
    expect(out?.workbook.paper?.columns).toContain("title");
    expect(out?.workbook.paper?.rows).toEqual([]);
    expect(out?.workbook.diagnostico).toBeNull();
    expect(out?.workbook.surveyMonkeyLogic?.advanced_rules).toEqual([]);
    expect(out?.workbook.surveyMonkeyLogic?.visual_rules[0]?.choices[0]?.action).toEqual({ kind: "none" });
    expect(out?.workbook.surveyMonkeyLogic?.choice_order_overrides.Q1).toEqual([]);
  });

  test("normaliza metadata no textual de snapshots recuperables", () => {
    vi.stubGlobal("localStorage", makeStorage({
      "pulso.xlsformEditor.workbook.v2.no-project": JSON.stringify(workbook("restaurable")),
      "pulso.xlsformEditor.meta.v2.no-project": JSON.stringify({
        savedAt: 456,
        sourceName: {},
        sourceKind: {},
      }),
    }));
    vi.stubGlobal("sessionStorage", makeStorage());

    const out = loadSnapshot();

    expect(out?.sourceName).toBeNull();
    expect(out?.sourceKind).toBeNull();
    expect(out?.savedAt).toBe(456);
  });

  test("guarda metadata no textual como null", () => {
    const storage = makeStorage();
    vi.stubGlobal("localStorage", storage);

    const savedAt = saveSnapshot(workbook("guardable"), { sourceName: {} as never, sourceKind: {} as never });
    const rawMeta = storage.getItem("pulso.xlsformEditor.meta.v2.no-project");

    expect(savedAt).not.toBeNull();
    expect(JSON.parse(rawMeta ?? "{}")).toMatchObject({
      sourceName: null,
      sourceKind: null,
    });
  });

  test("ignora snapshots con hojas requeridas sin columnas", () => {
    const malformed = {
      ...workbook("no restaurable"),
      survey: { rows: [["text", "p1", "Pregunta"]] },
    };
    vi.stubGlobal("localStorage", makeStorage({
      "pulso.xlsformEditor.workbook.v2.no-project": JSON.stringify(malformed),
    }));
    vi.stubGlobal("sessionStorage", makeStorage());

    expect(loadSnapshot()).toBeNull();
  });
});

// -----------------------------------------------------------------------------
// Colección multi-formulario
// -----------------------------------------------------------------------------

function untitledWorkbook(surveyLabel: string): XlsformEditorWorkbook {
  const wb = workbook(surveyLabel);
  // Vacía form_title para probar la cascada de deriveFormName.
  wb.settings = { name: "settings", columns: ["form_title", "form_id"], rows: [["", ""]] };
  return wb;
}

describe("deriveFormName cascada", () => {
  test("prefiere settings.form_title", () => {
    expect(deriveFormName(workbook("x"), { kind: "xlsform", original_name: "algo.xlsx" }, 3)).toBe("Demo");
  });

  test("cae a source.original_name sin extension cuando no hay form_title", () => {
    expect(deriveFormName(untitledWorkbook("x"), { kind: "xlsform", original_name: "Encuesta Docentes.xlsx" }, 3))
      .toBe("Encuesta Docentes");
  });

  test("cae a 'Formulario N' cuando no hay titulo ni origen", () => {
    expect(deriveFormName(untitledWorkbook("x"), null, 4)).toBe("Formulario 4");
    expect(deriveFormName(untitledWorkbook("x"), { kind: "blank", original_name: null }, 2)).toBe("Formulario 2");
  });
});

describe("biblioteca multi-formulario (round-trip)", () => {
  test("conserva source rico saneado en el índice local", () => {
    const storage = makeStorage();
    vi.stubGlobal("localStorage", storage);
    const source = {
      schema: "survey_source/v1",
      kind: "surveymonkey",
      original_name: "Docentes",
      actor_key: "docentes",
      survey_id: "sm-123",
      definition_sha256: "a".repeat(64),
      logic_status: "pending_manual_confirmation",
      publication_guard: "Confirmar lógica.",
      provenance: { provider: "surveymonkey_api", token: "discard" },
      token: "discard",
    };

    upsertLibraryEntry(null, {
      id: "form-docentes",
      name: "Docentes",
      savedAt: 123,
      source: source as never,
    });

    expect(listForms(null)[0]?.source).toEqual({
      schema: "survey_source/v1",
      kind: "surveymonkey",
      original_name: "Docentes",
      actor_key: "docentes",
      survey_id: "sm-123",
      definition_sha256: "a".repeat(64),
      logic_status: "pending_manual_confirmation",
      publication_guard: "Confirmar lógica.",
      provenance: { provider: "surveymonkey_api" },
    });
    expect(storage.getItem("pulso.xlsformEditor.library.v1.no-project")).not.toContain("discard");
  });

  test("saveForm/listForms/loadForm/setActiveForm/deleteForm mantienen el indice consistente", () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());

    const savedA = saveForm("proj-1", "form-a", workbook("A"), { sourceName: "a.xlsx", sourceKind: "xlsform" });
    const savedB = saveForm("proj-1", "form-b", untitledWorkbook("B"), { sourceName: "Base B.xlsx", sourceKind: "xlsform" });
    expect(savedA).not.toBeNull();
    expect(savedB).not.toBeNull();

    const forms = listForms("proj-1");
    expect(forms.map((f) => f.id)).toEqual(["form-a", "form-b"]);
    expect(forms[0].name).toBe("Demo"); // form_title
    expect(forms[1].name).toBe("Base B"); // original_name sin extension

    // El workbook por-formulario se recupera por su id.
    expect(loadForm("proj-1", "form-a")?.workbook.survey.rows[0][2]).toBe("A");
    expect(loadForm("proj-1", "form-b")?.workbook.survey.rows[0][2]).toBe("B");
    expect(loadForm("proj-1", "no-existe")).toBeNull();

    // El activo se guarda como campo hermano del array.
    expect(getActiveForm("proj-1")).toBeNull();
    setActiveForm("proj-1", "form-b");
    expect(getActiveForm("proj-1")).toBe("form-b");
    // setActiveForm ignora ids fuera del indice.
    setActiveForm("proj-1", "fantasma");
    expect(getActiveForm("proj-1")).toBe("form-b");

    // Borrar el activo reasigna al mas reciente restante.
    const afterDelete = deleteForm("proj-1", "form-b");
    expect(afterDelete.forms.map((f) => f.id)).toEqual(["form-a"]);
    expect(afterDelete.activeFormId).toBe("form-a");
    expect(loadForm("proj-1", "form-b")).toBeNull();
  });

  test("otro scope no ve los formularios del primero", () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());
    saveForm("proj-1", "form-a", workbook("A"), { sourceName: "a.xlsx", sourceKind: "xlsform" });
    expect(listForms("proj-2")).toEqual([]);
  });
});

describe("migrateLegacySingleForm", () => {
  test("siembra la biblioteca desde el snapshot legacy sin borrarlo y es idempotente", () => {
    // El scope sanitiza no-alfanuméricos (scopeKey): usamos un scope simple
    // para que la clave legacy sembrada coincida con la que lee loadSnapshot.
    const storage = makeStorage({
      "pulso.xlsformEditor.workbook.v2.projx": JSON.stringify(workbook("legacy")),
      "pulso.xlsformEditor.meta.v2.projx": JSON.stringify({
        savedAt: 999,
        sourceName: "legacy.xlsx",
        sourceKind: "xlsform",
      }),
    });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("sessionStorage", makeStorage());

    const migrated = migrateLegacySingleForm("projx");
    expect(migrated.forms).toHaveLength(1);
    expect(migrated.activeFormId).toBe(migrated.forms[0].id);
    const formId = migrated.forms[0].id;
    // El workbook quedo bajo la clave por-formulario.
    expect(loadForm("projx", formId)?.workbook.survey.rows[0][2]).toBe("legacy");
    // NO borra la clave legacy mono-formulario.
    expect(storage.getItem("pulso.xlsformEditor.workbook.v2.projx")).not.toBeNull();

    // Idempotente: una segunda corrida no duplica ni cambia el id activo.
    const again = migrateLegacySingleForm("projx");
    expect(again.forms).toHaveLength(1);
    expect(again.forms[0].id).toBe(formId);
    expect(again.activeFormId).toBe(formId);
  });

  test("sin snapshot legacy ni indice deja la biblioteca vacia", () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());
    const migrated = migrateLegacySingleForm("proj-vacio");
    expect(migrated.forms).toEqual([]);
    expect(migrated.activeFormId).toBeNull();
  });
});

describe("reconcile: el .pulso actualizado fuera del navegador gana", () => {
  test("si el backend guardó después que la copia local, abre el workbook del backend", () => {
    // Copia local de autosave (333 filas) abierta por última vez en t=1000.
    const local = snapshot(workbook("workbook viejo en localStorage"), 1_000);
    // Otra sesión subió una versión nueva al .pulso vía API en t=2000.
    const remote = snapshot(workbook("workbook nuevo del .pulso"), 2_000);

    const out = reconcileSnapshotWithBackend(local, remote);

    expect(out?.workbook.survey.rows[0][2]).toBe("workbook nuevo del .pulso");
    expect(out?.savedAt).toBe(2_000);
  });

  test("si la copia local es más nueva (edición sin sincronizar), conserva lo local", () => {
    const local = snapshot(workbook("edición local sin subir"), 3_000);
    const remote = snapshot(workbook("versión anterior del .pulso"), 2_000);

    const out = reconcileSnapshotWithBackend(local, remote);

    expect(out?.workbook.survey.rows[0][2]).toBe("edición local sin subir");
  });

  test("cuando gana el backend no pierde la lógica de SurveyMonkey que sólo tenía lo local", () => {
    const local = snapshot(workbook("local", logic()), 1_000);
    const remote = snapshot(workbook("remoto", {} as never), 2_000);

    const out = reconcileSnapshotWithBackend(local, remote);

    expect(out?.workbook.survey.rows[0][2]).toBe("remoto");
    expect(out?.workbook.surveyMonkeyLogic?.advanced_rules).toHaveLength(1);
  });

  test("el saved_at ISO que pone el servidor se lee como fecha, no como 0", () => {
    // Sin saved_at del cliente, el backend sella `format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ")`.
    expect(savedAtMs("2026-11-07T15:04:05Z")).toBe(Date.parse("2026-11-07T15:04:05Z"));
    // El autosave del editor manda ms; R lo devuelve como número o como texto.
    expect(savedAtMs(1_762_527_845_000)).toBe(1_762_527_845_000);
    expect(savedAtMs("1762527845000")).toBe(1_762_527_845_000);
    expect(savedAtMs("")).toBe(0);
    expect(savedAtMs("no es fecha")).toBe(0);
  });
});

describe("reconcile por-formulario", () => {
  test("preserva surveyMonkeyLogic del .pulso al abrir un formulario cuyo local la perdio", () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());
    // Local guardado sin logica (p.ej. localStorage nuevo).
    saveForm("proj-1", "form-a", workbook("editado local"), { sourceName: "a.xlsx", sourceKind: "xlsform" });
    const local = loadForm("proj-1", "form-a");
    // Remoto (.pulso) trae la logica de SurveyMonkey.
    const remote = snapshot(workbook("remoto", logic()), 500);

    const out = reconcileSnapshotWithBackend(local, remote);
    expect(out?.workbook.survey.rows[0][2]).toBe("editado local");
    expect(out?.workbook.surveyMonkeyLogic?.advanced_rules).toHaveLength(1);
    expect(out?.workbook.surveyMonkeyLogic?.choice_code_maps?.[0].variable).toBe("p27");
  });
});

describe("savedAt robusto en el índice de la biblioteca", () => {
  test("listForms parsea saved_at ISO y rescata 0/inválido a un ts positivo", () => {
    // Índice hidratado del backend con saved_at ISO string, un 0 (regresión
    // '1970'/'hace 56 años') y un número válido.
    vi.stubGlobal("localStorage", makeStorage({
      "pulso.xlsformEditor.library.v1.no-project": JSON.stringify({
        activeFormId: "a",
        forms: [
          { id: "a", name: "ISO", savedAt: "2026-07-15T18:34:54Z", source: null },
          { id: "b", name: "Cero", savedAt: 0, source: null },
          { id: "c", name: "Num", savedAt: 1784140494000, source: null },
        ],
      }),
    }));
    const byId = Object.fromEntries(listForms(null).map((f) => [f.id, f.savedAt]));
    expect(byId.a).toBe(Date.parse("2026-07-15T18:34:54Z"));
    expect(byId.b).toBeGreaterThan(0); // 0 → Date.now() (no 1970)
    expect(byId.c).toBe(1784140494000);
  });
});

describe("flushAndSync (G-13: guardar proyecto espera el POST del editor)", () => {
  test("espera el POST al backend en vuelo antes de resolver", async () => {
    vi.stubGlobal("localStorage", makeStorage());
    const saveMock = vi.mocked(apiXlsformFormSave);
    saveMock.mockClear();
    let resolveSave: () => void = () => {};
    saveMock.mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveSave = () => resolve({ ok: true } as never);
      }),
    );

    const scheduler = createPersistenceScheduler(undefined, 60_000);
    scheduler.schedule(
      "f1",
      workbook("uno"),
      { sourceName: null, sourceKind: null },
      "/tmp/proyecto.pulso",
    );

    let settled = false;
    const done = scheduler.flushAndSync().then(() => {
      settled = true;
    });
    // Dar oportunidad a que el flush dispare el POST sin resolverlo aun.
    await Promise.resolve();
    await Promise.resolve();
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);

    resolveSave();
    await done;
    expect(settled).toBe(true);
  });

  test("sin pendiente ni POSTs en vuelo resuelve de inmediato", async () => {
    vi.stubGlobal("localStorage", makeStorage());
    const scheduler = createPersistenceScheduler(undefined, 60_000);
    await expect(scheduler.flushAndSync()).resolves.toBeUndefined();
  });

  test("solo dice guardado cuando el motor lo confirmó, y repite un envío que falló", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("localStorage", makeStorage());
    const saveMock = vi.mocked(apiXlsformFormSave);
    saveMock.mockReset();
    saveMock.mockRejectedValueOnce(new Error("red caida")).mockResolvedValue({ ok: true } as never);
    const guardado = vi.fn();
    const fallo = vi.fn();
    const scheduler = createPersistenceScheduler(guardado, 2000, fallo);
    scheduler.schedule("f1", workbook("uno"), { sourceName: null, sourceKind: null }, "/tmp/proyecto.pulso");
    await vi.advanceTimersByTimeAsync(2000);
    expect(guardado).not.toHaveBeenCalled();
    expect(fallo).toHaveBeenCalledTimes(1);
    expect(scheduler.sinEnviar()).toBe(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(saveMock).toHaveBeenCalledTimes(2);
    expect(guardado).toHaveBeenCalledTimes(1);
    expect(scheduler.sinEnviar()).toBe(false);
    vi.useRealTimers();
  });

  test("resuelve aunque el POST al backend falle (no bloquea el guardado)", async () => {
    vi.stubGlobal("localStorage", makeStorage());
    const saveMock = vi.mocked(apiXlsformFormSave);
    saveMock.mockClear();
    saveMock.mockImplementationOnce(async () => {
      throw new Error("red caida");
    });
    const scheduler = createPersistenceScheduler(undefined, 60_000);
    scheduler.schedule(
      "f1",
      workbook("uno"),
      { sourceName: null, sourceKind: null },
      "/tmp/proyecto.pulso",
    );
    await expect(scheduler.flushAndSync()).resolves.toBeUndefined();
    expect(saveMock).toHaveBeenCalledTimes(1);
  });
});

describe("scopeKey discrimina la ruta completa (incidente 2026-10-14)", () => {
  const BASE = "/Users/gonzaloalmendariz/repos/Pulso/prosecnur-app/outputs/reference-runs";
  const RUTA_A = `${BASE}/acrconta-20261014-071801/acrconta.pulso`;
  const RUTA_B = `${BASE}/acrconta-20261014-081200/acrconta.pulso`;
  const CONTA_V3 = "/Users/x/Drive/Estudios/2026_PUCP_Acreditacion_Contabilidad/V3_Conta 11-08 equivalencias.pulso";
  const CONTA_09 = "/Users/x/Drive/Estudios/2026_PUCP_Acreditacion_Contabilidad/Conta 09-08 equivalencias.pulso";

  test("dos rutas con prefijo común de más de 80 chars dan claves distintas", () => {
    // Precondición: con el formato viejo (prefijo de 80) colisionaban.
    const viejo = (r: string) => r.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 80);
    expect(viejo(RUTA_A)).toBe(viejo(RUTA_B));
    expect(scopeKey(RUTA_A)).not.toBe(scopeKey(RUTA_B));
    expect(scopeKey(CONTA_V3)).not.toBe(scopeKey(CONTA_09));
  });

  test("misma cola, distinto prefijo: el hash del path completo las separa", () => {
    const a = `/a/${"x".repeat(60)}/estudio.pulso`;
    const b = `/b/${"x".repeat(60)}/estudio.pulso`;
    expect(scopeKey(a)).not.toBe(scopeKey(b));
  });

  test("la misma ruta da siempre la misma clave, legible y acotada", () => {
    expect(scopeKey(RUTA_A)).toBe(scopeKey(`${RUTA_A}`));
    expect(scopeKey(RUTA_A)).toMatch(/^[A-Za-z0-9_]{1,40}_[0-9a-f]{8}$/);
    expect(scopeKey(RUTA_A)).toContain("acrconta_pulso");
    expect(fnv1a32Hex("")).toBe("811c9dc5");
    expect(fnv1a32Hex("a")).toBe("e40c292c");
    expect(scopeKey(null)).toBe("no-project");
    expect(scopeKey("   ")).toBe("no-project");
  });

  test("la biblioteca de una copia no muestra los formularios de la otra", () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());
    saveForm(RUTA_A, "form-a", workbook("A"), { sourceName: "a.xlsx", sourceKind: "xlsform" });
    expect(listForms(RUTA_B)).toEqual([]);
    expect(listForms(RUTA_A).map((f) => f.id)).toEqual(["form-a"]);
  });
});

describe("migración desde la clave vieja de scope", () => {
  const CORTA = "/tmp/estudio.pulso";
  const LARGA = "/Users/gonzaloalmendariz/repos/Pulso/prosecnur-app/outputs/reference-runs/acrconta-20261014-071801/acrconta.pulso";

  test("clave vieja sin truncar (única): se migra índice y workbook por-formulario", () => {
    const viejo = legacyScopeKey(CORTA);
    expect(viejo).toBe("_tmp_estudio_pulso");
    const storage = makeStorage({
      [`pulso.xlsformEditor.library.v1.${viejo}`]: JSON.stringify({
        activeFormId: "f1",
        forms: [{ id: "f1", name: "Uno", savedAt: 1000, source: null }],
      }),
      [`pulso.xlsformEditor.workbook.v2.${viejo}.f1`]: JSON.stringify(workbook("migrado")),
      [`pulso.xlsformEditor.meta.v2.${viejo}.f1`]: JSON.stringify({ savedAt: 1000, sourceName: "u.xlsx", sourceKind: "xlsform" }),
    });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("sessionStorage", makeStorage());

    expect(listForms(CORTA).map((f) => f.id)).toEqual(["f1"]);
    expect(getActiveForm(CORTA)).toBe("f1");
    expect(loadForm(CORTA, "f1")?.workbook.survey.rows[0][2]).toBe("migrado");
    // Quedó copiado bajo la clave vigente.
    expect(storage.getItem(`pulso.xlsformEditor.library.v1.${scopeKey(CORTA)}`)).not.toBeNull();
    expect(storage.getItem(`pulso.xlsformEditor.workbook.v2.${scopeKey(CORTA)}.f1`)).not.toBeNull();

    // Borrar el formulario no lo resucita desde la clave vieja.
    deleteForm(CORTA, "f1");
    expect(loadForm(CORTA, "f1")).toBeNull();
    expect(storage.getItem(`pulso.xlsformEditor.workbook.v2.${viejo}.f1`)).toBeNull();
  });

  test("clave vieja truncada (pudo ser compartida): no se migra ni se borra", () => {
    expect(legacyScopeKey(LARGA)).toBeNull();
    const truncada = LARGA.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 80);
    const libViejo = `pulso.xlsformEditor.library.v1.${truncada}`;
    const wbViejo = `pulso.xlsformEditor.workbook.v2.${truncada}.fantasma`;
    const storage = makeStorage({
      [libViejo]: JSON.stringify({
        activeFormId: "fantasma",
        forms: [{ id: "fantasma", name: "De otra copia", savedAt: 1000, source: null }],
      }),
      [wbViejo]: JSON.stringify(workbook("ajeno")),
    });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("sessionStorage", makeStorage());

    expect(listForms(LARGA)).toEqual([]);
    expect(loadForm(LARGA, "fantasma")).toBeNull();
    expect(loadSnapshot(LARGA)).toBeNull();
    deleteForm(LARGA, "fantasma");
    // Las claves viejas ajenas siguen intactas.
    expect(storage.getItem(libViejo)).not.toBeNull();
    expect(storage.getItem(wbViejo)).not.toBeNull();
  });
});

describe("el nombre de la biblioteca no sigue al form_title (E11)", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("editar form_title no renombra; renombrar sí, y el sync manda el nombre de la biblioteca", async () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());
    saveForm("proj-n", "form-n", untitledWorkbook("A"), { sourceName: "Encuesta base.xlsx", sourceKind: "xlsform" });
    expect(listForms("proj-n")[0].name).toBe("Encuesta base");

    // Primera edición con form_title: el título cambia, el nombre no.
    saveForm("proj-n", "form-n", workbook("A"), { sourceName: "Encuesta base.xlsx", sourceKind: "xlsform" });
    expect(listForms("proj-n")[0].name).toBe("Encuesta base");
    vi.mocked(apiXlsformFormSave).mockClear();
    await syncFormToBackend("form-n", workbook("A"), { sourceName: "Encuesta base.xlsx", sourceKind: "xlsform" });
    expect(vi.mocked(apiXlsformFormSave).mock.calls[0]?.[0]).toMatchObject({ name: "Encuesta base" });

    renameForm("proj-n", "form-n", "Encuesta final");
    expect(listForms("proj-n")[0].name).toBe("Encuesta final");
    saveForm("proj-n", "form-n", workbook("B"), { sourceName: "Encuesta base.xlsx", sourceKind: "xlsform" });
    expect(listForms("proj-n")[0].name).toBe("Encuesta final");
  });

  // "Uso y Kobo" publica la copia del servidor: un guardado que falla no puede pasar en silencio (revisión de PR 103).
  test("guardarFormularioEnServidor propaga el fallo que el autosave silencia", async () => {
    vi.mocked(apiXlsformFormSave).mockRejectedValueOnce(new Error("sin red"));
    await expect(syncFormToBackend("form-g", workbook("A"), { sourceName: null, sourceKind: null })).resolves.toBeUndefined();
    vi.mocked(apiXlsformFormSave).mockRejectedValueOnce(new Error("sin red"));
    await expect(guardarFormularioEnServidor("form-g", workbook("A"), { sourceName: null, sourceKind: null })).rejects.toThrow("sin red");
  });

  // Capacitación (2026-12-03): un formulario hecho de cero se llamaba "Nuevo formulario" aunque el título ya fuera otro.
  test("el nombre provisional de un formulario de cero sigue al título hasta que se renombra", () => {
    vi.stubGlobal("localStorage", makeStorage());
    vi.stubGlobal("sessionStorage", makeStorage());
    const conTitulo = (t: string) => ({ ...workbook("A"), settings: { name: "settings", columns: ["form_title"], rows: [[t]] } });
    saveForm("proj-c", "form-c", conTitulo("Nuevo formulario"), { sourceName: null, sourceKind: "blank" });
    expect(listForms("proj-c")[0].name).toBe("Nuevo formulario");
    saveForm("proj-c", "form-c", conTitulo("Encuesta de hogares"), { sourceName: null, sourceKind: "blank" });
    expect(listForms("proj-c")[0].name).toBe("Encuesta de hogares");
    // Ya no es provisional: un título nuevo no lo pisa (E11).
    saveForm("proj-c", "form-c", conTitulo("Otra cosa"), { sourceName: null, sourceKind: "blank" });
    expect(listForms("proj-c")[0].name).toBe("Encuesta de hogares");
  });
});
