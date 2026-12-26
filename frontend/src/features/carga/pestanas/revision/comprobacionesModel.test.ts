import { describe, expect, it } from "vitest";
import type { CargaReviewPayload, CargaReviewPropia, CargaReviewPropias } from "../../../../api/client";
import {
  avisoDeColumnasSinDeclarar,
  cifrasDeRevision,
  columnasAIncorporar,
  columnasDelFiltro,
  comprobacionDeColumnasPropias,
  comprobacionInicial,
  comprobacionesDeRevision,
  conteoPorEstado,
  estadoDeRevision,
  filtroInicial,
  revisionConPendientes,
  rotuloConDato,
  type EntradaDeRevision,
} from "./comprobacionesModel";

const propia = (name: string, cambios: Partial<CargaReviewPropia> = {}): CargaReviewPropia => ({
  name, label: name, tipo: "text", opciones: [], n_validos: 85, declarada: false,
  fill_pct: 100, n_fill: 85, kind: "con_datos", ...cambios,
});

function propias(columnas: CargaReviewPropia[], puede_declarar = true): CargaReviewPropias {
  const n_declaradas = columnas.filter((c) => c.declarada).length;
  return { puede_declarar, extra: columnas, n_extra: columnas.length, n_declaradas, n_por_incorporar: columnas.length - n_declaradas };
}

function revision(cambios: Partial<CargaReviewPayload> = {}): CargaReviewPayload {
  return {
    ok: true,
    base_nombre: null,
    compatibility: { applied: true, ok: true, status: "ok", missing_columns: [], extra_columns: [], matched_columns: 34, expected_columns: 34, n_missing: 0, n_extra: 0, message: "" },
    choice_mapping: { status: "confirmed", pending: false, applied: false, requires_confirmation: false, n_questions: 0, maps: [] },
    reconciliation: { extra: [], n_extra: 0, n_incluidas: 0, n_excluidas: 0, n_pendientes: 0, reviewed: true },
    propias: propias([]),
    procedencia: null,
    orden_editor: null,
    fuentes: null,
    opciones_sin_leer: null,
    codigos_fuera: { n: 0, preguntas: [] },
    ready: true,
    ...cambios,
  };
}

const entrada = (cambios: Partial<EntradaDeRevision> = {}): EntradaDeRevision => ({
  revision: revision(),
  leyendo: false,
  tieneFormulario: true,
  tieneRespuestas: true,
  mapeoPendiente: false,
  filas: 85,
  conUniverso: true,
  conOrigenExterno: true,
  ...cambios,
});

const conPendientes = revision({
  ready: false,
  propias: propias([propia("sede"), propia("Custom Data 1", { kind: "vacia", fill_pct: 0, n_fill: 0, n_validos: 0 })]),
  choice_mapping: { status: "pending", pending: true, applied: true, requires_confirmation: true, n_questions: 1, maps: [] },
});

describe("comprobaciones de Revisión", () => {
  it("sin pendientes: todas conformes, ninguna abierta y la cabecera dice que no hay nada por decidir", () => {
    const lista = comprobacionesDeRevision(entrada());
    expect(lista.map((c) => c.clave)).toEqual(["formulario", "respuestas", "columnas", "extra", "codigos", "universo", "origen-externo"]);
    expect(cifrasDeRevision(lista)).toEqual({ conformes: 5, total: 5 });
    expect(comprobacionInicial(lista)).toBeNull();
    expect(estadoDeRevision({ lista, leyendo: false, conInsumos: true, resumen: null })).toEqual({ tono: "listo", texto: "Sin pendientes" });
    expect(lista.find((c) => c.clave === "respuestas")?.detalle).toBe("85 filas");
  });

  it("con columnas y códigos por decidir: abre las columnas, cuenta lo que falta y pide decisión", () => {
    const lista = comprobacionesDeRevision(entrada({ revision: conPendientes }));
    const extraC = lista.find((c) => c.clave === "extra");
    expect(extraC).toMatchObject({ tono: "aviso", pendientes: 2, detalle: "2 por incorporar" });
    expect(lista.find((c) => c.clave === "codigos")).toMatchObject({ tono: "aviso", pendientes: 1, detalle: "1 pregunta con códigos por confirmar" });
    expect(comprobacionInicial(lista)).toBe("extra");
    expect(cifrasDeRevision(lista)).toEqual({ conformes: 3, total: 5 });
    expect(estadoDeRevision({ lista, leyendo: false, conInsumos: true, resumen: null })?.tono).toBe("atencion");
  });

  it("una base incompatible se abre antes que las decisiones y bloquea", () => {
    const r = revision({ compatibility: { ...revision().compatibility, ok: false, n_missing: 3, matched_columns: 31 }, propias: conPendientes.propias });
    const lista = comprobacionesDeRevision(entrada({ revision: r }));
    expect(lista.find((c) => c.clave === "columnas")).toMatchObject({ tono: "error", detalle: "Faltan 3 columnas del formulario" });
    expect(comprobacionInicial(lista)).toBe("columnas");
    expect(estadoDeRevision({ lista, leyendo: false, conInsumos: true, resumen: null })?.tono).toBe("bloqueado");
  });

  it("mientras lee no afirma nada del motor ni da estado de conformidad", () => {
    const lista = comprobacionesDeRevision(entrada({ revision: conPendientes, leyendo: true }));
    expect(lista.some((c) => c.clave === "extra" || c.clave === "codigos")).toBe(false);
    expect(estadoDeRevision({ lista, leyendo: true, conInsumos: true, resumen: null })).toEqual({ tono: "neutro", texto: "Revisando" });
  });

  it("sin insumos no hay estado y el formulario y las respuestas dicen qué falta", () => {
    const lista = comprobacionesDeRevision(entrada({ revision: null, tieneFormulario: false, tieneRespuestas: false, filas: null, conUniverso: false, conOrigenExterno: false }));
    expect(lista.map((c) => [c.clave, c.tono])).toEqual([["formulario", "error"], ["respuestas", "error"]]);
    expect(estadoDeRevision({ lista, leyendo: false, conInsumos: false, resumen: null })).toBeNull();
  });

  it("con varias bases, la base sin pendientes no da el estudio por listo", () => {
    const lista = comprobacionesDeRevision(entrada());
    const resumen = { bases: [], n_bases: 2, n_ready: 1, n_blocked: 1, all_ready: false };
    expect(estadoDeRevision({ lista, leyendo: false, conInsumos: true, resumen })?.tono).toBe("parcial");
  });
});

describe("columnas fuera del formulario: un solo criterio, la declaración", () => {
  // Decisión de Gonzalo del 2026-12-08. `id` salía "1 incorporada, 0 fuera" en
  // Revisión (reconciliación legada) y "Por incorporar" en Variables.
  it("una columna sin declarar está por incorporar aunque la reconciliación legada la tenga incluida", () => {
    const r = revision({
      reconciliation: { extra: [{ name: "id", fill_pct: 100, n_fill: 85, kind: "con_datos", incluida: true, decision: "include" }], n_extra: 1, n_incluidas: 1, n_excluidas: 0, n_pendientes: 0, reviewed: true },
      propias: propias([propia("id")]),
    });
    const c = comprobacionDeColumnasPropias(r);
    expect(c).toMatchObject({ tono: "aviso", pendientes: 1, detalle: "1 por incorporar" });
    expect(comprobacionInicial(comprobacionesDeRevision(entrada({ revision: r })))).toBe("extra");
  });

  it("todas declaradas: N incorporadas, conforme y sin pendientes", () => {
    expect(comprobacionDeColumnasPropias(revision({ propias: propias([propia("id", { declarada: true })]) })))
      .toEqual({ clave: "extra", titulo: "Columnas fuera del formulario", grupo: "comprobacion", detalle: "1 incorporada", tono: "ok" });
    const dos = comprobacionDeColumnasPropias(revision({ propias: propias([propia("a", { declarada: true }), propia("b", { declarada: true })]) }));
    expect(dos).toMatchObject({ detalle: "2 incorporadas", tono: "ok" });
    expect(dos).not.toHaveProperty("pendientes");
  });

  it("sin columnas fuera del formulario dice Ninguna; si el motor no las leyó no afirma nada", () => {
    expect(comprobacionDeColumnasPropias(revision())).toMatchObject({ detalle: "Ninguna", tono: "ok" });
    expect(comprobacionDeColumnasPropias(revision({ propias: null }))).toMatchObject({ detalle: "No se pudieron leer", tono: "aviso" });
  });

  it("con unas declaradas y otras no, cuenta las que faltan", () => {
    const r = revision({ propias: propias([propia("a", { declarada: true }), propia("b"), propia("c")]) });
    expect(comprobacionDeColumnasPropias(r)).toMatchObject({ detalle: "2 por incorporar", pendientes: 2, tono: "aviso" });
  });

  it("filtra por estado y abre en las que faltan incorporar", () => {
    const cols = [propia("a"), propia("b", { declarada: true }), propia("c")];
    expect(conteoPorEstado(cols)).toEqual({ "por-incorporar": 2, incorporadas: 1, todas: 3 });
    expect(filtroInicial(cols)).toBe("por-incorporar");
    expect(filtroInicial([propia("x", { declarada: true })])).toBe("todas");
    expect(columnasDelFiltro(cols, "incorporadas").map((c) => c.name)).toEqual(["b"]);
  });

  it("incorpora las marcadas sin declarar, en el orden de la base y con la propuesta de Variables", () => {
    const cols = [
      propia("sede", { tipo: "select_one", label: "Sede", opciones: [{ codigo: "1", etiqueta: "1" }] }),
      propia("ya", { declarada: true }),
      propia("obs", { label: "Observación" }),
    ];
    expect(columnasAIncorporar(cols, ["obs", "ya", "sede", "zz"])).toEqual([
      { name: "sede", label: "Sede", tipo: "select_one", opciones: [{ codigo: "1", etiqueta: "1" }] },
      { name: "obs", label: "Observación", tipo: "text" },
    ]);
    expect(columnasAIncorporar(cols, [])).toEqual([]);
  });

  it("dice el dato con conteo y porcentaje juntos", () => {
    expect(rotuloConDato(propia("a", { n_fill: 34, fill_pct: 40 }))).toBe("34 (40 %)");
    expect(rotuloConDato(propia("a", { n_fill: 1, fill_pct: 0.4 }))).toBe("1 (menos de 1 %)");
    expect(rotuloConDato(propia("a", { kind: "vacia", n_fill: 0, fill_pct: 0 }))).toBe("Vacía");
    expect(rotuloConDato(propia("a", { n_fill: 999, fill_pct: 99.9 }))).toBe("999 (99 %)");
  });
});

describe("columnas de opción sin leer", () => {
  const sinLeer = {
    n: 2,
    columnas: [
      { variable: "p10", columna: "p10/3", codigo: "3", motivo: "valores" as const, valores: ["1", "3"], n_con_dato: 590, causa: "Trae los valores 1, 3." },
      { variable: "p10", columna: "p10/88", codigo: "88", motivo: "fuera_de_lista" as const, valores: ["88"], n_con_dato: 4, causa: "Marca el código 88." },
    ],
  };

  it("se avisan con su conteo y piden atención", () => {
    const lista = comprobacionesDeRevision(entrada({ revision: revision({ opciones_sin_leer: sinLeer }) }));
    const fila = lista.find((c) => c.clave === "opciones-sin-leer");
    expect(fila).toMatchObject({ tono: "aviso", pendientes: 2, detalle: "2 columnas no entraron a su pregunta" });
    expect(comprobacionInicial(lista)).toBe("opciones-sin-leer");
  });

  it("sin columnas sin leer no aparece la fila", () => {
    const lista = comprobacionesDeRevision(entrada());
    expect(lista.some((c) => c.clave === "opciones-sin-leer")).toBe(false);
  });
});

describe("códigos fuera de su lista", () => {
  // Recorrido del 10-12: un 7 en una escala de 1 a 4 pasaba con "Coinciden con su lista".
  it("se avisan con cuántas preguntas los tienen", () => {
    const fuera = { n: 1, preguntas: [{ variable: "acuerdo_3", lista: "acuerdo", codigos: ["7"], casos: 1 }] };
    const lista = comprobacionesDeRevision(entrada({ revision: revision({ codigos_fuera: fuera }) }));
    expect(lista.find((c) => c.clave === "codigos")).toMatchObject({
      tono: "aviso", pendientes: 1, detalle: "1 pregunta con códigos fuera de su lista",
    });
  });

  it("los ya decididos en Validación dejan de estar por decidir y dicen cuándo", () => {
    const pregunta = { variable: "sexo", lista: "sexo", codigos: ["4"], casos: 2, resuelta: true };
    const cerrada = `${new Date().getFullYear()}-12-09T18:00:00Z`;
    const lista = comprobacionesDeRevision(entrada({ revision: revision({ codigos_fuera: { n: 0, resueltoEn: cerrada, preguntas: [pregunta] } }) }));
    expect(lista.find((c) => c.clave === "codigos")).toMatchObject({ tono: "ok", detalle: "Resuelto en Validación el 9 dic" });
    const falta = comprobacionesDeRevision(entrada({ revision: revision({ codigos_fuera: {
      n: 1, resueltoEn: cerrada, preguntas: [pregunta, { ...pregunta, variable: "acuerdo_3", resuelta: false }],
    } }) }));
    expect(falta.find((c) => c.clave === "codigos")).toMatchObject({ tono: "aviso", pendientes: 1 });
  });

  it("sin la lectura del motor no afirma que coinciden", () => {
    const lista = comprobacionesDeRevision(entrada({ revision: revision({ codigos_fuera: null, choice_mapping: { status: "not_required", pending: false, applied: false, requires_confirmation: false, n_questions: 0, maps: [] } }) }));
    expect(lista.find((c) => c.clave === "codigos")).toMatchObject({ tono: "info", detalle: "Sin revisar los valores" });
  });

  it("con la lectura y nada fuera, coinciden", () => {
    const lista = comprobacionesDeRevision(entrada({ revision: revision({ choice_mapping: { status: "not_required", pending: false, applied: false, requires_confirmation: false, n_questions: 0, maps: [] } }) }));
    expect(lista.find((c) => c.clave === "codigos")).toMatchObject({ tono: "ok", detalle: "Coinciden con su lista" });
  });
});

describe("revisionConPendientes", () => {
  // Ítem 34 (QA2, 2026-11-12): la pestaña decía "Listo. No hay incidencias"
  // mientras la cabecera de la mesa decía "Por decidir 5/6" por una columna de
  // opción sin leer. Las dos leen ahora la misma lista de comprobaciones.
  it("coincide con la cabecera de la mesa: una columna de opción sin leer es un pendiente", () => {
    const conSinLeer = revision({
      opciones_sin_leer: { n: 1, columnas: [{ variable: "p10", columna: "p10/3", codigo: "3", motivo: "valores", valores: ["1", "3"], n_con_dato: 590, causa: "Trae los valores 1, 3." }] },
    });
    expect(revisionConPendientes(conSinLeer, false)).toBe(true);
    const lista = comprobacionesDeRevision(entrada({ revision: conSinLeer }));
    expect(estadoDeRevision({ lista, leyendo: false, conInsumos: true, resumen: null })?.texto).toBe("Por decidir");
  });

  it("sin revisión o sin nada por decidir no hay pendientes; el mapeo por confirmar sí lo es", () => {
    expect(revisionConPendientes(null, false)).toBe(false);
    expect(revisionConPendientes(revision(), false)).toBe(false);
    expect(revisionConPendientes(revision(), true)).toBe(true);
    expect(revisionConPendientes(conPendientes, false)).toBe(true);
  });
});

describe("aviso de columnas sin declarar junto al paso a Validación", () => {
  it("sin columnas por declarar no hay aviso", () => {
    expect(avisoDeColumnasSinDeclarar(null)).toBeNull();
    expect(avisoDeColumnasSinDeclarar(propias([propia("id", { declarada: true })]))).toBeNull();
  });
  it("nombra la columna en singular", () => {
    expect(avisoDeColumnasSinDeclarar(propias([propia("id", { declarada: true }), propia("obs")])))
      .toBe("1 columna sin declarar (obs): se conserva en la base y no se analiza.");
  });
  it("nombra hasta tres y cuenta el resto", () => {
    expect(avisoDeColumnasSinDeclarar(propias([propia("a"), propia("b"), propia("c")])))
      .toBe("3 columnas sin declarar (a, b y c): se conservan en la base y no se analizan.");
    expect(avisoDeColumnasSinDeclarar(propias([propia("a"), propia("b"), propia("c"), propia("d"), propia("e")])))
      .toBe("5 columnas sin declarar (a, b y 3 más): se conservan en la base y no se analizan.");
  });
});
