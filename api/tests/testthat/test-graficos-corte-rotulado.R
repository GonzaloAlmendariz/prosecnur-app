# El mismo Top Two Box en todas las láminas de un informe: la suma de las cifras rotuladas (ADR 0093; DCI, 2026-12-28).
# Con 250 casos, 66 (26.4 %) y 101 (40.4 %) se rotulan 26 % y 40 %: la barra dice 66 % y los puntos decían 67 %.

# Las otras preguntas de la misma lista hacen de q1 una escala de batería, como piden las láminas de resumen.
.cr_base <- function() data.frame(q1 = rep(c("4", "5", "1", "2", "3"), c(66, 101, 33, 25, 25)), g = "a", stringsAsFactors = FALSE)
.cr_sources <- function() {
  otra <- .cr_base(); d <- rbind(otra, transform(otra, g = "b")); d$q2 <- d$q3 <- d$q1
  escala <- data.frame(list_name = "e", name = as.character(1:5), label = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = c("q1", "q2", "q3", "g"), type = c(rep("select_one e", 3), "select_one gr"), list_name = c("e", "e", "e", "gr"),
                                   label = c("Uno", "Dos", "Tres", "Grupo"), stringsAsFactors = FALSE),
               choices = rbind(escala, data.frame(list_name = "gr", name = c("a", "b"), label = c("Docentes", "Estudiantes"))), orders_list = NULL)
  list(data_sources = list(doc = d, est = d), inst_sources = list(doc = inst, est = inst))
}

test_that("un corte de dos o tres respuestas suma sus cifras rotuladas con los decimales del gráfico", {
  expect_equal(.pct_del_corte(c(66, 101), 250, 0L), 66)
  expect_equal(.pct_del_corte(c(66, 101), 250, 1L), 66.8)
  expect_equal(.pct_del_corte(c(66, 101), 250), 66.8)               # sin decimales, el exacto: pruebas y reglas
  expect_equal(.pct_del_corte(167, 250, 0L), 66.8)                  # una sola respuesta no suma nada
  expect_equal(.pct_del_corte(rep(66, 4) / 2, 250, 0L), 52.8)       # cuatro o más: el error se acumularía
  expect_equal(.pct_del_corte(c(99, 101), 200, 0L), 100)            # 49.5 % y 50.5 % se rotulan 50 % y 51 %
  expect_true(is.na(.pct_del_corte(c(1, 1), 0, 0L)))
})

test_that("todos los gráficos que comparan el corte escriben la misma cifra que las barras", {
  s <- .cr_sources(); corte <- c("4", "5"); temas <- list(Uno = c("doc$q1", "est$q1"))
  puntos <- .puntos_comparativos_calcular(s$data_sources$doc, s$inst_sources$doc, "q1", "g", corte, decimales = 0L)
  expect_equal(puntos$porcentaje, c(66, 66))
  expect_equal(.radar_mb_datos(temas, corte, s, decimales = 0L)$valor, c(66, 66))
  expect_equal(.dumbbell_grupos_datos(list(Uno = "doc$q1"), corte, "doc$g", c("a", "b"), s, decimales = 0L)$valor, c(66, 66))
  expect_equal(.panorama_datos(c("doc$q1", "est$q1"), corte, s, decimales = 0L)$valor, c(66, 66))
  expect_equal(.sintesis_datos(p_sintesis_calor(vars = c("doc$q1", "est$q1"), corte = corte), s)$valor, c(66, 66))
  m <- .matriz_cuadrantes_datos(list(Uno = c("doc$q1", "doc$q2")), corte, corte, s)
  expect_equal(c(m$x, m$y), c(66, 66))
  serie <- .serie_cruce_datos(list(Uno = "doc$q1"), corte, "doc$g", s, decimales = 0L)
  expect_equal(serie$rotulado, c(66, 66)); expect_equal(serie$valor, c(66.8, 66.8))   # la prueba usa el exacto
  expect_equal(.fortalezas_datos(p_fortalezas(vars = c("doc$q1", "doc$q2"), corte = corte, n = 1), s)$filas$valor[1], 66)
})

test_that("las tarjetas y los hallazgos escriben la cifra de la barra y prueban con la exacta", {
  s <- .cr_sources(); box <- c("4", "5")   # sin lista de órdenes, el rótulo es el código
  fuente <- list(data = s$data_sources$doc, survey = s$inst_sources$doc$survey, choices = s$inst_sources$doc$choices, orders_list = NULL)
  regla <- .sig_regla_fabrica(); regla$prueba <- "z"; regla$correccion <- "bonferroni_fila"
  fi <- .dif_indicador(fuente, list(var = "q1", top2box = box), regla)
  expect_equal(c(fi$total_leido, fi$total), c(66, 66.8))
  r <- .tarjetas_evaluar_cruce(fuente, "q1", "g", regla, NULL, top2box = box)
  expect_equal(r$celdas$p, c(66, 66)); expect_equal(unname(r$totales), 66)
  expect_equal(r$evaluacion$celdas$p, c(0.668, 0.668))
  d <- .tpub_datos_base("doc", "q1", c("4", "5"), s, regla)
  expect_equal(c(d$leido, 100 * mean(d$y)), c(66, 66.8))
  # Una sola respuesta, o la unión de opciones de una respuesta múltiple, no es una suma de cifras.
  ind <- .sig_indicadores_derivar(list(Y = cbind(A = c(1, 1, 0), B = c(1, 0, 0)), codigos = list(A = "1", B = "2"), tipo = "sm", w = NULL, en_base = rep(TRUE, 3)), "A + B", c("A", "B"))
  expect_equal(.sig_pct_leido(ind, "A + B"), 200 / 3); expect_equal(.sig_pct_leido(ind, "A"), 200 / 3)
})

test_that("con un decimal el gráfico lo respeta", {
  s <- .cr_sources()
  render <- function(...) suppressMessages(suppressWarnings(reporte_ppt_plan(data = s$data_sources, instrumento = s$inst_sources, solo_lista = TRUE, mensajes_progreso = FALSE,
    plan = p_plan(slides = list(p_slide_1_grafico(p_puntos_comparativos("doc$q1", "doc$g", corte = c("4", "5"), ...), titulo = "x"))))))$rendered[[1]]
  expect_equal(attr(render(), "pulso_puntos_comparativos_datos")$porcentaje, c(66, 66))
  expect_equal(attr(render(overrides = list(calculos_propios = TRUE, valores_decimales = 1L)), "pulso_puntos_comparativos_datos")$porcentaje, c(66.8, 66.8))
})
