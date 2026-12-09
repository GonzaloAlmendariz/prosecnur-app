import { describe, expect, test } from "vitest";
import type { BuilderNode, BuilderStructure, CatalogSummary, SectionMeta } from "../types";
import {
  esSeccionPesada,
  rangoMinutos,
  minutos,
  marcasDeMinutos,
  ordenarSecciones,
  pendientesParaPublicar,
  porUrgencia,
  primerDiagnostico,
  tareasPendientes,
  porcentaje,
  resumirFormulario,
  rotuloMinutos,
  siguienteOrden,
  type EntradaPendientes,
  type Pendiente,
  cifraCondicionales,
  ROTULO_CONDICION_PROPIA,
} from "./modeloResumen";

function nodo(rowIndex: number, sectionId: string, base: string, extra: Partial<BuilderNode> = {}): BuilderNode {
  return {
    rowIndex, depth: 1, kind: "question", label: `P${rowIndex}`, name: `p${rowIndex}`, sectionId,
    typeInfo: { raw: base, base, listName: base.startsWith("select") ? "escala" : "" },
    required: false, relevant: "", constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "",
    ...extra,
  };
}

function seccion(id: string, name: string, rowIndex: number): SectionMeta {
  return { id, rowIndex, endRowIndex: null, depth: 1, kind: "section", label: name, name, parentId: "root", itemCount: 0 };
}

const catalogos: CatalogSummary[] = [
  { listName: "escala", title: "escala", items: Array.from({ length: 7 }, (_, i) => ({ rowIndex: i, name: String(i), label: String(i) })) as never },
];

function estructura(outline: BuilderNode[], secciones: SectionMeta[]): BuilderStructure {
  return {
    outline,
    byRow: new Map(outline.map((n) => [n.rowIndex, n])),
    sections: new Map([["root", { ...seccion("root", "", 0), kind: "root" as const }], ...secciones.map((s) => [s.id, s] as const)]),
    rowToSectionId: new Map(),
    firstSelectableRow: null,
    spans: new Map(),
    unmatchedEndRows: [],
    unclosedSectionIds: [],
  };
}

describe("resumen del formulario", () => {
  const outline = [
    nodo(2, "s1", "select_one", { required: true }),
    nodo(3, "s1", "text", { relevant: "${p2} = '1'" }),
    nodo(4, "s1", "note", { kind: "note" }),
    nodo(6, "s2", "integer", { required: true }),
    nodo(7, "s2", "select_multiple", { typeInfo: { raw: "select_multiple nada", base: "select_multiple", listName: "nada" } }),
  ];
  const r = resumirFormulario(estructura(outline, [seccion("s1", "Pag1", 1), seccion("s2", "Pag2", 5)]), catalogos);

  test("cifras en lenguaje llano y duración con la regla de siempre", () => {
    expect(r).toMatchObject({ preguntas: 4, notas: 1, secciones: 2, obligatorias: 2, conCondiciones: 1, cerradas: 2, abiertas: 2, listas: 1 });
    // select_one de 7 opciones obligatoria = 30+10; text = 20; integer obligatoria = 30; select_multiple sin lista = 20.
    expect(r.segundos).toBe(40 + 20 + 30 + 20);
    expect(r.tipos.map((t) => t.base)).toEqual(["integer", "select_multiple", "select_one", "text"]);
  });

  test("listas por uso: solo las que existen, de mayor a menor (mejora 4, 2026-12-01)", () => {
    // La select_one usa "escala" (existe); la select_multiple usa "nada", que no existe y no se cuenta.
    expect(r.listasPorUso).toEqual([{ lista: "escala", preguntas: 1 }]);
    expect(r.conLista).toBe(1);
  });

  test("una fila por sección, con su peso y lo que la distingue", () => {
    expect(r.filasSecciones.map((f) => [f.name, f.preguntas, f.obligatorias, f.conCondiciones, f.segundos])).toEqual([
      ["Pag1", 2, 1, 1, 60],
      ["Pag2", 2, 1, 0, 50],
    ]);
    expect(r.filasSecciones[0].peso).toBe(0.5);
    // Dos secciones al 50 %: es justo el reparto parejo, ninguna pesa más que la otra (decisión 2026-12-06).
    expect(r.filasSecciones.some((f) => f.pesada)).toBe(false);
  });

  test("sección pesada: 15 % o más y 1.5 veces el reparto parejo", () => {
    // Tres secciones con 5 preguntas (2, 2, 1): ninguna pasa de 1.5 / 3 = 50 %.
    expect([0.4, 0.4, 0.2].map((p) => esSeccionPesada(p, 3))).toEqual([false, false, false]);
    // Una sección con 6 de 10 preguntas entre tres sí pesa; la de 2 no.
    expect([0.6, 0.2, 0.2].map((p) => esSeccionPesada(p, 3))).toEqual([true, false, false]);
    // Con muchas secciones manda el 15 %: con 20, una al 10 % pasa el reparto (7.5 %) pero no el mínimo.
    expect(esSeccionPesada(0.1, 20)).toBe(false);
    expect(esSeccionPesada(0.15, 20)).toBe(true);
    // Una sola sección nunca es pesada (no tiene con quién compararse) y sin preguntas tampoco.
    expect(esSeccionPesada(1, 1)).toBe(false);
    expect(esSeccionPesada(0, 3)).toBe(false);
  });

  test("el rótulo de la sección llega sin el formato del XLSForm", () => {
    const conFormato = { ...seccion("s1", "pag1", 1), label: '<span style="color:#002060">**PROTOCOLO** de  consentimiento</span>' };
    const solo = resumirFormulario(estructura([nodo(2, "s1", "text")], [conFormato]), catalogos);
    expect(solo.filasSecciones[0].rotulo).toBe("PROTOCOLO de consentimiento");
    const vacia = { ...seccion("s1", "pag1", 1), label: '<span style="color:#002060"> </span>' };
    expect(resumirFormulario(estructura([nodo(2, "s1", "text")], [vacia]), catalogos).filasSecciones[0].rotulo).toBe("pag1");
  });

  test("detecta la pregunta de selección cuya lista no existe", () => {
    expect(r.sinLista).toEqual([{ rowIndex: 7, name: "p7" }]);
  });

  test("las preguntas fuera de toda sección tienen su propia fila", () => {
    const conRaiz = resumirFormulario(estructura([nodo(1, "root", "text"), ...outline], [seccion("s1", "Pag1", 1), seccion("s2", "Pag2", 5)]), catalogos);
    expect(conRaiz.filasSecciones[0]).toMatchObject({ id: "root", rotulo: "Fuera de toda sección", preguntas: 1 });
  });

  test("ordenar: primero de mayor a menor en columnas numéricas; el empate respeta el orden del formulario", () => {
    const orden = siguienteOrden({ columna: "orden", descendente: false }, "segundos");
    expect(orden).toEqual({ columna: "segundos", descendente: true });
    expect(ordenarSecciones(r.filasSecciones, orden).map((f) => f.name)).toEqual(["Pag1", "Pag2"]);
    expect(ordenarSecciones(r.filasSecciones, siguienteOrden(orden, "segundos")).map((f) => f.name)).toEqual(["Pag2", "Pag1"]);
  });

  test("formatos", () => {
    expect(minutos(0)).toBe("0");
    expect(minutos(30)).toBe("< 1");
    expect(minutos(89)).toBe("1");
    expect(minutos(2580)).toBe("43");
    expect(porcentaje(86, 87)).toBe("99 %");
    expect(porcentaje(1, 0)).toBe("0 %");
  });

  test("marcas del recorrido: cada 10 min (cada 5 si es corto), sin pasar del total", () => {
    expect(marcasDeMinutos(2580)).toEqual([0, 10, 20, 30, 40]);
    expect(marcasDeMinutos(15 * 60)).toEqual([0, 5, 10, 15]);
    expect(marcasDeMinutos(0)).toEqual([]);
  });
});

describe("qué falta para publicar e imprimir", () => {
  const base: EntradaPendientes = {
    logica: { pendiente: false, externa: null },
    escalasRepetidas: 0,
    diagnosticos: { errores: 0, avisos: 0, correcciones: 0, primero: null },
    sinLista: [],
    impreso: { estado: "sin-previa", paginas: null },
  };

  test("todo en orden sólo deja el impreso sin previa como pendiente neutro", () => {
    const items = pendientesParaPublicar(base);
    expect(items.map((i) => [i.clave, i.estado])).toEqual([
      ["logica", "listo"], ["escalas", "listo"], ["avisos", "listo"], ["sin-lista", "listo"], ["impreso", "neutro"],
    ]);
    expect(items.at(-1)?.accion?.destino).toEqual({ tipo: "impreso" });
  });

  test("cada pendiente lleva al lugar donde se resuelve", () => {
    const items = pendientesParaPublicar({
      ...base,
      logica: { pendiente: true, externa: null },
      escalasRepetidas: 3,
      diagnosticos: { errores: 1, avisos: 2, correcciones: 5, primero: { tipo: "fila", rowIndex: 12 } },
      sinLista: [{ rowIndex: 7, name: "p7" }],
      impreso: { estado: "al-dia", paginas: 8 },
    });
    const por = Object.fromEntries(items.map((i) => [i.clave, i]));
    expect(por.logica).toMatchObject({ estado: "aviso", accion: { destino: { tipo: "revisar-logica" } } });
    expect(por.escalas).toMatchObject({ estado: "aviso", titulo: "3 escalas repetidas", accion: { destino: { tipo: "listas" } } });
    expect(por.avisos).toMatchObject({ estado: "error", titulo: "1 error y 2 avisos", accion: { destino: { tipo: "fila", rowIndex: 12 } } });
    expect(por["sin-lista"]).toMatchObject({ estado: "error", accion: { destino: { tipo: "pregunta", name: "p7", rowIndex: 7 } } });
    expect(por.impreso).toMatchObject({ estado: "listo", detalle: "8 páginas en A4. Al día con el formulario." });
    // El contador sale de las filas que piden algo: lógica, escalas, avisos y sin lista (el impreso al día no).
    expect(tareasPendientes(items)).toBe(4);
  });

  test("E9: el impreso sin previa cuenta como tarea y las correcciones van sólo sin errores, como en la cabecera", () => {
    const items = pendientesParaPublicar({ ...base, escalasRepetidas: 3, diagnosticos: { errores: 0, avisos: 0, correcciones: 12, primero: null } });
    const por = Object.fromEntries(items.map((i) => [i.clave, i]));
    expect(por.avisos).toMatchObject({ estado: "error", titulo: "12 correcciones pendientes" });
    // Las correcciones son una fila roja: cuentan aunque no traigan "Ir al primero".
    expect(tareasPendientes(items)).toBe(3);
    expect(items.filter((i) => i.estado !== "listo" && i.accion)).toHaveLength(2);
  });

  test("un error sin destino también cuenta como tarea (formulario vacío)", () => {
    const items = pendientesParaPublicar({ ...base, diagnosticos: { errores: 1, avisos: 1, correcciones: 0, primero: null } });
    const por = Object.fromEntries(items.map((i) => [i.clave, i]));
    expect(por.avisos).toMatchObject({ estado: "error", detalle: "El error impide publicar la revisión." });
    expect(por.avisos.accion).toBeUndefined();
    expect(tareasPendientes(items)).toBe(tareasPendientes(items.filter((i) => i.clave !== "avisos")) + 1);
  });

  test('E9: "Ir al primero" va al primer error con nombre, en el orden del formulario', () => {
    const d = (level: "error" | "warn" | "info", rowIndex: number) => ({ id: `${level}${rowIndex}`, level, title: "", detail: "", rowIndex });
    const nombres = new Map([[4, "p4"], [9, "p9"], [2, "p2"]]);
    const nombre = (r: number) => nombres.get(r) ?? null;
    expect(primerDiagnostico([d("warn", 2), d("error", 9), d("error", 6), d("error", 4)], nombre)).toEqual({ tipo: "pregunta", name: "p4", rowIndex: 4 });
    expect(primerDiagnostico([d("warn", 9), d("info", 2)], nombre)).toEqual({ tipo: "pregunta", name: "p2", rowIndex: 2 });
    expect(primerDiagnostico([d("error", 7)], nombre)).toEqual({ tipo: "fila", rowIndex: 7 });
    expect(primerDiagnostico([], nombre)).toBeNull();
  });

  test("la lógica declarada fuera se informa en neutro, sin pedir revisión", () => {
    const [logica] = pendientesParaPublicar({ ...base, logica: { pendiente: false, externa: "Lógica: fuera de Prosecnur · SPSS" } });
    expect(logica).toMatchObject({ estado: "neutro", detalle: "Lógica: fuera de Prosecnur · SPSS" });
    expect(logica.accion).toBeUndefined();
  });
});

describe("S14: cifras que cuadran y eje legible", () => {
  test('los automáticos (inicio, fin) no son preguntas ni suman tiempo, y no abren "Fuera de toda sección"', () => {
    const outline = [
      nodo(0, "root", "start", { name: "start", label: "" }),
      nodo(1, "root", "end", { name: "end", label: "" }),
      nodo(3, "s1", "integer"),
    ];
    const r = resumirFormulario(estructura(outline, [seccion("s1", "Pag1", 2)]), catalogos);
    expect(r.preguntas).toBe(1);
    expect(r.segundos).toBe(20);
    expect(r.filasSecciones.map((f) => f.id)).toEqual(["s1"]);
  });

  test("el piso del recorrido deja fuera lo condicional, propio o heredado de la sección", () => {
    const outline = [
      { ...nodo(1, "root", "begin_group"), kind: "section" as const, relevant: "${p0} = '1'", name: "s2" },
      nodo(2, "s1", "integer"),
      nodo(3, "s1", "integer", { relevant: "${p2} > 1" }),
      nodo(5, "s2", "integer"),
    ];
    const r = resumirFormulario(estructura(outline, [seccion("s1", "Pag1", 0), seccion("s2", "Pag2", 1)]), catalogos);
    expect(r.condicionales).toBe(2);
    expect(r.condicionHeredada).toBe(1);
    expect(r.segundosSinCondicion).toBe(20);
    expect(r.segundos).toBe(60);
  });

  test("301 minutos se rotulan por hora, sin amontonar", () => {
    expect(marcasDeMinutos(301 * 60)).toEqual([0, 60, 120, 180, 240, 300]);
    expect(rotuloMinutos(120)).toBe("2 h");
    expect(rotuloMinutos(90)).toBe("1 h 30");
    expect(rotuloMinutos(45)).toBe("45 min");
  });
});

describe("duración como rango (S14)", () => {
  test("del piso al máximo, y un solo valor si coinciden", () => {
    expect(rangoMinutos(600, 1080)).toBe("10 a 18 min");
    expect(rangoMinutos(20, 240)).toBe("hasta 4 min");
    expect(rangoMinutos(600, 600)).toBe("≈ 10 min");
  });
});

describe("hallazgo 4: una palabra por número en las condiciones", () => {
  // Como el hogar_qa: la sección s2 hereda "acepta = Sí" y s1 tiene una pregunta con condición propia.
  const outline = [
    { ...nodo(1, "root", "begin_group"), kind: "section" as const, relevant: "${p0} = '1'", name: "s2" },
    nodo(2, "s1", "integer"),
    nodo(3, "s1", "integer", { relevant: "${p2} > 1" }),
    nodo(5, "s2", "integer"),
    nodo(6, "s2", "integer"),
    nodo(7, "s2", "integer", { relevant: "${p5} > 1" }),
  ];
  const r = resumirFormulario(estructura(outline, [seccion("s1", "Pag1", 0), seccion("s2", "Pag2", 1)]), catalogos);

  test("la cifra de arriba es la suma de la columna de la tabla más las heredadas, y lo dice", () => {
    const sumaColumna = r.filasSecciones.reduce((a, f) => a + f.conCondiciones, 0);
    expect(sumaColumna).toBe(2);
    expect(r.condicionales).toBe(sumaColumna + r.condicionHeredada);
    const cifra = cifraCondicionales(r);
    expect(cifra.valor).toBe("4");
    expect(cifra.causa).toBe("2 con condición propia y 2 por su sección");
  });

  test("la cifra y la columna no usan la misma palabra", () => {
    expect(cifraCondicionales(r).rotulo).not.toBe(ROTULO_CONDICION_PROPIA);
    expect(cifraCondicionales(r).rotulo).not.toBe("Con condición");
  });

  test("sin heredadas, la causa no inventa una parte en cero", () => {
    expect(cifraCondicionales({ condicionales: 3, conCondiciones: 3, condicionHeredada: 0 }).causa).toBe("3 con condición propia");
    expect(cifraCondicionales({ condicionales: 0, conCondiciones: 0, condicionHeredada: 0 }).causa).toBeNull();
  });
});

test("lo que falta va antes que lo que está en orden, sin desordenar los iguales (F23)", () => {
  const p = (clave: Pendiente["clave"], estado: Pendiente["estado"]): Pendiente => ({ clave, estado, titulo: clave, detalle: "" });
  const orden = porUrgencia([p("logica", "listo"), p("escalas", "neutro"), p("avisos", "listo"), p("sin-lista", "aviso"), p("impreso", "error"), p("logica", "aviso")]);
  expect(orden.map((i) => `${i.clave}:${i.estado}`)).toEqual(["impreso:error", "sin-lista:aviso", "logica:aviso", "escalas:neutro", "logica:listo", "avisos:listo"]);
});
