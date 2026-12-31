# Material de campo › Traer de otro estudio (ADR 0167): qué se ofrece, qué se copia, qué nunca viaja, todo o nada y
# deshacer. Sin red; estudios sintéticos.

.tr_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.tr_ids <- function(p) vapply(p$piezas, `[[`, "", "id")
.tr_pieza <- function(p, id) Find(function(x) identical(x$id, id), p$piezas)
.tr_rev <- function(sid) as.integer(session_get(sid)$collection_state$state_revision %||% 0L)

.tr_pasos <- list(list(id = "a", titulo = "Saludo", texto = "Hola, {{Nombre}}."), list(id = "b", titulo = "Cierre", texto = "Gracias."))
.tr_status <- list(list(codigo = "ef", status = "Completa", clase = "efectiva", definicion = "Entrevista terminada."),
                   list(codigo = "bz", status = "Buzón de voz", clase = "no_contacto", definicion = "Entró al buzón."))

# Un estudio de origen con telefónica configurada, un correo con recordatorio y una sección guardada.
.tr_origen <- function() {
  sid <- .cmail_fx_session(logos = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido 2025")
  collection_telefonica_guion_put(sid, .MCAMP_TELEFONICA_ID, 0L, pasos = .tr_pasos, objeciones = list())
  collection_telefonica_config_put(sid, .MCAMP_TELEFONICA_ID, status = .tr_status, responsables = list("Operadora Secreta"),
                                   muestra = 300L, enlace_encuesta = "https://encuesta-2025.example/x", speech_whatsapp = "Buenas tardes")
  .cmail_fx_mail_image(sid, "premio.png")
  r <- collection_mail_campaign_create(sid, .tr_rev(sid), "Invitación 2025", preset_id = "recuperacion_estudiantes_v1")
  st <- session_get(sid)$collection_state
  k <- length(st$mail_campaigns$campaigns)
  st$mail_campaigns$campaigns[[k]]$sends <- list(
    list(send_id = "invitacion", kind = "invitacion", label = "Invitación", audience = "todos", date = "2025-04-01"),
    list(send_id = "recordatorio-1", kind = "recordatorio", label = "Recordatorio 1", audience = "sin_respuesta",
         date = "2025-04-08", subject = "Todavía puede responder", collector_label = "COL-9"))
  session_set(sid, "collection_state", st)
  path <- tempfile(fileext = ".pulso")
  build_pulso(sid, path, project_name = "Estudio 2025")
  session_delete(sid)
  path
}

test_that("peek ofrece lo que el equipo escribió, con destino, y no toca este estudio", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  antes <- session_get(sid)
  p <- collection_traer_peek(sid, src)
  expect_identical(session_get(sid), antes)
  expect_identical(p$estudio, "Estudio 2025")
  expect_true(all(c("guion:telefonica.principal", "status:telefonica.principal", "textos:telefonica.principal") %in% .tr_ids(p)))
  # Sin campaña telefónica aquí, el destino es una nueva: no hay que salir a crearla antes.
  g <- .tr_pieza(p, "guion:telefonica.principal")
  expect_identical(vapply(g$destinos, `[[`, "", "id"), "nueva")
  expect_identical(g$resumen, "2 pasos y 0 objeciones")
  # Ni operadores ni enlaces ni casos en lo que se ofrece.
  expect_false(grepl("Operadora Secreta|encuesta-2025|COL-9|2025-04", jsonlite::toJSON(p, auto_unbox = TRUE, null = "null")))
})

test_that("copiar crea la campaña que falta una sola vez y no trae operadores, casos ni enlace", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  out <- collection_traer(sid, src, list(list(id = "guion:telefonica.principal", destino = "nueva"),
                                         list(id = "status:telefonica.principal", destino = "nueva"),
                                         list(id = "textos:telefonica.principal", destino = "nueva")))
  expect_identical(out$creadas, 1L)
  expect_identical(unlist(out$campanas), .MCAMP_TELEFONICA_ID)
  g <- collection_telefonica_guion_get(sid)
  expect_identical(vapply(g$pasos, `[[`, "", "titulo"), c("Saludo", "Cierre"))
  cfg <- .mtel_config(session_get(sid), .MCAMP_TELEFONICA_ID)
  expect_identical(vapply(cfg$status, `[[`, "", "status"), c("Completa", "Buzón de voz"))
  expect_identical(cfg$speech_whatsapp, "Buenas tardes")
  expect_length(cfg$responsables, 0L)
  expect_identical(cfg$muestra, 0L)
  expect_identical(cfg$enlace_encuesta, "")
  # Copiado una vez, la segunda lectura dice que ya es igual.
  expect_true(.tr_pieza(collection_traer_peek(sid, src), "guion:telefonica.principal")$destinos[[1]]$igual)
})

test_that("un correo llega como campaña nueva, con sus recordatorios y sin fechas ni recopilador", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  p <- collection_traer_peek(sid, src)
  id <- Find(function(x) grepl("^correo:invitacion-2025", x), .tr_ids(p))
  expect_identical(.tr_pieza(p, id)$resumen, "Invitación y 1 recordatorio")
  n <- length(.cmail_campaigns_of(.mcamp_state(session_get(sid)))$campaigns)
  collection_traer(sid, src, list(list(id = id, destino = "nueva")))
  camps <- .cmail_campaigns_of(.mcamp_state(session_get(sid)))$campaigns
  expect_length(camps, n + 1L)
  c <- camps[[n + 1L]]
  expect_identical(c$name, "Invitación 2025")
  expect_identical(c$sends[[2]]$subject, "Todavía puede responder")
  expect_null(c$sends[[2]]$date)
  expect_null(c$sends[[2]]$collector_label)
  # Las imágenes que nombra existen en este estudio.
  expect_true(all(.cmail_image_ids(c$template) %in% names(.cmail_image_latest(session_get(sid)$files))))
})

test_that("si una pieza falla no queda nada a medias", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  antes <- session_get(sid)
  expect_identical(.tr_code(collection_traer(sid, src, list(list(id = "guion:telefonica.principal", destino = "nueva"),
                                                            list(id = "guion:no-existe", destino = "nueva")))),
                   "E_COLLECTION_TRAER_NO_ESTA")
  expect_identical(session_get(sid)$material_campaigns, antes$material_campaigns)
  expect_null(session_get(sid)$material_telefonica_guion)
  expect_identical(.tr_code(collection_traer(sid, src, list(list(id = "guion:telefonica.principal", destino = "otra")))),
                   "E_COLLECTION_TRAER_INVALIDO")
  expect_identical(.tr_code(collection_traer(sid, src, list())), "E_COLLECTION_TRAER_INVALIDO")
})

test_that("deshacer devuelve lo de antes con la revisión por delante; con una edición encima, avisa", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido 2026")
  collection_telefonica_guion_put(sid, NULL, 0L, pasos = list(list(id = "x", titulo = "Propio", texto = "Hola.")), objeciones = list())
  pieza <- list(list(id = "guion:telefonica.principal", destino = .MCAMP_TELEFONICA_ID))
  expect_identical(.tr_pieza(collection_traer_peek(sid, src), pieza[[1]]$id)$destinos[[1]]$actual, "1 paso y 0 objeciones")
  out <- collection_traer(sid, src, pieza)
  expect_identical(collection_telefonica_guion_get(sid)$revision, 2L)
  collection_traer_deshacer(sid, out$deshacer)
  g <- collection_telefonica_guion_get(sid)
  expect_identical(g$pasos[[1]]$titulo, "Propio")
  expect_identical(g$revision, 3L)
  expect_identical(.tr_code(collection_traer_deshacer(sid, out$deshacer)), "E_COLLECTION_TRAER_SIN_DESHACER")
  out <- collection_traer(sid, src, pieza)
  collection_telefonica_guion_put(sid, NULL, 4L, objeciones = list(list(id = "o", objecion = "No", respuesta = "Gracias.")))
  expect_identical(.tr_code(collection_traer_deshacer(sid, out$deshacer)), "E_COLLECTION_TRAER_CAMBIO")
})

test_that("los códigos, el formato y el contacto llegan a la campaña territorial", {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  a <- .hre_session(); hojas_ruta_enviar(a); collection_campaign_create(a, "territorial", "UMP 2025")
  collection_territorial_formatos_put(a, rotulos = list(`2` = "Vivienda en construcción"), columna_criterio = "Cursa estudios",
                                      propios = list(list(codigo = 10, rotulo = "Perro en la vivienda")))
  collection_territorial_contacto_put(a, NULL, "Ana Ríos", "999 888 777", "ana@example.org")
  src <- tempfile(fileext = ".pulso"); build_pulso(a, src, project_name = "UMP 2025"); session_delete(a)
  sid <- .hre_session(); hojas_ruta_enviar(sid)
  on.exit({ session_delete(sid); unlink(src, force = TRUE) }, add = TRUE)
  piezas <- lapply(c("codigos", "formatos", "contacto"), function(k) list(id = paste0(k, ":territorial.principal"), destino = "nueva"))
  out <- collection_traer(sid, src, piezas)
  expect_identical(out$creadas, 1L)
  f <- collection_territorial_formatos_get(sid)
  expect_identical(f$rotulos[["2"]], "Vivienda en construcción")
  expect_identical(f$propios[[1]]$rotulo, "Perro en la vivienda")
  expect_identical(f$columna_criterio, "Cursa estudios")
  expect_identical(collection_territorial_contacto_get(sid)$contacto$nombre, "Ana Ríos")
})

test_that("sin ruta se copia entre campañas telefónicas del estudio, nunca sobre la misma", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Ronda 1")
  collection_telefonica_guion_put(sid, NULL, 0L, pasos = .tr_pasos, objeciones = list())
  p <- collection_traer_peek(sid)
  expect_true(p$propio)
  expect_length(p$piezas[[1]]$destinos, 0L)
  expect_match(p$piezas[[1]]$motivo, "otra campaña")
  reg <- session_get(sid)$material_campaigns
  reg$campaigns[[2]] <- utils::modifyList(reg$campaigns[[1]], list(id = "telefonica.docentes-r2", name = "Ronda 2"))
  session_set(sid, "material_campaigns", reg)
  collection_traer(sid, NULL, list(list(id = "guion:telefonica.principal", destino = "telefonica.docentes-r2")))
  expect_identical(collection_telefonica_guion_get(sid, "telefonica.docentes-r2")$pasos[[2]]$titulo, "Cierre")
})

test_that("la ruta HTTP responde y el archivo abierto no se ofrece como origen", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_collection_traer(plumber::pr())
  r <- .cmail_fx_call(pr, sid, "POST", "/api/recopiladores/traer/peek", jsonlite::toJSON(list(path = src), auto_unbox = TRUE))
  expect_identical(r$status, 200L)
  session_set(sid, "project_path", normalizePath(src))
  expect_identical(.tr_code(collection_traer_peek(sid, src)), "E_COLLECTION_TRAER_INVALIDO")
})

test_that("un texto que el otro estudio no tiene no borra el de esta campaña", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido 2026")
  collection_telefonica_config_put(sid, .MCAMP_TELEFONICA_ID, mas_informacion = "Central telefónica del estudio")
  d <- .tr_pieza(collection_traer_peek(sid, src), "textos:telefonica.principal")$destinos[[1]]
  expect_identical(d$actual, "")
  collection_traer(sid, src, list(list(id = "textos:telefonica.principal", destino = .MCAMP_TELEFONICA_ID)))
  cfg <- .mtel_config(session_get(sid), .MCAMP_TELEFONICA_ID)
  expect_identical(cfg$mas_informacion, "Central telefónica del estudio")
  expect_identical(cfg$speech_whatsapp, "Buenas tardes")
  expect_true(.tr_pieza(collection_traer_peek(sid, src), "textos:telefonica.principal")$destinos[[1]]$igual)
})

test_that("un correo reemplaza al de una campaña que no salió y conserva su nombre, sus fechas y sus envíos de más", {
  src <- .tr_origen(); on.exit(unlink(src, force = TRUE), add = TRUE)
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  creado <- collection_mail_campaign_create(sid, .tr_rev(sid), "Invitación 2026", preset_id = "recuperacion_estudiantes_v1")
  destino <- paste0("correo.", creado$campaign$campaign_id)
  poner <- function(cambio) {
    st <- session_get(sid)$collection_state
    k <- match(creado$campaign$campaign_id, vapply(st$mail_campaigns$campaigns, `[[`, "", "campaign_id"))
    st$mail_campaigns$campaigns[[k]]$sends <- cambio
    session_set(sid, "collection_state", st)
  }
  invitacion <- list(send_id = "invitacion", kind = "invitacion", label = "Invitación", audience = "todos", date = "2026-04-01", subject = "Asunto de aquí")
  poner(list(invitacion))
  p <- collection_traer_peek(sid, src)
  id <- Find(function(x) grepl("^correo:invitacion-2025", x), .tr_ids(p))
  d <- Find(function(x) identical(x$id, destino), .tr_pieza(p, id)$destinos)
  expect_false(d$igual)
  expect_true(nzchar(d$actual))
  n <- length(.cmail_campaigns_of(.mcamp_state(session_get(sid)))$campaigns)
  collection_traer(sid, src, list(list(id = id, destino = destino)))
  camps <- .cmail_campaigns_of(.mcamp_state(session_get(sid)))$campaigns
  expect_length(camps, n)
  c <- .mtr_correo_por_id(session_get(sid), destino)
  expect_identical(c$name, "Invitación 2026")
  expect_identical(c$sends[[1]]$date, "2026-04-01")
  expect_null(c$sends[[1]]$subject)
  expect_identical(c$sends[[2]]$subject, "Todavía puede responder")
  expect_null(c$sends[[2]]$date)
  expect_null(c$sends[[2]]$collector_label)
  # Con un envío exportado deja de ser un destino.
  poner(list(utils::modifyList(invitacion, list(last_export_at = "2026-04-01T10:00:00Z", last_export_platform = "mailchimp"))))
  p <- collection_traer_peek(sid, src)
  expect_false(destino %in% vapply(.tr_pieza(p, id)$destinos, `[[`, "", "id"))
})

test_that("las columnas del libro llegan sin los estratos que aquí no existen", {
  a <- session_create()
  collection_campaign_create(a, "telefonica", "Barrido 2025")
  collection_telefonica_config_put(a, .MCAMP_TELEFONICA_ID, estratos = list("Sede"))
  ef <- .mbl_columnas_efectivas(.mtel_config(session_get(a), .MCAMP_TELEFONICA_ID))
  cols <- lapply(ef, function(c) list(nombre = c$nombre, incluida = c$incluida && !identical(c$nombre, "Teléfono 2")))
  collection_telefonica_config_put(a, .MCAMP_TELEFONICA_ID, columnas = cols, opciones = list(ordenar_por = "Sede", filtro = FALSE))
  src <- tempfile(fileext = ".pulso"); build_pulso(a, src, project_name = "Estudio 2025"); session_delete(a)
  sid <- session_create(); on.exit({ session_delete(sid); unlink(src, force = TRUE) }, add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido 2026")
  id <- "libro:telefonica.principal"
  expect_false(.tr_pieza(collection_traer_peek(sid, src), id)$destinos[[1]]$igual)
  collection_traer(sid, src, list(list(id = id, destino = .MCAMP_TELEFONICA_ID)))
  cfg <- .mtel_config(session_get(sid), .MCAMP_TELEFONICA_ID)
  expect_identical(unlist(cfg$columnas_excluidas), "Teléfono 2")
  expect_false("Sede" %in% unlist(cfg$columnas_orden))
  expect_identical(cfg$opciones$ordenar_por, "codigo")
  expect_false(cfg$opciones$filtro)
  expect_true(.tr_pieza(collection_traer_peek(sid, src), id)$destinos[[1]]$igual)
})

test_that("el correo de un público no se ofrece para otro público que el estudio también tiene", {
  rondas <- c("correo.est-r3" = "estudiantes/3", "correo.doc-r1" = "docentes/1", "correo.egr-r2" = "egresados/2")
  ds <- lapply(c("correo.est-r3", "correo.egr-r2", "correo.suelto"), function(id) list(id = id))
  ids <- function(ronda) vapply(.mtr_del_mismo_publico(list(pieza = "correo", ronda = ronda), ds, rondas), `[[`, "", "id")
  expect_identical(ids("estudiantes/1"), "correo.est-r3")
  expect_length(ids("docentes/1"), 0L)
  expect_length(ids("padres/1"), 3L)
  expect_length(ids(""), 3L)
})
