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
  expect_equal(c(d$leido[1], 100 * mean(d$y)), c(66, 66.8))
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

# 661 (26.44 %) y 1011 (40.44 %) de 2500: 66 % sin decimales, 66.8 % con uno y 66.88 % exacto.
.cr_base_2500 <- function(n4 = 661, n5 = 1011) {
  d <- data.frame(q1 = rep(c("4", "5", "1", "2", "3"), c(n4, n5, 2500 - n4 - n5 - 400, 200, 200)), stringsAsFactors = FALSE)
  d$q2 <- d$q3 <- d$q1; d$g <- rep(c("a", "b"), 1250); d
}

test_that("con un decimal las tarjetas entre públicos salen y dicen la cifra del gráfico, también en el inspector", {
  s <- .cr_sources(); s$data_sources <- list(doc = .cr_base_2500(), est = .cr_base_2500(400, 700))
  regla <- .sig_regla_fabrica(); regla$prueba <- "z"; regla$correccion <- "bonferroni_fila"
  temas <- list(Uno = c("doc$q1", "est$q1")); corte <- c("4", "5")
  con <- function(dec) {
    d <- .radar_mb_datos(temas, corte, s, decimales = dec); ref <- list(Uno = stats::setNames(d$valor, as.character(d$grupo)))
    te <- .tpub_calcular(.tpub_temas_declarados(temas, temas, NULL), corte, s, regla, .tpub_opcion(list(tarjetas_diferencias = list(entre_publicos = TRUE))), referencia = ref)$temas[[1]]
    list(estado = te$estado, p = .tpub_grupos(te)$p, dibujada = unname(ref$Uno))
  }
  for (dec in 0:3) { r <- con(dec); expect_equal(r$estado, "evaluable", info = dec); expect_equal(r$p, r$dibujada, info = dec) }
  expect_equal(con(1L)$p[1], 66.8); expect_equal(con(0L)$p[1], 66)
  # El inspector toma los decimales del formato del contraste, o los del gráfico si lleva cálculos propios.
  lamina <- function(overrides = NULL) list(id = "s", meta = list(tarjetas_diferencias = list(entre_publicos = TRUE)),
    payload = list(list(graficador = "p_dumbbell", args = list(vars = temas, corte = corte, overrides = overrides))))
  primera <- function(l, presets = list()) .tpub_lamina_json(l, s, regla, presets = presets)$temas[[1]]$grupos[[1]]$p
  expect_equal(primera(lamina()), 66)
  expect_equal(primera(lamina(), list(dumbbell = list(valores_decimales = 1L))), 67)   # 66.8 % en el gráfico, escrita como entero
  expect_equal(primera(lamina(list(valores_decimales = 1L))), 66)
  expect_equal(primera(lamina(list(valores_decimales = 1L, calculos_propios = TRUE))), 67)
  # El radar y el panorama no dependen de «Cálculos»: su propio valor manda sobre el del formato.
  expect_equal(.tpub_decimales(list(.element_type = "radar_publicos", decimales = 2L), list(radar_tabla = list(valores_decimales = 1L))), 2L)
  expect_equal(.tpub_decimales(list(.element_type = "radar_publicos"), list(radar_tabla = list(valores_decimales = 1L))), 1L)
  expect_equal(.tpub_decimales(list(.element_type = "panorama", overrides = list(valores_decimales = 1L))), 1L)
})

test_that("las tarjetas por cruce y los hallazgos leen con los decimales de las barras del informe", {
  s <- .cr_sources(); d <- .cr_base_2500(); fuente <- list(data = d, survey = s$inst_sources$doc$survey, choices = s$inst_sources$doc$choices, orders_list = NULL)
  regla <- .sig_regla_fabrica(); regla$prueba <- "z"; regla$correccion <- "bonferroni_fila"
  leida <- function() c(.dif_indicador(fuente, list(var = "q1", top2box = c("4", "5")), regla)$total_leido,
                        unname(.tarjetas_evaluar_cruce(fuente, "q1", "g", regla, NULL, top2box = c("4", "5"))$totales))
  expect_equal(leida(), c(66, 66))
  informe <- function(presets) list(graficos_config = list(significancia = regla, plan = list(slides = list())), analitica_config = list(),
                                    decimales = .corte_decimales_informe(presets))
  con <- function(presets) {
    previa <- suppressMessages(.sig_informe_preparar(informe(presets), list(doc = d), list(doc = s$inst_sources$doc)))
    on.exit({ options(previa); .tarjetas_fuente_fijar(NULL, NULL) })
    leida()
  }
  expect_equal(con(list(multi_apiladas = list(decimales = 1L))), c(66.8, 66.8))
  expect_equal(con(list(barras_apiladas = list(size_ejes = 9))), c(66, 66))
  expect_null(.corte_decimales_en_contexto(NULL, 1L)); expect_equal(.corte_decimales_en_contexto(list(m = 1), 0L), list(m = 1))
})
