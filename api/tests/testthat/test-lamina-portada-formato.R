source("setup-load-all.R")

# Fase 2d del formato (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 18): fondo, color y mayúsculas del
# título, acento y lugar de los logos de la portada nativa. Sin clave la portada sale como hoy.

.portada_render <- function(base = list(), variante = "centrada") {
  df <- data.frame(p1 = c("si", "no"), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = "p1", type = "select_one lst", list_name = "lst", label = "P1", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "lst", name = c("si", "no"), label = c("Sí", "No"), stringsAsFactors = FALSE),
               orders_list = NULL)
  presets <- p_presets()
  presets$base <- utils::modifyList(presets$base %||% list(), base)
  plan <- list(p = p_slide_portada(titulo = "Encuesta de satisfacción", subtitulo = "Informe de resultados",
                                   fecha = "Diciembre 2026", meta = list(variante = variante)))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = df, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE, presets = presets,
    template_pptx = testthat::test_path("..", "..", "inst", "plantillas", "plantilla_16_9.pptx"),
    template_id = "generic_16_9", plan = plan
  )))
  xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
}

.forma <- function(x, nombre) xml2::xml_find_first(x, sprintf("//*[*/p:cNvPr[@name='%s']]", nombre))
.colores_de <- function(nodo) toupper(xml2::xml_attr(xml2::xml_find_all(nodo, ".//a:srgbClr"), "val"))

test_that("el formato lee las claves de portada; un valor inválido se ignora", {
  fp <- .graficos_formato_portada(list(base = list(portada_fondo = "0072bc", portada_mayusculas = "si", portada_logos = "pie",
                                                   portada_acento = "azul")))
  expect_identical(fp$fondo, "#0072BC")
  expect_true(fp$mayus)
  expect_identical(fp$logos, "pie")
  expect_null(fp$acento)
  expect_false(.lam_portada_formato_redibuja(.graficos_formato_portada(list(base = list(portada_titulo_color = "#FFFFFF")))))
})

test_that("sin clave la portada sale como hoy: sin fondo propio, piezas del layout visibles, título azul", {
  x <- .portada_render()
  expect_true(is.na(xml2::xml_attr(x, "showMasterSp")))
  expect_true(inherits(xml2::xml_find_first(x, "//p:cSld/p:bg"), "xml_missing"))
  expect_true("081F5C" %in% .colores_de(.forma(x, "portada:titulo")))
  expect_identical(xml2::xml_text(.forma(x, "portada:titulo")), "Encuesta de satisfacción")
})

test_that("con fondo, título, mayúsculas y acento la portada los toma y redibuja filete y logos", {
  x <- .portada_render(list(portada_fondo = "#0072BC", portada_titulo_color = "#FFFFFF", portada_mayusculas = "si",
                            portada_acento = "#FAEB00"))
  expect_identical(.colores_de(xml2::xml_find_first(x, "//p:cSld/p:bg")), "0072BC")
  expect_true("FFFFFF" %in% .colores_de(.forma(x, "portada:titulo")))
  expect_identical(xml2::xml_text(.forma(x, "portada:titulo")), "ENCUESTA DE SATISFACCIÓN")
  expect_true("FAEB00" %in% .colores_de(.forma(x, "portada:rotulo")))
  expect_true("FAEB00" %in% .colores_de(.forma(x, "portada:filete")))
  expect_identical(xml2::xml_attr(x, "showMasterSp"), "0")
  nombres <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
  expect_true(all(c("portada:logo:portada_izquierda", "portada:logo:portada_derecha") %in% nombres))
})

test_that("el filete puede llevar un color propio y el antetítulo conserva el suyo (Gonzalo, 2026-12-21)", {
  x <- .portada_render(list(portada_acento = "#E4A34C", portada_filete = "#9688D3"))
  expect_true("E4A34C" %in% .colores_de(.forma(x, "portada:rotulo")))
  expect_true("9688D3" %in% .colores_de(.forma(x, "portada:filete")))
  expect_false("E4A34C" %in% .colores_de(.forma(x, "portada:filete")))
  # Solo con el filete declarado la portada ya se redibuja y el filete toma su color.
  y <- .portada_render(list(portada_filete = "#9688D3"))
  expect_true("9688D3" %in% .colores_de(.forma(y, "portada:filete")))
  expect_identical(xml2::xml_attr(y, "showMasterSp"), "0")
})

test_that("con portada_logos = pie los logos bajan al pie; en la variante banda quedan sobre la banda", {
  y_logo <- function(x) as.numeric(xml2::xml_attr(xml2::xml_find_first(.forma(x, "portada:logo:portada_izquierda"), ".//a:off"), "y")) / 914400
  x <- .portada_render(list(portada_logos = "pie"))
  expect_gt(y_logo(x), 6)
  b <- .portada_render(list(portada_logos = "pie"), variante = "banda")
  expect_lt(y_logo(b) + 0.7, 7.5 - 1.25)
  expect_gt(y_logo(b), 5)
})

test_that("sobre un fondo oscuro sin color de título, el título y la fecha al pie salen en blanco; sobre uno claro, en azul", {
  x <- .portada_render(list(portada_fondo = "#081F5C"))
  expect_true("FFFFFF" %in% .colores_de(.forma(x, "portada:titulo")))
  expect_true("FFFFFF" %in% .colores_de(.forma(x, "prosecnur:title_slide:date")))
  x <- .portada_render(list(portada_fondo = "#F2F2F2"))
  expect_true("081F5C" %in% .colores_de(.forma(x, "portada:titulo")))
  expect_true("081F5C" %in% .colores_de(.forma(x, "prosecnur:title_slide:date")))
})
