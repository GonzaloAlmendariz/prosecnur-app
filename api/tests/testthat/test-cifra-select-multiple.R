# Regresión G2 (CCSS Perfil 2026-II): `p_cifra` no aceptaba una select_multiple (`A12_recod`).
#
# La madre de una SM no existe en la data: sólo sus dummies `A12_recod.<código>`. La cifra se calcula sobre la dummy de
# la categoría y la base son los casos que marcaron alguna opción, como en sus barras y en la tabla de frecuencias.

data_sm <- data.frame(
  A12_recod.1 = c(1, 0, 1, NA, 0),
  A12_recod.3 = c(1, 1, 0, NA, 0),
  check.names = FALSE
)
inst_sm <- list(
  survey = data.frame(type = "select_multiple lst_a12", name = "A12_recod", stringsAsFactors = FALSE),
  orders_list = list(A12_recod = list(names = c("1", "3"), labels = c("Biblioteca", "Laboratorio")))
)

test_that("el porcentaje de una categoría de una SM sale sobre quienes respondieron", {
  out <- prosecnurapp:::.cifra_desde_datos(data_sm, "A12_recod", "porcentaje", categoria = "3", rotulo = "Laboratorio")
  # 3 casos marcaron alguna opción (el cuarto tiene todo NA y el quinto, todo en 0); 2 marcaron la opción 3.
  expect_equal(out$valor, "67%")
  expect_equal(out$base, 3L)
  expect_equal(out$detalle, "2 de 3")
})

test_that("la categoría de una SM también se casa por su etiqueta", {
  out <- prosecnurapp:::.cifra_desde_datos(data_sm, "A12_recod", "porcentaje", categoria = "Biblioteca",
                                           instrumento = inst_sm, rotulo = "Biblioteca")
  expect_equal(out$valor, "67%")
})

test_that("una SM da su n de respuestas y rechaza la media con un mensaje claro", {
  expect_equal(prosecnurapp:::.cifra_desde_datos(data_sm, "A12_recod", "n", rotulo = "x")$valor, "3")
  expect_error(prosecnurapp:::.cifra_desde_datos(data_sm, "A12_recod", "media", rotulo = "x"), "opción múltiple")
  expect_error(prosecnurapp:::.cifra_desde_datos(data_sm, "A12_recod", "porcentaje", categoria = "9", rotulo = "x"),
               "no es una opción")
})

test_that("la cifra y la tabla de frecuencias de la misma SM dan el mismo porcentaje y la misma base", {
  tab <- freq_table_spss(data_sm, "A12_recod", survey = inst_sm$survey, orders_list = inst_sm$orders_list)
  out <- prosecnurapp:::.cifra_desde_datos(data_sm, "A12_recod", "porcentaje", categoria = "3", rotulo = "x", decimales = 1)
  expect_equal(out$valor, sprintf("%.1f%%", 100 * tab$pct[tab$Opciones == "Laboratorio"]))
  expect_equal(out$base, tab$n[tab$Opciones == "Total"])
})
