# Actualizar (modo avance) relee las hojas de universo y de barrido que
# cambiaron desde la ultima lectura.
#
# Medido el 2026-12-02 en Acreditacion Institucional PUCP: se agrego la columna
# "Dependencia" a la pestana Administrativos del universo y, tras Actualizar, el
# corte seguia sin ella porque la pestana se habia leido por ultima vez el
# 26/11. Avance › Por segmento no podia mostrar el corte de Administrativos. La
# API de Drive no estaba habilitada en el proyecto de Google de la conexion, asi
# que el respaldo por titulos de columna es el camino que se usa hoy.

.hm_fuente <- function(id, kind, role, sheet = "", leida = "", enabled = TRUE) {
  src <- list(id = id, kind = kind, role = role, enabled = enabled)
  if (identical(kind, "google_sheets")) {
    src$sheet_binding <- list(spreadsheet_id = sheet, sheet_name = id, header_row = 1L, last_read_at = leida)
  }
  src
}

.hm_todas <- list(
  .hm_fuente("sm", "surveymonkey", "respuestas"),
  .hm_fuente("kobo", "kobo", "respuestas"),
  .hm_fuente("uni-a", "google_sheets", "universo", "libro1", "2026-11-26T21:57:45Z"),
  .hm_fuente("uni-b", "google_sheets", "universo", "libro1", "2026-11-26T21:57:45Z"),
  .hm_fuente("barrido", "google_sheets", "barrido", "libro2", "2026-12-01T10:00:00Z"),
  .hm_fuente("apagada", "google_sheets", "universo", "libro3", "2026-11-01T00:00:00Z", enabled = FALSE),
  .hm_fuente("otra", "google_sheets", "publicacion", "libro4", "")
)
# Snapshot: cada hoja de marco con sus columnas; las filas de otras fuentes en NA.
.hm_datos <- data.frame(
  .source_id = c("uni-a", "uni-b", "barrido", "sm"),
  dim_actor = c("Adm", "Doc", "Adm", "Adm"),
  Token = c("t1", "t2", "t3", NA),
  Unidad = c("DTI", NA, NA, NA),
  Departamento = c(NA, "", NA, NA), # vacio en Sheets pero propio de uni-b
  Estado = c(NA, NA, "Llamado", NA),
  P1 = c(NA, NA, NA, "Si"),
  stringsAsFactors = FALSE
)
.hm_ids <- function(x) vapply(x, function(s) s$id, character(1))
.hm_drive_caido <- function(id) stop("Google Drive API has not been used in project 1 before or it is disabled")

test_that("sin candidatas la regla del avance es la de siempre", {
  expect_identical(.hm_ids(monitoreo_fuentes_avance(.hm_todas, "acreditacion")), c("sm", "kobo"))
})

test_that("con Drive, entran las hojas cuyo archivo cambio despues de su ultima lectura", {
  llamadas <- character(0)
  modificado <- function(id) {
    llamadas <<- c(llamadas, id)
    .monitoreo_fecha_iso_utc(c(libro1 = "2026-12-02T14:25:00Z", libro2 = "2026-11-30T08:00:00Z")[[id]])
  }
  cambio <- function(h, d) .monitoreo_hojas_que_cambiaron(h, d, modificado = modificado, cabeceras = function(...) stop("no"))
  out <- monitoreo_fuentes_avance(.hm_todas[1:2], "acreditacion", candidatas = .hm_todas, datos = .hm_datos, cambio = cambio)
  expect_identical(.hm_ids(out), c("sm", "kobo", "uni-a", "uni-b"))
  # Una consulta por archivo, no por pestana; la hoja apagada y la de otro rol no cuentan.
  expect_identical(sort(llamadas), c("libro1", "libro2"))
})

test_that("sin Drive, entra la pestana que trae una columna que el corte no tiene", {
  consultas <- list()
  cabeceras <- function(id, hojas) {
    consultas[[length(consultas) + 1L]] <<- list(id = id, hojas = vapply(hojas, function(h) h$id, character(1)))
    lapply(hojas, function(h) switch(h$id,
      "uni-a" = c("Token", "Unidad", "Dependencia"), # columna nueva
      "uni-b" = c("Token", "Departamento"),           # igual que el corte (la vacia cuenta)
      "barrido" = c("Token", "Estado")))
  }
  cambio <- function(h, d) .monitoreo_hojas_que_cambiaron(h, d, modificado = .hm_drive_caido, cabeceras = cabeceras)
  expect_message(
    out <- monitoreo_fuentes_avance(.hm_todas[1:2], "acreditacion", candidatas = .hm_todas, datos = .hm_datos, cambio = cambio),
    "se comparan los titulos"
  )
  expect_identical(.hm_ids(out), c("sm", "kobo", "uni-a"))
  # Una lectura de titulos por archivo, con todas sus pestanas.
  expect_identical(vapply(consultas, function(x) x$id, character(1)), c("libro1", "libro2"))
  expect_identical(consultas[[1]]$hojas, c("uni-a", "uni-b"))
})

test_that("si no se puede comprobar, la hoja queda fuera y el avance sigue", {
  cambio <- function(h, d) .monitoreo_hojas_que_cambiaron(h, d, modificado = .hm_drive_caido,
                                                          cabeceras = function(...) stop("HTTP 403"))
  out <- suppressMessages(monitoreo_fuentes_avance(.hm_todas[1:2], "acreditacion", candidatas = .hm_todas, datos = .hm_datos, cambio = cambio))
  expect_identical(.hm_ids(out), c("sm", "kobo"))
})

test_that("una hoja nunca leida o sin filas en el corte entra sin preguntar", {
  nuevas <- list(.hm_fuente("uni-x", "google_sheets", "universo", "libro9", ""),
                 .hm_fuente("uni-y", "google_sheets", "universo", "libro9", "2026-11-26T21:57:45Z"))
  out <- .monitoreo_hojas_que_cambiaron(nuevas, .hm_datos, modificado = function(id) stop("no deberia llamarse"),
                                        cabeceras = function(...) stop("no deberia llamarse"))
  expect_identical(.hm_ids(out), c("uni-x", "uni-y"))
})

test_that("telefonico y aulas no cambian y el job deja pasar lo que eligio el endpoint", {
  nunca <- function(...) stop("no deberia llamarse")
  tel <- monitoreo_fuentes_avance(.hm_todas, "telefonico", candidatas = .hm_todas, datos = .hm_datos, cambio = nunca)
  expect_false(any(duplicated(.hm_ids(tel))))
  aulas <- monitoreo_fuentes_avance(.hm_todas[1:2], "aulas_universitarias", candidatas = .hm_todas, cambio = nunca)
  expect_identical(.hm_ids(aulas), c("sm", "kobo"))
  # El job recibe solo lo elegido y no vuelve a preguntar.
  elegidas <- .hm_todas[c(1, 3)]
  expect_identical(.hm_ids(monitoreo_fuentes_avance_del_job(elegidas, "acreditacion")), c("sm", "uni-a"))
})

test_that("las columnas de una fuente salen del snapshot sin las de la app", {
  expect_identical(.monitoreo_columnas_de_fuente(.hm_datos, "uni-b"), c("Token", "Departamento"))
  expect_identical(.monitoreo_columnas_de_fuente(.hm_datos, "no-existe"), character(0))
})

test_that("las fechas ISO de Google y de la app se comparan en UTC", {
  a <- .monitoreo_fecha_iso_utc("2026-12-02T14:25:31.123Z")
  b <- .monitoreo_fecha_iso_utc("2026-12-02T09:25:31-05:00")
  expect_equal(as.numeric(a), as.numeric(b))
  expect_true(is.na(.monitoreo_fecha_iso_utc("")))
})

test_that("los titulos leidos conservan los nombres tal como los trae la lectura completa", {
  # Con solo la fila de titulos, la conversion cambiaba "Tipo de contrato" por
  # "Tipo.de.contrato" y todas las pestanas parecian tener columnas nuevas.
  respuesta <- list(valueRanges = list(
    list(values = list(list("Token", "Tipo de contrato", "Dependencia"))),
    list(values = list())
  ))
  urls <- character(0)
  local_mocked_bindings(.monitoreo_google_api = function(url, ...) { urls <<- c(urls, url); respuesta })
  hojas <- list(.hm_fuente("Administrativos", "google_sheets", "universo", "libro1", "x"),
                .hm_fuente("Vacia", "google_sheets", "universo", "libro1", "x"))
  titulos <- .monitoreo_sheets_cabeceras("libro1", hojas)
  expect_identical(titulos[[1]], c("Token", "Tipo de contrato", "Dependencia"))
  expect_identical(titulos[[2]], character(0))
  expect_length(urls, 1L)
  expect_match(urls, "values:batchGet", fixed = TRUE)
  # Los mismos nombres que da la lectura completa de la hoja.
  completa <- monitoreo_sheets_bloques_dataframe(list(list("Token", "Tipo de contrato"), list("t1", "Nombrado")), 1L)
  expect_true(all(names(completa) %in% titulos[[1]]))
})
