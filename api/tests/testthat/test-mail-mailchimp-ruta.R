# Correo › Entrega › Envío por Mailchimp (collection_mail_mailchimp_ruta.R): estado del recorrido, crear la
# audiencia, remitente en el proyecto, registro de la carga y de los borradores, y el permiso de Kobo para
# responder sin iniciar sesión. Sin red: Mailchimp (.mc_http), Kobo y las claves se reemplazan.

.cmail_fx_usar_plantilla_de_lista()

.mr_key <- paste0(strrep("c", 32), "-us21")
.mr_tokens <- function(provider, sid = NULL, ...) if (identical(provider, "mailchimp")) .mr_key else "kobo-token"
.mr_estado_token <- function(provider, sid = NULL, ...) {
  list(token = if (identical(provider, "mailchimp")) .mr_key else "", status = list(masked_token = "cccc…us21"))
}
.mr_ok <- function(body = list(), status = 200L) list(status = status, body = body, headers = list())
.mr_code <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  if (is.null(e)) NA_character_ else e$code
}
.mr_session <- function() {
  sid <- .cmail_fx_session()
  .cmail_fx_import(sid)
  invisible(utils::capture.output(.cmail_fx_completar(sid)))
  sid
}
.mr_cid <- function(sid) {
  s <- session_get(sid)
  .cmail_campaign_for(s, .collection_current(s), NULL)$campaign$campaign_id
}

# Mailchimp falso para el estado y la creación de audiencias.
.mr_server <- function(lists = list(list(id = "lst1", name = "Estudiantes 2026", stats = list(member_count = 3L))),
                       dominios = list(list(domain = "ejemplo.org", verified = TRUE)),
                       crear = function(body) .mr_ok(list(id = "nueva1", name = body$name)),
                       campana = .mr_ok(list(status = "save", send_time = "", emails_sent = 0L,
                                             recipients = list(recipient_count = 3L)))) {
  env <- new.env()
  env$calls <- list()
  env$http <- function(method, url, key, body = NULL) {
    env$calls[[length(env$calls) + 1L]] <- list(method = method, url = url, body = body)
    path <- sub("^https://us21\\.api\\.mailchimp\\.com/3\\.0", "", sub("\\?.*$", "", url))
    if (method == "GET" && path == "/lists") return(.mr_ok(list(lists = lists)))
    if (method == "POST" && path == "/lists") return(crear(body))
    if (method == "GET" && path == "/verified-domains") return(.mr_ok(list(domains = dominios)))
    if (method == "GET" && grepl("^/campaigns/[^/]+$", path)) return(campana)
    stop("llamada inesperada: ", method, " ", url)
  }
  env$of <- function(method, pattern) Filter(function(x) identical(x$method, method) && grepl(pattern, x$url), env$calls)
  env
}

test_that("estado sin conexión: dice qué falta sin llamar a Mailchimp y sin correos de participantes", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(.connections_token_state = function(...) list(token = "", status = list()),
                        .mc_http = function(...) stop("sin red"))
  e <- collection_mail_ruta_estado(sid)
  expect_false(e$conexiones$mailchimp$conectado)
  expect_false(e$conexiones$kobo$conectado)
  expect_identical(e$plataforma, "mailchimp")
  expect_identical(e$contactos$efectivos, 3L)
  expect_null(e$carga)
  expect_false(e$carga_desfasada)
  expect_identical(e$envios[[1]]$send_id, "invitacion")
  expect_null(e$envios[[1]]$borrador)
  expect_true(is.logical(e$envios[[1]]$revision$listo))
  expect_identical(e$envios[[1]]$enviado_at, "")
  expect_identical(e$remitente$pais, "PE")
  expect_false(any(grepl("@", unlist(e), fixed = TRUE)))
})

test_that("estado conectado: audiencia elegida con su nombre, dominios y correo de respuesta verificado", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  srv <- .mr_server()
  local_mocked_bindings(.connections_token_state = .mr_estado_token, .connections_token_require = .mr_tokens,
                        .mc_http = srv$http, .mc_sleep = function(...) NULL)
  collection_mail_seguimiento_config(sid, list_id = "lst1")
  collection_mail_ruta_remitente_put(sid, from_name = "PULSO", reply_to = "pulso@ejemplo.org")
  e <- collection_mail_ruta_estado(sid)
  expect_true(e$conexiones$mailchimp$conectado)
  expect_false(e$conexiones$mailchimp$error)
  expect_identical(e$audiencia$nombre, "Estudiantes 2026")
  expect_true(e$audiencia$existe)
  expect_true(e$remitente_verificado)
  collection_mail_ruta_remitente_put(sid, reply_to = "pulso@otro.org")
  expect_false(collection_mail_ruta_estado(sid)$remitente_verificado)
  # Una audiencia guardada que ya no está en la cuenta se dice.
  collection_mail_seguimiento_config(sid, list_id = "borrada1")
  expect_false(collection_mail_ruta_estado(sid)$audiencia$existe)
})

test_that("remitente: se guarda en el proyecto y valida correo y país", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_mail_ruta_remitente_put(sid, from_name = "PULSO PUCP", reply_to = "pulso@ejemplo.org",
                                          empresa = "PULSO", direccion = "Av. Universitaria 1801", ciudad = "Lima")
  expect_identical(r$remitente$from_name, "PULSO PUCP")
  expect_identical(.mruta_remitente(.mseg_get(sid))$direccion, "Av. Universitaria 1801")
  # Solo cambia lo que llega.
  collection_mail_ruta_remitente_put(sid, ciudad = "Arequipa")
  expect_identical(.mruta_remitente(.mseg_get(sid))$from_name, "PULSO PUCP")
  expect_identical(.mr_code(collection_mail_ruta_remitente_put(sid, reply_to = "no es correo")), "E_COLLECTION_MAIL_RUTA_INPUT")
  expect_identical(.mr_code(collection_mail_ruta_remitente_put(sid, pais = "Perú")), "E_COLLECTION_MAIL_RUTA_INPUT")
})

test_that("crear audiencia: pide lo que Mailchimp exige, la crea con el pie y la deja como la del estudio", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  srv <- .mr_server()
  local_mocked_bindings(.connections_token_state = .mr_estado_token, .connections_token_require = .mr_tokens,
                        .mc_http = srv$http, .mc_sleep = function(...) NULL)
  expect_identical(.mr_code(collection_mail_ruta_audiencia_crear(sid, nombre = "")), "E_COLLECTION_MAIL_RUTA_INPUT")
  falta <- tryCatch(collection_mail_ruta_audiencia_crear(sid, nombre = "Estudiantes 2026"), api_error = function(e) e)
  expect_match(conditionMessage(falta), "el nombre del remitente")
  expect_length(srv$of("POST", "/lists$"), 0L)

  out <- collection_mail_ruta_audiencia_crear(sid, nombre = "Estudiantes 2026", from_name = "PULSO",
                                              reply_to = "pulso@ejemplo.org", empresa = "PULSO",
                                              direccion = "Av. Universitaria 1801", ciudad = "Lima")
  expect_identical(out$audiencia$id, "nueva1")
  b <- srv$of("POST", "/lists$")[[1]]$body
  expect_identical(b$contact$country, "PE")
  expect_identical(b$campaign_defaults$language, "es")
  expect_identical(b$campaign_defaults$from_email, "pulso@ejemplo.org")
  expect_match(b$permission_reminder, "PULSO")
  expect_identical(.mseg_get(sid)$list_id, "nueva1")
})

test_that("crear audiencia: el tope del plan y la clave rechazada se dicen con su arreglo", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_ruta_remitente_put(sid, from_name = "PULSO", reply_to = "pulso@ejemplo.org", empresa = "PULSO",
                                     direccion = "Av. Universitaria 1801", ciudad = "Lima")
  con <- function(resp) {
    srv <- .mr_server(crear = function(body) resp)
    local_mocked_bindings(.connections_token_require = .mr_tokens, .mc_http = srv$http, .mc_sleep = function(...) NULL)
    tryCatch(collection_mail_ruta_audiencia_crear(sid, nombre = "Estudiantes"), api_error = function(e) e)
  }
  tope <- con(.mr_ok(list(title = "Invalid Resource",
                          detail = "You have reached the maximum number of audiences allowed for your plan."), 400L))
  expect_identical(tope$code, "E_COLLECTION_MAIL_RUTA_LIMITE")
  expect_match(conditionMessage(tope), "etiqueta de este estudio")
  expect_identical(con(.mr_ok(list(detail = "Your API key may be invalid."), 401L))$code, "E_MAILCHIMP_TOKEN")
  campo <- con(.mr_ok(list(detail = "Invalid", errors = list(list(field = "contact.zip", message = "required"))), 400L))
  expect_identical(campo$code, "E_COLLECTION_MAIL_RUTA_INPUT")
  expect_match(conditionMessage(campo), "contact.zip")
  expect_false(grepl("@", conditionMessage(con(.mr_ok(list(detail = "ana@ejemplo.org fake"), 400L))), fixed = TRUE))
})

test_that("la carga subida queda registrada y se marca desfasada si cambian los contactos", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  cid <- .mr_cid(sid)
  local_mocked_bindings(.connections_token_state = function(...) list(token = "", status = list()))
  .mruta_registrar_carga(sid, cid, list(ok = TRUE, list_id = "lst1", tag = "Recuperación de estudiantes", recipients = 3L,
                                        created = 3L, updated = 0L, failed = 0L, tagged = 3L,
                                        control = list(tagged = 0L), uploaded_at = "2026-12-09T10:00:00-0500"))
  e <- collection_mail_ruta_estado(sid)
  expect_identical(e$carga$recipients, 3L)
  expect_identical(e$carga$tag, "Recuperación de estudiantes")
  expect_false(e$carga_desfasada)
  expect_false(any(grepl("@", unlist(e$carga), fixed = TRUE)))
  # Otra lista: lo subido ya no es la lista actual.
  csv <- paste("N°,Código,Apellidos y nombres,Correo institucional,Carrera,Enlace",
               "1,20260009,\"PAZ, LUIS\",luis.paz@ejemplo.org,Economía,https://ejemplo.org/r/A?t=x",
               sep = "\n")
  .cmail_fx_import(sid, csv = csv)
  expect_true(collection_mail_ruta_estado(sid)$carga_desfasada)
  # Un job fallido no registra nada.
  .mruta_registrar_carga(sid, cid, list(ok = FALSE))
  expect_identical(collection_mail_ruta_estado(sid)$carga$recipients, 3L)
})

test_that("el hook de la carga registra lo subido", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  seen <- NULL
  local_mocked_bindings(
    .connections_token_require = .mr_tokens,
    .mc_job_submit = function(sid, kind, runner, input, on_complete = NULL) { seen <<- on_complete; list(ok = TRUE, job_id = "j1") }
  )
  collection_mail_mailchimp_audience_submit(sid, list_id = "lst1")
  seen(list(result_data = list(ok = TRUE, list_id = "lst1", tag = "Recuperación de estudiantes", recipients = 3L,
                               created = 3L, updated = 0L, failed = 0L, tagged = 3L)))
  expect_identical(.mruta_de(.mseg_get(sid), .mr_cid(sid))$carga$list_id, "lst1")
})

test_that("el borrador de un envío queda registrado con su estado en Mailchimp; el de prueba no", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  cid <- .mr_cid(sid)
  out <- list(mailchimp_campaign_id = "c0ffee", web_id = "123456", recipient_count = 3L, subject = "Hola",
              edit_url = "https://us21.admin.mailchimp.com/campaigns/edit?id=123456")
  .mruta_registrar_borrador(sid, cid, "invitacion", out, "lst1")
  srv <- .mr_server(campana = .mr_ok(list(status = "schedule", send_time = "2026-12-10T14:00:00+00:00", emails_sent = 0L,
                                          recipients = list(recipient_count = 3L))))
  local_mocked_bindings(.connections_token_state = .mr_estado_token, .mc_http = srv$http, .mc_sleep = function(...) NULL)
  e <- collection_mail_ruta_estado(sid)
  b <- e$envios[[1]]$borrador
  expect_identical(b$mailchimp_campaign_id, "c0ffee")
  expect_identical(b$mailchimp$estado, "schedule")
  expect_identical(b$mailchimp$send_time, "2026-12-10T14:00:00+00:00")
  # Borrado en Mailchimp: se dice, no se cae.
  srv2 <- .mr_server(campana = .mr_ok(list(detail = "The requested resource could not be found."), 404L))
  local_mocked_bindings(.mc_http = srv2$http)
  expect_identical(collection_mail_ruta_estado(sid)$envios[[1]]$borrador$mailchimp$estado, "borrado")
})

test_that("lo que Mailchimp ya envió cuenta en la portada y el plan sin esperar a Monitoreo", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  cid <- .mr_cid(sid)
  collection_mail_template_put(sid, NULL, collection_mail_campaigns_get(sid)$state_revision, campaign_id = cid,
                               sends = list(list(date = "2026-12-10")))
  .mruta_registrar_borrador(sid, cid, "invitacion", list(mailchimp_campaign_id = "c0ffee", web_id = "1", recipient_count = 3L,
                                                         subject = "Hola", edit_url = ""), "lst1")
  envio <- function() collection_campaigns_conjunto(sid)$publicos[[1]]$envios[[1]]
  pieza <- function() {
    r <- collection_campaigns_preparacion(sid, as.Date("2026-12-15"))
    Filter(function(c) identical(c$id, paste0("correo.", cid)), r$campanas)[[1]]$piezas
  }
  expect_identical(envio()$estado, "borrador")
  expect_identical(pieza()$fecha$clave, "fecha_pasada")
  srv <- .mr_server(campana = .mr_ok(list(status = "sent", send_time = "2026-12-10T14:00:00+00:00", emails_sent = 3L,
                                          recipients = list(recipient_count = 3L))))
  local_mocked_bindings(.connections_token_state = .mr_estado_token, .mc_http = srv$http, .mc_sleep = function(...) NULL)
  collection_mail_ruta_estado(sid)
  expect_null(session_get(sid)$monitoreo_mailchimp)
  e <- envio()
  expect_identical(e[c("estado", "enviado_at", "enviados")], list(estado = "enviado", enviado_at = "2026-12-10T14:00:00+00:00", enviados = 3L))
  expect_false(identical(pieza()$fecha$clave, "fecha_pasada"))
  # La segunda lectura no vuelve a escribir el proyecto.
  antes <- session_get(sid)$mail_seguimiento
  local_mocked_bindings(.mruta_guardar = function(...) stop("escribe otra vez"))
  collection_mail_ruta_estado(sid)
  expect_identical(session_get(sid)$mail_seguimiento, antes)
})

test_that("el recorrido lee el ajuste de archivar que se guarda en Seguimiento", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  expect_true(collection_mail_ruta_estado(sid, red = FALSE)$seguimiento$archivar)
  collection_mail_seguimiento_config(sid, archivar = FALSE)
  expect_false(collection_mail_ruta_estado(sid, red = FALSE)$seguimiento$archivar)
})

test_that("contrato HTTP: rutas del recorrido montadas, el borrador por la ruta de siempre se registra", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  srv <- .mr_server()
  local_mocked_bindings(.connections_token_state = function(...) list(token = "", status = list()),
                        .connections_token_require = .mr_tokens, .mc_http = srv$http, .mc_sleep = function(...) NULL)
  pr <- mount_mail_ruta(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  g <- .cmail_fx_call(pr, sid, "GET", "/api/recopiladores/mail-sync/ruta")
  expect_identical(g$status, 200L)
  expect_identical(g$body$contactos$efectivos, 3L)
  p <- .cmail_fx_call(pr, sid, "PUT", "/api/recopiladores/mail-sync/remitente",
                      .cmail_fx_json(list(from_name = "PULSO", pais = "pe")))
  expect_identical(p$status, 200L)
  expect_identical(p$body$remitente$pais, "PE")
  bad <- .cmail_fx_call(pr, sid, "POST", "/api/recopiladores/mail-sync/audiences", .cmail_fx_json(list(nombre = "")))
  expect_identical(bad$status, 422L)
  expect_identical(bad$body$error$code, "E_COLLECTION_MAIL_RUTA_INPUT")
  expect_true("registrar" %in% names(formals(collection_mail_mailchimp_campaign_draft)))
  expect_false(isTRUE(formals(collection_mail_mailchimp_campaign_draft)$registrar))
})

test_that("Kobo: el veredicto trae su causa y permitir respuestas sin sesión pide el permiso anónimo", {
  info <- list(uid = "aBBfSspncXMdGR9qZL8yPb", nombre = "Encuesta", raiz = "aBBfSspncXMdGR9qZL8yPb",
               url = "https://ee-eu.kobotoolbox.org/single/x", activo = TRUE, anonimo = FALSE, envios = 0L,
               campos = data.frame(nombre = "t", tipo = "hidden", en_grupo = FALSE, stringsAsFactors = FALSE))
  expect_identical(.cmail_kobo_veredicto("t", info)$causa, "anonimo")
  expect_identical(.cmail_kobo_veredicto("id", info)$causa, "sin_campo")
  expect_identical(.cmail_kobo_veredicto("t", modifyList(info, list(anonimo = TRUE)))$causa, "")

  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  posted <- list(); estado <- info
  conn <- list(token = "tk", base_url = "https://eu.kobotoolbox.org", perfil = "")
  local_mocked_bindings(
    .cmail_contactos_assert_local = function() invisible(TRUE),
    .cmail_kobo_leer = function(...) list(conn = conn, info = estado),
    .cmail_kobo_http_post = function(url, token, body) { posted[[length(posted) + 1L]] <<- list(url = url, body = body)
      estado$anonimo <<- TRUE; list(status = 201L) }
  )
  r <- collection_mail_kobo_permitir_anonimo(sid, formulario = "aBBfSspncXMdGR9qZL8yPb", variable = "t")
  expect_true(r$listo)
  expect_identical(posted[[1]]$url, "https://eu.kobotoolbox.org/api/v2/assets/aBBfSspncXMdGR9qZL8yPb/permission-assignments/")
  expect_identical(posted[[1]]$body$user, "https://eu.kobotoolbox.org/api/v2/users/AnonymousUser/")
  expect_identical(posted[[1]]$body$permission, "https://eu.kobotoolbox.org/api/v2/permissions/add_submissions/")
  # Ya permitido: no vuelve a pedirlo.
  collection_mail_kobo_permitir_anonimo(sid, formulario = "aBBfSspncXMdGR9qZL8yPb", variable = "t")
  expect_length(posted, 1L)
  # Sin permiso para administrar el formulario: lo dice con a quién pedirlo.
  estado$anonimo <- FALSE
  local_mocked_bindings(.cmail_kobo_http_post = function(...) list(status = 403L))
  e <- tryCatch(collection_mail_kobo_permitir_anonimo(sid, formulario = "aBBfSspncXMdGR9qZL8yPb"), api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_MAIL_KOBO_PERMISO")
  expect_identical(.mr_code(collection_mail_kobo_permitir_anonimo(sid, formulario = "")), "E_COLLECTION_MAIL_ENLACE_KOBO")
})

test_that("el aviso de campos sin columna dice dónde asignarla y qué columna elegir para el enlace", {
  store <- list(mapping = list(email_column = "correo", name_column = "nombre"),
                rows = data.frame(correo = "a@b.pe", nombre = "Ana", enlace_encuesta = "https://x", carrera = "Eco"))
  chk <- list(code = "tags_have_columns", detail = "Etiquetas sin columna en la audiencia: ENLACE, CARRERA.",
              extra = list(list(key = "nombre", tag = "FNAME", column = "nombre"),
                           list(key = "enlace", tag = "ENLACE"),
                           list(key = "carrera", tag = "CARRERA")))
  txt <- prosecnurapp:::.mruta_detalle_bloqueo(chk, store)
  expect_match(txt, "*|ENLACE|*, *|CARRERA|*", fixed = TRUE)
  expect_match(txt, "no tienen una columna", fixed = TRUE)
  expect_match(txt, "Personas, en el editor", fixed = TRUE)
  expect_match(txt, "\"Enlace a la encuesta\"", fixed = TRUE)
  # Otro aviso pasa tal cual.
  expect_identical(prosecnurapp:::.mruta_detalle_bloqueo(list(code = "x", detail = "Hola."), store), "Hola.")
})

test_that("el estado dice qué puntos de la revisión quedan y qué envío ya salió según Monitoreo", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(.connections_token_state = function(...) list(token = "", status = list()),
                        .mcamp_correo_enviados = function(...) list(invitacion = "2026-10-05T14:00:00+00:00"),
                        .cmail_review_checks = function(...) list(checks = list(
                          list(code = "recipients", status = "ok", detail = "3 destinatarios válidos."),
                          list(code = "links", status = "warning", detail = "Revisa el enlace de ana@example.test."))))
  s <- collection_mail_ruta_estado(sid)$envios[[1]]
  expect_identical(s$enviado_at, "2026-10-05T14:00:00+00:00")
  expect_identical(s$revision$avisos, 1L)
  expect_length(s$revision$puntos, 1L)
  expect_identical(s$revision$puntos[[1]]$code, "links")
  expect_false(grepl("ana@example.test", s$revision$puntos[[1]]$detail, fixed = TRUE))
})

test_that("con un borrador registrado y Mailchimp sin conectar, el estado se lee igual", {
  sid <- .mr_session(); on.exit(session_delete(sid), add = TRUE)
  .mruta_registrar_borrador(sid, .mr_cid(sid), "invitacion",
                            list(mailchimp_campaign_id = "c0ffee", web_id = "1", recipient_count = 3L, subject = "Hola", edit_url = ""), "lst1")
  local_mocked_bindings(.connections_token_state = function(...) list(token = "", status = list()),
                        .mc_http = function(...) stop("sin red"))
  b <- collection_mail_ruta_estado(sid)$envios[[1]]$borrador
  expect_identical(b$mailchimp_campaign_id, "c0ffee")
  expect_null(b[["mailchimp"]])
})
