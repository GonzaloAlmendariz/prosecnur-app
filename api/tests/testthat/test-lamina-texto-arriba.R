source("setup-load-all.R")

# "Gráfico y texto a la derecha" con un gráfico que no cabe en ese ancho lo achicaba hasta 7 u 8 pt (Gonzalo, 2026-12-23):
# el texto pasa arriba y el gráfico toma todo el ancho. lamina_texto_arriba.R.

.ta_texto <- "Los docentes expresan un acuerdo mayor que los estudiantes y los egresados."
.ta_radar <- function() p_radar(modo = "publicos", tabla = "si", corte = "3,4",
  vars = stats::setNames(lapply(1:6, function(i) paste0(c("docentes", "estudiantes", "egresados"), "$g", i)), .tp_txt))
.ta_lamina <- function(g, ...) .tp_mazo(list(p_slide_grafico_texto_derecha(titulo = "Gestión de la Unidad", texto = .ta_texto, grafico = g, ...)))

test_that("un radar con su tabla no se achica junto al texto: el texto va arriba, a todo el ancho", {
  skip_if_not_installed("officer")
  m <- .ta_lamina(.ta_radar()); expect_length(m, 1L)
  f <- m[[1]]$formas; texto <- f[grepl("Los docentes expresan", .ld_texto(f$texto), fixed = TRUE), ]; tabla <- f[f$tipo == "tabla", ]
  expect_equal(nrow(texto), 1L); expect_equal(nrow(tabla), 1L)
  expect_gt(texto$w, 9)
  letra <- as.numeric(xml2::xml_attr(xml2::xml_find_all(m[[1]]$xml, "//p:graphicFrame//a:r/a:rPr"), "sz")) / 100
  expect_gte(min(letra), 10)
  expect_lt(texto$y + texto$h, tabla$y)
})

test_that("un gráfico que se lee junto a su texto se queda al lado", {
  skip_if_not_installed("officer")
  m <- .ta_lamina(p_barras_agrupadas("docentes$sn")); f <- m[[1]]$formas
  texto <- f[grepl("Los docentes expresan", .ld_texto(f$texto), fixed = TRUE), ]
  expect_lt(texto$w[1], 6)
})
