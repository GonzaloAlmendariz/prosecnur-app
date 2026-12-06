source("setup-load-all.R")

# Fase 2b del formato (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 18): la línea del pie la decide
# `presets$base$pie_linea`. Sin clave cada plantilla sale como hoy.

.pie_linea_render <- function(template_id, base = list()) {
  df <- data.frame(p1 = c(rep("si", 30), rep("no", 10)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = "p1", type = "select_one lst", list_name = "lst",
                                   label = "¿Da su consentimiento?", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "lst", name = c("si", "no"), label = c("Sí", "No"), stringsAsFactors = FALSE),
               orders_list = NULL)
  acnur <- identical(template_id, "acnur_16_9")
  plantilla <- testthat::test_path("..", "..", "inst", "plantillas",
                                   if (acnur) "plantilla_acnur_16_9.pptx" else "plantilla_16_9.pptx")
  perfil <- if (acnur) .PPT_STYLE_PROFILES$acnur_kobo_cruncher_plus$presets else list()
  presets <- do.call(p_presets, lapply(perfil, as.list))
  presets$base <- utils::modifyList(presets$base %||% list(), base)
  plan <- list(
    s = p_slide_seccion("Capítulo"),
    a = if (acnur) {
      # Como arma la lámina `.graficos_pack_acnur_graphs`: base en la nota del gráfico, sin ranura de base ni de pie.
      p_slide_1_grafico(p_barras_agrupadas(var = "p1", overrides = list(nota_pie = "40 respuestas de la muestra total (100%).")),
                        titulo = "¿Da su consentimiento?",
                        meta = list(suppress_base_placeholder = TRUE, suppress_footer_placeholder = TRUE))
    } else {
      p_slide_1_grafico(p_barras_agrupadas(var = "p1"), titulo = "¿Da su consentimiento?", base = "Base: 40")
    }
  )
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = df, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE, presets = presets,
    template_pptx = plantilla, template_id = template_id, plan = plan
  )))
  n <- length(officer::read_pptx(out))
  lapply(seq_len(n), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}

.tiene_linea_pie <- function(x) {
  "Linea pie" %in% xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
}

test_that("el formato lee pie_linea y su color en la forma plana y en la construida", {
  expect_true(.graficos_formato_pie(list(base = list(pie_linea = "si")))$linea)
  expect_false(.graficos_formato_pie(list(base = list(args = list(pie_linea = "no"))))$linea)
  expect_true(is.na(.graficos_formato_pie(list())$linea))
  expect_true(is.na(.graficos_formato_pie(list(base = list(pie_linea = "quizas")))$linea))
  expect_identical(.graficos_formato_pie(list(base = list(pie_linea = "si", pie_linea_color = "#0072bc")))$color, "0072BC")
  expect_null(.graficos_formato_pie(list(base = list(pie_linea_color = "azul")))$color)
})

test_that("con la plantilla Pulso y sin clave no hay línea; con pie_linea = si la lleva la lámina de contenido", {
  sin <- .pie_linea_render("generic_16_9")
  expect_false(any(vapply(sin, .tiene_linea_pie, logical(1))))
  con <- .pie_linea_render("generic_16_9", list(pie_linea = "si", pie_linea_color = "#0072BC"))
  lineas <- vapply(con, .tiene_linea_pie, logical(1))
  expect_identical(lineas, c(FALSE, TRUE))   # la sección no, la lámina de pregunta sí
  col <- xml2::xml_attr(xml2::xml_find_first(con[[2]], "//p:cxnSp[p:nvCxnSpPr/p:cNvPr[@name='Linea pie']]//a:srgbClr"), "val")
  expect_identical(col, "0072BC")
  # La línea queda entre el contenido y la base, sin pisarla
  y_linea <- as.numeric(xml2::xml_attr(xml2::xml_find_first(con[[2]], "//p:cxnSp//a:off"), "y")) / 914400
  y_base <- as.numeric(xml2::xml_attr(xml2::xml_find_first(con[[2]], "//p:sp[p:nvSpPr/p:cNvPr[@name='Base lamina']]//a:off"), "y")) / 914400
  expect_lt(y_linea, y_base)
  expect_gt(y_linea, .std_geom("contenido_y1") - 0.01)
})

test_that("con la plantilla ACNUR y pie_linea = no la lámina de contenido oculta las piezas del master", {
  hoy <- .pie_linea_render("acnur_16_9")
  expect_true(all(is.na(vapply(hoy, function(x) xml2::xml_attr(x, "showMasterSp"), character(1)))))
  sin <- .pie_linea_render("acnur_16_9", list(pie_linea = "no"))
  attr <- vapply(sin, function(x) xml2::xml_attr(x, "showMasterSp"), character(1))
  expect_identical(attr, c(NA_character_, "0"))   # la sección conserva su diseño
  con <- .pie_linea_render("acnur_16_9", list(pie_linea = "si"))
  expect_true(all(is.na(vapply(con, function(x) xml2::xml_attr(x, "showMasterSp"), character(1)))))
})
