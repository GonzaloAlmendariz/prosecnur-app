# Los ids de layout y de master de cada plantilla PPT cumplen el esquema de PowerPoint.
#
# ST_SlideLayoutId y ST_SlideMasterId exigen un entero entre 2^31 y 2^32 - 1, único en el
# paquete. Con un id de layout fuera de ese rango ("poblacion_3" llevaba 2147483625),
# PowerPoint pedía reparar todo mazo hecho con la plantilla, aunque tuviera una sola
# lámina, y no cambiaba nada a la vista. LibreOffice no se queja: solo esta prueba lo ve.
# Para reparar una plantilla: api/scripts/plantilla_reparar_layout_ids.py.

ids_de_la_plantilla <- function(path) {
  dir <- tempfile("plantilla_")
  on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  utils::unzip(path, exdir = dir)
  leer <- function(f) paste(readLines(f, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
  masters <- list.files(file.path(dir, "ppt", "slideMasters"), pattern = "\\.xml$", full.names = TRUE)
  sacar <- function(xml, patron) {
    m <- regmatches(xml, gregexpr(patron, xml, perl = TRUE))[[1]]
    as.numeric(sub(patron, "\\1", m, perl = TRUE))
  }
  list(
    layouts = unlist(lapply(masters, function(f) sacar(leer(f), '<p:sldLayoutId id="(\\d+)"'))),
    masters = sacar(leer(file.path(dir, "ppt", "presentation.xml")), '<p:sldMasterId id="(\\d+)"')
  )
}

test_that("cada plantilla PPT lleva ids de layout y de master en rango y sin repetir", {
  plantillas <- list.files(testthat::test_path("..", "..", "inst", "plantillas"), pattern = "\\.pptx$", full.names = TRUE)
  expect_gt(length(plantillas), 0L)
  for (p in plantillas) {
    ids <- ids_de_la_plantilla(p)
    todos <- c(ids$layouts, ids$masters)
    expect_gt(length(ids$layouts), 0L)
    fuera <- todos[todos < 2^31 | todos > 2^32 - 1]
    expect(length(fuera) == 0L, sprintf("%s: ids fuera de rango: %s", basename(p), paste(format(fuera, scientific = FALSE), collapse = ", ")))
    repetidos <- unique(todos[duplicated(todos)])
    expect(length(repetidos) == 0L, sprintf("%s: ids repetidos: %s", basename(p), paste(format(repetidos, scientific = FALSE), collapse = ", ")))
  }
})
