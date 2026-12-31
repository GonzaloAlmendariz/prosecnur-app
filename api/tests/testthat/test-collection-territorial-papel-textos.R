# Textos de la hoja de ruteo y de consolidados (Z17): van al equipo de campo, así que
# no unen datos con punto medio, y una zona o una ficha de un envío por cuotas no se
# rotula como UMP. Se prueban sin dibujar.

test_that("la casilla de la unidad lleva su rótulo y su número, sin repetir \"UMP\" ni \"Ficha\"", {
  expect_identical(.mtp_casilla_unidad(list(label = "UMP 12", role = "titular")), list(rotulo = "UMP", valor = "12"))
  expect_identical(.mtp_casilla_unidad(list(label = "150101001001")), list(rotulo = "UMP", valor = "150101001001"))
  expect_identical(.mtp_casilla_unidad(list(label = "R 3", role = "reemplazo")), list(rotulo = "Reemplazo", valor = "R 3"))
  expect_identical(.mtp_casilla_unidad(list(label = "Ficha 20", role = "ficha")), list(rotulo = "Ficha", valor = "20"))
  expect_identical(.mtp_casilla_unidad(list(label = "ATE", role = "zona")), list(rotulo = "Zona", valor = "Ate"))
})

test_that("encuestador, subtítulo de la UMP y pie sin punto medio", {
  expect_identical(.mtp_encuestador_rotulo("P844", "Encuestador Ejemplo Uno"), "Encuestador Ejemplo Uno (P844)")
  expect_identical(.mtp_encuestador_rotulo("P844", ""), "P844")
  # El distrito va en su campo ("Distrito / departamento"); la banda lleva zona, manzana y encuestas.
  expect_identical(.mtp_subtitulo_ump("001", "0002", c(9L, 16L), "UMP 3"), "Zona 001, manzana 0002; encuestas 9 a 16; reemplaza a UMP 3")
  # La zona se escribe como en la app y en la ficha: el código INEI "05500" es la zona 055.
  expect_identical(.mtp_subtitulo_ump("05500", "0480", integer(0), NA), "Zona 055, manzana 0480")
  expect_identical(.mtp_subtitulo_ump("", "", c(1L, 8L), NA_character_), "Encuestas 1 a 8")
  expect_identical(.mtp_subtitulo_ump("", "", integer(0), NA_character_), "")
  expect_identical(.mtp_lugar("SAN JUAN DE LURIGANCHO", "LIMA"), "San Juan de Lurigancho, Lima")
  expect_identical(.mtp_lugar("ATE", NA_character_), "Ate")
  expect_identical(.mtp_lugar(NA_character_, ""), "")
  expect_identical(.mtp_pie_rotulo("Estudio X", "Hoja de ruteo, cara 1 de 2"), "Estudio X: Hoja de ruteo, cara 1 de 2")
  expect_identical(.mtp_pie_rotulo("", "Hoja de conteo por cuotas"), "Hoja de conteo por cuotas")
})

test_that("el código fuente de las hojas en papel no une textos con punto medio", {
  f <- testthat::test_path("..", "..", "R", "collection_territorial_papel.R")
  pd <- utils::getParseData(parse(f, keep.source = TRUE), includeText = TRUE)
  textos <- pd$text[pd$token == "STR_CONST"]
  expect_identical(textos[grepl("·", textos, fixed = TRUE)], character(0))
})

test_that("la columna del criterio del estudio se marca Sí o No, como en la hoja real", {
  expect_identical(.mtp_columna_criterio("Cursa estudios sup."), "Cursa estudios sup. (Sí / No)")
  expect_identical(.mtp_columna_criterio("Cursa estudios (Sí / No)"), "Cursa estudios (Sí / No)")
  expect_identical(.mtp_columna_criterio(""), "")
})
