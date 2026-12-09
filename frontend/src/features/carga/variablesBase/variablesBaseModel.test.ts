import { afterEach, describe, expect, it, vi } from "vitest";
import type { ColumnaPropia } from "../../../api/baseVariables";
import type { VariableDeBase } from "../../../api/equivalencias";
import { panelAbiertoEn } from "../../../lib/navegacion/paneles";
import { baseDeLaDireccion } from "../fuentesEmparejamientoModel";
import { PANELES_CARGA } from "../panelesCarga";
import { ESTADO_INICIAL, reducirEstado } from "./useVariablesBase";
import {
  BORRADOR_COLUMNAS_VACIO,
  EVENTO_VARIABLES_BASE,
  PANEL_VARIABLES_BASE,
  avisarCambioDeVariables,
  columnasADeclarar,
  hrefDeclararRetiradas,
  hrefVariablesBase,
  opcionesDeOrigen,
  opcionesSinEtiqueta,
  readinessVariablesBase,
  reducirColumnas,
  reglaLegible,
  resumenOpciones,
  searchConVariablesBase,
  separarColumnas,
  textoIncorporadas,
  textoIncorporar,
  textoResumen,
  catalogoDesdeEstructura,
} from "./variablesBaseModel";

const col = (name: string, extra: Partial<ColumnaPropia> = {}): ColumnaPropia => ({
  name,
  label: name,
  tipo: "text",
  opciones: [],
  n_validos: 10,
  declarada: false,
  ...extra,
});

describe("panel y direcciones", () => {
  it("se declara en el manifiesto de Carga como sideover", () => {
    expect(PANELES_CARGA).toContain(PANEL_VARIABLES_BASE);
    expect(PANEL_VARIABLES_BASE).toMatchObject({ id: "variables-base", clase: "sideover" });
  });

  it("abre con panel y foco, conservando el resto de la dirección", () => {
    const search = searchConVariablesBase("?pestana=equivalencias", "2026");
    expect(search).toBe("?pestana=equivalencias&panel=variables-base&foco=2026");
    expect(panelAbiertoEn(search, PANEL_VARIABLES_BASE)).toBe(true);
  });

  it("desde fuera de Carga se llega a la pestaña Variables con la base en foco (ADR 0142)", () => {
    expect(hrefVariablesBase("Estudiantes 2026")).toBe("/carga?pestana=variables&foco=Estudiantes+2026");
    expect(hrefVariablesBase("")).toBe("/carga?pestana=variables");
  });

  it('"Declarar el motivo" lleva a Revisión con la base como base revisada', () => {
    const href = hrefDeclararRetiradas("2026");
    expect(href).toBe("/carga?pestana=revision&foco=2026");
    const params = new URLSearchParams(href.split("?")[1]);
    expect(baseDeLaDireccion(params.get("panel"), params.get("foco"))).toBe("2026");
  });

  it("readiness: false sólo mientras lee", () => {
    expect(readinessVariablesBase({ tipo: "cargando" }, null)).toBe("vacio:sin-base");
    expect(readinessVariablesBase({ tipo: "cargando" }, "b")).toBe("false");
    expect(readinessVariablesBase({ tipo: "error", mensaje: "x" }, "b")).toBe("vacio:error");
  });
});

describe("aviso a las vistas que listan variables", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("dispara el catálogo de la base, la fuente de Analítica y el de base activa", () => {
    const eventos: string[] = [];
    vi.stubGlobal("window", { dispatchEvent: (e: Event) => { eventos.push(e.type); return true; } });
    avisarCambioDeVariables("2026");
    expect(eventos).toEqual([EVENTO_VARIABLES_BASE, "pulso:analitica-source-changed", "pulso:active-base-changed"]);
  });
});

describe("rótulos", () => {
  it("resume opciones y avisa cuando vienen sin etiqueta", () => {
    const op = [1, 2, 3, 4, 5].map((n) => ({ codigo: String(n), etiqueta: String(n) }));
    expect(resumenOpciones(op)).toBe("1, 2, 3, +2");
    expect(resumenOpciones([{ codigo: "1", etiqueta: "Sí" }, { codigo: "2", etiqueta: "No" }])).toBe("1 Sí, 2 No");
    expect(opcionesSinEtiqueta(op)).toBe(true);
    expect(opcionesSinEtiqueta([{ codigo: "1", etiqueta: "Sí" }])).toBe(false);
    expect(opcionesSinEtiqueta([])).toBe(false);
  });

  it("cuenta lo que incorpora en singular y plural", () => {
    expect(textoIncorporar(0)).toBe("Incorporar columnas");
    expect(textoIncorporar(1)).toBe("Incorporar 1 columna");
    expect(textoIncorporar(3)).toBe("Incorporar 3 columnas");
    expect(textoIncorporadas(1)).toBe("Se incorporó 1 columna.");
    expect(textoIncorporadas(4)).toBe("Se incorporaron 4 columnas.");
  });

  it("la regla se lee en llano", () => {
    const alguna = { regla: "alguna" as const, variables: ["a", "b", "c", "d", "e", "f", "g", "h", "i"], codigos: ["1"], escala: [] };
    expect(reglaLegible(alguna)).toBe("Alguna de 9 preguntas, sí = 1");
    expect(reglaLegible({ ...alguna, variables: ["P5"], codigos: ["1", "2"] })).toBe("P5, sí = 1, 2");
    const escala = ["1", "2", "3", "4"].map((codigo) => ({ codigo, etiqueta: codigo }));
    expect(reglaLegible({ regla: "recodificar", variables: ["P8"], codigos: [], escala })).toBe("Recodifica P8 en 4 categorías");
  });

  it("el resumen nombra cada código y el sin dato", () => {
    expect(textoResumen({ por_codigo: [{ codigo: "1", etiqueta: "Sí", n: 120 }, { codigo: "0", etiqueta: "No", n: 300 }], n_sin_dato: 5, n_total: 425 }))
      .toBe("Sí 120, No 300, Sin dato 5");
  });
});

describe("columnas que trae la base", () => {
  const extras = [
    col("facultad", { tipo: "select_one", opciones: [{ codigo: "1", etiqueta: "1" }, { codigo: "2", etiqueta: "2" }] }),
    col("indice_vbg", { tipo: "decimal", label: "Índice VBG" }),
    col("P12_R", { declarada: true }),
  ];

  it("separa por incorporar e incorporadas", () => {
    const { pendientes, incorporadas } = separarColumnas(extras);
    expect(pendientes.map((c) => c.name)).toEqual(["facultad", "indice_vbg"]);
    expect(incorporadas.map((c) => c.name)).toEqual(["P12_R"]);
  });

  it("envía sólo las marcadas no incorporadas, con etiquetas editadas y opciones con su código si quedan vacías", () => {
    let b = reducirColumnas(BORRADOR_COLUMNAS_VACIO, { tipo: "todas", names: ["facultad", "indice_vbg", "P12_R"], marcada: true });
    b = reducirColumnas(b, { tipo: "etiqueta", name: "facultad", valor: "  Facultad  " });
    b = reducirColumnas(b, { tipo: "opcion", name: "facultad", codigo: "1", valor: "Letras" });
    b = reducirColumnas(b, { tipo: "opcion", name: "facultad", codigo: "2", valor: "   " });
    b = reducirColumnas(b, { tipo: "marcar", name: "indice_vbg", marcada: false });
    expect(columnasADeclarar(extras, b)).toEqual([
      { name: "facultad", label: "Facultad", tipo: "select_one", opciones: [{ codigo: "1", etiqueta: "Letras" }, { codigo: "2", etiqueta: "2" }] },
    ]);
    b = reducirColumnas(b, { tipo: "marcar", name: "indice_vbg", marcada: true });
    expect(columnasADeclarar(extras, b)[1]).toEqual({ name: "indice_vbg", label: "Índice VBG", tipo: "decimal" });
    expect(reducirColumnas(b, { tipo: "reiniciar" })).toEqual(BORRADOR_COLUMNAS_VACIO);
  });

  it("una etiqueta borrada cae al nombre de la columna", () => {
    const b = reducirColumnas(reducirColumnas(BORRADOR_COLUMNAS_VACIO, { tipo: "marcar", name: "indice_vbg", marcada: true }),
      { tipo: "etiqueta", name: "indice_vbg", valor: "" });
    expect(columnasADeclarar(extras, b)[0].label).toBe("indice_vbg");
  });
});

describe("catálogo de la base", () => {
  const catalogo: VariableDeBase[] = [
    { name: "P8", label: "Confianza", seccion: "", opciones: [{ codigo: "1", etiqueta: "Nada" }] },
    { name: "vbg", label: "Calculada", seccion: "" },
  ];

  it("sin la pregunta en el catálogo, los códigos de origen salen del mapa guardado", () => {
    expect(opcionesDeOrigen(catalogo, "P8", {})).toEqual([{ codigo: "1", etiqueta: "Nada" }]);
    expect(opcionesDeOrigen(catalogo, "P20", { "1": "1", "2": "1" })).toEqual([{ codigo: "1", etiqueta: "" }, { codigo: "2", etiqueta: "" }]);
  });
});

describe("estado del panel", () => {
  it("una mutación reemplaza los datos y libera el ocupado", () => {
    const datos = { base: "b", ya_codificada: false, extras: [], calculadas: [], retiradas: [], retiradas_pendientes: [], resumenes: {}, avisos: [] };
    let e = reducirEstado(ESTADO_INICIAL, { tipo: "leida", datos });
    e = reducirEstado(e, { tipo: "ocupado", ocupado: "codificada" });
    e = reducirEstado(e, { tipo: "datos", cambio: (d) => ({ ...d, ya_codificada: true }), mensaje: null });
    expect(e.ocupado).toBe("");
    expect(e.carga).toMatchObject({ tipo: "listo", datos: { ya_codificada: true } });
    e = reducirEstado(e, { tipo: "resumen", nombre: "x", resumen: { por_codigo: [], n_sin_dato: 0, n_total: 0 } });
    expect(Object.keys(reducirEstado(e, { tipo: "sin-resumen", nombre: "x" }).resumenes)).toEqual([]);
  });

  it("la lectura trae la cuenta de una calculada guardada en otra sesión", () => {
    const resumen = { por_codigo: [{ codigo: "1", etiqueta: "Sí", n: 8 }], n_sin_dato: 2, n_total: 10 };
    const datos = { base: "b", ya_codificada: false, extras: [], calculadas: [], retiradas: [], retiradas_pendientes: [], resumenes: { recurrio: resumen }, avisos: [] };
    const e = reducirEstado(ESTADO_INICIAL, { tipo: "leida", datos });
    expect(e.resumenes.recurrio).toEqual(resumen);
  });
});

describe("normalizeBaseVariables con resumenes", () => {
  it("lee el mapa por nombre y tolera la lista vacía de R", async () => {
    const { normalizeBaseVariables } = await import("../../../api/baseVariables");
    expect(normalizeBaseVariables({ resumenes: [] }).resumenes).toEqual({});
    const r = normalizeBaseVariables({ resumenes: { x: { por_codigo: [{ codigo: 1, etiqueta: "Sí", n: 3 }], n_sin_dato: 1, n_total: 4 } } });
    expect(r.resumenes.x).toMatchObject({ n_sin_dato: 1, n_total: 4, por_codigo: [{ codigo: "1", n: 3 }] });
  });
});

describe("nombre propuesto desde la etiqueta", () => {
  it("minúsculas, sin tildes ni conectores, a lo sumo 32 caracteres", async () => {
    const { nombreDesdeEtiqueta } = await import("./variablesBaseModel");
    expect(nombreDesdeEtiqueta("VBG: recurrió a alguna instancia de la PUCP")).toBe("vbg_recurrio_alguna_instancia");
    expect(nombreDesdeEtiqueta("Años de estudio")).toBe("anios_estudio");
    expect(nombreDesdeEtiqueta("2 o más")).toBe("v_2_mas");
    expect(nombreDesdeEtiqueta("")).toBe("");
  });
});

describe("Recodificar con los valores observados", () => {
  it("el origen son los valores de la data con sus casos, y la fila los lleva", () => {
    const catalogo = [{ name: "P4", label: "Facultad", seccion: "", opciones: [{ codigo: "1", etiqueta: "Letras" }, { codigo: "2", etiqueta: "Ciencias" }] }];
    const observados = {
      base: "2026", variable: "P4", tipo: "categorica" as const,
      codigos: [{ codigo: "2", etiqueta: "", n: 40 }, { codigo: "7", etiqueta: "Otra", n: 3 }],
      n_validos: 43, n_sin_dato: 0, truncado: false,
    };
    const origen = opcionesDeOrigen(catalogo, "P4", {}, observados);
    expect(origen).toEqual([
      { codigo: "1", etiqueta: "Letras", n: 0 },
      { codigo: "2", etiqueta: "Ciencias", n: 40 },
      { codigo: "7", etiqueta: "Otra", n: 3 },
    ]);
    // Sin observados, la lista del catálogo, sin conteo.
    expect(opcionesDeOrigen(catalogo, "P4", {}).map((o) => o.n)).toEqual([undefined, undefined]);
  });
});

describe("catalogoDesdeEstructura", () => {
  it("toma las preguntas sin notas ni grupos, sin repetir, con sus opciones por código", () => {
    const cat = catalogoDesdeEstructura([
      { name: "intro", label: "Hola", tipo: "note", seccion: "", required: false, relevant: false, constraint: false, calculate: false },
      { name: "g1", label: "Grupo", tipo: "begin_group", type_raw: "begin_group", seccion: "", required: false, relevant: false, constraint: false, calculate: false },
      { name: "P1", label: "Sexo", tipo: "select_one", seccion: "Datos", required: true, relevant: false, constraint: false, calculate: false, choices: [{ name: "1", label: "Hombre" }, { name: "2", label: "" }] },
      { name: "P1", label: "Repetida", tipo: "text", seccion: "", required: false, relevant: false, constraint: false, calculate: false },
      { name: "P2", label: "Edad", tipo: "integer", seccion: "Datos", required: false, relevant: false, constraint: false, calculate: false },
    ]);
    expect(cat).toEqual([
      { name: "P1", label: "Sexo", seccion: "Datos", opciones: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "2" }] },
      { name: "P2", label: "Edad", seccion: "Datos", opciones: [] },
    ]);
  });
});
