# Práctica de Procesamiento (2026-12-06): una barra agrupada con "Dividir por: Sexo" salía "Sin datos" en cualquier
# lámina. Con ggplot2 4 la leyenda de abajo vive en "guide-box-bottom" y `cowplot::get_legend()` 1.1.3 devuelve la
# primera caja, la de la derecha, que está vacía (`zeroGrob`); medir su ancho abortaba con "Not a unit object".
# Sin cruce no hay leyenda y por eso dibujaba bien.

test_that("la leyenda de abajo se extrae entera, no la caja vacía de la derecha", {
  d <- data.frame(x = c("a", "b", "c"), y = 1:3, f = c("Mujer", "Hombre", "Prefiero no responder"))
  p <- ggplot2::ggplot(d, ggplot2::aes(.data$x, .data$y, fill = .data$f)) + ggplot2::geom_col() +
    ggplot2::theme(legend.position = "bottom", legend.direction = "horizontal")
  leg <- .pulso_leyenda_grob(p)
  expect_s3_class(leg, "gtable")
  expect_true(grid::convertWidth(sum(leg$widths), "in", valueOnly = TRUE) > 0)
  # A la derecha también sirve.
  expect_s3_class(.pulso_leyenda_grob(p + ggplot2::theme(legend.position = "right")), "gtable")
  # Sin leyenda devuelve NULL: quien llama no dibuja nada.
  expect_null(.pulso_leyenda_grob(p + ggplot2::theme(legend.position = "none")))
})

test_that("la agrupada con un cruce de tres grupos se dibuja con su leyenda", {
  d <- data.frame(categoria = c("Insatisfecho", "Neutral", "Satisfecho"), N = 172, N_casos = 172,
                  pct_1 = c(.2, .3, .5), n_1 = c(18, 27, 45), pct_2 = c(.1, .4, .5), n_2 = c(8, 32, 40),
                  pct_3 = c(.25, .25, .5), n_3 = c(1, 1, 2), stringsAsFactors = FALSE)
  g <- graficar_barras_agrupadas(
    data = d, var_categoria = "categoria", var_n = "N", var_n_casos = "N_casos",
    cols_porcentaje = c("pct_1", "pct_2", "pct_3"),
    etiquetas_series = c(pct_1 = "Mujer", pct_2 = "Hombre", pct_3 = "Prefiero no responder"),
    cols_n = c(pct_1 = "n_1", pct_2 = "n_2", pct_3 = "n_3"),
    titulo = "Satisfacción general", usar_canvas = TRUE, orientacion = "horizontal",
    font_family = "Arial", ancho = 6, alto = 4.5, exportar = "rplot")
  expect_s3_class(g, "ggplot")
  # La leyenda entra al lienzo como un grob con sus tres claves.
  grobs <- Filter(Negate(is.null), lapply(g$layers, function(l) if (inherits(l$geom, "GeomDrawGrob")) l$geom_params$grob))
  es_leyenda <- vapply(grobs, function(x) inherits(x, "gtable") && any(grepl("^guides$|^key", x$layout$name)) ||
                         any(vapply(x$grobs %||% list(), function(y) inherits(y, "gtable") && any(grepl("^key", y$layout$name)), TRUE)), TRUE)
  expect_true(any(es_leyenda))
})
