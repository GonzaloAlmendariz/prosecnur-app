source("setup-load-all.R")

# Checklist graficos-acnur-lamina-a-lamina 2026-12-02, ítem 11: la base trae `obstacle.time` (0 casos) y la opción
# `time` ya no está en la lista `obstacle` del formulario; el gráfico mostraba la categoría "time 0.0 %".

.fl_src <- function(time = c(0, 0, 0, 0)) {
  df <- data.frame(`obstacle.distance` = c(1, 0, 1, 0), `obstacle.none` = c(0, 1, 0, 1), `obstacle.time` = time,
                   obstacle_other = c("", "", "", ""), check.names = FALSE, stringsAsFactors = FALSE)
  attr(df, "var_peso") <- "w"
  inst <- list(survey = data.frame(name = c("obstacle", "obstacle_other"), type = c("select_multiple obstacle", "text"),
                                   label = c("Obstáculos", "Otro obstáculo"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "obstacle", name = c("distance", "none"),
                                    label = c("Queda lejos", "Ninguno"), stringsAsFactors = FALSE))
  list(data_sources = list(default = df), inst_sources = list(default = inst))
}

test_that("una opción fuera de la lista del formulario y sin casos no llega al gráfico", {
  src <- .graficos_opciones_sin_rotulo_sources(.fl_src())
  df <- src$data_sources$default
  expect_false("obstacle.time" %in% names(df))
  expect_true(all(c("obstacle.distance", "obstacle.none", "obstacle_other") %in% names(df)))
  expect_identical(attr(df, "var_peso"), "w")                       # los atributos de la base se conservan
  h <- attr(src, "graficos_opciones_fuera_de_lista")
  expect_length(h, 1L); expect_identical(h[[1]]$accion, "omitida"); expect_identical(h[[1]]$codigo, "time")
  expect_length(.graficos_fuera_de_lista_avisos(h), 0L)
})

test_that("con casos se conserva y se avisa: nunca se descarta en silencio", {
  src <- .graficos_opciones_sin_rotulo_sources(.fl_src(time = c(1, 0, 1, 0)))
  expect_true("obstacle.time" %in% names(src$data_sources$default))
  av <- .graficos_fuera_de_lista_avisos(attr(src, "graficos_opciones_fuera_de_lista"))
  expect_length(av, 1L)
  expect_match(av, "La opción time de obstacle no está en la lista obstacle del formulario y tiene 2 respuestas", fixed = TRUE)
  # El aviso viaja con el instrumento al worker y sale sólo si el mazo dibuja esa pregunta.
  inst <- src$inst_sources
  expect_length(.graficos_fuera_de_lista_avisos_mazo(inst, list(slides = list(list(payload = list(grafico = list(args = list(var = "default$obstacle"))))))), 1L)
  expect_length(.graficos_fuera_de_lista_avisos_mazo(inst, list(slides = list(list(payload = list(grafico = list(args = list(var = "otra"))))))), 0L)
})

test_that("en el gráfico real la opción sin casos fuera de la lista no aparece", {
  src <- .graficos_opciones_sin_rotulo_sources(.fl_src())
  df <- src$data_sources$default; inst <- src$inst_sources$default
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = df, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = p_plan(slides = list(p_slide_1_grafico(p_barras_agrupadas("obstacle", overrides = list(mostrar_ceros = TRUE)), titulo = "Obstáculos"))))))
  textos <- regmatches(x <- .pptx_leer_parte(out, .pptx_slide_paths(out)[[1]]), gregexpr("<a:t>[^<]*</a:t>", x))[[1]]
  textos <- trimws(gsub("</?a:t>", "", textos))
  expect_true(any(textos == "distance"))   # el instrumento mínimo no trae rótulos: el gráfico escribe los códigos
  expect_false(any(textos == "time"))
})
