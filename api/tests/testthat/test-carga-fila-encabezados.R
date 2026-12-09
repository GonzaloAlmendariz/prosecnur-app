# Encabezados debajo de un título: el aviso de "no calza" dice en qué fila están.

.cfe_inst <- function() list(survey = data.frame(type = c("integer", "text", "integer"),
                                                name = c("edad", "obs", "hijos"),
                                                label = c("Edad", "Obs", "Hijos")))

test_that("un Excel con título arriba dice la fila de los encabezados", {
  ruta <- withr::local_tempfile(fileext = ".xlsx")
  wb <- openxlsx::createWorkbook(); openxlsx::addWorksheet(wb, "Base")
  openxlsx::writeData(wb, "Base", "Encuesta 2026", startRow = 1)
  openxlsx::writeData(wb, "Base", data.frame(edad = 1:2, obs = c("a", "b"), hijos = 0:1), startRow = 3)
  openxlsx::saveWorkbook(wb, ruta)
  expect_identical(.carga_fila_de_encabezados(list(path = ruta, ext = "xlsx"), .cfe_inst()), 3L)
})

test_that("un CSV con título arriba también", {
  ruta <- withr::local_tempfile(fileext = ".csv")
  writeLines(c("Encuesta 2026", "", "edad;obs;hijos", "1;a;0"), ruta)
  expect_identical(.carga_fila_de_encabezados(list(path = ruta, ext = "csv"), .cfe_inst()), 3L)
})

test_that("encabezados en la primera fila o que no aparecen: NA", {
  ruta <- withr::local_tempfile(fileext = ".csv")
  writeLines(c("edad,obs,hijos", "1,a,0"), ruta)
  expect_true(is.na(.carga_fila_de_encabezados(list(path = ruta, ext = "csv"), .cfe_inst())))
  otra <- withr::local_tempfile(fileext = ".csv")
  writeLines(c("x,y,z", "1,2,3"), otra)
  expect_true(is.na(.carga_fila_de_encabezados(list(path = otra, ext = "csv"), .cfe_inst())))
  expect_true(is.na(.carga_fila_de_encabezados(list(path = tempfile(), ext = "xlsx"), .cfe_inst())))
})

test_that("el aviso usa la fila y dice hoja o archivo según el formato", {
  compat <- list(expected_columns = 3L, missing_columns = c("edad", "obs", "hijos"), extra_columns = c("Encuesta 2026"))
  excel <- .carga_aviso_no_calza(compat, .cfe_inst(), columnas_base = "Encuesta 2026", hojas = "Base", fila_encabezados = 3L)
  expect_match(excel$message, "fila 3 de la hoja, no en la primera")
  expect_identical(excel$details$fila_encabezados, 3L)
  csv <- .carga_aviso_no_calza(compat, .cfe_inst(), columnas_base = "Encuesta 2026", fila_encabezados = 3L)
  expect_match(csv$message, "fila 3 del archivo")
  sin <- .carga_aviso_no_calza(compat, .cfe_inst(), columnas_base = "Encuesta 2026")
  expect_false(grepl("fila", sin$message))
  expect_null(sin$details$fila_encabezados)
})
