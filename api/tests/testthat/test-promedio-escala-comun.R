# D7 de la revisión metodológica (2026-12-19): una sola función de promedio de escala para la lámina y el tablero.

test_that("la lámina y el tablero dan el mismo promedio con rótulos numéricos distintos de los códigos", {
  ch <- data.frame(list_name = "e", name = as.character(1:11), label = as.character(0:10), stringsAsFactors = FALSE)
  n <- c(0, 0, 0, 0, 0, 10, 0, 0, 20, 0, 10)          # rótulos 5, 8 y 10; códigos 6, 9 y 11
  lam <- .graficos_promedio_escala_detalle(ch$label, n, "e", ch)$valor
  tab <- .tablero_promedio_celda(cod = ch$name, n = n, pct = n / sum(n), estado = rep("publicable", 11),
                                 entran = ch$name, minimo = list(suprimir = 1L, insuficiente = 1L), var = "p1")$valor
  expect_equal(lam, (6 * 10 + 9 * 20 + 11 * 10) / 40)
  expect_equal(lam, tab)
  expect_equal(.promedio_escala_comun(c(1, 2), c(1, 3)), 1.75)
  expect_true(is.na(.promedio_escala_comun(c("a", "2"), c(1, 1))))
})

test_that("la lámina no publica el promedio de una lista que Analítica no tiene por escala", {
  ch <- data.frame(list_name = "e", name = c("1", "2", "3"), label = c("Malo", "Regular", "Bueno"), stringsAsFactors = FALSE)
  expect_null(.graficos_promedio_escala_detalle(ch$label, c(1, 2, 3), "e", ch, escala = FALSE)$valor)
  expect_false(.promedio_escala_confirmada(list(listas_ordinales = "otra"), "e"))
  expect_true(.promedio_escala_confirmada(list(listas_ordinales = c("e", "otra")), "e"))
  expect_true(is.na(.promedio_escala_confirmada(list(), NA_character_)))
  expect_true(is.na(.promedio_escala_confirmada(list(), "e")))   # sin la marca de Analítica decide la tabla
})

test_that("en el PPT, con la marca de Analítica, una lista que no es escala sale sin promedio", {
  inst <- list(
    survey = data.frame(name = "p1", type = "select_one e", list_name = "e", label = "Pregunta 1", stringsAsFactors = FALSE),
    choices = data.frame(list_name = "e", name = c("1", "2", "3"), label = c("Norte", "Centro", "Sur"), stringsAsFactors = FALSE),
    orders_list = NULL)
  datos <- data.frame(p1 = c(rep("1", 4), rep("2", 6), rep("3", 10)), stringsAsFactors = FALSE)
  plan <- list(diapo_001 = p_slide_1_grafico(grafico = p_barras_categoricas("p1", mostrar_promedio = TRUE)))
  dibujar <- function(inst) {
    avisos <- character()
    out <- withCallingHandlers(
      reporte_ppt_plan(data = datos, instrumento = inst, plan = plan, solo_lista = TRUE, mensajes_progreso = FALSE),
      message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
    list(promedio = attr(out$rendered[[1]], "pulso_barras_categoricas_promedio"), avisos = avisos)
  }
  inst$listas_ordinales <- character(0)
  sin <- dibujar(inst)
  expect_null(sin$promedio)
  inst$listas_ordinales <- "e"
  expect_equal(dibujar(inst)$promedio, (4 * 1 + 6 * 2 + 10 * 3) / 20)
})
