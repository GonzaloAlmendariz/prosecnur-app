# Medidas que Gonzalo corrigió en la galería el 2026-12-23: el Top Two Box mide lo mismo que las demás cifras (C1), el
# ranking con puntos empieza junto a sus nombres (G3) y la miniatura escala todo lo que lleva.

test_that("el Top Two Box de una sola barra mide lo mismo que las demás cifras", {
  o <- .lam_laminas_escala(.nor_doc(), .nor_espec(1, chica = FALSE), "Una afirmación")
  f <- .nor_laminas(o)[[1]]; f <- f[f$tipo == "texto", ]
  expect_identical(unique(f$pt[f$nombre == "box:cifra"]), as.numeric(.std_pt("cifra")))
  expect_identical(unique(f$pt[f$nombre == "cifra"]), as.numeric(.std_pt("cifra")))
})

test_that("en la columna con llave el Top Two Box mide lo mismo que las cifras de la columna", {
  e <- .nor_espec(1, chica = FALSE)
  lz <- .lam_columna_llave(.lam_lienzo(), e, 1, 7, 1.6, 6.2)
  tam <- function(n) { x <- grep(sprintf('name="%s"', n), lz$formas, value = TRUE); unique(sub('^.*? sz="(\\d+)".*$', "\\1", x)) }
  expect_length(tam("columna:llave:cifra"), 1L)
  expect_identical(tam("columna:llave:cifra"), tam("columna:cifra"))
})

test_that("la columna del ranking con puntos mide su nombre más largo, hasta 6.3 in", {
  cortos <- c("Quinto ciclo", "Sexto ciclo", "Séptimo ciclo")
  expect_lt(.lam_lollipop_columna(cortos, 12), 1.6)
  expect_gte(.lam_lollipop_columna(cortos, 12), max(.lam_ancho_tinta(cortos, 12)) + 0.2)
  expect_equal(.lam_lollipop_columna(strrep("Tiene convenios con instituciones ", 5), 12), 6.3)
  expect_equal(.lam_lollipop_pt(cortos), 12)
})

test_that("al reducir una miniatura, una tabla reduce también sus columnas, filas y márgenes", {
  xml <- '<a:tbl><a:tblGrid><a:gridCol w="1000000"/></a:tblGrid><a:tr h="400000"><a:tc><a:tcPr marL="90000" marR="90000" marT="40000" marB="40000"/></a:tc></a:tr></a:tbl>'
  y <- .lam_miniatura_transformar(xml, 0, 0, 0, 0, 0.5)
  for (t in c('gridCol w="500000"', 'tr h="200000"', 'marL="45000"', 'marB="20000"')) expect_true(grepl(t, y, fixed = TRUE), info = t)
})

test_that("un cuadro más angosto que su palabra más larga dice cuánto le falta", {
  sp <- function(w, t) sprintf('<p:sp><p:nvSpPr><p:cNvPr id="1" name="premisa"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="%d" cy="300000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" rIns="0"/><a:p><a:r><a:rPr sz="1400" b="1"/><a:t>%s</a:t></a:r></a:p></p:txBody></p:sp>', as.integer(w * 914400), t)
  expect_equal(.lam_miniatura_falta_palabra(sp(3, "Los procesos administrativos")), 0)
  falta <- .lam_miniatura_falta_palabra(sp(0.8, "Los procesos administrativos"))
  expect_equal(falta, .lam_ancho_tinta("administrativos", 14, TRUE) - 0.8, tolerance = 0.05)
})
