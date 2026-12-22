# Medición v8 (22-12): B4 contaba las barras de una categórica solo cuando eran más largas que gruesas, así que una de
# 10 opciones salía con firma "azul:8" o "azul:9" según sus cifras y se mezclaba con las de 12. Se cuentan las filas.

test_that("la firma de una categórica cuenta todas sus filas, también las barras cortas", {
  set.seed(5); n <- 400
  etq <- sprintf("Opción %d", 1:10)
  d <- data.frame(id = seq_len(n), p1 = sample(etq, n, TRUE, prob = c(40, 20, 10, 8, 6, 5, 4, 3, 2, 2)))
  survey <- data.frame(type = c("integer", "select_one p1"), list_name = c(NA, "p1"), name = c("id", "p1"), label = c("id", "P"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = list(survey = survey, choices = data.frame(list_name = "p1", name = etq, label = etq)),
    plan = p_plan(slides = list(p_slide_1_grafico(p_barras_agrupadas(var = "p1"), titulo = "Opciones"))), path_ppt = out, mensajes_progreso = FALSE)))
  x <- paste(.pptx_leer_parte(out, "ppt/slides/slide1.xml"), collapse = "")
  expect_identical(.verif_grosores_de_lamina(.verif_formas(x), 1L)$firma, "azul:10")
})
