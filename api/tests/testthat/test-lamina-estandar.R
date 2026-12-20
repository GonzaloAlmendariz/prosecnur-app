source("setup-load-all.R")

# Reglas de la identidad (checklist-recetario-desfase-2026-10-26.md, P5): la lámina dibuja estandar_pulso.json tal cual.

.le_pptx <- function(parte) {
  tpl <- system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")
  skip_if_not(file.exists(tpl), "plantilla estándar ausente")
  doc <- officer::read_pptx(tpl); n0 <- length(doc)
  doc <- .lam_laminas_estandar(doc, list(parte = parte), folio = 1L, layout = "Title and Content")$doc
  out <- tempfile(fileext = ".pptx"); print(doc, target = out)
  s <- officer::pptx_summary(officer::read_pptx(out))
  s[s$slide_id > n0, ]   # la paleta de la lámina se reparte en varias láminas
}

test_that("cada color de las paletas de las respuestas sale con su código, leído del JSON", {
  s <- .le_pptx("respuestas")
  pal <- .std_valor("ppt", "paletas")
  esperados <- toupper(unique(c(unlist(pal$likert$colores), unlist(pal$likert_neutro$colores), unlist(pal$dicotomica$colores),
                                unlist(pal$categorica$colores))))
  expect_true(all(esperados %in% s$text))
  expect_true(pal$dicotomica$uso %in% s$text)                     # la regla de uso viaja con la paleta
  expect_false("#CA5651" %in% s$text)                              # el coral no es un color de respuesta
})

test_that("la parte de colores lista todos los colores con nombre y la tipográfica todos los roles", {
  cols <- .std_valor("ppt", "colores")
  expect_true(all(toupper(unlist(cols)) %in% .le_pptx("colores")$text))
  tip <- .std_valor("ppt", "tipografia")
  t <- .le_pptx("tipografia")$text
  expect_true(all(sprintf("%s pt", c(tip$titulo, tip$cifra_destacada, tip$base)) %in% t))
})

test_that("el constructor normaliza la parte y el título por defecto es el de la parte", {
  s <- p_slide_estandar(parte = "nada")
  expect_identical(s$slots$parte, "respuestas")
  expect_identical(s$title, "Los colores de las respuestas")
  expect_identical(p_slide_estandar(parte = "tipografia")$title, "La escala tipográfica")
})

test_that("la paleta de la lámina no pasa del fin de la zona de datos: se reparte en varias láminas", {
  y0 <- .std_geom("zona_datos_y0") - 0.05
  tandas <- .estandar_colores_tandas(names(.std_valor("ppt", "colores")), y0)
  expect_identical(unlist(tandas), names(.std_valor("ppt", "colores")))
  filas <- max(lengths(tandas)) %/% 4L + (max(lengths(tandas)) %% 4L > 0)
  expect_lte(y0 + (filas - 1) * 0.78 + 0.48, .std_geom("zona_datos_y1") + 1e-9)
  # Con la paleta de hoy (más de 24 colores) hay más de una lámina; antes la grilla seguía bajo el pie.
  if (length(.std_valor("ppt", "colores")) > 24L) expect_gt(length(tandas), 1L)
})
