# El Sheets del barrido creado con los casos (ADR 0156 §3): solo si el analista lo pide, solo en una pestaña nueva y
# sin columnas sensibles. Sin red: un doble de Google registra cada pedido.

.bsc_sesion <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido con casos")
  collection_telefonica_config_put(sid, llave = "Código", estratos = list("Región", "Condición"), telefonos = 1L, reemplazo = TRUE,
                                   muestra = 3L, backup = 1L, responsables = list("Operador 1"), sensibles = list("Condición"),
                                   expected_revision = 0L)
  df <- data.frame(Código = sprintf("U-%d", 1:4), Origen = c("Muestra", "Muestra", "Muestra", "Respaldo"),
                   Nombre = sprintf("Persona %d", 1:4), `Teléfono 1` = sprintf("90000000%d", 1:4),
                   Región = c("Lima", "Lima", "Cusco", "Cusco"), Condición = rep("Reservada", 4L), check.names = FALSE)
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(df, path)
  meta <- save_upload(sid, "telefonica_base_cliente", "Base.xlsx", readBin(path, "raw", file.size(path)))
  collection_telefonica_base_cliente_subir(sid, file_id = meta$file_id)
  sid
}

.bsc_google <- function(existentes = character(0), env = parent.frame()) {
  e <- new.env(); e$tabs <- existentes; e$valores <- list(); e$altas <- list(); e$pedidos <- 0L
  local_mocked_bindings(
    .monitoreo_sheets_metadata = function(spreadsheet_id) list(sheets = lapply(seq_along(e$tabs), function(i) {
      list(properties = list(sheetId = i, title = e$tabs[[i]]))
    })),
    .monitoreo_sheets_batch_update = function(spreadsheet_id, requests) {
      e$pedidos <- e$pedidos + 1L
      for (r in requests) if (!is.null(r$addSheet)) {
        e$tabs <- c(e$tabs, r$addSheet$properties$title); e$altas[[r$addSheet$properties$title]] <- r$addSheet$properties
      }
      list()
    },
    .monitoreo_google_api = function(url, method = "GET", body = NULL, ...) {
      e$pedidos <- e$pedidos + 1L
      for (d in body$data) e$valores[[d$range]] <- d$values
      list()
    },
    .env = env
  )
  e
}

test_that("con los casos pedidos, la pestaña nueva lleva código, nombre, teléfono y operador, sin la columna sensible", {
  sid <- .bsc_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .bsc_google()
  r <- collection_telefonica_sheets_sembrar(sid, enlace = "DOC1", con_casos = TRUE)
  expect_true(r$casos_escritos)
  filas <- g$valores[["'Barrido'"]]
  cab <- unlist(filas[[1]])
  de <- function(col) vapply(filas[-1], function(f) f[[match(col, cab)]], "")
  expect_identical(de("Código"), sprintf("U-%d", 1:4))
  expect_identical(de("Nombre"), sprintf("Persona %d", 1:4))
  expect_identical(de("Teléfono 1"), sprintf("90000000%d", 1:4))
  expect_identical(de("Responsable"), c(rep("Operador 1", 3L), ""))
  expect_identical(de("Status"), rep("", 4L))
  expect_false(any(grepl("Reservada|Condición", unlist(filas))))
  # El reparto que recibió el equipo queda como el que está en uso.
  expect_length(session_get(sid)$material_telefonica_reparto[["telefonica.principal"]]$ids, 3L)
})

test_that("sin pedirlo no viaja ningún nombre ni teléfono, y una pestaña que existe no se llena", {
  sid <- .bsc_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .bsc_google()
  expect_false(collection_telefonica_sheets_sembrar(sid, enlace = "DOC1")$casos_escritos)
  expect_false(any(grepl("Persona [0-9]|90000000", unlist(g$valores))))
  g$valores <- list(); g$pedidos <- 0L
  expect_false(collection_telefonica_sheets_sembrar(sid, enlace = "DOC1", con_casos = TRUE)$casos_escritos)
  expect_identical(g$pedidos, 0L)
})

test_that("si la campaña no tiene casos que escribir, no se llama a Google", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Sin casos")
  g <- .bsc_google()
  expect_error(collection_telefonica_sheets_sembrar(sid, enlace = "DOC1", con_casos = TRUE), class = "api_error")
  expect_identical(g$pedidos, 0L)
})

test_that("la hoja nueva tiene filas para todos los casos: Google la crea con 1000 y rechaza lo que no cabe", {
  valores <- matrix("", nrow = 1402L, ncol = 30L)
  expect_identical(.mbs_cuadricula(valores), list(rowCount = 1452L, columnCount = 30L))
  sid <- .bsc_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, muestra = 1500L, backup = 0L)
  g <- .bsc_google()
  collection_telefonica_sheets_sembrar(sid, enlace = "DOC1")
  expect_gte(g$altas[["Barrido"]]$gridProperties$rowCount, length(g$valores[["'Barrido'"]]))
})

test_that("un Excel nuevo deja atrás el Sheets ya creado, y la campaña dice en qué", {
  sid <- .bsc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .bsc_google()
  diferencia <- function() collection_telefonica_config_get(sid)$barrido$diferencia
  collection_telefonica_sheets_sembrar(sid, enlace = "DOC1", con_casos = TRUE)
  expect_null(diferencia())
  # La columna sensible nunca va al Sheets: que no esté no es una diferencia.
  df <- data.frame(Código = sprintf("V-%d", 1:6), Nombre = sprintf("Persona %d", 1:6), Celular = sprintf("90000000%d", 1:6),
                   Fijo = sprintf("01456780%d", 1:6), Sede = rep(c("Norte", "Sur"), 3L), check.names = FALSE)
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(df, path)
  meta <- save_upload(sid, "telefonica_base_cliente", "Otra.xlsx", readBin(path, "raw", file.size(path)))
  collection_telefonica_base_cliente_subir(sid, file_id = meta$file_id, usos = list(
    Código = "llave", Nombre = "nombre", Celular = "telefono", Fijo = "telefono", Sede = "estrato"))
  d <- diferencia()
  expect_identical(unlist(d$columnas), c("Teléfono 2", "Sede"))
  expect_identical(c(d$filas, d$casos), c(4L, 6L))
  expect_true(d$otra_base)
  # Un Sheets creado antes de anotar su forma no afirma nada.
  m <- session_get(sid)$material_telefonica_sheets; m$forma <- NULL
  session_set(sid, "material_telefonica_sheets", m)
  expect_null(diferencia())
})
