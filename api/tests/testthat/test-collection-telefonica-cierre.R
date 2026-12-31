# El cierre de la campaña telefónica (collection_telefonica_cierre.R). Sin red: Google se reemplaza por un doble que
# guarda cada pedido y contesta con una hoja sintética. Contrato: el archivo lleva solo llave, status y fecha, y a
# Google no se le piden otras columnas. Todas las llaves y los teléfonos son inventados.

.mtc_codigo <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.mtc_celda <- function(x) {
  if (is.list(x)) return(x)
  if (is.na(x) || !nzchar(x)) return(structure(list(), names = character(0)))
  list(formattedValue = x)
}
.mtc_dia <- function(iso, visto) list(formattedValue = visto, effectiveValue = list(numberValue = as.numeric(as.Date(iso) - as.Date("1899-12-30"))))

.mtc_hoja <- function(...) {
  c(list(as.list(c("Cod pulso", "Llave", "Nombre", "Teléfono 1", "Operador", "Responsable", "Status", "Intentos", "Fecha", "Observación"))), list(...))
}
.mtc_fila <- function(llave, status = "", intentos = "", fecha = "") {
  list("1", llave, "Persona Inventada", "900000001", "Operador Azul", "Agente Uno", status, intentos, fecha, "nota privada")
}

# `antes_de_valores` cambia la hoja entre la lectura de los encabezados y la de los valores.
.mtc_google <- function(hoja, cabecera = 1L, antes_de_valores = identity, env = parent.frame()) {
  g <- new.env()
  g$urls <- character(0)
  local_mocked_bindings(.monitoreo_google_api = function(url, method = "GET", body = NULL) {
    expect_identical(method, "GET")
    u <- utils::URLdecode(url)
    g$urls <- c(g$urls, u)
    if (!grepl("includeGridData", u, fixed = TRUE)) return(list(values = list(hoja[[cabecera]])))
    actual <- antes_de_valores(hoja)
    letras <- regmatches(u, gregexpr("(?<=!)[A-Z]+(?=[0-9]+:)", u, perl = TRUE))[[1]]
    list(sheets = list(list(data = lapply(letras, function(l) {
      k <- openxlsx::col2int(l)
      list(rowData = lapply(actual[cabecera:length(actual)], function(f) list(values = list(.mtc_celda(f[[k]])))))
    }))))
  }, .env = env)
  g
}

.mtc_sesion <- function(pestana = "Barrido", ...) {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Encuesta sintética")
  collection_telefonica_config_put(sid, llave = "Llave", estratos = list("Operador"), telefonos = 1, expected_revision = 0L, ...)
  if (nzchar(pestana)) {
    session_set(sid, "material_telefonica_sheets", list(spreadsheet_id = "DOC1", pestanas = list("telefonica.principal" = pestana)))
  }
  sid
}

.mtc_leido <- function(sid, r) {
  force(r) # exporta antes de leer la sesión
  x <- as.data.frame(readxl::read_excel(session_get(sid)$files[[r$file_id]]$path, col_types = "text"))
  x[is.na(x)] <- ""
  x
}

test_that("el archivo lleva solo llave, status y fecha, y a Google no se le pide otra columna", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .mtc_google(.mtc_hoja(
    .mtc_fila("PIL1-000001", "Efectivo", "2", .mtc_dia("2026-12-01", "1/12")),
    .mtc_fila("PIL1-000002", "No contesta", "1", "2026-12-02"),
    .mtc_fila("PIL1-000003", "Rechazo", "1", "03/12/2026"),
    .mtc_fila("PIL1-000004")))
  r <- collection_telefonica_cierre(sid)
  x <- .mtc_leido(sid, r)
  expect_identical(readxl::excel_sheets(session_get(sid)$files[[r$file_id]]$path), "Cierre")
  expect_identical(names(x), c("Llave", "Status", "Fecha de la última llamada"))
  expect_identical(x$Llave, sprintf("PIL1-%06d", 1:4))
  # Sin status, sin intentos y sin fecha: no se llamó.
  expect_identical(x$Status, c("Efectivo", "No contesta", "Rechazo", "No barrido"))
  expect_identical(x[[3]], c("2026-12-01", "2026-12-02", "2026-12-03", ""))
  expect_identical(r[c("casos", "sin_llamar", "sin_status", "sin_llave", "fechas_ilegibles")],
                   list(casos = 4L, sin_llamar = 1L, sin_status = 0L, sin_llave = 0L, fechas_ilegibles = 0L))
  # Los valores van en un solo pedido: Llave (B), Status (G), Fecha (I) e Intentos (H).
  valores <- grep("includeGridData", g$urls, value = TRUE)
  expect_length(valores, 1L)
  expect_setequal(regmatches(valores, gregexpr("(?<=!)[A-Z]+(?=[0-9]+:)", valores, perl = TRUE))[[1]], c("B", "G", "H", "I"))
  expect_identical(session_get(sid)$files[[r$file_id]]$kind, "cierre_telefonico")
})

test_that("un caso con intentos o fecha y sin status sale vacío y se cuenta", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mtc_google(.mtc_hoja(.mtc_fila("A-1", "", "2"), .mtc_fila("A-2", "", "", "2026-12-02"), .mtc_fila("A-3", "", "0")))
  r <- collection_telefonica_cierre(sid)
  expect_identical(.mtc_leido(sid, r)$Status, c("", "", "No barrido"))
  expect_identical(r$sin_status, 2L)
  expect_identical(r$sin_llamar, 1L)
})

test_that("la etiqueta de los casos sin llamar es la del catálogo de la campaña", {
  estados <- list(list(codigo = "no_barrido", status = "Pendiente de llamada", clase = "pendiente"),
                  list(codigo = "efectivo", status = "Efectivo", clase = "efectiva"))
  sid <- .mtc_sesion(status = estados); on.exit(session_delete(sid), add = TRUE)
  .mtc_google(.mtc_hoja(.mtc_fila("A-1")))
  expect_identical(.mtc_leido(sid, collection_telefonica_cierre(sid))$Status, "Pendiente de llamada")
})

test_that("las filas de relleno no salen; las que tienen datos y no llave se cuentan, y también las fechas ilegibles", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mtc_google(.mtc_hoja(.mtc_fila("A-1", "Efectivo", "1", "ayer"), .mtc_fila("A-2", "Efectivo", "1", "31/02/2026"),
                        .mtc_fila("", "Rechazo", "1"), .mtc_fila("")))
  r <- collection_telefonica_cierre(sid)
  expect_identical(.mtc_leido(sid, r)[[3]], c("", ""))
  expect_identical(r[c("casos", "sin_llave", "fechas_ilegibles")], list(casos = 2L, sin_llave = 1L, fechas_ilegibles = 2L))
})

test_that("una llave repetida, una columna que falta y una hoja sin casos detienen la exportación", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mtc_google(.mtc_hoja(.mtc_fila("A-1", "Efectivo"), .mtc_fila("A-1", "Rechazo")))
  expect_identical(.mtc_codigo(collection_telefonica_cierre(sid)), "E_COLLECTION_TELEFONICA_CIERRE_LLAVE_REPETIDA")
  .mtc_google(.mtc_hoja(.mtc_fila("")))
  expect_identical(.mtc_codigo(collection_telefonica_cierre(sid)), "E_COLLECTION_TELEFONICA_CIERRE_SIN_CASOS")
  sin_status <- .mtc_hoja(.mtc_fila("A-1")); sin_status[[1]][[7]] <- "Resultado"
  .mtc_google(sin_status)
  expect_identical(.mtc_codigo(collection_telefonica_cierre(sid)), "E_COLLECTION_TELEFONICA_CIERRE_COLUMNA")
  dos <- .mtc_hoja(.mtc_fila("A-1")); dos[[1]][[10]] <- "Status"
  .mtc_google(dos)
  expect_identical(.mtc_codigo(collection_telefonica_cierre(sid)), "E_COLLECTION_TELEFONICA_CIERRE_COLUMNA")
  expect_length(session_get(sid)$files, 0L)
})

test_that("si las columnas se mueven entre los dos pedidos, no se exporta", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mtc_google(.mtc_hoja(.mtc_fila("A-1", "Efectivo")), antes_de_valores = function(h) lapply(h, function(f) c(list("nueva"), f)))
  expect_identical(.mtc_codigo(collection_telefonica_cierre(sid)), "E_COLLECTION_TELEFONICA_CIERRE_CAMBIO")
})

test_that("sin libro en Google Sheets no hay pedido, y se respeta la fila de encabezados de Monitoreo", {
  sid <- .mtc_sesion(pestana = ""); on.exit(session_delete(sid), add = TRUE)
  g <- .mtc_google(.mtc_hoja(.mtc_fila("A-1")))
  expect_identical(.mtc_codigo(collection_telefonica_cierre(sid)), "E_COLLECTION_TELEFONICA_CIERRE_SIN_BARRIDO")
  expect_length(g$urls, 0L)

  sid2 <- .mtc_sesion("BBDD"); on.exit(session_delete(sid2), add = TRUE)
  session_set(sid2, "monitoreo_sources", list(list(kind = "google_sheets", role = "barrido", enabled = TRUE,
    sheet_binding = list(spreadsheet_id = "DOC1", sheet_name = "BBDD", header_row = 2L))))
  .mtc_google(c(list(as.list(rep("Título", 10L))), .mtc_hoja(.mtc_fila("A-1", "Efectivo"))), cabecera = 2L)
  expect_identical(.mtc_leido(sid2, collection_telefonica_cierre(sid2))$Llave, "A-1")
})

test_that("HTTP: la ruta entrega el archivo y sus conteos", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mtc_google(.mtc_hoja(.mtc_fila("A-1", "Efectivo")))
  pr <- mount_telefonica_cierre(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  r <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns/telefonica/cierre", body = .hre_json(list(id = "telefonica.principal")))
  expect_identical(r$status, 200L)
  expect_true(nzchar(r$body$file_id))
  expect_identical(r$body$casos, 1L)
})
