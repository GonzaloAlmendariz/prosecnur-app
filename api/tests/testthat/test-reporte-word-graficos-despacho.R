source("setup-load-all.R")

test_that("el despacho elige el renderer del Word por la espec real del graficador", {
  d <- data.frame(categoria = c("Redes sociales", "Un amigo", "Otro"), N = c(45, 30, 25), pct = c(.45, .30, .25), stringsAsFactors = FALSE)
  p <- suppressWarnings(graficar_barras_agrupadas(data = d, var_categoria = "categoria", var_n = "N", cols_porcentaje = "pct", etiquetas_series = c(pct = "Total")))
  g <- .word_grafico(p)
  expect_identical(attr(g, "renderer"), "categorica")
  expect_gt(attr(g, "alto"), 0)
  sn <- data.frame(categoria = c("Sí", "No"), N = c(30, 10), pct = c(.75, .25), stringsAsFactors = FALSE)
  ps <- suppressWarnings(graficar_barras_agrupadas(data = sn, var_categoria = "categoria", var_n = "N", cols_porcentaje = "pct", etiquetas_series = c(pct = "Total")))
  expect_true(any(grepl("75%", unlist(lapply(suppressWarnings(ggplot2::ggplot_build(.word_grafico(ps)))$data, function(l) l$label)))))
  dd <- data.frame(eje = rep(c("A", "B"), 2), grupo = factor(rep(c("x", "y"), each = 2), levels = c("x", "y")), valor = c(60, 40, 50, 45))
  expect_identical(attr(.word_grafico(suppressWarnings(graficar_dumbbell(dd, mostrar_brecha = TRUE))), "renderer"), "pesas")
})

test_that("sin renderer propio el ggplot va en su marco: sin título, subtítulo ni pie y con fondo vacío", {
  p <- ggplot2::ggplot(data.frame(x = 1:3, y = 1:3), ggplot2::aes(.data$x, .data$y)) + ggplot2::geom_line() +
    ggplot2::labs(title = "T", subtitle = "S", caption = "C")
  g <- .word_grafico(p)
  expect_identical(attr(g, "renderer"), "marco")
  expect_null(g$labels$title); expect_null(g$labels$subtitle); expect_null(g$labels$caption)
  expect_equal(attr(g, "alto"), 2.6)
  attr(p, "pulso_espec") <- list(tipo = "pie", rotulos = "roto")          # una espec rota no tumba el Word: cae al marco
  expect_message(g2 <- .word_grafico(p), "renderer «pie» falló")
  expect_identical(attr(g2, "renderer"), "marco")
})

test_that("la lista ordenada sale en barras en el Word, y con líneas y círculos si se piden", {
  # Gonzalo (2026-10-15): «O6 activar lollipop». El elemento del plan pasa por su render real y luego por el despacho.
  .tab_freq <- function(ref, filtros = list()) {
    data.frame(Opciones = c("Transporte", "Salud", "Trabajo", "No sabe", "Total"), n = c(30, 45, 15, 10, 100), stringsAsFactors = FALSE)
  }
  p <- suppressWarnings(.render_lollipop(p_lollipop("p1"), preset_args = list()))
  expect_identical(attr(p, "pulso_espec")$graficador, "lollipop")
  capas <- vapply(.word_grafico(p)$layers, function(l) class(l$geom)[1], "")
  expect_true("GeomRect" %in% capas); expect_false("GeomPoint" %in% capas)   # en barras desde el 2026-12-29
  p <- suppressWarnings(.render_lollipop(p_lollipop("p1", dibujo = "puntos"), preset_args = list()))
  g <- .word_grafico(p)
  expect_identical(attr(g, "renderer"), "categorica")
  capas <- vapply(g$layers, function(l) class(l$geom)[1], "")
  expect_true(all(c("GeomSegment", "GeomPoint") %in% capas))                 # tallo y punto
  expect_false("GeomRect" %in% capas)                                         # no barras
  expect_true(all(c("45%", "30%", "15%", "10%") %in% unlist(lapply(suppressWarnings(ggplot2::ggplot_build(g))$data, function(l) l$label))))
})

test_that("O6: los puntos comparativos van en barras, en la lámina y en el Word", {
  d <- data.frame(grupo = c("Docentes", "Estudiantes", "Egresados"), porcentaje = c(62, 48, 55), n = c(40, 120, 60), stringsAsFactors = FALSE)
  p <- suppressWarnings(graficar_puntos_comparativos(d))
  e <- attr(p, "pulso_espec")
  expect_true(e$lista); expect_null(e$forma)
  expect_null(e[["graficador"]])
  capas <- vapply(.word_grafico(p)$layers, function(l) class(l$geom)[1], "")
  expect_true("GeomRect" %in% capas)
  expect_false("GeomPoint" %in% capas)
})
