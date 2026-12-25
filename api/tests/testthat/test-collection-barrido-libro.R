# El libro de barrido de la etapa 4 (ADR 0155 §4): hojas Barrido, Información e Incidencias visibles,
# Listas y Control ocultas; "Teléfono de la encuesta" opcional; orden de columnas configurable y opciones
# de la hoja. Lo comparten la plantilla, la base de barrido y el Sheets (collection_barrido_libro.R).

.mbl_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.mbl_err <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.mbl_sesion <- function(...) {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, llave = "Código de usuario", estratos = list("Región", "Sexo"), telefonos = 2,
                                   responsables = list("Operador Uno", "Operador Dos"), muestra = 6, expected_revision = 0L, ...)
  sid
}

# Un Sheets falso: guarda las pestañas y cada pedido de escritura.
.mbl_sheets_doble <- function(existentes = character(0), env = parent.frame()) {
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

.mbl_path <- function(sid, r) { force(r); session_get(sid)$files[[r$file_id]]$path }  # registrar antes de leer
.mbl_cab <- function(path, hoja = "Barrido") names(openxlsx::read.xlsx(path, sheet = hoja, check.names = FALSE, sep.names = " "))
.mbl_hoja_xml <- function(path, hoja) {
  dir <- tempfile(); utils::unzip(path, exdir = dir)
  wb <- paste(readLines(file.path(dir, "xl/workbook.xml"), warn = FALSE), collapse = "")
  nombres <- regmatches(wb, gregexpr("<sheet [^>]*name=\"[^\"]*\"", wb))[[1]]
  k <- which(grepl(sprintf("name=\"%s\"", hoja), nombres, fixed = TRUE))
  paste(readLines(file.path(dir, sprintf("xl/worksheets/sheet%d.xml", k)), warn = FALSE), collapse = "")
}

test_that("la plantilla trae Barrido, Información, Incidencias, Listas y Control, con Listas y Control ocultas", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_telefonica_plantilla(sid)
  wb <- openxlsx::loadWorkbook(.mbl_path(sid, r))
  expect_identical(names(wb), c("Barrido", "Información", "Incidencias", "Listas", "Control"))
  expect_identical(unname(openxlsx::sheetVisibility(wb)), c("visible", "visible", "visible", "hidden", "hidden"))
  control <- openxlsx::read.xlsx(.mbl_path(sid, r), sheet = "Control", colNames = FALSE)
  expect_identical(control[[2]][control[[1]] == "plantilla"], COLLECTION_BARRIDO_PLANTILLA_VERSION)
  expect_identical(COLLECTION_BARRIDO_PLANTILLA_VERSION, "barrido_telefonico/v2")
})

test_that("Información existe siempre, con los cuatro campos arriba y la tabla Status y Definición debajo", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  # Un catálogo propio sin definiciones ya no deja el libro sin Información.
  collection_telefonica_config_put(sid, status = list(list(codigo = "ef", status = "Efectivo", clase = "efectiva"),
                                                      list(codigo = "contactar_despues", status = "Contactar después", clase = "pendiente")),
                                   fecha_campo = "  23-11 al 05-12 ", enlace_encuesta = "https://ee.kobotoolbox.org/x/abc",
                                   speech_whatsapp = "Hola, le escribimos\npor la encuesta.")
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  info <- openxlsx::read.xlsx(path, sheet = "Información", colNames = FALSE, skipEmptyRows = FALSE)
  expect_identical(info[[1]][1:4], c("Fecha de campo", "Encuesta", "Más información", "Speech de WhatsApp"))
  expect_identical(info[[2]][1:2], c("23-11 al 05-12", "https://ee.kobotoolbox.org/x/abc"))
  expect_true(is.na(info[[2]][3]))  # vacío: la celda queda vacía, sin relleno
  expect_identical(info[[2]][4], "Hola, le escribimos\npor la encuesta.")
  cab <- which(info[[1]] == "Status")
  expect_identical(unlist(info[cab, 1:2]), c(X1 = "Status", X2 = "Definición"))
  expect_identical(info[[1]][cab + 1:2], c("Efectivo", "Contactar después"))
  expect_true(all(is.na(info[[2]][cab + 1:2])))
  xml <- .mbl_hoja_xml(path, "Información")
  expect_match(xml, "<sheetProtection", fixed = TRUE)
  expect_match(xml, "<hyperlink ", fixed = TRUE)
})

test_that("los textos de Información se guardan recortados, vuelven en el GET y tienen tope", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  g0 <- collection_telefonica_config_get(sid)
  for (k in c("fecha_campo", "enlace_encuesta", "mas_informacion", "speech_whatsapp")) expect_identical(g0[[k]], "", info = k)
  g <- collection_telefonica_config_put(sid, mas_informacion = "  Coordinación: lunes a viernes  ")
  expect_identical(g$mas_informacion, "Coordinación: lunes a viernes")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, fecha_campo = strrep("a", 61))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, enlace_encuesta = strrep("a", 501))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, mas_informacion = strrep("a", 301))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, speech_whatsapp = strrep("a", 1001))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
})

test_that("Incidencias lleva Código, Detalle, Encargado y Fecha, editable y con la fecha validada", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  expect_identical(.mbl_cab(path, "Incidencias"), c("Código", "Detalle", "Encargado", "Fecha"))
  xml <- .mbl_hoja_xml(path, "Incidencias")
  expect_false(grepl("<sheetProtection", xml, fixed = TRUE))
  expect_match(xml, "type=\"date\"[^>]*sqref=\"D2:D", perl = TRUE)
})

test_that("Teléfono de la encuesta va apagado por defecto y se enciende con su lista y su validación", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_false(collection_telefonica_config_get(sid)$telefono_encuesta)
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  expect_false("Teléfono de la encuesta" %in% .mbl_cab(path))
  expect_false("Teléfono de la encuesta" %in% .mbl_cab(path, "Listas"))
  g <- collection_telefonica_config_put(sid, telefono_encuesta = TRUE)
  expect_true(g$telefono_encuesta)
  expect_true("Teléfono de la encuesta" %in% vapply(g$columnas, `[[`, "", "nombre"))
  path2 <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  cab <- .mbl_cab(path2)
  expect_identical(cab[match("Status", cab) + 1L], "Teléfono de la encuesta")
  listas <- openxlsx::read.xlsx(path2, sheet = "Listas", check.names = FALSE, sep.names = " ")
  expect_identical(stats::na.omit(listas[["Teléfono de la encuesta"]])[1:2], c("Teléfono 1", "Teléfono 2"))
  letra <- openxlsx::int2col(match("Teléfono de la encuesta", names(listas)))
  expect_match(.mbl_hoja_xml(path2, "Barrido"), sprintf("'Listas'!$%s$2:$%s$3", letra, letra), fixed = TRUE)
})

test_that("el GET devuelve la lista efectiva de columnas con grupo, protegida, incluida y fija", {
  sid <- .mbl_sesion(reemplazo = TRUE); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_config_get(sid)
  nombres <- vapply(g$columnas, `[[`, "", "nombre")
  expect_identical(nombres, c("Cod pulso", "Código de usuario", "Origen", "Tanda", "Nombre", "Teléfono 1", "Teléfono 2", "Región", "Sexo",
                              "Responsable", "Status", "Intentos", "Fecha", "Fecha de rellamada", "Hora de rellamada", "Observación",
                              "Reemplaza a", "Reemplazado por", "¿Se reemplaza con el respaldo?"))
  por <- stats::setNames(g$columnas, nombres)
  expect_identical(names(por[["Cod pulso"]]), c("nombre", "grupo", "protegida", "incluida", "fija"))
  expect_identical(por[["Región"]]$grupo, "base")
  expect_identical(por[["Responsable"]]$grupo, "asignacion")
  expect_identical(por[["Status"]]$grupo, "operador")
  expect_identical(por[["Reemplaza a"]]$grupo, "reemplazo")
  expect_false(por[["Status"]]$protegida)
  expect_true(por[["Responsable"]]$protegida)
  for (f in c("Cod pulso", "Código de usuario", "Origen", "Responsable", "Status", "Intentos", "Fecha")) expect_true(por[[f]]$fija, info = f)
  for (x in c("Teléfono 1", "Región")) expect_false(por[[x]]$fija, info = x)
  expect_true(all(vapply(g$columnas, `[[`, TRUE, "incluida")))
  expect_identical(g$opciones, list(ordenar_por = "codigo", proteger = TRUE, desplegable_status = TRUE,
                                    desplegable_responsable = TRUE, filtro = TRUE))
})

test_that("el orden de columnas se guarda con sus reglas y los tres productores lo siguen", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_config_get(sid)
  nombres <- vapply(g$columnas, `[[`, "", "nombre")
  nuevo <- c("Cod pulso", "Código de usuario", "Región", "Nombre", "Teléfono 1", "Teléfono 2", "Sexo",
             "Responsable", "Status", "Intentos", "Fecha", "Fecha de rellamada", "Hora de rellamada", "Observación")
  pedido <- lapply(nuevo, function(n) list(nombre = n, incluida = !identical(n, "Sexo")))
  r <- collection_telefonica_config_put(sid, columnas = pedido)
  expect_identical(vapply(r$columnas, `[[`, "", "nombre"), nuevo)
  expect_false(r$columnas[[match("Sexo", nuevo)]]$incluida)
  esperado <- setdiff(nuevo, "Sexo")
  expect_identical(.mbl_cab(.mbl_path(sid, collection_telefonica_plantilla(sid))), esperado)
  # Las reglas: mismos nombres, Cod pulso primero y ninguna fija fuera.
  a_lista <- function(v, fuera = character(0)) lapply(v, function(n) list(nombre = n, incluida = !n %in% fuera))
  e <- .mbl_err(collection_telefonica_config_put(sid, columnas = a_lista(c(nuevo[2], nuevo[1], nuevo[-(1:2)]))))
  expect_identical(e$code, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA"); expect_equal(e$status, 422)
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, columnas = a_lista(nuevo, "Status"))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, columnas = a_lista(nuevo[-3]))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, columnas = a_lista(c(nuevo, "Otra")))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, columnas = a_lista(c(nuevo, "Región")))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(vapply(collection_telefonica_config_get(sid)$columnas, `[[`, "", "nombre"), nuevo)
  # Un estrato nuevo entra junto a su grupo, sin error; uno que ya no existe se quita.
  g2 <- collection_telefonica_config_put(sid, estratos = list("Región", "Sexo", "Grupo de edad"))
  expect_identical(vapply(g2$columnas, `[[`, "", "nombre"),
                   c("Cod pulso", "Código de usuario", "Región", "Nombre", "Teléfono 1", "Teléfono 2", "Sexo", "Grupo de edad",
                     "Responsable", "Status", "Intentos", "Fecha", "Fecha de rellamada", "Hora de rellamada", "Observación"))
  g3 <- collection_telefonica_config_put(sid, estratos = list("Sexo", "Grupo de edad"))
  expect_false("Región" %in% vapply(g3$columnas, `[[`, "", "nombre"))
  expect_false(g3$columnas[[match("Sexo", vapply(g3$columnas, `[[`, "", "nombre"))]]$incluida)
  # El Sheets siembra el mismo orden, sin la excluida.
  g <- .mbl_sheets_doble()
  collection_telefonica_sheets_sembrar(sid, enlace = "DOC1")
  cab <- unlist(Filter(function(w) identical(w$tipo, "values"), g$escrituras)[[1]]$body$data[[1]]$values[[1]])
  expect_identical(cab, c("Cod pulso", "Código de usuario", "Nombre", "Teléfono 1", "Teléfono 2", "Grupo de edad",
                          "Responsable", "Status", "Intentos", "Fecha", "Fecha de rellamada", "Hora de rellamada", "Observación"))
  # En un mismo PUT, `columnas` puede traer la lista que deja el cambio (con el estrato nuevo en su sitio)...
  despues <- c("Cod pulso", "Código de usuario", "Edad", "Nombre", "Teléfono 1", "Teléfono 2", "Sexo", "Grupo de edad",
               "Responsable", "Status", "Intentos", "Fecha", "Fecha de rellamada", "Hora de rellamada", "Observación")
  g4 <- collection_telefonica_config_put(sid, estratos = list("Sexo", "Grupo de edad", "Edad"), columnas = a_lista(despues))
  expect_identical(vapply(g4$columnas, `[[`, "", "nombre"), despues)
  # ...o la que tenía la pantalla al abrir: lo que el PUT agrega entra junto a su grupo.
  g5 <- collection_telefonica_config_put(sid, telefono_encuesta = TRUE, columnas = a_lista(despues))
  expect_identical(vapply(g5$columnas, `[[`, "", "nombre"), append(despues, "Teléfono de la encuesta", after = match("Status", despues)))
})

test_that("opciones: sin protección, sin desplegables y sin filtro cuando se apagan", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  xml <- .mbl_hoja_xml(path, "Barrido")
  expect_match(xml, "<sheetProtection", fixed = TRUE)
  expect_match(xml, "<autoFilter ref=\"A1:", fixed = TRUE)
  expect_match(xml, "'Listas'!", fixed = TRUE)
  r <- collection_telefonica_config_put(sid, opciones = list(proteger = FALSE, desplegable_status = FALSE,
                                                             desplegable_responsable = FALSE, filtro = FALSE))
  expect_identical(r$opciones$ordenar_por, "codigo")
  expect_false(r$opciones$proteger)
  xml2 <- .mbl_hoja_xml(.mbl_path(sid, collection_telefonica_plantilla(sid)), "Barrido")
  expect_false(grepl("<sheetProtection", xml2, fixed = TRUE))
  expect_false(grepl("<autoFilter", xml2, fixed = TRUE))
  expect_false(grepl("'Listas'!", xml2, fixed = TRUE))
  # Las demás validaciones siguen.
  expect_match(xml2, "type=\"whole\"", fixed = TRUE)
  # Un valor que no es opción es 422; una opción ausente no cambia.
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, opciones = list(ordenar_por = "Distrito"))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(.mbl_code(collection_telefonica_config_put(sid, opciones = list(filtro = "a veces"))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  r2 <- collection_telefonica_config_put(sid, opciones = list(ordenar_por = "Región"))
  expect_identical(r2$opciones$ordenar_por, "Región")
  expect_false(r2$opciones$filtro)
  # El estrato que deja de existir vuelve a "codigo".
  r3 <- collection_telefonica_config_put(sid, estratos = list("Sexo"))
  expect_identical(r3$opciones$ordenar_por, "codigo")
})

test_that("la fila con Status Contactar después se resalta y se mantiene la regla de falta Status", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  cab <- .mbl_cab(path)
  l <- openxlsx::int2col(match("Status", cab))
  xml <- .mbl_hoja_xml(path, "Barrido")
  expect_match(xml, sprintf("<conditionalFormatting sqref=\"A2:%s7\">", openxlsx::int2col(length(cab))), fixed = TRUE)
  expect_match(xml, sprintf("$%s2=&quot;Contactar después&quot;", l), fixed = TRUE)
  expect_match(xml, sprintf("AND($%s2=&quot;&quot;", l), fixed = TRUE)
})

test_that("una configuración guardada antes de la etapa 4 se lee con los valores por defecto", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido")
  vieja <- list(schema = MATERIAL_TELEFONICA_CONFIG_SCHEMA, campaign_id = "telefonica.principal", llave = "Código",
                estratos = list("Región"), telefonos = 2L, responsables = list("Agente Dos"), revision = 3L)
  session_set(sid, "material_telefonica_config", vieja)
  g <- collection_telefonica_config_get(sid)
  expect_false(g$telefono_encuesta)
  for (k in c("fecha_campo", "enlace_encuesta", "mas_informacion", "speech_whatsapp")) expect_identical(g[[k]], "", info = k)
  expect_identical(g$opciones$ordenar_por, "codigo")
  expect_true(g$opciones$proteger)
  expect_identical(vapply(g$columnas, `[[`, "", "nombre")[1:2], c("Cod pulso", "Código"))
  expect_false("Teléfono de la encuesta" %in% vapply(g$columnas, `[[`, "", "nombre"))
  expect_true(nzchar(collection_telefonica_plantilla(sid)$file_id))
})

test_that("el Sheets siembra Barrido, Información, Incidencias y Listas oculta, con resaltado, filtro y protección", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, enlace_encuesta = "https://ee.kobotoolbox.org/x/abc", speech_whatsapp = "Hola")
  g <- .mbl_sheets_doble()
  r <- collection_telefonica_sheets_sembrar(sid, enlace = "DOC1")
  expect_identical(vapply(r$hojas, `[[`, "", "hoja"), c("Barrido", "Información", "Incidencias", "Listas"))
  altas <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g$escrituras), function(w) w$requests), recursive = FALSE)
  add <- Filter(function(q) !is.null(q$addSheet), altas)
  ocultas <- vapply(add, function(q) isTRUE(q$addSheet$properties$hidden), TRUE)
  expect_identical(stats::setNames(ocultas, vapply(add, function(q) q$addSheet$properties$title, "")),
                   c(Barrido = FALSE, `Información` = FALSE, Incidencias = FALSE, Listas = TRUE))
  valores <- Filter(function(w) identical(w$tipo, "values"), g$escrituras)[[1]]$body$data
  rango <- function(h) Filter(function(d) identical(d$range, sprintf("'%s'", h)), valores)[[1]]$values
  expect_identical(unlist(rango("Incidencias")[[1]]), c("Código", "Detalle", "Encargado", "Fecha"))
  info <- rango("Información")
  expect_identical(vapply(info[1:4], function(f) f[[1]], ""), c("Fecha de campo", "Encuesta", "Más información", "Speech de WhatsApp"))
  expect_identical(info[[2]][[2]], "https://ee.kobotoolbox.org/x/abc")
  cf <- Filter(function(q) !is.null(q$addConditionalFormatRule), altas)
  expect_length(cf, 1L)
  expect_match(cf[[1]]$addConditionalFormatRule$rule$booleanRule$condition$values[[1]]$userEnteredValue, "=\\$[A-Z]+2=\"Contactar después\"")
  expect_length(Filter(function(q) !is.null(q$setBasicFilter), altas), 1L)
  protegidos <- Filter(function(q) !is.null(q$addProtectedRange), altas)
  expect_gt(length(protegidos), 0L)
  hoja_id <- function(h) 100L + match(h, g$tabs)
  ids <- vapply(protegidos, function(q) as.integer(q$addProtectedRange$protectedRange$range$sheetId), 1L)
  expect_true(hoja_id("Información") %in% ids)
  expect_true(hoja_id("Barrido") %in% ids)
  # Sin protección ni filtro, no hay rangos protegidos en el Barrido ni filtro.
  sid2 <- .mbl_sesion(); on.exit(session_delete(sid2), add = TRUE)
  collection_telefonica_config_put(sid2, opciones = list(proteger = FALSE, filtro = FALSE, desplegable_status = FALSE))
  g2 <- .mbl_sheets_doble()
  collection_telefonica_sheets_sembrar(sid2, enlace = "DOC2")
  altas2 <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), g2$escrituras), function(w) w$requests), recursive = FALSE)
  ids2 <- vapply(Filter(function(q) !is.null(q$addProtectedRange), altas2), function(q) as.integer(q$addProtectedRange$protectedRange$range$sheetId), 1L)
  expect_false((100L + match("Barrido", g2$tabs)) %in% ids2)
  expect_length(Filter(function(q) !is.null(q$setBasicFilter), altas2), 0L)
  col_status <- match("Status", unlist(Filter(function(w) identical(w$tipo, "values"), g2$escrituras)[[1]]$body$data[[1]]$values[[1]]))
  val_cols <- vapply(Filter(function(q) !is.null(q$setDataValidation), altas2), function(q) as.integer(q$setDataValidation$range$startColumnIndex), 1L)
  expect_false((col_status - 1L) %in% val_cols)
})

test_that("HTTP: el PUT lleva las claves nuevas hasta el motor", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  g <- .hre_call(pr, sid, "GET", "/api/recopiladores/campaigns/telefonica/config", query = "id=telefonica.principal")
  orden <- lapply(g$body$columnas, function(c) list(nombre = c$nombre, incluida = !identical(c$nombre, "Sexo")))
  p <- .hre_call(pr, sid, "PUT", "/api/recopiladores/campaigns/telefonica/config", body = .hre_json(list(
    id = "telefonica.principal", fecha_campo = "23-11 al 05-12", enlace_encuesta = "https://x.org/e", mas_informacion = "Nota",
    speech_whatsapp = "Hola", telefono_encuesta = TRUE, columnas = orden, opciones = list(ordenar_por = "responsable", filtro = FALSE))))
  expect_identical(p$status, 200L)
  expect_identical(p$body$fecha_campo, "23-11 al 05-12")
  expect_identical(p$body$speech_whatsapp, "Hola")
  expect_true(p$body$telefono_encuesta)
  expect_identical(p$body$opciones$ordenar_por, "responsable")
  expect_false(p$body$opciones$filtro)
  sexo <- Find(function(c) identical(c$nombre, "Sexo"), p$body$columnas)
  expect_false(sexo$incluida)
  # Lo guardado vuelve en un GET aparte: el router no se come ninguna clave nueva.
  g2 <- .hre_call(pr, sid, "GET", "/api/recopiladores/campaigns/telefonica/config", query = "id=telefonica.principal")
  expect_identical(g2$status, 200L)
  for (k in c("fecha_campo", "enlace_encuesta", "mas_informacion", "speech_whatsapp")) {
    expect_identical(g2$body[[k]], p$body[[k]], info = k)
    expect_true(nzchar(g2$body[[k]]), info = k)
  }
  expect_true(g2$body$telefono_encuesta)
  expect_identical(g2$body$opciones, list(ordenar_por = "responsable", proteger = TRUE, desplegable_status = TRUE,
                                          desplegable_responsable = TRUE, filtro = FALSE))
  nombres_g2 <- vapply(g2$body$columnas, `[[`, "", "nombre")
  expect_true("Teléfono de la encuesta" %in% nombres_g2)
  expect_false(g2$body$columnas[[match("Sexo", nombres_g2)]]$incluida)
  mal <- .hre_call(pr, sid, "PUT", "/api/recopiladores/campaigns/telefonica/config",
                   body = .hre_json(list(id = "telefonica.principal", columnas = rev(orden))))
  expect_identical(mal$status, 422L)
  expect_identical(mal$body$error$code, "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
})

test_that("las tres columnas del reemplazo se llenan en campo: editables en el xlsx y fuera de los rangos protegidos del Sheets", {
  sid <- .mbl_sesion(reemplazo = TRUE, backup = 2); on.exit(session_delete(sid), add = TRUE)
  reemplazo <- c("Reemplaza a", "Reemplazado por", "¿Se reemplaza con el respaldo?")
  g <- collection_telefonica_config_get(sid)
  por <- stats::setNames(g$columnas, vapply(g$columnas, `[[`, "", "nombre"))
  for (x in reemplazo) expect_false(por[[x]]$protegida, info = x)
  for (x in c("Origen", "Tanda", "Responsable", "Cod pulso")) expect_true(por[[x]]$protegida, info = x)
  # xlsx: las celdas del cuerpo de esas columnas llevan un estilo con locked="0"; las de Origen, no.
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  cab <- .mbl_cab(path)
  dir <- tempfile(); utils::unzip(path, exdir = dir)
  estilos <- paste(readLines(file.path(dir, "xl/styles.xml"), warn = FALSE), collapse = "")
  xfs <- regmatches(estilos, regexpr("<cellXfs.*?</cellXfs>", estilos))
  xf <- regmatches(xfs, gregexpr("<xf [^>]*(/>|>.*?</xf>)", xfs))[[1]]
  desbloqueado <- grepl("locked=\"0\"", xf)
  xml <- .mbl_hoja_xml(path, "Barrido")
  bloqueada <- function(nombre) {
    ref <- sprintf("%s2", openxlsx::int2col(match(nombre, cab)))
    s <- regmatches(xml, regexpr(sprintf("<c r=\"%s\"[^>]*>", ref), xml))
    # Sin celda o sin atributo s, la celda usa el estilo 0, que en Excel va bloqueado.
    k <- if (length(s) && grepl(" s=\"[0-9]+\"", s)) as.integer(sub(".* s=\"([0-9]+)\".*", "\\1", s)) else 0L
    !desbloqueado[k + 1L]
  }
  for (x in reemplazo) expect_false(bloqueada(x), info = x)
  for (x in c("Origen", "Responsable")) expect_true(bloqueada(x), info = x)
  # Sheets: ningún rango protegido del cuerpo cubre las tres columnas; Origen sí queda cubierta.
  d <- .mbl_sheets_doble()
  collection_telefonica_sheets_sembrar(sid, enlace = "DOCR")
  altas <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), d$escrituras), function(w) w$requests), recursive = FALSE)
  cabecera <- unlist(Filter(function(w) identical(w$tipo, "values"), d$escrituras)[[1]]$body$data[[1]]$values[[1]])
  barrido <- 100L + match("Barrido", d$tabs)
  cuerpo <- Filter(function(q) { r <- q$addProtectedRange$protectedRange$range
    !is.null(r) && identical(as.integer(r$sheetId), barrido) && identical(as.integer(r$startRowIndex), 1L) }, altas)
  cubiertas <- unlist(lapply(cuerpo, function(q) { r <- q$addProtectedRange$protectedRange$range; seq(r$startColumnIndex + 1L, r$endColumnIndex) }))
  for (x in reemplazo) expect_false(match(x, cabecera) %in% cubiertas, info = x)
  expect_true(match("Origen", cabecera) %in% cubiertas)
})

test_that("el resaltado de Contactar después es el amarillo de la vista previa (--pulso-warn-border)", {
  sid <- .mbl_sesion(); on.exit(session_delete(sid), add = TRUE)
  path <- .mbl_path(sid, collection_telefonica_plantilla(sid))
  dir <- tempfile(); utils::unzip(path, exdir = dir)
  estilos <- paste(readLines(file.path(dir, "xl/styles.xml"), warn = FALSE), collapse = "")
  expect_match(estilos, "FFF0D799", fixed = TRUE)
  expect_false(grepl("DCEBFA", estilos, fixed = TRUE))
  d <- .mbl_sheets_doble()
  collection_telefonica_sheets_sembrar(sid, enlace = "DOCC")
  altas <- unlist(lapply(Filter(function(w) identical(w$tipo, "batch"), d$escrituras), function(w) w$requests), recursive = FALSE)
  cf <- Filter(function(q) !is.null(q$addConditionalFormatRule), altas)[[1]]$addConditionalFormatRule$rule$booleanRule$format$backgroundColor
  expect_equal(unlist(cf), c(red = 0xF0, green = 0xD7, blue = 0x99) / 255)
  # La vista previa usa el mismo token.
  css <- file.path(testthat::test_path("..", "..", ".."), "frontend/src/features/recopiladores/telefonica/libro.css")
  tokens <- file.path(testthat::test_path("..", "..", ".."), "frontend/src/app/tokens.css")
  skip_if_not(file.exists(css) && file.exists(tokens), "sin el árbol del frontend")
  regla <- grep("is-resaltada", readLines(css, warn = FALSE), value = TRUE)
  expect_true(any(grepl("var(--pulso-warn-border)", regla, fixed = TRUE)))
  expect_true(any(grepl("--pulso-warn-border: #f0d799;", readLines(tokens, warn = FALSE), fixed = TRUE)))
})
