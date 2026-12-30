# El título de las propiedades de un PPT es el de su portada, no el de la
# plantilla. Las plantillas traían el de un estudio anterior y todos los
# informes lo heredaban. Los nombres de este archivo son inventados.

source("setup-load-all.R")

.pp_titulo <- function(path) {
  xml2::xml_text(xml2::xml_find_first(
    xml2::read_xml(unz(path, "docProps/core.xml")), "//*[local-name()='title']"))
}

.pp_informe <- function(plan, plantilla = NULL) {
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = data.frame(x = 1),
    instrumento = list(survey = data.frame(type = "text", name = "x", label = "x")),
    plan = plan, path_ppt = out, template_pptx = plantilla, mensajes_progreso = FALSE
  )))
  out
}

test_that("las plantillas no llevan el título ni las propiedades de un estudio", {
  dir <- system.file("plantillas", package = "prosecnurapp")
  plantillas <- list.files(dir, "[.]pptx$", full.names = TRUE)
  expect_gt(length(plantillas), 0L)
  for (p in plantillas) {
    expect_identical(.pp_titulo(p), "", info = basename(p))
    if ("docProps/custom.xml" %in% utils::unzip(p, list = TRUE)$Name) {
      propias <- xml2::xml_children(xml2::read_xml(unz(p, "docProps/custom.xml")))
      expect_length(propias, 0L)
    }
  }
})

test_that("el informe lleva el título de su portada", {
  out <- .pp_informe(list(p_slide_portada("Agua & saneamiento\nen zonas rurales"), p_slide_cierre()))
  expect_identical(.pp_titulo(out), "Agua & saneamiento en zonas rurales")
})

test_that("el título de la plantilla no pasa al informe", {
  ajena <- tempfile(fileext = ".pptx")
  base <- officer::read_pptx(system.file("plantillas/plantilla_16_9.pptx", package = "prosecnurapp"))
  print(officer::set_doc_properties(base, title = "Estudio anterior"), target = ajena)
  expect_identical(.pp_titulo(ajena), "Estudio anterior")
  expect_identical(.pp_titulo(.pp_informe(list(p_slide_cierre()), ajena)), "")
})
