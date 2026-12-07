source("setup-load-all.R")

# Fase 2c del formato (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 18): el estilo y el color del
# separador los deciden `presets$base$seccion_estilo` y `seccion_color`. Sin clave el mazo sale como hoy.

.seccion_render <- function(base = list(), variante_propia = NULL) {
  df <- data.frame(p1 = c(rep("si", 30), rep("no", 10)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = "p1", type = "select_one lst", list_name = "lst",
                                   label = "¿Da su consentimiento?", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "lst", name = c("si", "no"), label = c("Sí", "No"), stringsAsFactors = FALSE),
               orders_list = NULL)
  presets <- p_presets()
  presets$base <- utils::modifyList(presets$base %||% list(), base)
  plan <- list(
    c = p_slide_seccion("Satisfacción", meta = if (is.null(variante_propia)) list() else list(variante = variante_propia)),
    s = p_slide_seccion("Servicios", meta = list(nivel = "subcapitulo"))
  )
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = df, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE, presets = presets,
    template_pptx = testthat::test_path("..", "..", "inst", "plantillas", "plantilla_16_9.pptx"),
    template_id = "generic_16_9", plan = plan
  )))
  lapply(1:2, function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}

.nombres <- function(x) xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
.colores <- function(x) toupper(xml2::xml_attr(xml2::xml_find_all(x, "//a:srgbClr"), "val"))

test_that("el formato lee seccion_estilo y seccion_color; un valor desconocido no cambia nada", {
  expect_identical(.graficos_formato_seccion(list(base = list(seccion_estilo = "Banda")))$estilo, "banda")
  expect_identical(.graficos_formato_seccion(list(base = list(args = list(seccion_estilo = "ilustración"))))$estilo, "ilustracion")
  expect_null(.graficos_formato_seccion(list(base = list(seccion_estilo = "otra")))$estilo)
  expect_identical(.graficos_formato_seccion(list(base = list(seccion_color = "0072bc")))$color, "#0072BC")
  sec <- list(list(nivel = "capitulo", numero = "1", variante = "rotulo"))
  expect_identical(.lam_seccion_formato(sec, list(list()), list()), sec)
})

test_that("sin clave el separador sale como hoy: capítulo con rótulo y subcapítulo sobrio", {
  x <- .seccion_render()
  expect_true("seccion:rotulo" %in% .nombres(x[[1]]))
  expect_false("seccion:banda" %in% .nombres(x[[2]]))
  expect_true("CA5651" %in% .colores(x[[1]]))
})

test_that("con seccion_estilo = banda los dos niveles van en banda clara y con seccion_color cambia el acento", {
  x <- .seccion_render(list(seccion_estilo = "banda", seccion_color = "#0072BC"))
  expect_true("seccion:banda" %in% .nombres(x[[1]]))
  expect_true("seccion:banda" %in% .nombres(x[[2]]))
  expect_true("0072BC" %in% .colores(x[[1]]))
  expect_false("CA5651" %in% .colores(x[[1]]))
})

test_that("con seccion_estilo = barra el subcapítulo lleva la barra lateral y el capítulo el número con filete", {
  x <- .seccion_render(list(seccion_estilo = "barra"))
  expect_true(all(c("seccion:numero", "seccion:filete") %in% .nombres(x[[1]])))
  expect_true("seccion:barra" %in% .nombres(x[[2]]))
})

test_that("una sección con variante propia en el plan la conserva", {
  x <- .seccion_render(list(seccion_estilo = "banda"), variante_propia = "fondo")
  expect_true("seccion:numero_fondo" %in% .nombres(x[[1]]))
})

test_that("la regla de la banda para el capítulo no cambia la del subcapítulo que ya usaba la banda", {
  titulo <- "Percepción de la calidad del servicio educativo"   # unas 9.3 in a 30 pt
  sub <- list(nivel = "subcapitulo", numero = "1.1", variante = "banda")
  cap <- list(nivel = "capitulo", numero = "1", variante = "banda")
  expect_true(.lam_seccion_cabe(titulo, sub))
  expect_false(.lam_seccion_cabe(titulo, cap))
})
