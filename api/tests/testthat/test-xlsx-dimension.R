# openxlsx escribe <dimension ref="A1"/> y pyxform (openpyxl en solo lectura) leía un XLSForm vacío.

leer_dimensiones <- function(path) {
  dir <- tempfile("dim_test_")
  dir.create(dir)
  on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  zip::unzip(path, exdir = dir)
  hojas <- sort(list.files(file.path(dir, "xl", "worksheets"), pattern = "\\.xml$", full.names = TRUE))
  vapply(hojas, function(h) {
    xml <- paste(readLines(h, warn = FALSE), collapse = "")
    sub(".*<dimension ref=\"([^\"]*)\".*", "\\1", xml)
  }, character(1), USE.NAMES = FALSE)
}

test_that("cada hoja declara el rango real de sus celdas", {
  path <- tempfile(fileext = ".xlsx")
  on.exit(unlink(path), add = TRUE)
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", data.frame(type = c("integer", "text"), name = c("edad", "nombre"), label = c("Edad", "Nombre")))
  openxlsx::addWorksheet(wb, "settings")
  openxlsx::writeData(wb, "settings", data.frame(form_title = "Encuesta"))
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  expect_equal(leer_dimensiones(path), c("A1", "A1"))

  expect_equal(xlsx_corregir_dimension(path), 2L)
  expect_equal(leer_dimensiones(path), c("A1:C3", "A1:A2"))
  # Los datos siguen ahí.
  expect_equal(openxlsx::read.xlsx(path, "survey")$name, c("edad", "nombre"))
  # Una segunda pasada no toca nada.
  expect_equal(xlsx_corregir_dimension(path), 0L)
})

test_that("un archivo que no es zip se deja como está", {
  path <- tempfile(fileext = ".xlsx")
  on.exit(unlink(path), add = TRUE)
  writeLines("no es un zip", path)
  expect_equal(xlsx_corregir_dimension(path), 0L)
  expect_equal(readLines(path), "no es un zip")
})
