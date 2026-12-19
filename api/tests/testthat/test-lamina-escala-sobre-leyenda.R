source("setup-load-all.R")

# Con seis públicos, piso de grosor y `evitar_cont`, la última barra de la escala quedaba debajo de la leyenda
# (informe de Acredita). El bloque ahora cede aire entre filas hasta que su fondo queda sobre la leyenda.

.esl_niv <- c("Totalmente en desacuerdo", "2", "3", "4", "5", "6", "Totalmente de acuerdo", "SIN INF")

.esl_mazo <- function() {
  set.seed(3)
  vars <- sprintf("p%d", 1:6)
  df <- as.data.frame(setNames(lapply(vars, function(v) sample(.esl_niv, 400, TRUE, prob = c(.02, .02, .04, .1, .2, .25, .35, .02))), vars),
                      stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = vars, type = "select_one esc", list_name = "esc", label = vars, stringsAsFactors = FALSE),
               choices = data.frame(list_name = "esc", name = .esl_niv, label = .esl_niv, stringsAsFactors = FALSE), orders_list = NULL,
               label_col_survey = "label", label_col_choices = "label", lang = "es")
  et <- as.list(setNames(c("Docentes", "Docentes CENTRUM", "Estudiantes de pregrado", "Estudiantes de posgrado",
                           "Estudiantes de posgrado CENTRUM", "Administrativos"), vars))
  plan <- list(a = p_slide_1_grafico_narrativo(titulo = "Seis públicos", grafico = p_barras_multiapiladas(
    modo = "var", vars = vars, titulo = "Seis públicos", top2box = TRUE, top2box_labels = c("6", "Totalmente de acuerdo"),
    overrides = list(etiquetas_vars = et, barra_extra = "top2box"))))
  pr <- .PRESETS_DEFAULT_PULSO; pr$base$args$grosor_piso_cm <- 0.35; pr$base$args$evitar_cont <- TRUE
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = df, instrumento = inst, plan = plan, presets = do.call(p_presets, pr),
                                                     path_ppt = out, mensajes_progreso = FALSE)))
  out
}

test_that("seis públicos con piso de grosor van en una lámina y la última barra queda sobre la leyenda", {
  out <- .esl_mazo()
  expect_length(.pptx_slide_paths(out), 1L)
  f <- .preview_formas_lamina(out, .pptx_slide_paths(out)[[1]])
  barras <- Filter(function(x) x$nombre %in% c("premisa", "box:cifra", "cifra"), f)
  leyenda <- Filter(function(x) startsWith(x$nombre, "leyenda"), f)
  expect_gt(length(barras), 0L); expect_gt(length(leyenda), 0L)
  expect_lte(max(vapply(barras, function(x) x$y + x$h, 0)), min(vapply(leyenda, function(x) x$y, 0)))
})

test_that("el ajuste no toca un bloque que ya cabe y quita aire, no grosor, al que se pasa", {
  temas <- function(fila, gaps) list(alto = 6 * fila + sum(gaps), pad = 0, fila = fila)
  ta <- temas(0.5, rep(0.1, 5))
  expect_identical(.lam_escala_sobre_leyenda(ta, temas, 0.5, 0.2, rep(0.1, 5), ytop = 1, fondo = 5), ta)
  ajustado <- .lam_escala_sobre_leyenda(ta, temas, 0.5, 0.2, rep(0.1, 5), ytop = 1, fondo = 4)
  expect_lte(1 + ajustado$alto, 4 + 1e-3)
  expect_gte(ajustado$fila, 0.2)
  expect_identical(.lam_escala_sobre_leyenda(ta, temas, 0.5, 0.2, rep(0.1, 5), ytop = 1, fondo = Inf), ta)
})
