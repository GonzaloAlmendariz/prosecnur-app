# external_choices y entities (2026-12-02): el editor no las edita, pero importar y exportar las conserva tal cual.
# Antes se perdían al guardar o exportar.

test_that("importar trae external_choices y entities, y exportar las vuelve a escribir", {
  tmp <- tempfile(fileext = ".xlsx")
  wb <- openxlsx::createWorkbook()
  hojas <- list(
    survey = data.frame(type = "select_one_from_file distritos.csv", name = "distrito", label = "Distrito"),
    choices = data.frame(list_name = "sn", name = "1", label = "Sí"),
    settings = data.frame(form_title = "Demo", form_id = "demo"),
    external_choices = data.frame(list_name = "distritos", name = c("150101", "150102"), label = c("Lima", "Ancón"), provincia = "1501"),
    entities = data.frame(list_name = "hogares", label = "concat(${jefe}, ' ', ${distrito})")
  )
  for (h in names(hojas)) { openxlsx::addWorksheet(wb, h); openxlsx::writeData(wb, h, hojas[[h]]) }
  openxlsx::saveWorkbook(wb, tmp)

  leidas <- .xlsform_editor_leer_hojas_conservadas(tmp)
  expect_setequal(names(leidas), c("external_choices", "entities"))
  payload <- .xlsform_editor_workbook_payload(c(hojas[c("survey", "choices", "settings")], leidas))
  expect_identical(payload$workbook$external_choices$columns, c("list_name", "name", "label", "provincia"))
  expect_length(payload$workbook$external_choices$rows, 2L)

  salida <- openxlsx::createWorkbook()
  .xlsform_editor_escribir_hojas_conservadas(salida, payload$workbook)
  out <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(salida, out)
  expect_setequal(readxl::excel_sheets(out), c("external_choices", "entities"))
  ent <- readxl::read_excel(out, sheet = "entities")
  expect_identical(ent$label, "concat(${jefe}, ' ', ${distrito})")
})

test_that("un formulario sin esas hojas no las inventa", {
  expect_length(.xlsform_editor_workbook_payload(list())$workbook$external_choices, 0L)
  salida <- openxlsx::createWorkbook()
  .xlsform_editor_escribir_hojas_conservadas(salida, list())
  expect_length(names(salida), 0L)
})

test_that("las hojas propias del cliente se conservan al importar y al exportar", {
  tmp <- tempfile(fileext = ".xlsx")
  wb <- openxlsx::createWorkbook()
  hojas <- list(
    survey = data.frame(type = "text", name = "nombre", label = "Nombre"),
    choices = data.frame(list_name = "sn", name = "1", label = "Sí"),
    settings = data.frame(form_title = "Demo", form_id = "demo"),
    Instrucciones = data.frame(Paso = c("1", "2"), Detalle = c("Leer la cédula", "Anotar la hora"))
  )
  for (h in names(hojas)) { openxlsx::addWorksheet(wb, h); openxlsx::writeData(wb, h, hojas[[h]]) }
  openxlsx::saveWorkbook(wb, tmp)

  leidas <- .xlsform_editor_leer_hojas_conservadas(tmp)
  expect_identical(names(leidas$otras_hojas), "Instrucciones")
  payload <- .xlsform_editor_workbook_payload(c(hojas[c("survey", "choices", "settings")], leidas))
  expect_identical(payload$workbook$otras_hojas[[1]]$name, "Instrucciones")
  expect_identical(payload$workbook$otras_hojas[[1]]$columns, c("Paso", "Detalle"))

  # Ida y vuelta por JSON, como llega del editor al exportar.
  workbook <- jsonlite::fromJSON(jsonlite::toJSON(payload$workbook, auto_unbox = TRUE), simplifyVector = FALSE)
  salida <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(salida, "survey")
  .xlsform_editor_escribir_hojas_conservadas(salida, workbook)
  out <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(salida, out)
  expect_identical(readxl::excel_sheets(out), c("survey", "Instrucciones"))
  ins <- readxl::read_excel(out, sheet = "Instrucciones")
  expect_identical(ins$Detalle, c("Leer la cédula", "Anotar la hora"))
})
