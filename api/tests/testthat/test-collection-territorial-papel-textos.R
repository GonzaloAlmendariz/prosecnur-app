# Textos de la hoja de ruteo y de consolidados (Z17): van al equipo de campo, así que
# no unen datos con punto medio, y una zona o una ficha de un envío por cuotas no se
# rotula como UMP. Se prueban sin dibujar.

test_that("el título nombra la UMP, la zona o la ficha sin punto medio", {
  expect_identical(.mtp_titulo("Hoja de ruteo", "150101001001"), "Hoja de ruteo de la UMP 150101001001")
  expect_identical(.mtp_titulo("Hoja de ruteo", "UMP 12"), "Hoja de ruteo de la UMP 12")
  expect_identical(.mtp_titulo("Hoja de consolidados", "Ficha 20", role = "ficha"), "Hoja de consolidados de Ficha 20")
  expect_identical(.mtp_titulo("Hoja de ruteo", "ATE", role = "zona"), "Hoja de ruteo de Ate")
})

test_that("encuestador, subtítulo de la UMP y pie sin punto medio", {
  expect_identical(.mtp_encuestador_rotulo("P844", "Encuestador Ejemplo Uno"), "Encuestador Ejemplo Uno (P844)")
  expect_identical(.mtp_encuestador_rotulo("P844", ""), "P844")
  expect_identical(.mtp_subtitulo_ump("ATE", "001", "0002", c(9L, 16L), "UMP 3"),
                   "Ate, zona 001, manzana 0002; encuestas 9 a 16; reemplaza a UMP 3")
  expect_identical(.mtp_subtitulo_ump("ATE", "", "", integer(0), NA_character_), "Ate")
  expect_identical(.mtp_pie_rotulo("Estudio X", "Hoja de ruteo, cara 1 de 2"), "Estudio X: Hoja de ruteo, cara 1 de 2")
  expect_identical(.mtp_pie_rotulo("", "Hoja de conteo por cuotas"), "Hoja de conteo por cuotas")
})

test_that("el código fuente de las hojas en papel no une textos con punto medio", {
  f <- testthat::test_path("..", "..", "R", "collection_territorial_papel.R")
  pd <- utils::getParseData(parse(f, keep.source = TRUE), includeText = TRUE)
  textos <- pd$text[pd$token == "STR_CONST"]
  expect_identical(textos[grepl("·", textos, fixed = TRUE)], character(0))
})

test_that("el rótulo de las casillas no toca la casilla en la hoja horizontal", {
  lado <- 0.011
  for (orient in c("portrait", "landscape")) {
    geo <- pulso_pdf_geo(orient)
    tope_casilla <- 0.858 + 0.006 + lado * geo$page_w / geo$page_h / 2
    expect_gte(.mtp_casillas_y_rotulo(0.858, lado, geo) - tope_casilla, 0.008)
  }
  # En vertical queda donde estaba (0.018 sobre la línea).
  expect_lt(abs(.mtp_casillas_y_rotulo(0.876, lado, pulso_pdf_geo("portrait")) - 0.876 - 0.018), 0.001)
})
