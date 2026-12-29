source("setup-load-all.R")

# Barras agrupadas divididas por un cruce: "Sólo en grupos chicos" se decide por la base de cada grupo, no por la del
# total (práctica de Procesamiento, 2026-12-06: "Prefiero no responder", 6 casos, salía sin sus casos).

.etiquetas_barras <- function(p) {
  unlist(lapply(ggplot2::ggplot_build(p)$data, function(d) if ("label" %in% names(d)) as.character(d$label)))
}

.df_por_sexo <- data.frame(categoria = c("A", "B", "C"), N = 171,
                           pct_1 = c(.5, .3, .2), n_1 = c(50, 30, 20), pct_2 = c(.4, .4, .2), n_2 = c(26, 26, 13),
                           pct_3 = c(2, 3, 1) / 6, n_3 = c(2, 3, 1))

.barras_por_sexo <- function(...) {
  suppressWarnings(graficar_barras_agrupadas(.df_por_sexo, var_categoria = "categoria", var_n = "N",
    cols_porcentaje = c("pct_1", "pct_2", "pct_3"),
    etiquetas_series = c(pct_1 = "Hombre", pct_2 = "Mujer", pct_3 = "Prefiero no responder"),
    cols_n = c(pct_1 = "n_1", pct_2 = "n_2", pct_3 = "n_3"), decimales = 0, ...))
}

test_that("la base de cada serie sale de sus casos (opción única) o de casos / proporción (opción múltiple)", {
  d <- data.frame(.col_pct = rep(c("a", "b"), each = 2), .valor_raw_plot = c(.5, .5, .6, .3), .n_label_val = c(3, 3, 12, 6))
  expect_equal(.casos_junto_base_por_serie(d), c(a = 6, b = 20))
  # Con la proporción redondeada, la base sigue siendo la contada: 384 y no 383.
  n <- c(275, 243, 149, 127, 107, 72, 40, 21, 12, 5)
  expect_equal(unname(.casos_junto_base_por_serie(data.frame(.col_pct = "a", .valor_raw_plot = round(n / 384, 3), .n_label_val = n))), 384)
})

test_that("un grupo chico lleva sus casos y los grupos grandes no", {
  labs <- .etiquetas_barras(.barras_por_sexo())
  expect_true(all(c("33% (2)", "50% (3)", "17% (1)") %in% labs))
  expect_true(all(c("50%", "40%", "30%") %in% labs))
  expect_false(any(grepl("\\(50\\)|\\(26\\)", labs)))
})

test_that("con 'nunca' en el informe o una decisión del gráfico, manda eso", {
  old <- options(prosecnur.casos_junto = list(cuando = "nunca", umbral = 30)); on.exit(options(old))
  expect_false(any(grepl("\\(", .etiquetas_barras(.barras_por_sexo()))))
  options(prosecnur.casos_junto = list(cuando = "menos", umbral = 30))
  expect_false(any(grepl("\\(", .etiquetas_barras(.barras_por_sexo(mostrar_n_en_etiquetas = FALSE)))))
})

test_that("con ponderador, los casos de cada grupo se cuentan en la base y no salen de la proporción ponderada", {
  d <- data.frame(serv = rep(c("a", "a b", "b", "a b", "b"), length.out = 60), sexo = rep(c("1", "2"), c(38, 22)),
                  peso = rep(c(2.4, 0.3, 1.1, 0.7), length.out = 60), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(type = c("select_multiple s", "select_one sx"), name = c("serv", "sexo"), label = c("Servicios", "Sexo"), list_name = c("s", "sx"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c("s", "s", "sx", "sx"), name = c("a", "b", "1", "2"), label = c("Farmacia", "Laboratorio", "Mujer", "Hombre"), stringsAsFactors = FALSE), orders_list = NULL)
  r <- suppressWarnings(suppressMessages(reporte_ppt_plan(data = d, instrumento = inst, plan = p_plan(p_slide_1_grafico(p_barras_agrupadas("serv", cruces = "sexo"), titulo = "A")),
                                                          solo_lista = TRUE, mensajes_progreso = FALSE)))
  e <- attr(r$rendered[[1]], "pulso_series_espec")
  expect_false(isTRUE(all.equal(unname(e$valores[, 1]), c(23, 23) / 38)))   # las cifras sí van ponderadas
  expect_equal(unname(e$casos), c(38, 22))
})
