# =============================================================================
# Media y rango con ponderación activa
# =============================================================================
#
# Revisión de paridad del 2026-11-22: con un raking activo sobre `acnur_acg`, la
# lámina de media y rango publicaba la media simple de `E1_age` (41.9) mientras
# Analítica y el tablero publicaban la ponderada. La media de la lámina sale de
# la misma definición que `.freq_resumen_archivo()`: casos con valor y peso
# mayor que 0, media ponderada por `peso`.

.mr_pond_fixture <- function() {
  # El peso crece con la edad: la media ponderada (50.4) queda lejos de la simple (44).
  edad <- seq(20, 68, length.out = 25)
  df <- data.frame(
    edad = edad,
    zona = rep(c("a", "b"), length.out = 25),
    peso = ifelse(edad >= 44, 2, 0.5),
    stringsAsFactors = FALSE
  )
  list(
    data = df,
    instrumento = list(
      survey = data.frame(
        name = c("edad", "zona"), type = c("integer", "select_one z"),
        list_name = c(NA, "z"), label = c("Edad", "Zona"), stringsAsFactors = FALSE
      ),
      choices = data.frame(
        list_name = c("z", "z"), name = c("a", "b"), label = c("Zona A", "Zona B"),
        stringsAsFactors = FALSE
      ),
      orders_list = NULL
    )
  )
}

.mr_pond_espec <- function(fx, grafico) {
  out <- suppressMessages(reporte_ppt_plan(
    data = fx$data, instrumento = fx$instrumento,
    plan = list(diapo_001 = p_slide_1_grafico(grafico = grafico)),
    solo_lista = TRUE, mensajes_progreso = FALSE
  ))
  attr(out$rendered[[1]], "pulso_espec")
}

.mr_pond_promedio_analitica <- function(data, var) {
  tab <- prosecnurapp:::.freq_resumen_archivo(data, var)
  list(
    promedio = tab$valor[tab$estadistico == "Promedio"],
    casos = tab$valor[tab$estadistico == "Casos válidos"]
  )
}

test_that("la lámina de media y rango publica la media ponderada, la misma de Analítica", {
  fx <- .mr_pond_fixture()
  esperado <- stats::weighted.mean(fx$data$edad, fx$data$peso)
  # El fixture discrimina: la media simple es otra cifra.
  expect_gt(abs(esperado - mean(fx$data$edad)), 5)

  e <- .mr_pond_espec(fx, p_media_rango("edad"))
  expect_equal(e$media, esperado, tolerance = 1e-9)
  expect_identical(e$cifras, formatC(esperado, format = "f", digits = 1))

  analitica <- .mr_pond_promedio_analitica(fx$data, "edad")
  expect_equal(round(e$media, 1), analitica$promedio)
  expect_equal(e$n, analitica$casos)
})

test_that("con cruce, cada grupo publica su media ponderada", {
  fx <- .mr_pond_fixture()
  e <- .mr_pond_espec(fx, p_media_rango("edad", cruce = "zona"))
  expect_identical(e$rotulos, c("Zona A", "Zona B"))
  for (k in 1:2) {
    sub <- fx$data[fx$data$zona == c("a", "b")[k], , drop = FALSE]
    expect_equal(e$media[k], stats::weighted.mean(sub$edad, sub$peso), tolerance = 1e-9)
    expect_equal(e$n[k], nrow(sub))
  }
})

test_that("un caso con peso 0 no entra a la media ni a los casos", {
  fx <- .mr_pond_fixture()
  fx$data$peso[1] <- 0
  e <- .mr_pond_espec(fx, p_media_rango("edad"))
  analitica <- .mr_pond_promedio_analitica(fx$data, "edad")
  expect_equal(e$n, 24)
  expect_equal(e$n, analitica$casos)
  expect_equal(round(e$media, 1), analitica$promedio)
})

test_that("sin columna de peso la media es la simple", {
  fx <- .mr_pond_fixture()
  fx$data$peso <- NULL
  e <- .mr_pond_espec(fx, p_media_rango("edad"))
  expect_equal(e$media, mean(fx$data$edad), tolerance = 1e-9)
  expect_equal(e$n, 25)
})

test_that("graficar_media_rango pondera con `var_peso` y la referencia del total también", {
  fx <- .mr_pond_fixture()
  df <- data.frame(categoria = fx$data$zona, valor = fx$data$edad, peso = fx$data$peso)
  p <- graficar_media_rango(df, "categoria", "valor", var_peso = "peso", usar_canvas = FALSE, exportar = "rplot")
  e <- attr(p, "pulso_espec")
  expect_equal(e$media[1], stats::weighted.mean(df$valor[df$categoria == "a"], df$peso[df$categoria == "a"]),
               tolerance = 1e-9)

  # La referencia "total" es la media ponderada del total: el delta de cada grupo se mide contra ella.
  p_ref <- graficar_media_rango(df, "categoria", "valor", var_peso = "peso", modo = "score_ref",
                                mostrar_ref_line = TRUE, mostrar_rango = FALSE, umbral_brecha = 0,
                                mostrar_delta_no_significativo = TRUE, chip_decimales = 2,
                                usar_canvas = FALSE, exportar = "rplot")
  gb <- suppressWarnings(ggplot2::ggplot_build(p_ref))
  rotulos <- unlist(lapply(gb$data, function(l) if ("label" %in% names(l)) as.character(l$label)), use.names = FALSE)
  total <- stats::weighted.mean(df$valor, df$peso)
  delta_a <- stats::weighted.mean(df$valor[df$categoria == "a"], df$peso[df$categoria == "a"]) - total
  # Con la referencia sin ponderar el delta sería otro: el fixture lo distingue a dos decimales.
  delta_simple <- stats::weighted.mean(df$valor[df$categoria == "a"], df$peso[df$categoria == "a"]) - mean(df$valor)
  rot <- function(d) paste0(if (d > 0) "+" else "-", formatC(abs(d), format = "f", digits = 2))
  expect_false(identical(rot(delta_a), rot(delta_simple)))
  expect_true(rot(delta_a) %in% rotulos)

  expect_error(
    graficar_media_rango(df, "categoria", "valor", var_peso = "no_existe", usar_canvas = FALSE, exportar = "rplot"),
    "var_peso"
  )
})
