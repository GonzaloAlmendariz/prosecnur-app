# Aprobación del cliente (Material de campo › Correo › Revisión, ADR 0155 §5): hitos, foto de la versión aprobada y
# cambios después de aprobar. Fixtures sintéticos: ningún proyecto de referencia trae campañas de correo.

.apr_err <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.apr_sesion <- function() {
  sid <- session_create()
  rev <- function() collection_mail_campaigns_get(sid)$state_revision
  collection_mail_campaign_create(sid, rev(), name = "Pregrado", actor = "Estudiantes")
  collection_mail_template_put(sid, NULL, rev(), campaign_id = "pregrado", sends = list(
    list(date = "2026-11-30"), list(date = "2026-12-03", audience = "sin_respuesta")))
  sid
}

test_that("sin hitos la campaña está sin aprobar; aprobar guarda la versión y sin cambios queda aprobada", {
  sid <- .apr_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_mail_aprobacion_get(sid, "pregrado")
  expect_identical(g$estado, "sin_aprobar")
  expect_length(g$eventos, 0L)
  collection_mail_aprobacion_agregar(sid, "pregrado", "html_enviado", "2026-11-27T10:00", "Las dos versiones como archivo")
  r <- collection_mail_aprobacion_agregar(sid, "pregrado", "aprobado", "2026-11-30T18:05", "Oficina de proyectos")
  expect_identical(r$estado, "aprobado")
  expect_identical(r$aprobado_en, "2026-11-30T18:05")
  expect_identical(vapply(r$eventos, `[[`, "", "tipo"), c("html_enviado", "aprobado"))
  expect_identical(r$eventos[[2]]$rotulo, "Aprobado")
  # La foto guarda huellas, nunca destinatarios ni el texto del correo.
  v <- session_get(sid)$material_correo_aprobacion$campanas$pregrado$eventos[[2]]$version
  expect_true(nzchar(v$template_sha256))
  expect_false(any(grepl("@", unlist(v))))
})

test_that("un cambio después de aprobar se nombra como lo ve el analista", {
  sid <- .apr_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_aprobacion_agregar(sid, "pregrado", "aprobado", "2026-11-30T18:05")
  rev <- collection_mail_campaigns_get(sid)$state_revision
  collection_mail_template_put(sid, NULL, rev, campaign_id = "pregrado", sends = list(
    list(date = "2026-11-30", subject = "Un asunto nuevo para la invitación"), list(date = "2026-12-03", audience = "sin_respuesta"),
    list(date = "2026-12-07", audience = "sin_respuesta")))
  g <- collection_mail_aprobacion_get(sid, "pregrado")
  expect_identical(g$estado, "cambio_despues")
  cambios <- unlist(g$cambios)
  expect_true(any(grepl("^El asunto o la apertura de ", cambios)))
  expect_true(any(grepl("\\(envío nuevo\\)$", cambios)))
  # Aprobar de nuevo pone el contador en cero.
  expect_identical(collection_mail_aprobacion_agregar(sid, "pregrado", "aprobado", "2026-12-01T09:00")$estado, "aprobado")
})

test_that("la comparación por bloque dice cuál cambió, cuál es nuevo y cuál se quitó", {
  antes <- list(general = "g", bloques = list(list(tipo = "greeting", huella = "a"), list(tipo = "paragraph", huella = "b")),
                envios = list())
  ahora <- list(general = "g", bloques = list(list(tipo = "greeting", huella = "a"), list(tipo = "paragraph", huella = "c"),
                                               list(tipo = "button", huella = "d")), envios = list())
  expect_identical(.cmail_apr_cambios(antes, ahora), c("El párrafo 2", "El botón 3 (nuevo)"))
  expect_identical(.cmail_apr_cambios(ahora, antes), c("El párrafo 2", "El botón 3 (quitado)"))
  expect_identical(.cmail_apr_cambios(antes, antes), character(0))
})

test_that("la entrada inválida falla con su causa y quitar un hito lo saca del historial", {
  sid <- .apr_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.apr_err(collection_mail_aprobacion_agregar(sid, "pregrado", "firmado", "2026-11-30T18:05"))$code, "E_MAIL_APROBACION_EVENTO")
  expect_identical(.apr_err(collection_mail_aprobacion_agregar(sid, "pregrado", "aprobado", "30/11/2026"))$code, "E_MAIL_APROBACION_EVENTO")
  expect_identical(.apr_err(collection_mail_aprobacion_agregar(sid, "pregrado", "aprobado", "2026-11-30T18:05", "ana@cliente.pe"))$code,
                   "E_MAIL_APROBACION_EVENTO")
  expect_identical(.apr_err(collection_mail_aprobacion_get(sid, "no-existe"))$code, "E_COLLECTION_MAIL_CAMPAIGN_NOT_FOUND")
  r <- collection_mail_aprobacion_agregar(sid, "pregrado", "prueba_cliente", "2026-11-30T16:30")
  r <- collection_mail_aprobacion_quitar(sid, "pregrado", r$eventos[[1]]$id)
  expect_length(r$eventos, 0L)
  expect_identical(.apr_err(collection_mail_aprobacion_quitar(sid, "pregrado", "hito-9"))$code, "E_MAIL_APROBACION_EVENTO_NO_EXISTE")
})

.apr_call_q <- function(pr, sid, method, path, query) {
  input <- list(read = function(...) raw(0), rewind = function() invisible(0), read_lines = function(...) "")
  req <- as.environment(list(REQUEST_METHOD = method, PATH_INFO = path, QUERY_STRING = query,
                             HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input))
  r <- pr$call(req)
  list(status = as.integer(r$status), body = jsonlite::fromJSON(as.character(r$body), simplifyVector = FALSE))
}

test_that("contrato HTTP: GET, POST y DELETE por la ruta de la aprobación", {
  sid <- .apr_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_mail_revision_cliente(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  p <- .cmail_fx_call(pr, sid, "POST", "/api/recopiladores/correo/aprobacion",
                      .cmail_fx_json(list(campaign_id = "pregrado", tipo = "aprobado", fecha = "2026-11-30T18:05")))
  expect_identical(p$status, 200L)
  g <- .apr_call_q(pr, sid, "GET", "/api/recopiladores/correo/aprobacion", "campaign_id=pregrado")
  expect_identical(g$body$estado, "aprobado")
  d <- .apr_call_q(pr, sid, "DELETE", "/api/recopiladores/correo/aprobacion", "campaign_id=pregrado&id=hito-1")
  expect_identical(d$body$estado, "sin_aprobar")
})
