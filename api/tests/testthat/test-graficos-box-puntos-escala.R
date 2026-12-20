# D6 de la revisión metodológica (2026-12-19): Top Two Box solo en escalas de cuatro opciones o más; en una de tres,
# Top Box. Los puntos se cuentan sin SIN INF.

.bpe_df <- function(p, cols) {
  d <- data.frame(item = "A", N = sum(p))
  for (k in seq_along(cols)) d[[cols[k]]] <- p[k] / sum(p)
  d
}

test_that("la regla de puntos: tres opciones con dos declaradas no dibujan; una sola se rotula Top Box", {
  tres <- .box_regla_puntos("top2box", c("t2", "t3"), 3L, "Top Two Box")
  expect_false(tres$dibujar)
  expect_match(tres$aviso, "tres opciones", fixed = TRUE)
  expect_identical(.box_regla_puntos("top2box", "t3", 3L, "Top Two Box")$rotulo, "Top Box")
  expect_identical(.box_regla_puntos("bottom2box", "t1", 4L, "Bottom Two Box")$rotulo, "Bottom Box")
  cuatro <- .box_regla_puntos("top2box", c("t3", "t4"), 4L, "Top Two Box")
  expect_true(cuatro$dibujar); expect_null(cuatro$aviso); expect_identical(cuatro$rotulo, "Top Two Box")
  # Sí/No: declarar "Sí" sigue siendo la columna de siempre.
  expect_identical(.box_regla_puntos("top2box", "t2", 2L, "Top Two Box")$rotulo, "Top Two Box")
})

test_that("en la lámina, una escala de tres más SIN INF omite el Top Two Box y avisa", {
  cols <- c("t1", "t2", "t3", "t4")
  et <- c(t1 = "En desacuerdo", t2 = "Ni de acuerdo ni en desacuerdo", t3 = "De acuerdo", t4 = "SIN INF")
  d <- .bpe_df(c(20, 30, 45, 5), cols)
  avisos <- character()
  local_mocked_bindings(.pulso_aviso = function(x, ...) avisos <<- c(avisos, x))
  s <- preparar_escala(d, "item", "N", cols, et, barra_extra_preset = "top2box",
                       top2box_labels = c("Ni de acuerdo ni en desacuerdo", "De acuerdo"))
  expect_null(s$box$unidades)
  expect_identical(s$box$motivo, "escala_de_tres")
  expect_true(any(grepl("tres opciones", avisos, fixed = TRUE)))

  top <- preparar_escala(d, "item", "N", cols, et, barra_extra_preset = "top2box", top2box_labels = "De acuerdo")
  expect_identical(top$box$rotulo, "Top Box")
  expect_equal(unname(top$box$unidades), 45)
})

test_that("una escala de cuatro más SIN INF conserva el Top Two Box", {
  cols <- c("t1", "t2", "t3", "t4", "t5")
  et <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo", t5 = "SIN INF")
  s <- preparar_escala(.bpe_df(c(10, 20, 40, 25, 5), cols), "item", "N", cols, et, barra_extra_preset = "top2box",
                       top2box_labels = c("De acuerdo", "Totalmente de acuerdo"))
  expect_identical(s$box$rotulo, "Top Two Box")
  expect_equal(unname(s$box$unidades), 65)
})
