# La base de barrido sembrada en el Sheets del estudio (decisión de Gonzalo 2 nov 2026). Sin red:
# la API de Google se reemplaza por un doble que registra cada pedido. Lo que se prueba es lo que
# no se puede romper: sólo se crean las pestañas que faltan, una que existe no recibe un solo
# pedido, no viajan datos personales ni columnas sensibles, y sin poder leer el documento no se escribe.

.mbs_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.mbs_sesion <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  collection_telefonica_config_put(sid, llave = "Código proGres", estratos = list("Periodo de Llegada", "Estatus Legal"),
                                   telefonos = 2, reemplazo = TRUE, muestra = 3, backup = 2,
                                   responsables = list("Agente Uno", "Agente Dos"), sensibles = list("Estatus Legal"),
                                   expected_revision = 0L)
  sid
}

# Un Sheets falso: guarda las pestañas que existen y cada pedido de escritura.
.mbs_doble <- function(existentes = character(0), env = parent.frame()) {
  estado <- new.env()
  estado$tabs <- existentes
  estado$escrituras <- list()
  meta <- function() list(sheets = lapply(seq_along(estado$tabs), function(i) list(properties = list(sheetId = 100L + i, title = estado$tabs[[i]]))))
  local_mocked_bindings(
    .monitoreo_sheets_metadata = function(spreadsheet_id) meta(),
    .monitoreo_sheets_batch_update = function(spreadsheet_id, requests) {
      estado$escrituras[[length(estado$escrituras) + 1L]] <- list(tipo = "batch", requests = requests)
      for (r in requests) if (!is.null(r$addSheet)) estado$tabs <- c(estado$tabs, r$addSheet$properties$title)
      list()
    },
    .monitoreo_google_api = function(url, method = "GET", body = NULL, ...) {
      estado$escrituras[[length(estado$escrituras) + 1L]] <- list(tipo = "values", url = url, body = body)
      list()
    },
    .env = env
  )
  estado
}

test_that("un documento vacío recibe las cuatro pestañas del libro, con la base sin datos personales ni sensibles", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble()
  r <- collection_telefonica_sheets_sembrar(sid, enlace = "https://docs.google.com/spreadsheets/d/AbC123_x/edit#gid=0")
  expect_identical(r$spreadsheet_id, "AbC123_x")
  expect_identical(vapply(r$hojas, `[[`, "", "accion"), c("sembrada", "sembrada", "sembrada", "sembrada"))
  expect_identical(vapply(r$hojas, `[[`, "", "hoja"), c("Barrido", "Información", "Incidencias", "Listas"))
  expect_setequal(g$tabs, c("Barrido", "Información", "Incidencias", "Listas"))

  valores <- Filter(function(w) identical(w$tipo, "values"), g$escrituras)[[1]]$body$data
  barrido <- valores[[1]]$values
  cabecera <- unlist(barrido[[1]])
  expect_identical(cabecera[1:4], c("Cod pulso", "Código proGres", "Origen", "Tanda"))
  expect_true("Periodo de Llegada" %in% cabecera)
  expect_false("Estatus Legal" %in% cabecera)
  expect_identical(r$sin_sensibles, list("Estatus Legal"))
  # Cinco casos: correlativo y Origen; el resto, vacío para que el analista pegue la base.
  expect_length(barrido, 6L)
  expect_identical(vapply(barrido[-1], function(f) f[[1]], ""), as.character(1:5))
  expect_identical(vapply(barrido[-1], function(f) f[[match("Origen", cabecera)]], ""), c("Muestra", "Muestra", "Muestra", "Respaldo", "Respaldo"))
  expect_true(all(vapply(barrido[-1], function(f) f[[match("Nombre", cabecera)]], "") == ""))
  # Sin Léeme (ADR 0155 §4): ningún pedido lo nombra.
  expect_false(any(vapply(valores, function(d) grepl("Léeme", d$range, fixed = TRUE), TRUE)))
  # Información: los cuatro campos, una fila en blanco y cada Status con su definición, la misma tabla del libro.
  info <- Filter(function(d) identical(d$range, "'Información'"), valores)[[1]]$values
  expect_identical(vapply(info[1:4], function(f) f[[1]], ""), c("Fecha de campo", "Encuesta", "Más información", "Speech de WhatsApp"))
  expect_identical(unlist(info[[6]]), c("Status", "Definición"))
  expect_length(info, 20L)
  expect_identical(unlist(info[[8]]), c("Efectivo", "Encuestas realizadas."))
  # Los desplegables apuntan a «Listas».
  formato <- Filter(function(w) identical(w$tipo, "batch") && any(vapply(w$requests, function(q) !is.null(q$setDataValidation), TRUE)), g$escrituras)
  expect_length(formato, 1L)
  rangos <- unlist(lapply(formato[[1]]$requests, function(q) {
    v <- q$setDataValidation$rule$condition
    if (identical(v$type, "ONE_OF_RANGE")) v$values[[1]]$userEnteredValue
  }))
  expect_true(all(startsWith(rangos, "='Listas'!")))
  expect_length(rangos, 3L)  # Status, Responsable y Origen
})

test_that("una pestaña que ya existe es del equipo: no recibe ningún pedido", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble(existentes = c("Barrido", "Hoja 1"))
  r <- collection_telefonica_sheets_sembrar(sid, enlace = "AbC123_x")
  expect_identical(vapply(r$hojas, `[[`, "", "accion"), c("respetada", "sembrada", "sembrada", "sembrada"))
  rangos <- unlist(lapply(Filter(function(w) identical(w$tipo, "values"), g$escrituras), function(w) vapply(w$body$data, `[[`, "", "range")))
  expect_false(any(grepl("Barrido", rangos)))
  # Ningún pedido de formato apunta a la pestaña "Barrido" que ya existía (sheetId 101).
  todos <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g$escrituras), function(w) w$requests), recursive = FALSE)
  hojas_tocadas <- unlist(lapply(todos, function(q) {
    q <- q[[1]]
    c(q$range$sheetId, q$protectedRange$range$sheetId, q$filter$range$sheetId, q$properties$sheetId,
      unlist(lapply(q$rule$ranges, `[[`, "sheetId")))
  }))
  expect_false(101L %in% hojas_tocadas)
  expect_true(length(hojas_tocadas) > 0L)
  # Con todo sembrado, una segunda vez no escribe nada.
  g$escrituras <- list()
  g2 <- collection_telefonica_sheets_sembrar(sid, enlace = "AbC123_x")
  expect_true(all(vapply(g2$hojas, `[[`, "", "accion") == "respetada"))
  expect_length(g$escrituras, 0L)
})

test_that("sin enlace es 422; si Google no deja leer el documento, no se escribe", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mbs_code(collection_telefonica_sheets_sembrar(sid, enlace = "")), "E_COLLECTION_BARRIDO_SHEETS_SIN_ENLACE")
  expect_identical(.mbs_code(collection_telefonica_sheets_sembrar(sid, enlace = "https://example.com/x")), "E_COLLECTION_BARRIDO_SHEETS_SIN_ENLACE")
  escrito <- FALSE
  local_mocked_bindings(
    .monitoreo_sheets_metadata = function(spreadsheet_id) stop("403 PERMISSION_DENIED"),
    .monitoreo_sheets_batch_update = function(...) { escrito <<- TRUE; list() },
    .monitoreo_google_api = function(...) { escrito <<- TRUE; list() }
  )
  e <- tryCatch(collection_telefonica_sheets_sembrar(sid, enlace = "AbC123_x"), api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_BARRIDO_SHEETS_GOOGLE")
  expect_match(conditionMessage(e), "PERMISSION_DENIED")
  expect_false(escrito)
})

test_that("el barrido nunca se arma en un Sheets de control de Monitoreo: es un documento propio", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$monitoreo_config <- list(
    aulas_universitarias = list(libro_sheets = list(spreadsheet_id = "CtrlLibro1")),
    fuentes = list(
      list(role = "respuestas", sheet_binding = list(spreadsheet_id = "https://docs.google.com/spreadsheets/d/CtrlResp2/edit")),
      list(role = "barrido", sheet_binding = list(spreadsheet_id = "Barrido9"))
    )
  )
  s$monitoreo_supervision_rondas <- list(rondas = list(list(numero = 1, publicada = list(spreadsheet_id = "CtrlSup3"))))
  .session_env[[sid]] <- s
  expect_setequal(.mbs_documentos_de_control(session_get(sid)), c("CtrlLibro1", "CtrlResp2", "CtrlSup3"))
  escrito <- FALSE
  local_mocked_bindings(
    .monitoreo_sheets_metadata = function(...) { escrito <<- TRUE; list() },
    .monitoreo_sheets_batch_update = function(...) { escrito <<- TRUE; list() },
    .monitoreo_google_api = function(...) { escrito <<- TRUE; list() }
  )
  for (enlace in c("CtrlLibro1", "https://docs.google.com/spreadsheets/d/CtrlResp2/edit#gid=0", "CtrlSup3")) {
    e <- tryCatch(collection_telefonica_sheets_sembrar(sid, enlace = enlace), api_error = function(e) e)
    expect_identical(e$code, "E_COLLECTION_BARRIDO_SHEETS_ES_CONTROL")
  }
  expect_false(escrito)
  # El que Monitoreo ya conecta como barrido sí es el de los enumeradores.
  expect_false("Barrido9" %in% .mbs_documentos_de_control(session_get(sid)))
})

test_that("un solo documento de barrido por estudio: cada telefónica es una pestaña con su sufijo", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble()
  collection_telefonica_sheets_sembrar(sid, enlace = "DOC1")
  expect_identical(session_get(sid)$material_telefonica_sheets$pestanas, list(`telefonica.principal` = "Barrido"))
  # Otra telefónica (acreditación por ronda): sus pestañas, en el mismo documento, sin tocar las de la principal.
  s <- session_get(sid)
  s$material_campaigns$campaigns <- c(s$material_campaigns$campaigns, list(list(id = "telefonica.egresados-r2", tipo = "telefonica",
    name = "R2", archived = FALSE, ref = list(store = "material_telefonica_config"))))
  .session_env[[sid]] <- s
  g$escrituras <- list()
  r <- collection_telefonica_sheets_sembrar(sid, "telefonica.egresados-r2", enlace = "")
  expect_identical(r$spreadsheet_id, "DOC1")
  expect_identical(r$pestana, "Barrido egresados-r2")
  expect_identical(vapply(r$hojas, `[[`, "", "hoja"),
                   c("Barrido egresados-r2", "Información egresados-r2", "Incidencias egresados-r2", "Listas egresados-r2"))
  expect_identical(vapply(r$hojas, `[[`, "", "accion"), c("sembrada", "sembrada", "sembrada", "sembrada"))
  rangos <- unlist(lapply(Filter(function(w) identical(w$tipo, "values"), g$escrituras), function(w) vapply(w$body$data, `[[`, "", "range")))
  expect_false(any(rangos %in% c("'Barrido'", "'Listas'", "'Información'", "'Incidencias'")))
  valid <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g$escrituras), function(w)
    lapply(w$requests, function(q) q$setDataValidation$rule$condition$values[[1]]$userEnteredValue)))
  expect_true(all(startsWith(valid, "='Listas egresados-r2'!")))
  expect_identical(.mbs_pestana_de(session_get(sid), "telefonica.egresados-r2"), "Barrido egresados-r2")
  # Otro documento para el mismo estudio: no.
  e <- tryCatch(collection_telefonica_sheets_sembrar(sid, "telefonica.egresados-r2", enlace = "DOC2"), api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_BARRIDO_SHEETS_OTRO_DOCUMENTO")
})

test_that("con un catálogo propio sin definiciones Información se siembra igual, con la definición vacía", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, status = list(list(codigo = "ef", status = "Efectivo", clase = "efectiva")))
  g <- .mbs_doble()
  r <- collection_telefonica_sheets_sembrar(sid, enlace = "AbC123_x")
  expect_identical(vapply(r$hojas, `[[`, "", "hoja"), c("Barrido", "Información", "Incidencias", "Listas"))
  valores <- Filter(function(w) identical(w$tipo, "values"), g$escrituras)[[1]]$body$data
  info <- Filter(function(d) identical(d$range, "'Información'"), valores)[[1]]$values
  expect_identical(unlist(info[[7]]), c("Efectivo", ""))
})

# ---- "Generar y subir a Drive" (ADR 0155 §3, etapa 7) ------------------------------------------------------------
# El doble de Google registra cada llamada al transporte (Drive y la creación del Sheets) y, con `.mbs_doble`, cada
# pedido de la siembra. Nunca se toca un Drive real.

.mbs_con_estudio <- function(sid, nombre = "DCI de prueba") {
  session_set(sid, "planner", list(schema = PLANNER_SCHEMA, revision = 1L, declarado_en = list(estudio = "2026-12-01T09:00:00Z"),
                                   estudio = list(nombre = nombre)))
  sid
}

.mbs_drive <- function(sin_scope = FALSE, patch_fallidos = 0L, env = parent.frame()) {
  e <- new.env()
  e$llamadas <- list()
  e$patch_fallidos <- patch_fallidos
  local_mocked_bindings(
    .cdr_token = function() "token-prueba",
    .monitoreo_google_api_once = function(url, method = "GET", body = NULL, token = NULL) {
      e$llamadas[[length(e$llamadas) + 1L]] <- list(url = url, method = method, body = body)
      if (sin_scope) {
        return(list(status_code = 403L, parsed = list(error = list(message = "Request had insufficient authentication scopes."))))
      }
      if (startsWith(url, "https://www.googleapis.com/drive/v3/files?q=")) return(list(status_code = 200L, parsed = list(files = list())))
      if (startsWith(url, "https://www.googleapis.com/drive/v3/files?fields=id")) return(list(status_code = 200L, parsed = list(id = "CARPETA1")))
      if (identical(url, "https://sheets.googleapis.com/v4/spreadsheets")) {
        return(list(status_code = 200L, parsed = list(spreadsheetId = "NUEVO1", sheets = list(list(properties = list(sheetId = 0L, title = "Hoja 1"))))))
      }
      if (grepl("fields=parents$", url)) return(list(status_code = 200L, parsed = list(parents = list("RAIZ0"))))
      if (identical(method, "PATCH") && e$patch_fallidos > 0L) {
        e$patch_fallidos <- e$patch_fallidos - 1L
        return(list(status_code = 503L, parsed = list(error = list(message = "backendError"))))
      }
      list(status_code = 200L, parsed = list(id = "NUEVO1"))
    },
    .env = env
  )
  e
}

test_that("generar crea el Sheets en la carpeta del estudio, lo siembra y quita la pestaña con la que nace", {
  sid <- .mbs_con_estudio(.mbs_sesion()); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble(existentes = "Hoja 1")
  d <- .mbs_drive()
  r <- collection_telefonica_sheets_generar(sid)
  expect_true(r$creado)
  expect_identical(r$spreadsheet_id, "NUEVO1")
  expect_identical(r$carpeta, list(id = "CARPETA1", nombre = "DCI de prueba", url = "https://drive.google.com/drive/folders/CARPETA1"))
  expect_identical(vapply(r$hojas, `[[`, "", "accion"), rep("sembrada", 4L))
  metodos <- vapply(d$llamadas, function(x) paste(x$method, sub("\\?.*$", "", x$url)), "")
  expect_identical(metodos, c(
    "GET https://www.googleapis.com/drive/v3/files",          # busca la carpeta por nombre
    "POST https://www.googleapis.com/drive/v3/files",         # la crea
    "POST https://sheets.googleapis.com/v4/spreadsheets",     # spreadsheets.create
    "GET https://www.googleapis.com/drive/v3/files/NUEVO1",   # sus carpetas actuales
    "PATCH https://www.googleapis.com/drive/v3/files/NUEVO1"  # files.update a la carpeta del estudio
  ))
  expect_match(utils::URLdecode(d$llamadas[[1]]$url), "name = 'DCI de prueba'", fixed = TRUE)
  expect_identical(d$llamadas[[2]]$body$name, "DCI de prueba")
  expect_identical(d$llamadas[[3]]$body$properties$title, "Libro de barrido (DCI de prueba)")
  expect_match(d$llamadas[[5]]$url, "addParents=CARPETA1&removeParents=RAIZ0", fixed = TRUE)
  guardado <- session_get(sid)$material_telefonica_sheets
  expect_identical(guardado$spreadsheet_id, "NUEVO1")
  expect_identical(guardado$carpeta$id, "CARPETA1")
  expect_identical(guardado$pestanas[["telefonica.principal"]], "Barrido")
  borrados <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g$escrituras), function(w) {
    lapply(Filter(function(q) !is.null(q$deleteSheet), w$requests), function(q) q$deleteSheet$sheetId)
  }))
  expect_identical(unname(borrados), 0L)
  expect_length(r$avisos, 0L)

  # Volver a generar: el mismo documento, sin crear otro, sin un solo pedido de escritura y sin borrar nada.
  n_drive <- length(d$llamadas); n_sheets <- length(g$escrituras)
  r2 <- collection_telefonica_sheets_generar(sid)
  expect_false(r2$creado)
  expect_identical(r2$spreadsheet_id, "NUEVO1")
  expect_identical(vapply(r2$hojas, `[[`, "", "accion"), rep("respetada", 4L))
  expect_length(d$llamadas, n_drive)
  expect_length(g$escrituras, n_sheets)
  expect_identical(session_get(sid)$material_telefonica_sheets$carpeta$id, "CARPETA1")
})

test_that("si el traslado falla, el documento queda guardado y volver a generar lo mueve sin crear otro", {
  sid <- .mbs_con_estudio(.mbs_sesion()); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble(existentes = "Hoja 1")
  d <- .mbs_drive(patch_fallidos = 1L)
  err <- tryCatch(collection_telefonica_sheets_generar(sid), api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_TELEFONICA_DRIVE")
  expect_match(conditionMessage(err), "backendError", fixed = TRUE)
  guardado <- session_get(sid)$material_telefonica_sheets
  expect_identical(guardado$spreadsheet_id, "NUEVO1")
  expect_true(guardado$traslado_pendiente)
  expect_length(g$escrituras, 0L)  # nada sembrado todavía
  crear <- function() sum(vapply(d$llamadas, function(x) identical(x$url, "https://sheets.googleapis.com/v4/spreadsheets"), TRUE))
  expect_identical(crear(), 1L)

  r <- collection_telefonica_sheets_generar(sid)
  expect_identical(crear(), 1L)  # no se creó otro
  expect_identical(r$spreadsheet_id, "NUEVO1")
  expect_false(r$creado)
  patches <- Filter(function(x) identical(x$method, "PATCH"), d$llamadas)
  expect_length(patches, 2L)
  expect_match(patches[[2]]$url, "files/NUEVO1?addParents=CARPETA1&removeParents=RAIZ0", fixed = TRUE)
  expect_identical(vapply(r$hojas, `[[`, "", "accion"), rep("sembrada", 4L))
  guardado <- session_get(sid)$material_telefonica_sheets
  expect_null(guardado$traslado_pendiente)
  expect_null(guardado$hoja_inicial)
  expect_identical(guardado$carpeta$id, "CARPETA1")
  borrados <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g$escrituras), function(w) {
    lapply(Filter(function(q) !is.null(q$deleteSheet), w$requests), function(q) q$deleteSheet$sheetId)
  }))
  expect_identical(unname(borrados), 0L)
})

test_that("un token sin permiso de Drive pide reconectar y no crea ningún documento", {
  sid <- .mbs_con_estudio(.mbs_sesion()); on.exit(session_delete(sid), add = TRUE)
  .mbs_doble()
  d <- .mbs_drive(sin_scope = TRUE)
  err <- tryCatch(collection_telefonica_sheets_generar(sid), api_error = function(e) e)
  expect_identical(err$code, "E_DRIVE_SCOPE")
  expect_false(any(vapply(d$llamadas, function(x) grepl("sheets.googleapis.com", x$url, fixed = TRUE), TRUE)))
  expect_null(session_get(sid)$material_telefonica_sheets)
})

test_that("sin nombre del estudio en la Ficha no se crea carpeta ni documento", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mbs_doble()
  d <- .mbs_drive()
  expect_identical(.mbs_code(collection_telefonica_sheets_generar(sid)), "E_COLLECTION_TELEFONICA_DRIVE_SIN_ESTUDIO")
  expect_length(d$llamadas, 0L)
})

test_that("un documento pegado a mano se completa al volver a generar: no se crea otro ni se mueve", {
  sid <- .mbs_con_estudio(.mbs_sesion()); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble(existentes = "Barrido")
  d <- .mbs_drive()
  collection_telefonica_sheets_sembrar(sid, enlace = "PEGADO1")
  r <- collection_telefonica_sheets_generar(sid)
  expect_false(r$creado)
  expect_identical(r$spreadsheet_id, "PEGADO1")
  expect_null(r$carpeta)
  expect_length(d$llamadas, 0L)
})

test_that("HTTP: POST /sheets/drive genera y responde el documento y su carpeta", {
  sid <- .mbs_con_estudio(.mbs_sesion()); on.exit(session_delete(sid), add = TRUE)
  .mbs_doble(existentes = "Hoja 1")
  .mbs_drive()
  pr <- mount_telefonica_drive(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  body <- '{"id": "telefonica.principal"}'
  raw_body <- charToRaw(body)
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  req <- as.environment(list(REQUEST_METHOD = "POST", PATH_INFO = "/api/recopiladores/campaigns/telefonica/sheets/drive",
                             QUERY_STRING = "", CONTENT_TYPE = "application/json", HTTP_X_PULSO_SESSION = sid,
                             HEADERS = c(`x-pulso-session` = sid), rook.input = input))
  res <- pr$call(req)
  out <- jsonlite::fromJSON(as.character(res$body), simplifyVector = FALSE)
  expect_identical(as.integer(res$status), 200L)
  expect_true(out$creado)
  expect_identical(out$url, "https://docs.google.com/spreadsheets/d/NUEVO1/edit")
  expect_identical(out$carpeta$url, "https://drive.google.com/drive/folders/CARPETA1")
})

test_that("Información queda protegida entera en el Sheets, también la de una campaña con sufijo", {
  sid <- .mbs_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- .mbs_doble()
  collection_telefonica_sheets_sembrar(sid, enlace = "DOC1")
  pedidos <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g$escrituras), function(w) w$requests), recursive = FALSE)
  # sheetId del doble: 100 + posición de la pestaña; Información es la segunda.
  info_id <- 100L + match("Información", g$tabs)
  hojas <- vapply(Filter(function(q) !is.null(q$addProtectedRange), pedidos), function(q) {
    r <- q$addProtectedRange$protectedRange$range
    if (length(r) == 1L) as.character(r$sheetId) else ""
  }, "")
  expect_true(as.character(info_id) %in% hojas)
})
