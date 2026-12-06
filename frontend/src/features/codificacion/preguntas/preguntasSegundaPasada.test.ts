// Preguntas, segunda pasada de Procesamiento (paquete P4): el filtro "Cerradas con Otro" (H6), la fila
// que entra seleccionada (H8), la señal de identificador (H9) y las sugeridas al emparejar (H10).
import { describe, expect, it } from "vitest";
import type { OpcionSM } from "../../../api/codificacion";
import {
  agruparCandidatas,
  armarUnidades,
  contarFiltros,
  esCerradaConOtro,
  estadoDeUnidad,
  pareceIdentificador,
  rotuloEsOtro,
  seleccionInicial,
  unidadEnFiltro,
} from "./modeloUnidades";
import { FORMULARIO, pregunta } from "./unidadesDePrueba";

const opcion = (codigo: string, label: string, es_otros_sugerido: boolean): OpcionSM => ({
  codigo, label, col_dummy: `d/${codigo}`, existe_en_data: true, es_otros_sugerido,
});

describe('"Cerradas con Otro" (H6)', () => {
  it("un candidato de texto no basta: test_real o attempt1 no tienen opción Otro ni pareja", () => {
    const [testReal] = armarUnidades([
      pregunta("test_real", "select_one", { candidatos_texto: [{ col: "Intro01", parent_detectado: "test_real", confianza: 0.4 }] }),
    ]);
    expect(esCerradaConOtro(testReal)).toBe(false);
    expect(unidadEnFiltro(testReal, "cerradas-otro")).toBe(false);
  });

  it("cuenta la pareja y la múltiple con una opción Otro por su rótulo", () => {
    const us = armarUnidades([
      pregunta("m1", "select_multiple", { opciones_sm: [opcion("1", "Radio", false), opcion("96", "Otro, especifique", true)] }),
      // El motor también marca los códigos 98 y 99; sin "otro" en el rótulo es un "No sabe", no un Otro.
      pregunta("m2", "select_multiple", { opciones_sm: [opcion("1", "Radio", false), opcion("99", "No sabe", true)] }),
      pregunta("u1", "select_one"),
    ]);
    expect(us.filter(esCerradaConOtro).map((u) => u.id)).toEqual(["m1"]);
    expect(contarFiltros(armarUnidades(FORMULARIO))["cerradas-otro"]).toBe(2);
  });

  it('la cerrada con Otro que todavía no tiene texto dice "Sin emparejar" en su columna de estado', () => {
    const [m1] = armarUnidades([pregunta("m1", "select_multiple", { opciones_sm: [opcion("96", "Otros", true)] })]);
    expect(estadoDeUnidad(m1)).toMatchObject({ clave: "sin-emparejar", rotulo: "Sin emparejar", tono: "neutral" });
  });
});

describe('fila "Por decidir" (H7)', () => {
  it("una abierta sin decisión lleva el chip Por decidir, el mismo nombre del filtro", () => {
    const [t] = armarUnidades([pregunta("t", "text", { n_respuestas: 12, n_unicas: 9 })]);
    expect(unidadEnFiltro(t, "por-decidir")).toBe(true);
    expect(estadoDeUnidad(t)).toMatchObject({ clave: "por-decidir", rotulo: "Por decidir", tono: "warn" });
  });
});

describe("selección al entrar (H8) y al cambiar de filtro (H7 del QA)", () => {
  const us = armarUnidades(FORMULARIO);
  it("sin selección elige la primera por decidir en el orden de la lista", () => {
    expect(seleccionInicial(us, us, null)).toBe("D1");
  });

  it("respeta una selección que se ve y reemplaza una que ya no existe", () => {
    expect(seleccionInicial(us, us, "p9")).toBe("p9");
    expect(seleccionInicial(us, us, "borrada")).toBe("D1");
  });

  it("si un cambio de filtro deja fuera la elegida, pasa a una que se ve", () => {
    // p10_otro es por decidir y abierta: "Cerradas con Otro" no la muestra.
    const cerradasConOtro = us.filter((u) => unidadEnFiltro(u, "cerradas-otro"));
    expect(cerradasConOtro.map((u) => u.id)).not.toContain("p10_otro");
    expect(seleccionInicial(us, cerradasConOtro, "p10_otro", true)).toBe("D1");
  });

  it("sin cambio de vista, una elegida que existe se conserva aunque la lista todavía no la muestre", () => {
    // La pareja recién unida: se elige antes de que la lista termine de releerse.
    const conTexto = us.filter((u) => unidadEnFiltro(u, "con-texto"));
    expect(seleccionInicial(us, conTexto, "p10", false)).toBe("p10");
  });

  it("sin nada por decidir elige la primera visible; sin filas, nada", () => {
    const decididas = us.filter((u) => u.id === "p3" || u.id === "p9");
    expect(seleccionInicial(us, decididas, null)).toBe("p3");
    expect(seleccionInicial(us, [], "p9", true)).toBeNull();
  });
});

describe("parece un identificador (H9)", () => {
  it("todas las respuestas distintas, con n suficiente, es un identificador", () => {
    const [codigo] = armarUnidades([pregunta("Intro01", "text", { col_efectiva: "Intro01", n_respuestas: 413, n_unicas: 413, preview: ["cgu-19-00255"] })]);
    expect(pareceIdentificador(codigo)).toBe(true);
  });

  it("con repetidas, con pocas respuestas o ya decidida, no", () => {
    const us = armarUnidades([
      pregunta("nombres", "text", { col_efectiva: "nombres", n_respuestas: 413, n_unicas: 400 }),
      pregunta("pocas", "text", { col_efectiva: "pocas", n_respuestas: 6, n_unicas: 6 }),
      pregunta("decidida", "text", { col_efectiva: "decidida", n_respuestas: 50, n_unicas: 50, no_categorizar: { motivo: "Identificador", decidido_en: "" } }),
      pregunta("cerrada", "select_one", { n_respuestas: 50, n_unicas: 50 }),
    ]);
    expect(us.filter(pareceIdentificador).map((u) => u.id)).toEqual([]);
  });
});

describe("sugeridas al emparejar (H10)", () => {
  const origen = pregunta("p10_otro", "text", { col_efectiva: "p10_otro", section: "laboral", section_label: "Situación laboral" });
  const candidatas = [
    // El motor propone cualquier texto de la misma sección con 0.3: eso no es una sugerencia.
    pregunta("test_real", "select_one", {
      section: "info", section_label: "Información",
      candidatos_texto: [{ col: "p10_otro", parent_detectado: "test_real", confianza: 0.3 }],
    }),
    pregunta("D1", "select_multiple", { section: "laboral", section_label: "Situación laboral", opciones_sm: [opcion("96", "Otro", true)] }),
    pregunta("edad", "integer", { section: "laboral", section_label: "Situación laboral" }),
    pregunta("p10", "select_one", {
      section: "laboral", section_label: "Situación laboral",
      candidatos_texto: [{ col: "p10_otro", parent_detectado: "p10", confianza: 0.9 }],
    }),
    pregunta("D9", "select_multiple", { section: "otra", section_label: "Otra parte", opciones_sm: [opcion("96", "Otro", true)] }),
  ];

  it("arriba las que proponen ese texto y las cerradas con Otro de la misma sección; el resto por sección", () => {
    const g = agruparCandidatas(origen, candidatas);
    expect(g.sugeridas.map((p) => p.parent)).toEqual(["p10", "D1"]);
    expect(g.secciones.map((s) => [s.rotulo, s.preguntas.map((p) => p.parent)])).toEqual([
      ["Información", ["test_real"]],
      ["Situación laboral", ["edad"]],
      ["Otra parte", ["D9"]],
    ]);
  });

  it("sin pistas no hay grupo de sugeridas", () => {
    expect(agruparCandidatas(origen, [candidatas[0], candidatas[2]]).sugeridas).toEqual([]);
  });
});

// Revisión metodológica de A4: casos que la primera versión contaba mal.
describe("revisión: Cerradas con Otro", () => {
  it("una cerrada de opción única con pareja y sin opciones_sm cuenta", () => {
    const [u] = armarUnidades([
      pregunta("REF16", "select_one", { modo_so: "padre", marcada: true, marcada_auto: true, pareja: { child_col: "REF16_other", modo_so: "padre", dummy_col: "" } }),
    ]);
    expect(esCerradaConOtro(u)).toBe(true);
  });

  it("una única suelta con su texto propuesto por nombre (0.6) cuenta y dice Sin emparejar", () => {
    const us = armarUnidades([
      pregunta("COOK02", "select_one", { candidatos_texto: [{ col: "COOK02_other", parent_detectado: "COOK02", confianza: 0.6 }] }),
      pregunta("COOK02_other", "text", { col_efectiva: "COOK02_other" }),
    ]);
    expect(esCerradaConOtro(us[0])).toBe(true);
    expect(estadoDeUnidad(us[0])).toMatchObject({ rotulo: "Sin emparejar" });
  });

  it("un candidato de 0.6 cuya columna ya es de otra pregunta no cuenta", () => {
    const us = armarUnidades([
      pregunta("INEI", "select_one", { candidatos_texto: [{ col: "INEI_whynot_other", parent_detectado: "INEI", confianza: 0.6 }] }),
      pregunta("INEI_whynot", "select_one", { text_col: "INEI_whynot_other" }),
    ]);
    expect(esCerradaConOtro(us[0])).toBe(false);
    const conPareja = armarUnidades([
      pregunta("INEI", "select_one", { candidatos_texto: [{ col: "INEI_whynot_other", parent_detectado: "INEI", confianza: 0.6 }] }),
      pregunta("INEI_whynot", "select_one", { modo_so: "padre", pareja: { child_col: "INEI_whynot_other", modo_so: "padre", dummy_col: "" } }),
    ]);
    expect(esCerradaConOtro(conPareja.find((u) => u.id === "INEI") as (typeof conPareja)[number])).toBe(false);
  });

  it('una opción solo con código 99 "No responde" no entra', () => {
    const [u] = armarUnidades([pregunta("m", "select_multiple", { opciones_sm: [opcion("99", "No responde", true)] })]);
    expect(esCerradaConOtro(u)).toBe(false);
  });

  it('el rótulo: "Otro pariente" no es un Otro; "Otros (detallar)" sí', () => {
    expect(rotuloEsOtro("Otro pariente")).toBe(false);
    expect(rotuloEsOtro("Encuestado u otro miembro del hogar")).toBe(false);
    expect(rotuloEsOtro("Otros (detallar)")).toBe(true);
    expect(rotuloEsOtro("Otro, especifique")).toBe(true);
    expect(rotuloEsOtro("Otra")).toBe(true);
    expect(rotuloEsOtro("¿Cuál?")).toBe(false);
  });

  it("el rótulo de Otro sigue la misma tabla que el motor (codificacion_opcion_otro.R)", () => {
    const si = ["Otro(a)", "Otro/a", "Otros/as", "Otro (a)", "Otro (indique)", "Otro (indicar)", "Otra (mencione)",
      "Other, please describe", "Otro: ¿Cuál?", "Otro.", "Otra institución (especifique)", "Otra razón, especificar",
      "Especifique otro", "<b>Otro</b>"];
    const no = ["Sí, especificar", "Sí, especifique", "Discapacidad (especificar)", "Especificar", "Otra institución",
      "Otros familiares", "Ninguno de los anteriores", "No sabe / otro", "Otro indicador", "¿Cuál?"];
    expect(si.filter((r) => !rotuloEsOtro(r))).toEqual([]);
    expect(no.filter((r) => rotuloEsOtro(r))).toEqual([]);
  });
});

describe("revisión: parece un identificador", () => {
  const texto = (parent: string, extra: Parameters<typeof pregunta>[2]) => pregunta(parent, "text", { col_efectiva: parent, ...extra });
  it("el texto de una pareja con todas sus respuestas distintas no es identificador", () => {
    const [pareja] = armarUnidades([
      pregunta("REF16b_reason", "select_multiple", { marcada: true, marcada_auto: true, pareja: { child_col: "REF16b_reason_other", modo_so: "", dummy_col: "REF16b_reason/96" } }),
      texto("REF16b_reason_other", { n_respuestas: 32, n_unicas: 32, preview: ["no me avisaron"] }),
    ]);
    expect(pareceIdentificador(pareja)).toBe(false);
  });

  it("un huérfano X_otro con todas distintas no es identificador", () => {
    const [u] = armarUnidades([texto("X_otro", { n_respuestas: 40, n_unicas: 40, preview: ["abc"] })]);
    expect(u.arquetipo).toBe("huerfana");
    expect(pareceIdentificador(u)).toBe(false);
  });

  it("19 respuestas o ninguna no alcanzan", () => {
    const us = armarUnidades([
      texto("a", { n_respuestas: 19, n_unicas: 19, preview: ["A1"] }),
      texto("b", { n_respuestas: 0, n_unicas: 0, preview: [] }),
    ]);
    expect(us.map(pareceIdentificador)).toEqual([false, false]);
  });

  it("un código corto con 413 de 413 sí; opiniones largas con todas distintas no", () => {
    const us = armarUnidades([
      texto("Intro01", { n_respuestas: 413, n_unicas: 413, preview: ["CGU-26-6935648", "cgu-19-00255"] }),
      texto("opinion", { n_respuestas: 50, n_unicas: 50, preview: ["porque no tenía los documentos que me pidieron"] }),
    ]);
    expect(us.map(pareceIdentificador)).toEqual([true, false]);
  });
});

// A4, supuestos del motor (2026-12-06): la marca de "Otro" viene del motor y llega también a las de opción única.
describe("Cerradas con Otro: marca del motor", () => {
  it("una de opción única sin pareja ni texto propuesto cuenta si una opción es Otro (DWE06_land)", () => {
    const [u] = armarUnidades([
      pregunta("DWE06_land", "select_one", { opciones_so: [
        { codigo: "1", label: "Propia", es_otros_por_rotulo: false },
        { codigo: "96", label: "Otra, especifique", es_otros_por_rotulo: true },
      ] }),
    ]);
    expect(esCerradaConOtro(u)).toBe(true);
    const [sinOtro] = armarUnidades([
      pregunta("tenencia", "select_one", { opciones_so: [{ codigo: "99", label: "No sabe", es_otros_por_rotulo: false }] }),
    ]);
    expect(esCerradaConOtro(sinOtro)).toBe(false);
  });

  it("en una múltiple manda la marca del motor; sin ella se lee como antes", () => {
    const conMarca = { ...opcion("96", "Detallar", false), es_otros_por_rotulo: true };
    const [m] = armarUnidades([pregunta("m", "select_multiple", { opciones_sm: [conMarca] })]);
    expect(esCerradaConOtro(m)).toBe(true);
    const sinMarcaDelMotor = { ...opcion("96", "Otro, especifique", true), es_otros_por_rotulo: false };
    const [m2] = armarUnidades([pregunta("m2", "select_multiple", { opciones_sm: [sinMarcaDelMotor] })]);
    expect(esCerradaConOtro(m2)).toBe(false);
  });
});
