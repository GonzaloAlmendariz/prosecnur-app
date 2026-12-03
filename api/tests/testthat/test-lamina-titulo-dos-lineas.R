source("setup-load-all.R")

# Ítem 16 de la ronda 2 de CCSS (checklist-ppt-defaults-ronda2-ccss-2026-11-30.md; decisión de Gonzalo, 2026-12-03): la
# revisora subió los títulos de dos líneas entre 3 y 14 pt. El estándar los sube `titulo_sube_dos_lineas` (0.139 in).
.tdl_titulo_y <- function(titulo, ante = NULL) {
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  doc <- officer::add_slide(doc, layout = "Graficos2", master = "Office Theme")
  doc <- .lam_titulo(doc, titulo, ante = ante, avisar = FALSE)
  x <- xml2::read_xml(as.character(doc$slide$get_slide(length(doc))$get()))
  sp <- xml2::xml_find_first(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='Titulo lamina']]")
  as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:off"), "y")) / 914400
}

test_that("un título de dos líneas sube 10 pt; uno de una línea o con antetítulo queda donde estaba", {
  skip_if_not_installed("officer")
  corto <- "Satisfacción con la atención"
  largo <- "Satisfacción con la atención recibida durante la visita al Espacio de Protección y con el personal"
  expect_identical(.lam_lineas_tinta(largo, 10.4, .std_pt("titulo"), TRUE), 2L)
  y1 <- .tdl_titulo_y(corto); y2 <- .tdl_titulo_y(largo)
  expect_equal(y1, .std_valor("ppt", "geometria", "titulo_y") + 0.06, tolerance = 1e-3)
  expect_equal(y1 - y2, 0.139, tolerance = 1e-3)
  expect_equal(.tdl_titulo_y(largo, ante = "Capítulo 1"), y1, tolerance = 1e-3)
})
