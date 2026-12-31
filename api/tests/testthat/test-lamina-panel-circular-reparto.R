# Tres y cuatro gráficos con una torta o una dona en la fila baja: las filas reparten el alto para que la figura lleve sus
# porcentajes, y la leyenda sólo la categoría (Gonzalo, 2026-12-23). La categoría sin casos conserva su 0 % en la leyenda.

test_that("mover el límite entre las filas conserva los bordes de la lámina y no toca el panel que ocupa las dos", {
  geo <- list(paneles = list(list(x = 0.5, y = 1.5, w = 5, h = 5), list(x = 6, y = 1.5, w = 6, h = 2.4), list(x = 6, y = 4.1, w = 6, h = 2.4)),
              filetes = list(list(tipo = "v", x = 5.8, y0 = 1.5, y1 = 6.5), list(tipo = "h", x0 = 6, x1 = 12, y = 4)))
  filas <- .lam_mixta_filas(geo)
  expect_identical(filas$arriba, 2L); expect_identical(filas$abajo, 3L)
  g <- .lam_mixta_filas_mover(geo, filas, -0.5)
  expect_identical(g$paneles[[1]], geo$paneles[[1]])
  expect_equal(g$paneles[[2]]$h, 1.9)
  expect_equal(g$paneles[[3]]$y, 3.6); expect_equal(g$paneles[[3]]$y + g$paneles[[3]]$h, 6.5)
  expect_equal(g$filetes[[2]]$y, 3.5); expect_equal(g$filetes[[1]]$y1, 6.5)
})

test_that("dos paneles, o una geometría de receta, no se reparten", {
  p <- list(x = 0.5, y = 1.5, w = 5, h = 5)
  expect_null(.lam_mixta_filas(list(paneles = list(p, p))))
  r <- p; r$receta <- list(lateral = TRUE)
  expect_null(.lam_mixta_filas(list(paneles = list(p, p, r))))
})

test_that("el reparto agranda la figura chica sin adelgazar barras ni quitarle las cifras a otra", {
  geo <- list(paneles = list(list(x = 0.5, y = 1.7, w = 12, h = 3.2), list(x = 0.5, y = 5.1, w = 6, h = 1.4), list(x = 6.8, y = 5.1, w = 6, h = 1.4)), filetes = list())
  medir <- function(minimo) function(g) list(
    list(tipo = "escala", cabe = g$paneles[[1]]$h >= minimo, g = 0.4),
    list(tipo = "categorica", cabe = TRUE, g = 0.3),
    list(tipo = "circular", cabe = TRUE, d = g$paneles[[3]]$h - 0.6, cifras_en_leyenda = g$paneles[[3]]$h < 1.8))
  m <- medir(2.2); r <- .lam_panel_circular_repartir(geo, m(geo), m)
  expect_false(r$geos[[3]]$cifras_en_leyenda)
  expect_gt(r$geos[[3]]$d, m(geo)[[3]]$d + 0.5)
  expect_true(r$geos[[1]]$cabe)
  # Si la escala no cede, la lámina queda como estaba.
  fija <- medir(3.2); r <- .lam_panel_circular_repartir(geo, fija(geo), function(g) { x <- fija(g); x[[1]]$cabe <- identical(g, geo); x })
  expect_identical(r$geo, geo)
  # Sin torta ni dona no hay nada que repartir.
  sin <- function(g) lapply(m(g), function(x) { if (identical(x$tipo, "circular")) x$tipo <- "categorica"; x })
  expect_identical(.lam_panel_circular_repartir(geo, sin(geo), sin)$geo, geo)
})

test_that("en la ruta real, la torta de la fila baja crece y la leyenda sólo lleva las categorías", {
  skip_if_not_installed("officer")
  # Sin el reparto, la torta de la primera lámina medía 1.55 in y las dos figuras de la segunda, 1.40 y 1.06.
  m <- .tp_mazo(list(
    p_slide_3_graficos_1arriba(titulo = "Un gráfico arriba y dos abajo", superior = p_barras_agrupadas("estudiantes$g4"),
                               inferior_izquierda = p_barras_agrupadas("estudiantes$sn"), inferior_derecha = p_pie("estudiantes$sn")),
    p_slide_4_graficos(titulo = "Cuatro gráficos", superior_izquierda = p_barras_agrupadas("estudiantes$g4"), superior_derecha = p_barras_agrupadas("estudiantes$g2"),
                       inferior_izquierda = p_donut("estudiantes$sn"), inferior_derecha = p_pie("estudiantes$g1"))))
  expect_length(m, 2L)
  diametros <- function(l) l$formas$w[l$formas$nombre %in% c("torta:porcion", "dona:porcion")]
  expect_gt(min(diametros(m[[1]])), 2.1)
  expect_gt(min(diametros(m[[2]])), 1.5)
  f <- m[[1]]$formas; txt <- f[f$tipo == "texto", ]
  expect_true(all(c("60%", "40%") %in% trimws(txt$texto[txt$nombre == "torta:cifra"])))
  expect_setequal(trimws(txt$texto[txt$nombre == "circular:rotulo"]), c("Sí", "No"))
})

test_that("la categoría sin casos conserva su 0 % en la leyenda; las demás sólo llevan su nombre", {
  e <- list(rotulos = c("Sí", "No", "No responde"), valores = c(60, 40, 0), cifras = c("60%", "40%", "0%"))
  expect_identical(.lam_circular_rotulos_leyenda(e), c("Sí", "No", "No responde (0%)"))
  e$valores <- c(60, 39.8, 0.2); e$cifras[3] <- "<1%"
  expect_identical(.lam_circular_rotulos_leyenda(e), e$rotulos)
})
