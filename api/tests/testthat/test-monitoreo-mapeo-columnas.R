# monitoreo_mapeo_columnas.R: qué columna lee el telefónico por dato y la que se elige a mano.

fuente_barrido <- function(column_map = list()) {
  list(id = "barrido_1", kind = "google_sheets", label = "Barrido", role = "barrido", enabled = TRUE,
       spreadsheet_id = "x", sheet_name = "Hoja", column_map = column_map)
}

datos_barrido <- function() {
  data.frame(
    .source_id = c("barrido_1", "barrido_1", "otra"),
    Agente = c("Ana", "Luis", "Eva"),
    Resultado = c("Efectiva", "No contesta", "Efectiva"),
    Intentos = c("1", "3", "2"),
    `Teléfono 1` = c("999", "998", "997"),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

test_that("sin mapeo, informa qué encontró y qué falta", {
  r <- monitoreo_columnas_de_fuentes(list(fuente_barrido()), datos_barrido())
  expect_length(r, 1L)
  d <- setNames(r[[1]]$datos, vapply(r[[1]]$datos, `[[`, character(1), "dato"))
  expect_true(d$intento$encontrada)
  expect_identical(d$intento$columna, "Intentos")
  expect_false(d$responsable$encontrada)
  expect_false(d$estado$encontrada)
  # Sin fuente de universo aparte, el barrido también responde por teléfono y origen.
  expect_identical(d$telefono$columna, "Teléfono 1")
  expect_false(d$origen$encontrada)
  expect_true("Agente" %in% unlist(r[[1]]$columnas))
})

test_that("el mapeo copia la columna al nombre que el lector busca primero", {
  src <- fuente_barrido(list(responsable = "Agente", estado = "Resultado"))
  out <- monitoreo_aplicar_mapeo_columnas(datos_barrido(), src, filas = 1:2)
  expect_identical(out$Responsable[1:2], c("Ana", "Luis"))
  expect_true(is.na(out$Responsable[3]))
  expect_identical(.monitoreo_report_status_values(out[1:2, ]), c("Efectiva", "No contesta"))
  r <- monitoreo_columnas_de_fuentes(list(src), out)
  d <- setNames(r[[1]]$datos, vapply(r[[1]]$datos, `[[`, character(1), "dato"))
  expect_true(d$responsable$elegida)
  expect_true(d$responsable$encontrada)
  # Las columnas creadas por el mapeo no se ofrecen como columnas de la hoja.
  expect_false("Responsable" %in% unlist(r[[1]]$columnas))
})

test_that("una columna elegida que la lectura no trajo se informa como no encontrada", {
  r <- monitoreo_columnas_de_fuentes(list(fuente_barrido(list(responsable = "Operadora"))), datos_barrido())
  d <- setNames(r[[1]]$datos, vapply(r[[1]]$datos, `[[`, character(1), "dato"))
  expect_true(d$responsable$elegida)
  expect_false(d$responsable$encontrada)
})

test_that("la fuente conserva su mapeo al normalizarse y al volver a guardarse sin él", {
  src <- monitoreo_normalize_sources(list(fuente_barrido(list(responsable = "Agente", inventado = "x"))))[[1]]
  expect_identical(src$column_map, list(responsable = "Agente"))
  otra <- fuente_barrido()
  otra$label <- "Barrido renombrado"
  todas <- monitoreo_upsert_source(list(src), otra)
  expect_identical(todas[[1]]$column_map, list(responsable = "Agente"))
  expect_identical(todas[[1]]$label, "Barrido renombrado")
})

test_that("la lectura aplica el mapeo al agregar las columnas de la fuente", {
  src <- monitoreo_normalize_sources(list(fuente_barrido(list(responsable = "Agente"))))[[1]]
  out <- .monitoreo_add_source_columns(datos_barrido()[1:2, -1], src)
  expect_identical(out$Responsable, c("Ana", "Luis"))
})

test_that("quitar el mapeo devuelve lo que decía la columna canónica", {
  datos <- datos_barrido()
  datos$Status <- c("Antes 1", "Antes 2", "Otra")
  src <- fuente_barrido(list(estado = "Resultado"))
  con <- monitoreo_aplicar_mapeo_columnas(datos, src, filas = 1:2)
  expect_identical(con$Status, c("Efectiva", "No contesta", "Otra"))
  sin <- monitoreo_quitar_mapeo_columna(con, "estado", 1:2)
  expect_identical(sin$Status, c("Antes 1", "Antes 2", "Otra"))
  # Sin columna canónica previa, vuelve a quedar vacía.
  con2 <- monitoreo_aplicar_mapeo_columnas(datos_barrido(), fuente_barrido(list(responsable = "Agente")), filas = 1:2)
  expect_true(all(is.na(monitoreo_quitar_mapeo_columna(con2, "responsable", 1:2)$Responsable)))
})
