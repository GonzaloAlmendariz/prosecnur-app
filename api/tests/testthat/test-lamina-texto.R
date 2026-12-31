# Lámina de texto (`p_slide_texto`): título, barra y folio como en las demás, "%" junto a su cifra y cuerpo que no pisa el
# título (conclusiones de dos informes, 2026-12-28). lamina_texto.R.

.lt_lamina <- function(..., presets = NULL) {
  df <- data.frame(p = rep(c("a", "b"), 10))
  inst <- list(survey = data.frame(name = "p", type = "select_one l", list_name = "l", label = "P"),
               choices = data.frame(list_name = "l", name = c("a", "b"), label = c("Sí", "No")), orders_list = NULL)
  out <- tempfile(fileext = ".pptx"); a <- list(data = df, instrumento = inst, plan = list(p_slide_texto(...)), path_ppt = out, mensajes_progreso = FALSE)
  if (!is.null(presets)) a$presets <- presets
  suppressMessages(suppressWarnings(do.call(reporte_ppt_plan, a)))
  xml2::read_xml(.pptx_leer_parte(out, "ppt/slides/slide1.xml"))
}
.lt_forma <- function(x, nombre) xml2::xml_find_first(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre))
.lt_y <- function(sp) as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "./p:spPr/a:xfrm/a:off"), "y")) / 914400
.lt_cuerpo <- function(x) xml2::xml_find_first(x, "//p:sp[.//a:t[contains(., 'conocen') or contains(., 'valoran')]]")

test_that("lleva el título, la barra y el folio de las demás láminas", {
  x <- .lt_lamina("Conclusiones", bullets = c("Los estudiantes valoran la información.", "El 38 % no la conoce."))
  expect_identical(xml2::xml_text(.lt_forma(x, "Titulo lamina")), "Conclusiones")
  expect_false(inherits(.lt_forma(x, "titulo:barra"), "xml_missing"))
  expect_identical(xml2::xml_text(.lt_forma(x, "Folio lamina")), "1")
  expect_equal(.lt_y(.lt_forma(x, "Titulo lamina")), .std_geom("titulo_y") + 0.06, tolerance = 0.01)
})

test_that("el signo de porcentaje va con espacio duro en el cuerpo y en todo texto de la lámina", {
  x <- .lt_lamina("Conclusiones", bullets = c("El 38 % de los que conocen la misión", "Llega al 76 %"))
  t <- xml2::xml_text(xml2::xml_find_all(x, "//a:t"))
  expect_true(any(grepl("38\u00a0%", t, fixed = TRUE))); expect_false(any(grepl("[0-9] %", t)))
  lz <- .lam_lienzo(); .lam_txt(lz, "Cayó 12 % en un año", 1, 1, 3, 0.3)
  expect_true(any(grepl("12\u00a0%", unlist(lz$formas), fixed = TRUE)))
})

test_that("un título de tres líneas baja el cuerpo; con una o dos no se mueve", {
  corto <- .lt_lamina("Conclusiones", bullets = "Seis de cada diez conocen la misión.")
  largo <- "Lo que dicen los estudiantes sobre la forma en que las autoridades de la Facultad informan sus decisiones y atienden sus sugerencias"
  dos <- .lt_lamina(substr(largo, 1, 90), bullets = "Seis de cada diez conocen la misión.")
  tres <- .lt_lamina(largo, bullets = "Seis de cada diez conocen la misión.")
  expect_identical(.lam_titulo_lineas(largo), 3L)
  expect_equal(.lt_y(.lt_cuerpo(dos)), .lt_y(.lt_cuerpo(corto)), tolerance = 0.001)
  expect_gt(.lt_y(.lt_cuerpo(tres)), .lam_titulo_fin(largo) + 0.1)
})

test_that("respeta el color y el tamaño de título del informe", {
  x <- .lt_lamina("Objetivo", texto = "Medir cuánto conocen la misión.", presets = list(base = list(color_titulo_slide = "#123456")))
  expect_identical(xml2::xml_attr(xml2::xml_find_first(.lt_forma(x, "Titulo lamina"), ".//a:rPr//a:srgbClr"), "val"), "123456")
  doc <- officer::add_slide(officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")), "Graficos2", "Office Theme")
  doc <- .lam_texto_marco(doc, "Objetivo", pt = 30); x <- doc$slide$get_slide(doc$cursor)$get()
  expect_identical(xml2::xml_attr(xml2::xml_find_first(.lt_forma(x, "Titulo lamina"), ".//a:rPr"), "sz"), "3000")
  expect_null(getOption("prosecnur.lam_titulo_pt"))   # no queda puesto para las láminas siguientes
})
