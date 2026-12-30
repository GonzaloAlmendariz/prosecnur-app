// C40 en Gráficos > Láminas > tarjeta de un gráfico (docs/qa/revision-c40-args-sin-control-f6-2026-10-11.md). Las firmas
// de abajo copian `name`, `tipo_input`, `default` y `depende` de api/R/graficos_metadata.R (sólo los args que importan);
// cada asignado es además formal de su constructor del plan (los que no lo son quedan pendientes en el registro).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ArgMetadata } from "../../../api/graficos";
import { mergeSlotArgsPatch } from "../store";
import {
  AYUDA_BASE_EN,
  AYUDA_BRECHA,
  AYUDA_CEROS,
  AYUDA_CORTES,
  AYUDA_EJE_MIN,
  AYUDA_ESTILO,
  AYUDA_REFERENCIA,
  AYUDA_SEPARAR_TRAS,
  AYUDA_LIMITE_SUPERIOR,
  AYUDA_MIN_N,
  AYUDA_TABLA,
  AYUDA_TIPO_RANGO,
  AVISO_RANGO_CUSTOM,
  GRAFICADORES_NO_NATIVOS,
  RETIRADOS,
  camposDeDatos,
  esRetirado,
  interruptorEncendido,
  medicionesDeSerie,
} from "./argsDatosGrafico";

type Extra = Partial<Pick<ArgMetadata, "default" | "depende" | "choices">>;
const a = (name: string, tipo_input: ArgMetadata["tipo_input"], extra: Extra = {}): ArgMetadata =>
  ({ name, label: name, tipo_input, grupo: "datos", descripcion: "", ...extra });
const publicos = { depende: { arg: "modo", valores: ["publicos"] } };
const nombres = (args: readonly ArgMetadata[], v: Record<string, unknown>, g: string) => camposDeDatos(args, v, g).map((c) => c.arg.name);
const campo = (args: readonly ArgMetadata[], v: Record<string, unknown>, g: string, n: string) =>
  camposDeDatos(args, v, g).find((c) => c.arg.name === n);

const lollipop = [
  a("var", "variable"), a("excluir_opciones", "codigos_list"),
  a("orden", "choice", { default: "mayor_menor" }), a("top_n", "number"), a("resaltar", "codigos_list"),
];
const dumbbell = [
  a("corte", "codigos_list"), a("corte_etiqueta", "string"), a("orden", "choice", { default: "brecha" }),
  a("mostrar_brecha", "bool", { default: true }), a("umbral_brecha_pct", "number", { default: 0 }),
  a("etiqueta_brecha", "string", { default: "pts" }),
];
const serie = [
  a("corte", "codigos_list"), a("corte_etiqueta", "string"), a("orden_periodos", "codigos_list"),
  a("mostrar_valores", "bool", { default: true }), a("max_series_con_cifras", "number", { default: 5 }),
  a("valores_decimales", "number", { default: 0 }), a("destacar_ultimo", "bool", { default: true }),
];
const radar = [
  a("modo", "choice"), a("var", "variable_opt", { depende: { arg: "modo", valores: ["sm"] } }), a("corte", "codigos_list", publicos),
  a("eje_min", "number", { default: 0, ...publicos }), a("tabla", "choice", { default: "auto", ...publicos, choices: [
    { value: "auto", label: "Automática: junto al radar" }, { value: "si", label: "Sí, en cualquier forma" }, { value: "no", label: "No" }] }),
  a("forma", "choice", { default: "auto", ...publicos }),
  a("fallback_pocos", "choice", { default: "puntos", ...publicos }), a("eje_pocos", "choice", { default: "auto", ...publicos }),
  a("eje_pocos_min", "number", { depende: { arg: "eje_pocos", valores: ["personalizado"] } }),
  a("eje_pocos_max", "number", { depende: { arg: "eje_pocos", valores: ["personalizado"] } }), a("mostrar_tabla", "bool", { default: true, ...publicos }),
  a("tabla_titulo", "string", publicos), a("tabla_ancho_tema", "number", publicos), a("tabla_proporcion", "number", publicos),
  a("top_n", "number"), a("sm_omit_codes", "codigos_list"), a("sm_omit_na", "bool"),
  a("mostrar_valores", "bool", { default: false }), a("valores_decimales", "number", { default: 0 }),
];
const tabla = [a("modo", "choice"), a("top_n", "number"), a("sm_omit_codes", "codigos_list"), a("umbral_rojo_pct", "number", { default: 60 })];
const agrupadas = [
  a("var", "variable"), a("mostrar_ceros", "bool", { default: false }), a("max_categorias", "number", { default: 12 }),
  a("agrupar_resto_en_otros", "bool", { default: true }), a("otros_al_final", "bool", { default: true }),
  a("etiqueta_otros", "string", { default: "Otros" }),
];
const pie = [a("var", "variable"), a("top_k", "number"), a("etiqueta_otros", "string", { default: "Otros" })];
const mapa = [
  a("scope", "choice", { default: "district" }), a("ubigeo", "string"), a("unit", "choice", { default: "zonas" }),
  a("coverage_mode", "choice", { default: "efectivas" }), a("mostrar_manzanas", "bool", { default: false }),
];
const distrital = [
  a("var", "variable"), a("cruces", "variable"), a("corte", "codigos_list"), a("min_n", "number", { default: 1 }),
  a("cortes", "codigos_list"), a("rotulo", "string"),
];
const TIPOS_RANGO = [
  { value: "minmax", label: "Mínimo a máximo" }, { value: "iqr", label: "50 % central (P25–P75)" },
  { value: "p10_p90", label: "Percentiles 10 a 90" }, { value: "custom", label: "Percentiles a medida" },
];
const mediaRango = [a("var", "variable"), a("cruce", "variable_opt"), a("decimales_promedio", "number", { default: 1 }),
  a("tipo_rango", "choice", { default: "minmax", choices: TIPOS_RANGO }), a("mostrar_ref_label", "bool"),
  a("cortes_chip", "codigos_list"), a("modo_semaforo", "choice")];
// p_boxplot todavía declara `chip_decimales`: sigue sin control (no es la firma de media y rango).
const boxplot = [a("var", "variable"), a("cruce", "variable_opt"), a("chip_decimales", "number")];
const ceros = { default: false };
const apiladas = [a("var", "variable"), a("cruces", "variable_opt"), a("excluir_opciones", "codigos_list"),
  a("mostrar_categorias_en_cero", "bool", ceros)];
const multiapiladas = [a("vars", "codigos_list"), a("mostrar_categorias_en_cero", "bool", ceros)];
const histograma = [a("var", "variable"), a("grupo", "variable_opt"), a("ancho_bin", "number"), a("bins", "number"),
  a("limite_superior", "number"), a("mostrar_bins_vacios", "bool", { default: true })];
const tresOlas = { vars: { Confianza: ["o1$p1", "o2$p1", "o3$p1"] } };
const dosOlas = { vars: { Confianza: ["o1$p1", "o2$p1"] } };

describe("C40 · ASIGNAR", () => {
  it("lollipop: orden y top_n con el rótulo de «Máximo de categorías»", () => {
    expect(nombres(lollipop, {}, "p_lollipop")).toEqual(["var", "orden", "top_n", "excluir_opciones"]);
    expect(campo(lollipop, {}, "p_lollipop", "top_n")?.rotulo).toBe("Máximo de categorías");
  });
  it("dumbbell: orden y la brecha, con su guarda a la vista", () => {
    // G17: el corte se marca en la tarjeta de la brecha (BrechaEntreGrupos), con las respuestas de la escala.
    expect(nombres(dumbbell, {}, "p_dumbbell")).toEqual(["corte_etiqueta", "orden", "mostrar_brecha", "etiqueta_brecha"]);
    expect(campo(dumbbell, {}, "p_dumbbell", "mostrar_brecha")?.ayuda).toBe(AYUDA_BRECHA);
  });
  it("dumbbell: la unidad de la brecha sólo con la brecha encendida (default TRUE) y con «pts» a la vista", () => {
    expect(campo(dumbbell, {}, "p_dumbbell", "etiqueta_brecha")?.placeholder).toBe("pts");
    expect(nombres(dumbbell, { mostrar_brecha: true }, "p_dumbbell")).toContain("etiqueta_brecha");
    expect(nombres(dumbbell, { mostrar_brecha: false }, "p_dumbbell")).not.toContain("etiqueta_brecha");
    const sinInterruptor = dumbbell.filter((x) => x.name !== "mostrar_brecha");
    expect(nombres(sinInterruptor, {}, "p_dumbbell")).not.toContain("etiqueta_brecha");
    expect(nombres(dumbbell, {}, "p_lollipop")).not.toContain("etiqueta_brecha");
  });
  it("ADR 0134 · dumbbell: el estilo siempre; padrón sólo con «Contraste de públicos»; separador en las dos (ronda 20)", () => {
    const resumen = [...dumbbell, a("estilo", "choice", { default: "recetario" }), a("universos", "string"),
      a("separar_tras", "number", { default: 0 }), a("base_en", "choice", { default: "auto" })];
    expect(nombres(resumen, {}, "p_dumbbell")).toEqual(["corte_etiqueta", "estilo", "orden", "separar_tras", "mostrar_brecha", "etiqueta_brecha"]);
    expect(nombres(resumen, { estilo: "recetario" }, "p_dumbbell")).not.toEqual(expect.arrayContaining(["universos"]));
    expect(nombres(resumen, { estilo: "recetario" }, "p_dumbbell")).not.toContain("base_en");
    expect(nombres(resumen, { estilo: "resumen" }, "p_dumbbell")).toEqual(
      ["corte_etiqueta", "estilo", "base_en", "orden", "separar_tras", "mostrar_brecha", "etiqueta_brecha"]);
    // El padrón sólo se lee en las columnas de base: la nota lleva sólo los casos (Gonzalo, 2026-11-10).
    expect(nombres(resumen, { estilo: "resumen", base_en: "tabla" }, "p_dumbbell")).toContain("universos");
    expect(campo(resumen, { estilo: "resumen" }, "p_dumbbell", "base_en")?.ayuda).toBe(AYUDA_BASE_EN);
    expect(campo(resumen, { estilo: "resumen" }, "p_dumbbell", "base_en")?.control).toBe("opciones");
    expect(campo(resumen, {}, "p_dumbbell", "estilo")?.ayuda).toBe(AYUDA_ESTILO);
    expect(campo(resumen, { estilo: "resumen", base_en: "tabla" }, "p_dumbbell", "universos")?.control).toBe("texto");
    expect(campo(resumen, { estilo: "resumen" }, "p_dumbbell", "separar_tras")?.ayuda).toBe(AYUDA_SEPARAR_TRAS);
    expect(campo(resumen, { estilo: "resumen" }, "p_dumbbell", "separar_tras")?.control).toBe("numero");
    // En otro graficador el mismo nombre no tiene efecto nativo.
    expect(nombres(resumen, { estilo: "resumen" }, "p_lollipop")).not.toEqual(expect.arrayContaining(["estilo", "universos", "separar_tras"]));
  });
  it("ADR 0134 · divergentes: estilo y orden de las filas; sin padrón ni separador", () => {
    const divergentes = [a("vars", "variables_list"), a("estilo", "choice", { default: "recetario" }),
      a("orden", "choice", { default: "top_two_box" }), a("universos", "string"), a("separar_tras", "number"), a("base_en", "choice")];
    expect(nombres(divergentes, { estilo: "resumen" }, "p_barras_divergentes")).toEqual(["vars", "estilo", "orden"]);
  });
  it("ADR 0134 · panorama: preguntas, indicador, su nombre y la referencia", () => {
    const panorama = [a("vars", "variables_list"), a("corte", "codigos_list"), a("corte_etiqueta", "string"),
      a("referencia", "number", { default: 60 })];
    expect(nombres(panorama, { vars: ["docentes$*"] }, "p_panorama")).toEqual(["vars", "corte", "corte_etiqueta", "referencia"]);
    expect(campo(panorama, {}, "p_panorama", "referencia")?.ayuda).toBe(AYUDA_REFERENCIA);
    expect(campo(panorama, {}, "p_panorama", "corte")?.control).toBe("codigos");
    expect(nombres(panorama, {}, "p_radar")).not.toContain("referencia");
  });
  // ADR 0135 §2: `regla` (tipo_input «regla_preguntas», grupo datos) en p_panorama, p_dumbbell y p_barras_divergentes,
  // formal de los tres constructores; en la brecha y la divergente implica el estilo resumen.
  it("ADR 0135 · la regla de preguntas: Datos de los tres graficadores de resumen, tras las preguntas", () => {
    const regla = a("regla", "regla_preguntas");
    const panorama = [a("vars", "variables_list"), regla, a("corte", "codigos_list"), a("referencia", "number", { default: 60 })];
    expect(nombres(panorama, { vars: ["docentes$*"] }, "p_panorama")).toEqual(["vars", "regla", "corte", "referencia"]);
    expect(campo(panorama, {}, "p_panorama", "regla")?.control).toBe("regla_preguntas");
    const divergentes = [a("vars", "variables_list"), regla, a("estilo", "choice", { default: "recetario" })];
    expect(nombres(divergentes, { estilo: "resumen" }, "p_barras_divergentes")).toEqual(["vars", "regla", "estilo"]);
    expect(nombres(divergentes, { estilo: "recetario" }, "p_barras_divergentes")).toEqual(["vars", "estilo"]);
    expect(nombres([...dumbbell, regla], { estilo: "resumen" }, "p_dumbbell")).toContain("regla");
    expect(nombres([...dumbbell, regla], {}, "p_dumbbell")).not.toContain("regla");
  });
  // graficos_dumbbell_auto.R: el par del contraste entre públicos va en `bases`. Lo edita «Públicos que se comparan»
  // (EditorTemasEquivalentes), no una fila suelta de la tarjeta, y editar otro arg no lo descarta.
  it("ADR 0135 · dumbbell: `bases` no sale como fila genérica y sobrevive a editar otro arg", () => {
    const conBases = [...dumbbell, a("bases", "codigos_list")];
    expect(nombres(conBases, { estilo: "resumen" }, "p_dumbbell")).not.toContain("bases");
    expect(nombres(conBases, {}, "p_dumbbell")).not.toContain("bases");
    expect(esRetirado("bases", "p_dumbbell")).toBe(false);
    expect(mergeSlotArgsPatch({ estilo: "resumen", bases: ["docentes", "estudiantes"] }, { orden: "brecha" }))
      .toEqual({ estilo: "resumen", bases: ["docentes", "estudiantes"], orden: "brecha" });
  });
  it("serie: orden de periodos siempre; cifras y su máximo sólo con tres o más mediciones", () => {
    expect(nombres(serie, dosOlas, "p_serie_temporal")).toEqual(["corte", "corte_etiqueta", "orden_periodos"]);
    expect(nombres(serie, tresOlas, "p_serie_temporal")).toEqual(
      ["corte", "corte_etiqueta", "orden_periodos", "mostrar_valores", "max_series_con_cifras"]);
    expect(nombres(serie, { ...tresOlas, mostrar_valores: false }, "p_serie_temporal")).not.toContain("max_series_con_cifras");
    expect(nombres(serie, { ...dosOlas, orden_periodos: ["o3", "o1", "o2"] }, "p_serie_temporal")).toContain("mostrar_valores");
  });
  it("valores_decimales sólo en el radar: en la serie contradice I-c (decimales = Cálculos del informe)", () => {
    expect(nombres(serie, tresOlas, "p_serie_temporal")).not.toContain("valores_decimales");
    expect(nombres(radar, { modo: "sm" }, "p_radar")).toContain("valores_decimales");
  });
  it("radar entre públicos: forma, tabla de datos (ya no «mostrar_tabla»), su encabezado y el piso del eje", () => {
    expect(nombres(radar, { modo: "publicos" }, "p_radar")).toEqual(
      ["modo", "corte", "forma", "fallback_pocos", "eje_pocos", "tabla", "tabla_titulo", "eje_min", "valores_decimales"]);
    const t = campo(radar, { modo: "publicos" }, "p_radar", "tabla");
    expect(t?.rotulo).toBe("Tabla de datos");
    expect(t?.ayuda).toBe(AYUDA_TABLA);
    expect(t?.opciones.map((o) => o.value)).toEqual(["auto", "si", "no"]);
    // La regla del motor (.radar_mb_tabla_procede): Automática ya la pone con líneas y puntos; sólo barras pide «Sí».
    expect(AYUDA_TABLA).toMatch(/^Automática la pone junto al radar y a las líneas y puntos/);
    // Sin encabezado de fábrica: vacío queda vacío y avisa; la ayuda no promete «Tema».
    const enc = campo(radar, { modo: "publicos" }, "p_radar", "tabla_titulo")?.ayuda ?? "";
    expect(enc).toContain("Vacío, la celda queda vacía");
    expect(enc).not.toMatch(/Tema/);
    expect(esRetirado("mostrar_tabla", "p_radar")).toBe(true);
    expect(nombres(radar, {}, "p_radar")).not.toContain("tabla");
    expect(campo(radar, { modo: "publicos" }, "p_radar", "eje_min")?.ayuda).toBe(AYUDA_EJE_MIN);
  });
  it("radar: eje de líneas y puntos siempre en «publicos»; desde/hasta sólo con eje personalizado", () => {
    expect(nombres(radar, { modo: "publicos", eje_pocos: "0-100" }, "p_radar")).not.toContain("eje_pocos_min");
    expect(nombres(radar, { modo: "publicos" }, "p_radar")).not.toContain("eje_pocos_max");
    const n = nombres(radar, { modo: "publicos", eje_pocos: "personalizado" }, "p_radar");
    expect(n).toEqual(expect.arrayContaining(["eje_pocos", "eje_pocos_min", "eje_pocos_max"]));
    expect(nombres(radar, { modo: "sm", eje_pocos: "personalizado" }, "p_radar")).not.toContain("eje_pocos_min");
  });
  it("NO ASIGNAR todavía: top_n y sm_omit_codes de radar y tabla (falta «Se muestran X de Y»)", () => {
    for (const [args, g] of [[radar, "p_radar"], [tabla, "p_tabla"]] as const) {
      expect(nombres(args, { modo: "sm" }, g)).not.toContain("top_n");
      expect(nombres(args, { modo: "sm" }, g)).not.toContain("sm_omit_codes");
    }
  });
  it("mapa de cobertura: alcance, UBIGEO (sólo con alcance distrito), unidad y cobertura", () => {
    expect(nombres(mapa, {}, "p_mapa_cobertura_territorial")).toEqual(["scope", "ubigeo", "unit", "coverage_mode"]);
    expect(nombres(mapa, { scope: "overview_koica" }, "p_mapa_cobertura_territorial")).not.toContain("ubigeo");
  });
  it("mapa distrital: casos mínimos y cortes, con su guarda; sin cortes escritos las clases salen de los datos", () => {
    expect(nombres(distrital, {}, "p_mapa_resultado_distrital")).toEqual(["var", "rotulo", "cruces", "corte", "min_n", "cortes"]);
    expect(campo(distrital, {}, "p_mapa_resultado_distrital", "min_n")?.ayuda).toBe(AYUDA_MIN_N);
    const cortes = campo(distrital, {}, "p_mapa_resultado_distrital", "cortes");
    // Mapas por la pregunta de lugar (2026-12-19): ya no hay 55, 65 y 75 de fábrica; el motor saca las clases de los datos.
    expect([cortes?.ayuda, cortes?.placeholder]).toEqual([AYUDA_CORTES, ""]);
  });
  it("mostrar_ceros con la guarda de 90–99", () => {
    expect(campo(agrupadas, {}, "p_barras_agrupadas", "mostrar_ceros")?.ayuda).toBe(AYUDA_CEROS);
    expect(AYUDA_CEROS).toBe("Las respuestas especiales 90–99 sin casos nunca se muestran.");
  });
  it("etiqueta de «Otros» en torta y dona: sólo con top_k", () => {
    expect(nombres(pie, {}, "p_pie")).not.toContain("etiqueta_otros");
    expect(nombres(pie, { top_k: 3 }, "p_pie")).toContain("etiqueta_otros");
    expect(nombres(pie, { top_k: 3 }, "p_donut")).toContain("etiqueta_otros");
    expect(nombres(pie, { top_k: 0 }, "p_donut")).not.toContain("etiqueta_otros");
  });
  it("agrupadas: máximo, agrupación y etiqueta de «Otros» (formales desde e93c51d); la etiqueta sigue a la agrupación", () => {
    expect(nombres(agrupadas, {}, "p_barras_agrupadas")).toEqual(
      ["var", "max_categorias", "agrupar_resto_en_otros", "etiqueta_otros", "mostrar_ceros", "otros_al_final"]);   // O7c: vuelve a la tarjeta
    expect(nombres(agrupadas, { agrupar_resto_en_otros: false }, "p_barras_agrupadas")).not.toContain("etiqueta_otros");
    // Sin agrupar se dibujan todas las opciones: el máximo no actúa y no se ofrece.
    expect(nombres(agrupadas, { agrupar_resto_en_otros: false }, "p_barras_agrupadas")).not.toContain("max_categorias");
    expect(campo(agrupadas, {}, "p_barras_agrupadas", "etiqueta_otros")?.placeholder).toBe("Otros");
    // top_k no cuenta fuera de torta y dona: en agrupadas manda el interruptor.
    expect(nombres(agrupadas, { agrupar_resto_en_otros: false, top_k: 3 }, "p_barras_agrupadas")).not.toContain("etiqueta_otros");
    // Sin la guarda del graficador (ni interruptor ni top_k), nunca.
    expect(nombres(pie, { top_k: 3 }, "p_barras_categoricas")).not.toContain("etiqueta_otros");
  });
  it("media y rango: decimales_promedio y tipo_rango (default «minmax», cuatro opciones); chip_decimales nunca", () => {
    expect(nombres(mediaRango, {}, "p_media_rango")).toEqual(["var", "cruce", "decimales_promedio", "tipo_rango"]);
    const tipo = campo(mediaRango, {}, "p_media_rango", "tipo_rango");
    expect([tipo?.control, tipo?.ayuda, tipo?.arg.default, tipo?.arg.choices?.length]).toEqual(["opciones", AYUDA_TIPO_RANGO, "minmax", 4]);
    expect(campo(mediaRango, {}, "p_media_rango", "decimales_promedio")?.control).toBe("numero");
    expect(nombres(boxplot, {}, "p_boxplot")).toEqual(["var", "cruce"]);
    expect(nombres(mediaRango, {}, "p_boxplot")).not.toContain("tipo_rango");
  });
  it("respuestas en otra lámina: solo si la pregunta está partida, guardada en args o en overrides", () => {
    const barras = [a("var", "variable"), a("excluir_opciones", "codigos_list"), a("opciones_otra_lamina", "codigos_list")];
    expect(nombres(barras, {}, "p_barras_agrupadas")).toEqual(["var", "excluir_opciones"]);
    expect(nombres(barras, { opciones_otra_lamina: ["7"] }, "p_barras_agrupadas")).toContain("opciones_otra_lamina");
    expect(campo(barras, { overrides: { opciones_otra_lamina: ["7"] } }, "p_barras_agrupadas", "opciones_otra_lamina")?.control).toBe("codigos");
  });
  it("apiladas y multiapiladas: categorías en 0 % con la guarda de 90–99; en ningún otro graficador", () => {
    expect(nombres(apiladas, {}, "p_barras_apiladas")).toEqual(["var", "cruces", "mostrar_categorias_en_cero", "excluir_opciones"]);
    expect(campo(apiladas, {}, "p_barras_apiladas", "mostrar_categorias_en_cero")?.ayuda).toBe(AYUDA_CEROS);
    expect(campo(multiapiladas, {}, "p_barras_multiapiladas", "mostrar_categorias_en_cero")?.ayuda).toBe(AYUDA_CEROS);
    expect(nombres(apiladas, {}, "p_barras_agrupadas")).not.toContain("mostrar_categorias_en_cero");
  });
  it("histograma: límite superior, vacío = sin tope, con el rótulo «+» explicado", () => {
    // `grupo` (Dividir por) vuelve a la tarjeta: el histograma por grupos tiene dibujo propio (c440f928b).
    expect(nombres(histograma, {}, "p_histograma")).toEqual(expect.arrayContaining(["var", "limite_superior"]));
    expect(nombres(histograma, {}, "p_histograma").filter((n) => n !== "grupo")).toEqual(["var", "limite_superior"]);
    const lim = campo(histograma, {}, "p_histograma", "limite_superior");
    expect([lim?.control, lim?.ayuda, lim?.placeholder]).toEqual(["numero", AYUDA_LIMITE_SUPERIOR, "Sin tope"]);
    expect(AYUDA_LIMITE_SUPERIOR).toContain("+");
    expect(nombres(histograma, {}, "p_numerico")).not.toContain("limite_superior");
  });
});

describe("C40 · RETIRAR", () => {
  const todos = [...RETIRADOS, "brecha_filas", "brecha_cols", "brecha_cortes"];
  it("ningún retirado vuelve a mostrarse, en ningún graficador nativo", () => {
    const args = todos.map((n) => a(n, "bool"));
    for (const g of ["p_barras_agrupadas", "p_radar", "p_histograma", "p_heatmap_cruce", "p_media_rango", "p_dumbbell"]) {
      expect(nombres(args, {}, g)).toEqual([]);
    }
  });
  it("las firmas reales tampoco los dejan pasar", () => {
    expect(nombres(radar, { modo: "publicos" }, "p_radar")).not.toEqual(expect.arrayContaining(["tabla_ancho_tema"]));
    expect(nombres(mediaRango, {}, "p_media_rango")).not.toEqual(expect.arrayContaining(["cortes_chip"]));
    // ADR 0137 fase 2: sin la matriz FODA ni el comparativo, ningún arg se retira sólo en un graficador.
    expect(esRetirado("incluir_total", "p_heatmap_cruce")).toBe(false);
  });
  it("un retirado guardado se conserva intacto al editar otro campo de la tarjeta", () => {
    const guardado = { var: "p1", invertir_leyenda: true, cortes_chip: ["60", "80"], brecha_filas: true };
    const tras = mergeSlotArgsPatch(guardado, { mostrar_ceros: true });
    expect(tras).toEqual({ ...guardado, mostrar_ceros: true });
  });
});

describe("C40 · modelo", () => {
  it("un interruptor sin guardar vale su default del registro", () => {
    expect(interruptorEncendido({ default: true }, undefined)).toBe(true);
    expect(interruptorEncendido({ default: true }, false)).toBe(false);
    expect(interruptorEncendido({}, undefined)).toBe(false);
  });
  it("siActivo con el default: «Máximo de series» sale sin mostrar_valores guardado (default TRUE)", () => {
    expect(nombres(serie, tresOlas, "p_serie_temporal")).toContain("max_series_con_cifras");
  });
  it("mediciones de la serie: orden declarado o fuentes del primer tema", () => {
    expect(medicionesDeSerie(tresOlas)).toBe(3);
    expect(medicionesDeSerie(dosOlas)).toBe(2);
    expect(medicionesDeSerie({ orden_periodos: ["a", "b", "c", "d"] })).toBe(4);
    expect(medicionesDeSerie({})).toBe(0);
  });
  it("sin graficador, lo restringido a un graficador no sale", () => {
    expect(camposDeDatos(lollipop, {}).map((c) => c.arg.name)).not.toContain("top_n");
  });
});

// 5a: los graficadores que salen por la ruta anterior (o en el marco con el dibujo ggplot) conservan sus controles.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const leer = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf8");

describe("5a · graficadores no nativos", () => {
  it("la lista es exactamente la de salida no nativa del registro R (.GRAFICOS_SALIDA_EDITOR)", () => {
    const fuente = leer("api/R/graficos_metadata.R");
    const bloque = fuente.slice(fuente.indexOf(".GRAFICOS_SALIDA_EDITOR <- list("), fuente.indexOf("stopifnot(setequal(names(.GRAFICOS_SALIDA_EDITOR)"));
    const filas = [...bloque.matchAll(/^\s*(p_\w+) = list\("\w+", "(\w+)"/gm)].map((m) => [m[1], m[2]] as const);
    expect(filas.length).toBeGreaterThan(20);
    const noNativos = filas.filter(([, salida]) => salida !== "nativa").map(([g]) => g);
    expect([...GRAFICADORES_NO_NATIVOS].sort()).toEqual(noNativos.sort());
  });
  it("y la del catálogo generado (api/inst/catalogos/graficos_tipos.json)", () => {
    const cat = JSON.parse(leer("api/inst/catalogos/graficos_tipos.json")) as { graficadores: Array<{ name: string; salida: string }> };
    const noNativos = cat.graficadores.filter((g) => g.salida !== "nativa").map((g) => g.name);
    expect([...GRAFICADORES_NO_NATIVOS].sort()).toEqual(noNativos.sort());
  });
  it("ADR 0137 fase 2: salen nativos todos, también las cuatro formas de Síntesis; lo retirado se oculta en los nativos", () => {
    expect([...GRAFICADORES_NO_NATIVOS]).toEqual([]);
    for (const n of ["sm_omit_na", "umbral_rojo_pct", "cortes_chip", "brecha_filas"]) expect(esRetirado(n, "p_sintesis_calor")).toBe(true);
    expect(esRetirado("sm_omit_na", "p_radar")).toBe(true);
    expect(esRetirado("cortes_chip", "p_media_rango")).toBe(true);
    expect(esRetirado("sm_omit_na")).toBe(true);
  });
  const tablaReal = [a("modo", "choice"), a("var", "variable_opt", { depende: { arg: "modo", valores: ["sm"] } }), a("cruce", "variable_opt"),
    a("top_n", "number"), a("sm_omit_codes", "codigos_list"), a("sm_omit_na", "bool"), a("umbral_rojo_pct", "number", { default: 60 })];
  it("tabla: «Omitir sin respuesta» encendido sin guardar (formal TRUE); el umbral rojo se retira con la tabla nativa (G11); top_n y sm_omit_codes siguen fuera (D1)", () => {
    expect(nombres(tablaReal, { modo: "sm" }, "p_tabla")).toEqual(["var", "modo", "cruce", "sm_omit_na"]);
    const omitir = campo(tablaReal, {}, "p_tabla", "sm_omit_na");
    expect(omitir && interruptorEncendido(omitir.arg, undefined)).toBe(true);
    expect(omitir && interruptorEncendido(omitir.arg, false)).toBe(false);
    expect(campo(tablaReal, {}, "p_tabla", "umbral_rojo_pct")).toBeUndefined();   // la tabla del diseño no pinta en rojo
    expect(nombres(tablaReal, { modo: "sm" }, "p_radar")).not.toContain("sm_omit_na");
  });
});

describe("6a · tipo_rango «custom»", () => {
  it("no se ofrece: tres opciones y sin aviso", () => {
    const tipo = campo(mediaRango, {}, "p_media_rango", "tipo_rango");
    expect(tipo?.opciones.map((o) => o.value)).toEqual(["minmax", "iqr", "p10_p90"]);
    expect(tipo?.aviso).toBeNull();
    expect(campo(mediaRango, { tipo_rango: "iqr" }, "p_media_rango", "tipo_rango")?.aviso).toBeNull();
  });
  it("un «custom» guardado se conserva como opción actual, con su aviso", () => {
    const tipo = campo(mediaRango, { tipo_rango: "custom" }, "p_media_rango", "tipo_rango");
    expect(tipo?.opciones.map((o) => o.value)).toEqual(["minmax", "iqr", "p10_p90", "custom"]);
    expect(tipo?.aviso).toBe(AVISO_RANGO_CUSTOM);
    expect(AVISO_RANGO_CUSTOM).toBe("Personalizado: se dibuja con los percentiles guardados.");
    expect(mergeSlotArgsPatch({ tipo_rango: "custom", probs_rango: [0.2, 0.8] }, { decimales_promedio: 2 }))
      .toEqual({ tipo_rango: "custom", probs_rango: [0.2, 0.8], decimales_promedio: 2 });
  });
  it("otro select no pierde opciones", () => {
    const orden = campo([a("orden", "choice", { choices: [{ value: "custom", label: "x" }] })], {}, "p_lollipop", "orden");
    expect(orden?.opciones.map((o) => o.value)).toEqual(["custom"]);
  });
});

describe("«Ancho de los temas» (G15)", () => {
  const ancho = a("ancho_tema", "choice", { default: "auto", choices: [{ value: "auto", label: "Automático" }, { value: "ancho", label: "Más ancho" }, { value: "angosto", label: "Más angosto" }] } as Extra);
  const publicos = { modo: "var_cruce", vars: { tema_1: ["docentes$p1", "estudiantes$p1"] } };
  it("sale en las multiapiladas que comparan públicos, con sus tres pasos, y en ningún otro tipo", () => {
    const campos = camposDeDatos([ancho], publicos, "p_barras_multiapiladas");
    expect(campos.map((c) => [c.rotulo, c.control])).toEqual([["Ancho de los temas", "opciones"]]);
    expect(nombres([ancho], publicos, "p_barras_apiladas")).toEqual([]);
  });
  it("con un solo público no se ofrece: no hace nada (lámina 13 de Arte)", () => {
    expect(nombres([ancho], { modo: "var_cruce", vars: { tema_1: ["docentes$p1"] } }, "p_barras_multiapiladas")).toEqual([]);
    expect(nombres([ancho], { modo: "var", vars: ["docentes$p1", "docentes$p2"] }, "p_barras_multiapiladas")).toEqual([]);
    expect(nombres([ancho], { modo: "multilista", bloques: [{ vars: { t: ["docentes$a", "egresados$a"] } }] }, "p_barras_multiapiladas")).toEqual(["ancho_tema"]);
  });
});

describe("«Ranking de palabras» (G11)", () => {
  it("sale en la nube y en ningún otro tipo", () => {
    const rk = a("mostrar_ranking", "bool", { default: true } as Extra);
    expect(camposDeDatos([rk], {}, "p_nube_palabras").map((c) => [c.rotulo, c.control])).toEqual([["Ranking de palabras", "interruptor"]]);
    expect(nombres([rk], {}, "p_barras_apiladas")).toEqual([]);
  });
});

describe("cuántos públicos tiene una lámina por temas (loop UI, Arte lámina 10)", () => {
  it("cuenta los públicos distintos de todos los temas, no el máximo por tema", async () => {
    const { publicosDistintos } = await import("./argsDatosGrafico");
    expect(publicosDistintos({ t1: ["docentes$a", "administrativos$a"], t2: ["docentes$b", "estudiantes$b"] })).toBe(3);
    expect(publicosDistintos({ t1: ["docentes$a", "estudiantes$a"] })).toBe(2);
  });
});

describe("opciones del motor que ganaron control (25-12)", () => {
  const suelto = (g: string, arg: string, v: Record<string, unknown> = {}) => nombres([a(arg, "string")], v, g);
  it("cada una sale en su tipo y no en otro", () => {
    for (const [g, arg] of [
      ["p_sintesis_calor", "orden"], ["p_sintesis_premisas", "orden_por"], ["p_sintesis_pendiente", "etiqueta_anterior"],
      ["p_sintesis_pendiente", "etiqueta_actual"], ["p_citas", "max_citas"], ["p_lineas_nivel", "leyenda_series"],
      ["p_mapa_distribucion", "ancho_mapa"], ["p_mapa_resultado_distrital", "rotulo"], ["p_tabla_indicadores", "decimales"],
      ["p_sintesis_anios", "espacios_vacios"], ["p_sintesis_anios", "casos_medicion"], ["p_sintesis_anios", "nota_mediciones"],
      ["p_sintesis_anios", "texto_nota_mediciones"], ["p_sintesis_anios", "texto_sin_dato"], ["p_sintesis_anios", "texto_no_compara"],
    ] as const) {
      expect(suelto(g, arg), `${g} ${arg}`).toHaveLength(1);
      expect(suelto("p_barras_categoricas", arg), arg).toEqual([]);
    }
  });
  it("con su guarda: ordenar por un público no aplica al orden declarado, ni la numeración sin grupos", () => {
    expect(suelto("p_sintesis_premisas", "orden_por", { orden: "declarado" })).toEqual([]);
    expect(suelto("p_barras_multiapiladas", "prefijo_grupos", { modo: "var" })).toEqual([]);
    expect(suelto("p_barras_multiapiladas", "prefijo_grupos", { modo: "cruce" })).toEqual(["prefijo_grupos"]);
  });
});
