# Contrato de graficos_metadata.R (unidad 5.7 — grandes sin test dedicado).
#
# graficos_metadata.R (~3,900 líneas) es la capa de traducción entre los
# formals() técnicos y la UI del Plan PPT: todo lo que serializa
# /api/graficos/registry, /presets-metadata, /templates y los perfiles de
# estilo sale de aquí. test-graficos-argumentos-ui.R ya cubre la CURADURÍA de
# args de graficadores puntuales y los presets; esta suite fija el contrato
# ESTRUCTURAL del catálogo:
#
#   - .graficos_registry_payload: shape por entrada, categorías válidas,
#     nombres únicos que existen como función, slots consistentes con formals
#   - gate de capabilities (territorial_coverage deshabilitado por default)
#   - .slide_meta/.graf_meta/.slide_slots/.slide_categoria ante desconocidos
#   - .normalize_args_for_ui: qué args JAMÁS llegan a la UI y el remapeo de
#     grupos legacy a grupos de intención
#   - .graf_arg_ui_group / .graf_arg_numeric_defaults: enrutamiento y rangos
#   - .templates_payload / .ppt_style_profiles_payload: planes de arranque

source("setup-load-all.R")

.gm_categorias_validas <- c(
  "estructural", "1grafico", "2graficos", "3graficos", "4graficos", "poblacion", "dimensiones"
)

.gm_slide_blueprints <- list(
  p_slide_portada = c(kind = "cover", ppt_layout = "Title Slide", structure_label = "Portada editorial"),
  p_slide_indice = c(kind = "index", ppt_layout = "Indice", structure_label = "Índice editorial"),
  p_slide_top_two_box = c(kind = "topTwo", ppt_layout = "Title and Content", structure_label = "Explicación visual"),
  p_slide_redondeo = c(kind = "topTwo", ppt_layout = "Title and Content", structure_label = "Explicación visual"),
  p_slide_seccion = c(kind = "section", ppt_layout = "Section Header", structure_label = "Separador editorial"),
  p_slide_objetivo_icono = c(kind = "objective", ppt_layout = "Objetivos_Secciones", structure_label = "Texto con ícono"),
  p_slide_texto = c(kind = "text", ppt_layout = "Title and Content", structure_label = "Texto editorial"),
  p_slide_tabla_tecnica = c(kind = "technical", ppt_layout = "Title and Content", structure_label = "Tabla editorial"),
  p_slide_1_grafico = c(kind = "single", ppt_layout = "Graficos2", structure_label = "Gráfico principal"),
  p_slide_1_grafico_narrativo = c(kind = "singleNarrative", ppt_layout = "1_Grafico_narrativo", structure_label = "Narrativa + gráfico"),
  p_slide_grafico_texto_derecha = c(kind = "splitRight", ppt_layout = "right_grafico_texto", structure_label = "Gráfico + texto"),
  p_slide_grafico_texto_izquierda = c(kind = "splitLeft", ppt_layout = "left_grafico_texto", structure_label = "Texto + gráfico"),
  p_slide_2_graficos = c(kind = "two", ppt_layout = "Graficos_2columnas", structure_label = "Dos columnas"),
  p_slide_2_graficos_narrativo = c(kind = "twoNarrative", ppt_layout = "1_Graficos_2columnas_narrativo", structure_label = "Narrativa + comparación"),
  p_slide_2_graficos_texto_izquierda = c(kind = "twoTextLeft", ppt_layout = "left_2graficos_texto", structure_label = "Texto + dos gráficos"),
  p_slide_2_graficos_texto_derecha = c(kind = "twoTextRight", ppt_layout = "right_2graficos_texto", structure_label = "Dos gráficos + texto"),
  p_slide_4_graficos = c(kind = "grid4", ppt_layout = "4_paneles", structure_label = "Matriz 2 × 2"),
  p_slide_2_graficos_poblacion = c(kind = "population2", ppt_layout = "poblacion_2", structure_label = "Dos gráficos + ícono"),
  p_slide_3_graficos_poblacion_tira = c(kind = "population3_row", ppt_layout = "poblacion_3_tira", structure_label = "Tres franjas"),
  p_slide_3_graficos_poblacion_corona = c(kind = "population3_crown", ppt_layout = "poblacion_3_corona", structure_label = "Dos arriba + uno ancho"),
  p_slide_3_graficos_poblacion_cifras = c(kind = "population3_kpi", ppt_layout = "poblacion_3_cifras", structure_label = "Cifras + tres"),
  p_slide_cifras_y_graficos = c(kind = "kpi_band", ppt_layout = "cifras_y_graficos", structure_label = "Banda de cifras + dos"),
  p_slide_3_graficos_2mas1 = c(kind = "grid3_2p1", ppt_layout = "graficos_3_2mas1", structure_label = "Dos apilados + uno alto"),
  p_slide_3_graficos_1mas2 = c(kind = "grid3_1p2", ppt_layout = "graficos_3_1mas2", structure_label = "Uno alto + dos apilados"),
  p_slide_3_graficos_fila = c(kind = "grid3_row", ppt_layout = "graficos_3_fila", structure_label = "Tres en fila"),
  p_slide_3_graficos_1arriba = c(kind = "grid3_1up", ppt_layout = "graficos_3_1arriba", structure_label = "Uno ancho + dos abajo"),
  p_slide_resumen_publico = c(kind = "grid4_1up", ppt_layout = "4_paneles", structure_label = "Uno ancho + tres abajo"),
  p_slide_2_graficos_vertical = c(kind = "grid2_col", ppt_layout = "graficos_2_vertical", structure_label = "Dos apilados"),
  p_slide_2_graficos_asimetrico = c(kind = "grid2_asym", ppt_layout = "graficos_2_asimetrico", structure_label = "Principal + apoyo"),
  p_slide_3_graficos_poblacion = c(kind = "population3", ppt_layout = "poblacion_3", structure_label = "Dos apilados + uno alto + ícono"),
  p_slide_4_graficos_poblacion = c(kind = "population4", ppt_layout = "poblacion_4", structure_label = "Matriz 2 × 2 + ícono"),
  p_slide_5_graficos_poblacion = c(kind = "population5", ppt_layout = "poblacion_5", structure_label = "Matriz 3 + 2"),
  p_slide_6_graficos_poblacion = c(kind = "population6", ppt_layout = "poblacion_6", structure_label = "Matriz 3 × 2"),
  p_slide_cierre = c(kind = "closing", ppt_layout = "Contraportada", structure_label = "Contraportada"),
  p_slide_estandar = c(kind = "topTwo", ppt_layout = "Title and Content", structure_label = "Reglas de la identidad"),
  p_slide_resumen_diferencias = c(kind = "single", ppt_layout = "Graficos2", structure_label = "Resumen de diferencias"),
  p_slide_hallazgos = c(kind = "single", ppt_layout = "Graficos2", structure_label = "Hallazgos clave"),
  p_slide_cierre_hallazgos = c(kind = "single", ppt_layout = "Graficos2", structure_label = "Cierre con hallazgos")
)

.gm_slot <- function(role, label) list(role = role, label = label)

.gm_slide_slot_specs <- list(
  p_slide_portada = list(),
  p_slide_indice = list(),
  p_slide_top_two_box = list(),
  p_slide_redondeo = list(),
  p_slide_seccion = list(),
  p_slide_objetivo_icono = list(icono = .gm_slot("icon", "Ícono")),
  p_slide_texto = list(),
  p_slide_tabla_tecnica = list(),
  p_slide_1_grafico = list(grafico = .gm_slot("chart", "Gráfico principal")),
  p_slide_1_grafico_narrativo = list(grafico = .gm_slot("chart", "Gráfico principal")),
  p_slide_grafico_texto_derecha = list(grafico = .gm_slot("chart", "Gráfico principal")),
  p_slide_grafico_texto_izquierda = list(grafico = .gm_slot("chart", "Gráfico principal")),
  p_slide_2_graficos = list(
    izquierda = .gm_slot("chart", "Izquierda"),
    derecha = .gm_slot("chart", "Derecha")
  ),
  p_slide_2_graficos_narrativo = list(
    izquierda = .gm_slot("chart", "Izquierda"),
    derecha = .gm_slot("chart", "Derecha")
  ),
  p_slide_2_graficos_texto_izquierda = list(
    grafico_1 = .gm_slot("chart", "Izquierda"),
    grafico_2 = .gm_slot("chart", "Derecha")
  ),
  p_slide_2_graficos_texto_derecha = list(
    grafico_1 = .gm_slot("chart", "Izquierda"),
    grafico_2 = .gm_slot("chart", "Derecha")
  ),
  p_slide_4_graficos = list(
    superior_izquierda = .gm_slot("chart", "Superior izquierda"),
    superior_derecha = .gm_slot("chart", "Superior derecha"),
    inferior_izquierda = .gm_slot("chart", "Inferior izquierda"),
    inferior_derecha = .gm_slot("chart", "Inferior derecha")
  ),
  p_slide_2_graficos_poblacion = list(
    izquierda = .gm_slot("chart", "Izquierda"),
    derecha = .gm_slot("chart", "Derecha"),
    icono = .gm_slot("icon", "Ícono central")
  ),
  p_slide_3_graficos_poblacion_tira = list(
    superior = .gm_slot("chart", "Superior"),
    medio = .gm_slot("chart", "Medio"),
    inferior = .gm_slot("chart", "Inferior")
  ),
  p_slide_3_graficos_poblacion_corona = list(
    superior_izquierda = .gm_slot("chart", "Superior izquierda"),
    superior_derecha = .gm_slot("chart", "Superior derecha"),
    inferior = .gm_slot("chart", "Inferior")
  ),
  p_slide_3_graficos_poblacion_cifras = list(
    superior_izquierda = .gm_slot("chart", "Superior izquierda"),
    derecha = .gm_slot("chart", "Derecha"),
    cifra_superior = .gm_slot("chart", "Cifra superior"),
    inferior_izquierda = .gm_slot("chart", "Inferior izquierda"),
    cifra_inferior = .gm_slot("chart", "Cifra inferior")
  ),
  p_slide_cifras_y_graficos = list(
    cifra_izquierda = .gm_slot("chart", "Cifra izquierda"),
    cifra_centro = .gm_slot("chart", "Cifra centro"),
    cifra_derecha = .gm_slot("chart", "Cifra derecha"),
    grafico_izquierda = .gm_slot("chart", "Gráfico izquierda"),
    grafico_derecha = .gm_slot("chart", "Gráfico derecha")
  ),
  p_slide_3_graficos_2mas1 = list(
    superior_izquierda = .gm_slot("chart", "Superior izquierda"),
    inferior_izquierda = .gm_slot("chart", "Inferior izquierda"),
    derecha = .gm_slot("chart", "Derecha")
  ),
  p_slide_3_graficos_1mas2 = list(
    izquierda = .gm_slot("chart", "Izquierda"),
    superior_derecha = .gm_slot("chart", "Superior derecha"),
    inferior_derecha = .gm_slot("chart", "Inferior derecha")
  ),
  p_slide_3_graficos_fila = list(
    izquierda = .gm_slot("chart", "Izquierda"),
    centro = .gm_slot("chart", "Centro"),
    derecha = .gm_slot("chart", "Derecha")
  ),
  p_slide_3_graficos_1arriba = list(
    superior = .gm_slot("chart", "Superior"),
    inferior_izquierda = .gm_slot("chart", "Inferior izquierda"),
    inferior_derecha = .gm_slot("chart", "Inferior derecha")
  ),
  p_slide_resumen_publico = list(
    superior = .gm_slot("chart", "Superior"),
    inferior_izquierda = .gm_slot("chart", "Inferior izquierda"),
    inferior_centro = list(role = "chart", label = "Inferior centro"),
    inferior_derecha = .gm_slot("chart", "Inferior derecha")
  ),
  p_slide_2_graficos_vertical = list(
    superior = .gm_slot("chart", "Superior"),
    inferior = .gm_slot("chart", "Inferior")
  ),
  p_slide_2_graficos_asimetrico = list(
    principal = .gm_slot("chart", "Principal"),
    apoyo = .gm_slot("chart", "Apoyo")
  ),
  p_slide_3_graficos_poblacion = list(
    superior_izquierda = .gm_slot("chart", "Izquierda arriba"),
    inferior_izquierda = .gm_slot("chart", "Izquierda abajo"),
    derecha = .gm_slot("chart", "Derecha (alto)"),
    icono = .gm_slot("icon", "Ícono central")
  ),
  p_slide_4_graficos_poblacion = list(
    superior_izquierda = .gm_slot("chart", "Superior izquierda"),
    superior_derecha = .gm_slot("chart", "Superior derecha"),
    inferior_izquierda = .gm_slot("chart", "Inferior izquierda"),
    inferior_derecha = .gm_slot("chart", "Inferior derecha"),
    icono = .gm_slot("icon", "Ícono central")
  ),
  p_slide_5_graficos_poblacion = list(
    grafico_superior_1 = .gm_slot("chart", "Superior izquierda"),
    grafico_superior_2 = .gm_slot("chart", "Superior centro"),
    grafico_superior_3 = .gm_slot("chart", "Superior derecha"),
    grafico_inferior_1 = .gm_slot("chart", "Inferior izquierda"),
    grafico_inferior_2 = .gm_slot("chart", "Inferior derecha")
  ),
  p_slide_6_graficos_poblacion = list(
    grafico_superior_1 = .gm_slot("chart", "Superior izquierda"),
    grafico_superior_2 = .gm_slot("chart", "Superior centro"),
    grafico_superior_3 = .gm_slot("chart", "Superior derecha"),
    grafico_inferior_1 = .gm_slot("chart", "Inferior izquierda"),
    grafico_inferior_2 = .gm_slot("chart", "Inferior centro"),
    grafico_inferior_3 = .gm_slot("chart", "Inferior derecha")
  ),
  p_slide_cierre = list(),
  p_slide_estandar = list(),
  p_slide_resumen_diferencias = list(),
  p_slide_hallazgos = list(),
  p_slide_cierre_hallazgos = list()
)

.gm_graficadores <- list(
  p_barras_agrupadas = c(categoria = "distribution", blueprint = "bars-grouped"),
  p_dicotomica = c(categoria = "distribution", blueprint = "bars-categorical"),
  p_barras_categoricas = c(categoria = "distribution", blueprint = "bars-categorical"),
  p_barras_apiladas = c(categoria = "distribution", blueprint = "bars-stacked"),
  p_barras_multiapiladas = c(categoria = "distribution", blueprint = "bars-multi-stacked"),
  p_nube_palabras = c(categoria = "text", blueprint = "word-cloud"),
  p_citas = c(categoria = "text", blueprint = "quotes"),   # TXT-4
  p_mapa_cobertura_territorial = c(categoria = "territory", blueprint = "territory-map"),
  p_pie = c(categoria = "distribution", blueprint = "pie"),
  p_donut = c(categoria = "distribution", blueprint = "donut"),
  p_numerico = c(categoria = "numeric", blueprint = "numeric"),
  p_histograma = c(categoria = "numeric", blueprint = "histogram"),
  p_boxplot = c(categoria = "numeric", blueprint = "boxplot"),
  p_media_rango = c(categoria = "numeric", blueprint = "mean-range"),
  p_barras_divergentes = c(categoria = "distribution", blueprint = "bars-diverging"),
  p_puntos_comparativos = c(categoria = "comparison", blueprint = "comparison-dots"),
  p_mapa_distribucion = c(categoria = "territory", blueprint = "territory-map"),
  p_mapa_resultado_distrital = c(categoria = "territory", blueprint = "territory-map"),
  p_cifra = c(categoria = "numeric", blueprint = "numeric"),
  p_barras_indicadores = c(categoria = "comparison", blueprint = "bars-categorical"),   # ADR 0153 §4 (F3.4)
  p_tabla_indicadores = c(categoria = "comparison", blueprint = "table"),   # ADR 0153 §4 (F3.4)
  p_cuadrantes_indicadores = c(categoria = "comparison", blueprint = "quadrant"),   # ADR 0153 §4 (F3.4)
  p_dumbbell = c(categoria = "comparison", blueprint = "dumbbell"),
  p_panorama = c(categoria = "comparison", blueprint = "panorama"),   # ADR 0134
  p_fortalezas = c(categoria = "comparison", blueprint = "bars-categorical"),   # ADR 0135
  p_cobertura = c(categoria = "comparison", blueprint = "bars-grouped"),   # ADR 0135
  p_filtro_subpregunta = c(categoria = "distribution", blueprint = "bars-grouped"),   # recetario p192–p194
  p_matriz_cuadrantes = c(categoria = "comparison", blueprint = "quadrant"),
  p_lollipop = c(categoria = "distribution", blueprint = "lollipop"),
  p_ranking = c(categoria = "distribution", blueprint = "bars-stacked"),   # pregunta de ordenamiento (graficador_ranking.R)
  p_serie_temporal = c(categoria = "comparison", blueprint = "line-series"),
  p_radar = c(categoria = "comparison", blueprint = "radar"),
  p_tabla = c(categoria = "comparison", blueprint = "table"),
  p_heatmap_cruce = c(categoria = "comparison", blueprint = "dimension-heatmap"),   # ADR 0137: la variante pregunta × cruce
  p_lineas_nivel = c(categoria = "comparison", blueprint = "line-series"),   # total arriba y línea por nivel (2026-11-04)
  # Síntesis (D3 del revamp de Gráficos, graficos_sintesis_plan.R)
  p_sintesis_premisas = c(categoria = "comparison", blueprint = "bars-categorical"),
  p_sintesis_calor = c(categoria = "comparison", blueprint = "dimension-heatmap"),
  p_sintesis_columnas = c(categoria = "comparison", blueprint = "bars-categorical"),
  p_sintesis_puntos = c(categoria = "comparison", blueprint = "comparison-dots"),
  p_sintesis_pendiente = c(categoria = "comparison", blueprint = "line-series"),
  p_sintesis_anios = c(categoria = "comparison", blueprint = "bars-categorical"),
  p_opciones_publico = c(categoria = "comparison", blueprint = "bars-grouped"),
  p_opciones_tipo = c(categoria = "comparison", blueprint = "bars-categorical"),
  p_tipos_respuesta = c(categoria = "comparison", blueprint = "bars-stacked"),
  p_opcion_frecuencia = c(categoria = "comparison", blueprint = "bars-stacked"),
  p_puestos = c(categoria = "comparison", blueprint = "dimension-heatmap"),
  p_diferencias_total = c(categoria = "comparison", blueprint = "dimension-heatmap"),
  p_opciones_juntas = c(categoria = "comparison", blueprint = "dimension-heatmap"),
  p_casos_publico = c(categoria = "comparison", blueprint = "bars-categorical")
)

.gm_preset_keys <- c(
  p_barras_agrupadas = "barras_agrupadas",
  p_dicotomica = "barras_categoricas",
  p_barras_categoricas = "barras_categoricas",
  p_barras_apiladas = "barras_apiladas",
  p_barras_multiapiladas = "multi_apiladas",
  p_nube_palabras = "nube_palabras",
  p_citas = "",
  p_mapa_cobertura_territorial = "",
  p_pie = "pie",
  p_donut = "donut",
  p_numerico = "barras_numericas",
  p_histograma = "histograma",
  p_boxplot = "boxplot",
  p_media_rango = "media_rango",
  p_barras_divergentes = "barras_divergentes",
  p_puntos_comparativos = "puntos_comparativos",
  p_mapa_distribucion = "",
  p_mapa_resultado_distrital = "",
  p_cifra = "",
  p_barras_indicadores = "",
  p_tabla_indicadores = "",
  p_cuadrantes_indicadores = "",
  p_dumbbell = "dumbbell",
  p_panorama = "",
  p_fortalezas = "",
  p_cobertura = "",
  p_filtro_subpregunta = "",
  p_matriz_cuadrantes = "",
  p_lollipop = "lollipop",
  p_ranking = "",
  p_serie_temporal = "serie_temporal",
  p_radar = "radar_tabla",
  p_tabla = "radar_tabla",
  p_heatmap_cruce = "",
  p_lineas_nivel = "",
  p_sintesis_premisas = "",
  p_sintesis_calor = "",
  p_sintesis_columnas = "barras_apiladas",
  p_sintesis_puntos = "",
  p_sintesis_pendiente = "",
  p_sintesis_anios = "",
  p_opciones_publico = "", p_opciones_tipo = "", p_tipos_respuesta = "", p_opcion_frecuencia = "",
  p_puestos = "", p_diferencias_total = "", p_opciones_juntas = "", p_casos_publico = ""
)

.gm_slide_kinds <- c(
  "cover", "index", "section", "objective", "text", "technical", "topTwo",
  "single", "singleNarrative", "splitRight", "splitLeft", "two",
  "twoNarrative", "twoTextLeft", "twoTextRight", "grid4", "population2",
  "population3_row", "population3_crown", "population3_kpi", "kpi_band",
  "grid3_2p1", "grid3_1p2", "grid3_row", "grid3_1up", "grid4_1up", "grid2_col", "grid2_asym",
  "population3", "population4", "population5", "population6", "closing"
)

.gm_graf_categorias <- c(
  "distribution", "numeric", "comparison", "text", "territory", "other"
)

.gm_graf_blueprints <- c(
  "bars-grouped", "bars-categorical", "bars-stacked", "bars-multi-stacked",
  "pie", "donut", "numeric", "histogram", "boxplot", "mean-range", "radar",
  "table", "word-cloud", "quadrant", "territory-map",
  "dimension-heatmap",   # ADR 0137: el plano lo conserva p_heatmap_cruce
  "line-series", "bars-diverging", "comparison-dots", "dumbbell", "lollipop", "quotes", "panorama"
)

test_that("registry: cada slide y graficador expone el shape completo con nombres únicos y reales", {
  reg <- .graficos_registry_payload()
  # `familias_editor` (K4, plan F6 §5.2): el orden de las familias del selector «Tipo de gráfico».
  expect_setequal(names(reg), c("slides", "graficadores", "familias_editor", "retirados", "variantes"))   # `retirados`: ADR 0137
  expect_length(reg$slides, 38L)
  expect_length(reg$graficadores, 49L)   # + las seis de Síntesis (D3 y ADR 0171); + p_ranking (preguntas de ordenamiento); ADR 0137: salen la tabla de letras y los cinco de dimensiones; ADR 0153: entran las barras, la tabla y los cuadrantes de indicadores

  slide_names <- vapply(reg$slides, function(s) s$name, character(1))
  graf_names <- vapply(reg$graficadores, function(g) g$name, character(1))
  expect_false(any(duplicated(slide_names)))
  expect_false(any(duplicated(graf_names)))

  for (s in reg$slides) {
    expect_true(all(c("name", "titulo_humano", "descripcion", "icono_ui",
                      "categoria", "blueprint", "slot_specs", "slots", "args",
                      "args_extra") %in% names(s)))
    expect_true(nzchar(s$titulo_humano))
    expect_true(s$categoria %in% .gm_categorias_validas)
    expect_type(s$slots, "list")
    # Todo nombre del catálogo respalda una función real del paquete.
    expect_true(exists(s$name, mode = "function"), label = s$name)
    # Los slots declarados deben ser argumentos reales de la función.
    fn <- get(s$name, mode = "function")
    expect_true(all(unlist(s$slots) %in% names(formals(fn))), label = s$name)
  }
  for (g in reg$graficadores) {
    expect_true(all(c("name", "titulo_humano", "descripcion", "icono_ui",
                      "categoria", "blueprint", "requisito", "feature_kind",
                      "capability_key", "requirement_label", "authoring_mode",
                      "data_requirement", "preset_key",
                      "available", "disabled_reason", "args", "args_extra") %in% names(g)))
    exported <- tryCatch(getExportedValue("prosecnurapp", g$name), error = function(e) NULL)
    expect_true(is.function(exported), label = g$name)
  }
})

test_that("registry G2-L1: los 37 graficadores publican contrato operativo cerrado", {
  reg <- .graficos_registry_payload()
  by_name <- stats::setNames(
    reg$graficadores,
    vapply(reg$graficadores, `[[`, character(1), "name")
  )
  expect_identical(names(by_name), names(.gm_preset_keys))
  expect_identical(
    vapply(by_name, `[[`, character(1), "preset_key"),
    .gm_preset_keys
  )

  # P21 (enmienda ADR 0103 «la matriz sugiere, la lámina decide»): con la serie
  # temporal ya en la lámina, ningún graficador del registry queda «generated».
  expect_setequal(
    unique(vapply(by_name, `[[`, character(1), "authoring_mode")),
    "direct"
  )
  expect_true(all(vapply(by_name, function(g) nzchar(g$requirement_label), logical(1))))
  expect_true(all(vapply(by_name, function(g) {
    g$data_requirement %in% c("var_or_vars", "var_cruces_corte", "named_vars", "capability")
  }, logical(1))))
  expect_true(all(vapply(by_name, function(g) {
    g$capability_key %in% c(
      "", "dimensions", "territorial_coverage",
      "equivalences_exactly_two", "equivalences_temporal"
    )
  }, logical(1))))

  # G17 (2026-10-13): la brecha se arma en la tarjeta (dos grupos de una base).
  # P21 (2026-10-14, enmienda ADR 0103 «la matriz sugiere, la lámina decide»):
  # la brecha entre dos bases y la serie temporal también se arman en la lámina;
  # la matriz solo sugiere. Ninguna de las dos remite ya a la matriz.
  expect_identical(by_name$p_dumbbell$authoring_mode, "direct")
  expect_identical(by_name$p_dumbbell$data_requirement, "named_vars")
  expect_identical(by_name$p_dumbbell$capability_key, "")
  expect_identical(by_name$p_serie_temporal$authoring_mode, "direct")
  expect_identical(by_name$p_serie_temporal$data_requirement, "named_vars")
  expect_identical(by_name$p_serie_temporal$capability_key, "")
  for (name in c("p_dumbbell", "p_serie_temporal")) {
    label <- by_name[[name]]$requirement_label
    expect_false(grepl("no se arma desde aqu", label, ignore.case = TRUE), label = name)
    expect_false(grepl("sale de la matriz", label, ignore.case = TRUE), label = name)
  }
  generated_labels <- vapply(
    by_name[c("p_dumbbell", "p_serie_temporal")],
    `[[`,
    character(1),
    "requirement_label"
  )
  expect_false(any(grepl("Se genera", generated_labels, fixed = TRUE)))
  for (name in c("p_dumbbell", "p_serie_temporal")) {
    arg_names <- vapply(by_name[[name]]$args, `[[`, character(1), "name")
    expect_false("vars" %in% arg_names, label = name)
  }

  expect_false(any(grepl("^p_dim_", names(by_name))))   # ADR 0137: los gráficos de dimensiones salieron del registro
  territory <- by_name$p_mapa_cobertura_territorial
  expect_identical(territory$capability_key, "territorial_coverage")
  expect_identical(territory$data_requirement, "capability")

  points <- by_name$p_puntos_comparativos
  expect_identical(points$titulo_humano, "Un porcentaje por grupo")
  expect_identical(points$icono_ui, "CircleDot")
  expect_identical(points$categoria, "comparison")
  expect_identical(points$blueprint, "comparison-dots")
  expect_identical(points$capability_key, "")
  expect_identical(points$authoring_mode, "direct")
  expect_identical(points$data_requirement, "var_cruces_corte")
  expect_identical(points$preset_key, "puntos_comparativos")
  points_args <- vapply(points$args, `[[`, character(1), "name")
  expect_identical(points_args[seq_len(4L)], c("var", "cruces", "corte", "excluir_opciones"))

  exceptional <- c(
    "p_mapa_cobertura_territorial", "p_puntos_comparativos", "p_mapa_resultado_distrital",
    "p_dumbbell", "p_serie_temporal"
  )
  direct <- by_name[setdiff(names(by_name), exceptional)]
  expect_true(all(vapply(direct, `[[`, character(1), "authoring_mode") == "direct"))
  expect_true(all(vapply(direct, `[[`, character(1), "data_requirement") == "var_or_vars"))
})

test_that("registry G2-L1: getExportedValue acredita los 48 constructores públicos", {
  exported <- lapply(.graf_names(), function(name) {
    tryCatch(getExportedValue("prosecnurapp", name), error = identity)
  })
  names(exported) <- .graf_names()
  expect_length(exported, 49L)   # + las seis de Síntesis (D3 y ADR 0171)
  for (name in names(exported)) {
    expect_true(is.function(exported[[name]]), label = name)
  }
})

test_that("presets G2-L0: las cuatro familias de ola 4 sobreviven el builder", {
  built <- expect_warning(
    .build_presets(list(
      barras_divergentes = list(size_valores = 4.2),
      dumbbell = list(args = list(size_punto = 4.4)),
      lollipop = list(color_punto = "#123456"),
      serie_temporal = list(mostrar_grid_y = FALSE)
    )),
    NA
  )
  expect_s3_class(built, "ppt_presets")
  expect_equal(built$barras_divergentes$args$size_valores, 4.2)
  expect_equal(built$dumbbell$args$size_punto, 4.4)
  expect_identical(built$lollipop$args$color_punto, "#123456")
  expect_false(built$serie_temporal$args$mostrar_grid_y)
})

test_that("G2-L1: cada preset_key operativo publica metadata y sobrevive el builder", {
  registry <- .graficos_registry_payload()$graficadores
  preset_keys <- unique(vapply(
    registry,
    function(graf) trimws(as.character(graf$preset_key %||% "")[[1]]),
    character(1)
  ))
  preset_keys <- preset_keys[nzchar(preset_keys)]
  metadata_names <- vapply(
    .presets_metadata_payload()$presets,
    `[[`,
    character(1),
    "name"
  )
  expect_setequal(
    setdiff(preset_keys, metadata_names),
    character(0)
  )

  built <- expect_warning(
    .build_presets(list(
      puntos_comparativos = list(args = list(
        color_punto = "#123456",
        size_punto = 5.1
      ))
    )),
    NA
  )
  expect_s3_class(built, "ppt_presets")
  expect_identical(built$puntos_comparativos$args$color_punto, "#123456")
  expect_equal(built$puntos_comparativos$args$size_punto, 5.1)
})

test_that("metadata G2-L0.1 declara direccion de escala y exclusion del denominador", {
  reg <- .graficos_registry_payload()
  by_name <- stats::setNames(
    reg$graficadores,
    vapply(reg$graficadores, `[[`, character(1), "name")
  )
  arg_de <- function(graficador, argumento) {
    candidatos <- Filter(
      function(arg) identical(arg$name, argumento),
      by_name[[graficador]]$args
    )
    expect_length(candidatos, 1L)
    if (!length(candidatos)) return(NULL)
    candidatos[[1]]
  }

  direccion <- arg_de("p_barras_divergentes", "direccion_escala")
  if (!is.null(direccion)) {
    expect_identical(direccion$default, "auto")
    expect_setequal(
      vapply(direccion$choices, `[[`, character(1), "value"),
      c("auto", "negativo_positivo", "positivo_negativo")
    )
  }

  for (graficador in c("p_barras_divergentes", "p_lollipop")) {
    excluir <- arg_de(graficador, "excluir_opciones")
    if (!is.null(excluir)) {
      expect_identical(excluir$label, "Excluir del denominador")
    }
  }
})

test_that("registry L4: los 38 blueprints de slides siguen la tabla PPT acreditada", {
  reg <- .graficos_registry_payload()
  expect_identical(.slide_names(), names(.gm_slide_blueprints))

  wire_by_name <- stats::setNames(reg$slides, vapply(reg$slides, `[[`, character(1), "name"))
  for (name in names(.gm_slide_blueprints)) {
    expected <- .gm_slide_blueprints[[name]]
    meta <- .SLIDES_META[[name]]
    wire <- wire_by_name[[name]]

    expect_identical(unlist(meta$blueprint, use.names = TRUE), expected, label = name)
    expect_identical(names(wire$blueprint), c("kind", "ppt_layout", "structure_label"), label = name)
    expect_identical(unlist(wire$blueprint, use.names = TRUE), expected, label = name)
  }

  kinds <- vapply(reg$slides, function(slide) slide$blueprint$kind, character(1))
  expect_setequal(kinds, .gm_slide_kinds)
  expect_false(any(kinds %in% c("neutral", "future", "unknown")))
})

test_that("registry L4: slot_specs es la única autoría y el wire conserva nombres, roles y orden", {
  reg <- .graficos_registry_payload()
  expect_identical(.slide_names(), names(.gm_slide_slot_specs))
  wire_by_name <- stats::setNames(reg$slides, vapply(reg$slides, `[[`, character(1), "name"))
  roles <- character(0)

  for (name in names(.gm_slide_slot_specs)) {
    expected <- .gm_slide_slot_specs[[name]]
    meta <- .SLIDES_META[[name]]
    wire <- wire_by_name[[name]]
    expected_names <- names(expected)
    if (is.null(expected_names)) expected_names <- character(0)

    expect_identical(meta$slot_specs, expected, label = name)
    expect_identical(meta$slots, expected_names, label = name)
    expect_identical(.slide_slots(name), expected_names, label = name)
    expect_identical(anyDuplicated(meta$slots), 0L, label = name)
    expect_true(all(meta$slots %in% names(formals(get(name, mode = "function")))), label = name)

    expect_type(wire$slot_specs, "list")
    expect_null(names(wire$slot_specs), label = name)
    expect_null(names(wire$slots), label = name)
    expect_true(all(vapply(
      wire$slot_specs,
      function(spec) identical(names(spec), c("name", "role", "label")),
      logical(1)
    )), label = name)
    wire_names <- vapply(wire$slot_specs, `[[`, character(1), "name")
    wire_roles <- vapply(wire$slot_specs, `[[`, character(1), "role")
    wire_labels <- vapply(wire$slot_specs, `[[`, character(1), "label")
    expect_identical(wire_names, expected_names, label = name)
    expect_identical(as.character(unlist(wire$slots, use.names = FALSE)), wire_names, label = name)
    expect_identical(wire_roles, unname(vapply(expected, `[[`, character(1), "role")), label = name)
    expect_identical(wire_labels, unname(vapply(expected, `[[`, character(1), "label")), label = name)

    for (slot_name in expected_names) {
      expected_role <- if (identical(slot_name, "icono")) "icon" else "chart"
      expect_identical(meta$slot_specs[[slot_name]]$role, expected_role, label = paste(name, slot_name))
      expect_true(nzchar(meta$slot_specs[[slot_name]]$label), label = paste(name, slot_name))
    }
    roles <- c(roles, wire_roles)
  }

  expect_setequal(unique(roles), c("chart", "icon"))
})

test_that("registry L4: los 37 graficadores publican categoría y blueprint exactos", {
  reg <- .graficos_registry_payload()
  expect_identical(.graf_names(), names(.gm_graficadores))
  wire_by_name <- stats::setNames(
    reg$graficadores,
    vapply(reg$graficadores, `[[`, character(1), "name")
  )

  for (name in names(.gm_graficadores)) {
    expected <- .gm_graficadores[[name]]
    meta <- .GRAFICADORES_META[[name]]
    wire <- wire_by_name[[name]]
    expect_identical(c(categoria = meta$categoria, blueprint = meta$blueprint), expected, label = name)
    expect_identical(c(categoria = wire$categoria, blueprint = wire$blueprint), expected, label = name)
  }

  categorias <- vapply(reg$graficadores, `[[`, character(1), "categoria")
  blueprints <- vapply(reg$graficadores, `[[`, character(1), "blueprint")
  expect_true(all(categorias %in% .gm_graf_categorias))
  expect_setequal(unique(categorias), setdiff(.gm_graf_categorias, "other"))
  expect_setequal(blueprints, .gm_graf_blueprints)
  expect_false(any(blueprints %in% c("future", "neutral", "unknown")))
})

test_that("registry L4: los sentinels de graficadores no se fabrican en el backend", {
  payload_body <- paste(deparse(body(.graficos_registry_payload)), collapse = "\n")
  expect_false(grepl('%||% "other"', payload_body, fixed = TRUE))
  expect_false(grepl('%||% "future"', payload_body, fixed = TRUE))
})

test_that("registry L4: el copy V8 es neutral y no reintroduce las frases proscritas", {
  reg <- .graficos_registry_payload()
  radar <- Filter(function(graf) identical(graf$name, "p_radar"), reg$graficadores)[[1]]
  expect_identical(
    radar$descripcion,
    "Gráfico radar (telaraña) sin tabla al costado. Ocupa todo el espacio disponible. Adecuado cuando la tabla va en otro espacio o no se necesita."
  )

  indice <- Filter(function(slide) identical(slide$name, "p_slide_indice"), reg$slides)[[1]]
  indice_args <- stats::setNames(indice$args, vapply(indice$args, `[[`, character(1), "name"))
  expect_identical(
    indice_args$subindices$descripcion,
    "Opcional. Usa una línea por subtema con el formato 'Sección: subtema' para asociarlo a una sección específica."
  )
  expect_identical(
    indice_args$redibujar_focos$descripcion,
    "Úsalo solo si la plantilla no trae focos. Por defecto conserva los focos originales y limpia solo los íconos previos."
  )

  registry_text <- as.character(unlist(reg, recursive = TRUE, use.names = FALSE))
  expect_false(any(grepl("querés|necesitás|Opcional\\. Use una línea|Úselo solo", registry_text)))
})

test_that("registry: el gate territorial_coverage deshabilita con razón y habilita por capability", {
  reg_off <- .graficos_registry_payload()
  terr <- Filter(function(g) identical(g$requisito, "territorial_coverage"),
                 reg_off$graficadores)
  expect_gte(length(terr), 1L)
  for (g in terr) {
    expect_false(g$available)
    expect_true(nzchar(g$disabled_reason))
  }

  reg_on <- .graficos_registry_payload(
    capabilities = list(territorial_coverage = list(available = TRUE))
  )
  terr_on <- Filter(function(g) identical(g$requisito, "territorial_coverage"),
                    reg_on$graficadores)
  for (g in terr_on) {
    expect_true(g$available)
    expect_identical(g$disabled_reason, "")
  }
})

test_that("lookups: slide/graficador desconocido degrada sin romper", {
  expect_null(.slide_meta("p_slide_inexistente"))
  expect_null(.graf_meta("graficar_inexistente"))
  expect_identical(.slide_slots("p_slide_inexistente"), character(0))
  expect_identical(.slide_categoria("p_slide_inexistente"), "otro")
  expect_true("p_slide_portada" %in% .slide_names())
  expect_type(.slide_slots(.slide_names()[1]), "character")
})

test_that("normalize_args_for_ui: filtra args internos y remapea grupos legacy a intención", {
  args <- list(
    list(name = "titulo", tipo_input = "string", grupo = "textos"),
    list(name = "exportar", tipo_input = "choice", grupo = "avanzado"),
    list(name = "overrides", tipo_input = "overrides", grupo = "avanzado"),
    list(name = "filtros", tipo_input = "filtros", grupo = "avanzado"),
    list(name = "base_n", tipo_input = "base_config", grupo = "avanzado"),
    list(name = "meta", tipo_input = "meta", grupo = "avanzado"),
    list(name = "wrap_y", tipo_input = "number", grupo = "canvas"),
    list(name = "ancho_max_eje_y", tipo_input = "number", grupo = "canvas"),
    list(name = "misterioso", tipo_input = "number", grupo = "avanzado")
  )
  out <- .normalize_args_for_ui(args)
  nombres <- vapply(out, function(a) a$name, character(1))

  # exportar + superficies dedicadas + wrap_y (duplicado del canónico) fuera.
  expect_false(any(c("exportar", "overrides", "filtros", "base_n", "meta",
                     "wrap_y") %in% nombres))
  expect_setequal(nombres, c("titulo", "ancho_max_eje_y", "misterioso"))

  grupos <- stats::setNames(vapply(out, function(a) a$grupo, character(1)), nombres)
  expect_identical(unname(grupos["titulo"]), "lectura")
  expect_identical(unname(grupos["ancho_max_eje_y"]), "espacio")
  expect_identical(unname(grupos["misterioso"]), "diagnostico")

  expect_identical(.normalize_args_for_ui(NULL), list())
  expect_identical(.normalize_args_for_ui(list()), list())
})

test_that("graf_arg_ui_group: enrutamiento por nombre gana al grupo declarado", {
  expect_identical(.graf_arg_ui_group("debug_ph_bordes", "estilo"), "diagnostico")
  expect_identical(.graf_arg_ui_group("canvas_h_title", "textos"), "espacio")
  expect_identical(.graf_arg_ui_group("tabla_digits", "estilo"), "tabla")
  expect_identical(.graf_arg_ui_group("leyenda_pos", "estilo"), "leyenda")
  expect_identical(.graf_arg_ui_group("mostrar_valores", "estilo"), "valores")
  expect_identical(.graf_arg_ui_group("titulo", NULL), "lectura")
  # Sin match por nombre: remapeo del grupo legacy.
  expect_identical(.graf_arg_ui_group("algo_raro", "semaforo"), "valores")
  expect_identical(.graf_arg_ui_group("algo_raro", "canvas"), "espacio")
  expect_identical(.graf_arg_ui_group("algo_raro", ""), "diagnostico")
})

test_that("graf_arg_numeric_defaults: rangos defensivos coherentes por familia de arg", {
  dec <- .graf_arg_numeric_defaults("decimales")
  expect_identical(dec, list(min = 0, max = 4, step = 1, control = "stepper"))

  donut <- .graf_arg_numeric_defaults("donut_hole")
  expect_identical(donut$control, "slider")
  expect_lte(donut$max, 1)

  angle <- .graf_arg_numeric_defaults("angle_x")
  expect_identical(c(angle$min, angle$max), c(-90, 90))

  # Fallback: siempre hay step y control.
  fb <- .graf_arg_numeric_defaults("arg_desconocido")
  expect_true(all(c("step", "control") %in% names(fb)))
})

test_that("templates: cada plan de arranque es consistente (n_slides == slides reales)", {
  tp <- .templates_payload()
  expect_gte(length(tp$templates), 3L)
  nombres <- vapply(tp$templates, function(t) t$name, character(1))
  expect_true("plan_vacio" %in% nombres)

  for (t in tp$templates) {
    expect_true(nzchar(t$titulo_humano))
    slides <- t$plan$slides
    expect_gte(length(slides), 1L)
    expect_identical(t$n_slides, length(slides), label = t$name)
    tipos <- vapply(slides, function(sl) sl$tipo, character(1))
    # Todo slide referenciado por un template existe en el catálogo.
    expect_true(all(tipos %in% .slide_names()), label = t$name)
  }
})

test_that("style profiles: cada perfil PPT trae template_id y estructura serializable", {
  sp <- .ppt_style_profiles_payload()
  expect_identical(names(sp), "style_profiles")
  expect_gte(length(sp$style_profiles), 1L)
  for (p in sp$style_profiles) {
    expect_true(all(c("name", "titulo_humano", "presets", "paletas",
                      "template_id", "auto_otros_slides") %in% names(p)))
    expect_true(nzchar(p$template_id))
    expect_type(p$auto_otros_slides, "logical")
  }
})

test_that("un perfil de estilo que fija el color del titulo fija los dos", {
  # `color_titulo_slide` (lamina, seccion, portada) se separo de `color_titulo`
  # (titulo del grafico) para poder moverlos por separado. El perfil ACNUR se
  # quedo sin la clave nueva y el titulo de cada lamina cayo al default Pulso
  # `#CA5651`: 112 de las 134 laminas del mazo de PDM MedVida 2026 salieron en
  # terracota donde el formato institucional pide el negro `#1A1A1A`.
  # Ver `docs/qa/checklist-acnur-v3-preguntas-ausentes-2026-08-19.md`.
  perfiles <- .ppt_style_profiles_payload()$style_profiles
  expect_gt(length(perfiles), 0L)

  for (p in perfiles) {
    base <- (p$presets %||% list())$base %||% list()
    if (is.null(base$color_titulo)) next
    expect_false(
      is.null(base$color_titulo_slide),
      info = sprintf(
        "el perfil '%s' declara color_titulo pero no color_titulo_slide: el titulo de sus laminas cae al default Pulso",
        p$name
      )
    )
  }
})

test_that("el perfil ACNUR pinta sus titulos con la paleta institucional", {
  perfiles <- .ppt_style_profiles_payload()$style_profiles
  acnur <- Filter(function(p) identical(p$name, "acnur_kobo_cruncher_plus"), perfiles)[[1]]
  base <- acnur$presets$base

  expect_identical(base$color_titulo_slide, .ACNUR_PPT_COLORS$text)
  expect_identical(base$color_titulo, .ACNUR_PPT_COLORS$text)
  expect_identical(base$color_titulo_seccion, .ACNUR_PPT_COLORS$blue)
  expect_identical(base$color_subtitulo_portada, .ACNUR_PPT_COLORS$yellow)

  # Ningun color del perfil puede ser de la paleta Pulso.
  pulso <- c("#CA5651", "#081F5C")
  colores <- unlist(base[grepl("^color_", names(base))], use.names = TRUE)
  intrusos <- colores[toupper(colores) %in% toupper(pulso)]
  expect_length(intrusos, 0L)
})

test_that("población sin ícono (Gonzalo, 2026-10-14): ni ranura, ni arg, ni «ícono» en su nombre; un payload viejo con `icono` se arma igual", {
  tipos <- c("p_slide_3_graficos_poblacion_tira", "p_slide_3_graficos_poblacion_corona", "p_slide_3_graficos_poblacion_cifras",
             "p_slide_5_graficos_poblacion", "p_slide_6_graficos_poblacion")
  for (t in tipos) {
    m <- .SLIDES_META[[t]]
    expect_false("icono" %in% names(m$slot_specs), label = t)
    expect_false("icono" %in% .slide_slots(t), label = t)
    expect_false("icono" %in% vapply(m$args, `[[`, "", "name"), label = t)
    expect_false(grepl("ícono", paste(m$titulo_humano, m$descripcion, m$blueprint$structure_label), ignore.case = TRUE), label = t)
  }
  # Un plan guardado con `icono` en el payload no aborta: el constructor aún acepta el formal y el motor lo ignora.
  g <- list(tipo = "p_barras_categoricas", payload = list(var = "v1"))
  s <- list(tipo = "p_slide_6_graficos_poblacion",
            payload = list(titulo = "Perfil", icono = "builtin:users", grafico_superior_1 = g, grafico_superior_2 = g,
                           grafico_superior_3 = g, grafico_inferior_1 = g, grafico_inferior_2 = g, grafico_inferior_3 = g))
  sl <- suppressMessages(.graficos_rebuild_slide_json(s))
  expect_s3_class(sl, "ppt_slide")
})

test_that("P4: el dumbbell se llama «Brecha entre grupos» (acepta de dos a seis) en el registro, los presets y el catálogo", {
  expect_identical(.GRAFICADORES_META$p_dumbbell$titulo_humano, "Brecha entre grupos")
  expect_identical(.PRESETS_META$dumbbell$titulo_humano, "Brecha entre grupos")
  txt <- paste(readLines(system.file("catalogos", "graficos_tipos.json", package = "prosecnurapp"), encoding = "UTF-8"), collapse = "\n")
  expect_false(grepl("Brecha entre dos grupos", txt, fixed = TRUE))
  expect_true(grepl("Brecha entre grupos", txt, fixed = TRUE))
  # La descripción y el requisito dicen de dos a seis grupos o públicos, no «la distancia entre ambos».
  m <- .GRAFICADORES_META$p_dumbbell
  expect_match(m$descripcion, "^La distancia entre dos y seis grupos o públicos en cada pregunta")
  expect_match(m$requisito, "de dos a seis grupos")
  expect_false(grepl("entre ambos|Entre dos bases|define los dos grupos", paste(m$descripcion, m$requisito, txt)))
})

test_that("G7: las líneas visuales del recetario se nombran sin punto medio, comillas angulares, flechas ni códigos de dato", {
  perfiles <- .ppt_style_profiles_payload()$style_profiles
  expect_gte(length(perfiles), 2L)
  textos <- unlist(lapply(perfiles, function(p) {
    nombres <- vapply(p$overrides_reusables %||% list(), function(o) as.character(o$nombre %||% ""), character(1))
    c(p$titulo_humano, p$descripcion, nombres)
  }))
  expect_false(any(grepl("[·«»→…“”]", textos)), info = paste(textos, collapse = " | "))
  # La no información se nombra como en el recetario ("Sin información"), no con el código del instrumento.
  expect_false(any(grepl("SIN INF", textos, fixed = TRUE)))
  # Sin el origen interno de la medición en la tarjeta.
  expect_false(any(grepl("Medida sobre|consolidado 2021", textos)))
})
