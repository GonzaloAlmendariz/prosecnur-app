# Borrador desactualizado, borradores repetidos y comparación de la lista con quienes recibirían en Mailchimp
# (collection_mail_borradores.R). Mailchimp en memoria, datos sintéticos, sin red.

.cmail_fx_usar_plantilla_de_lista()

.mb_estudio <- function(mc, n = 4L, env = parent.frame()) {
  local_mocked_bindings(.mc_http = mc$http, .mc_sleep = function(...) NULL,
                        .connections_token_require = function(provider, sid = NULL, ...) paste0(strrep("c", 32), "-us21"),
                        .connections_token_state = function(provider, sid = NULL, ...) list(token = paste0(strrep("c", 32), "-us21"), status = list()),
                        .env = env)
  sid <- .cmail_fx_session()
  rev <- collection_campaigns_get(sid)$state_revision
  cid <- collection_mail_campaign_create(sid, rev, name = "Correo Docentes", actor = "Docentes", platform = "mailchimp")$campaign$campaign_id
  invisible(utils::capture.output(.cmail_fx_completar(sid, cid)))
  correos <- sprintf("doc%02d@ejemplo.org", seq_len(n))
  csv <- paste(c("Código,Apellidos y nombres,Correo institucional,Carrera,Enlace",
                 sprintf("C%03d,\"PERSONA, N%02d\",%s,Derecho,https://ejemplo.org/r/X?t=tok-%02d", seq_len(n), seq_len(n), correos, seq_len(n))), collapse = "\n")
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = cid, content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(csv))))
  cfg <- .mseg_get(sid); cfg$list_id <- "L1"; cfg$remitente <- list(from_name = "PULSO", reply_to = "pulso@ejemplo.org"); .mseg_put(sid, cfg)
  input <- .mc_audience_prepare(sid, cid, "L1")
  res <- .mc_audience_run(input)
  .metq_registrar_cargado(sid, cid, input$tag, input$emails, input$merge)
  .mruta_registrar_carga(sid, cid, res)
  list(sid = sid, cid = cid, tag = input$tag, correos = correos)
}

.mb_borrador <- function(e, send_id = NULL) collection_mail_mailchimp_campaign_draft(e$sid, e$cid, send_id, "L1", "PULSO", "pulso@ejemplo.org", registrar = TRUE)
.mb_envio <- function(e, i = 1L) collection_mail_ruta_estado(e$sid, e$cid)$envios[[i]]

test_that("las diferencias se dicen por campo y el texto, por párrafos", {
  h <- function(...) .mborr_huella(list(html = paste0("<p>", c(...), "</p>", collapse = ""), preheader = "Previa"))
  b <- list(subject = "Recordatorio", from_name = "A", reply_to = "a@x.pe", huella = h("Uno", "Dos", "Tres"))
  igual <- list(subject = "Recordatorio", from_name = "A", reply_to = "a@x.pe", huella = h("Uno", "Dos", "Tres"))
  expect_length(.mborr_diferencias(b, igual), 0L)
  otro <- igual; otro$subject <- "Quedan tres días"; otro$huella <- h("Uno", "Dos cambiado", "Tres")
  d <- .mborr_diferencias(b, otro)
  expect_identical(vapply(d, `[[`, "", "campo"), c("asunto", "texto"))
  expect_identical(d[[1]]$antes, "Recordatorio")
  expect_identical(d[[2]]$cantidad, 1L)
  # Mismo texto con otro estilo: no dice que cambió un párrafo.
  estilo <- igual; estilo$huella <- .mborr_huella(list(html = "<p style='color:red'>Uno</p><p>Dos</p><p>Tres</p>", preheader = "Previa"))
  expect_identical(.mborr_diferencias(b, estilo)[[1]]$campo, "formato")
  # Un borrador de antes no guardó con qué se creó: no se inventa una diferencia.
  expect_length(.mborr_diferencias(list(subject = "Recordatorio"), otro[-1] |> c(list(subject = "Recordatorio"))), 0L)
})

test_that("editar el remitente deja desactualizado el borrador y crear otro lo pone al día", {
  mc <- .mcm_nuevo(); e <- .mb_estudio(mc); on.exit(session_delete(e$sid), add = TRUE)
  .mb_borrador(e)
  expect_length(.mb_envio(e)$borrador$diferencias, 0L)
  collection_mail_ruta_remitente_put(e$sid, from_name = "Otro nombre")
  d <- .mb_envio(e)$borrador$diferencias
  expect_identical(d[[1]][c("campo", "antes", "ahora")], list(campo = "remitente", antes = "PULSO", ahora = "Otro nombre"))
})

test_that("con dos borradores se ve el anterior, y borrar uno programado pide confirmarlo", {
  mc <- .mcm_nuevo(); e <- .mb_estudio(mc); on.exit(session_delete(e$sid), add = TRUE)
  uno <- .mb_borrador(e)$mailchimp_campaign_id
  dos <- .mb_borrador(e)$mailchimp_campaign_id
  b <- .mb_envio(e)$borrador
  expect_identical(b$mailchimp_campaign_id, dos)
  expect_identical(vapply(b$anteriores, `[[`, "", "mailchimp_campaign_id"), uno)
  send <- .mb_envio(e)$send_id
  mc$campanas_[[uno]]$status <- "schedule"
  expect_error(collection_mail_borrador_eliminar(e$sid, e$cid, send, uno), class = "api_error")
  expect_true(uno %in% names(mc$campanas()))
  collection_mail_borrador_eliminar(e$sid, e$cid, send, uno, programado = TRUE)
  expect_false(uno %in% names(mc$campanas()))
  expect_length(.mb_envio(e)$borrador$anteriores, 0L)
  mc$campanas_[[dos]]$status <- "sent"
  expect_error(collection_mail_borrador_eliminar(e$sid, e$cid, send, dos, programado = TRUE), "ya sali")
  expect_error(collection_mail_borrador_eliminar(e$sid, e$cid, send, "ajeno"), "no es de este")
})

test_that("quien tiene la etiqueta y no está en la lista se cuenta, se corrige y se puede deshacer", {
  mc <- .mcm_nuevo(); e <- .mb_estudio(mc); on.exit(session_delete(e$sid), add = TRUE)
  x <- collection_mail_destinatarios(e$sid, e$cid)
  expect_identical(c(x$lista, x$reciben, x$coinciden), c(4L, 4L, 4L))
  expect_length(x$de_mas, 0L)
  # Alguien puso la etiqueta a mano en Mailchimp y se la quitó a otra persona.
  mc$miembros_[["ajeno@ejemplo.org"]] <- list(status = "subscribed", merge_fields = list())
  k <- names(Filter(function(s) identical(s$name, e$tag), mc$segmentos_))
  mc$segmentos_[[k]]$members <- c(setdiff(mc$segmentos_[[k]]$members, e$correos[[1]]), "ajeno@ejemplo.org")
  x <- collection_mail_destinatarios(e$sid, e$cid)
  expect_identical(c(x$lista, x$reciben, x$coinciden), c(4L, 4L, 3L))
  expect_identical(x$de_mas[[1]]$motivo, "fuera_de_lista")
  expect_identical(x$de_menos[[1]]$motivo, "sin_etiqueta")
  y <- collection_mail_destinatarios_corregir(e$sid, e$cid)
  expect_identical(y$corregido, 1L)
  expect_false("ajeno@ejemplo.org" %in% mc$etiqueta(e$tag))
  expect_true("ajeno@ejemplo.org" %in% names(mc$miembros()))
  z <- collection_mail_destinatarios_deshacer(e$sid, e$cid)
  expect_true("ajeno@ejemplo.org" %in% mc$etiqueta(e$tag))
  expect_null(z$deshacer)
  expect_error(collection_mail_destinatarios_deshacer(e$sid, e$cid), "No hay una correcci")
})

test_that("en un recordatorio, quien respondió sin la etiqueta puesta recibe la de respondió y conserva la del público", {
  mc <- .mcm_nuevo(); e <- .mb_estudio(mc); on.exit(session_delete(e$sid), add = TRUE)
  recordatorio <- "recordatorio-1"
  camp <- .mc_mailchimp_campaign(session_get(e$sid), e$cid)
  collection_mail_template_put(e$sid, camp$template, collection_campaigns_get(e$sid)$state_revision, campaign_id = e$cid,
                               sends = list(.cmail_sends_of(camp)[[1]], list(send_id = recordatorio, kind = "recordatorio", label = "Recordatorio 1", audience = "ambos", subject = "Quedan tres días")))
  sesion <- session_get(e$sid)
  st <- .cmail_recipients_load(sesion, e$cid)
  st$respondio <- stats::setNames(TRUE, e$correos[[2]])
  .cmail_recipients_save(sesion, e$cid, st)
  x <- collection_mail_destinatarios(e$sid, e$cid, recordatorio)
  expect_identical(c(x$lista, x$reciben), c(3L, 4L))
  expect_identical(x$de_mas[[1]]$motivo, "respondio")
  collection_mail_destinatarios_corregir(e$sid, e$cid, recordatorio)
  expect_identical(mc$etiqueta(x$excluye), e$correos[[2]])
  expect_true(e$correos[[2]] %in% mc$etiqueta(e$tag))
  expect_length(collection_mail_destinatarios(e$sid, e$cid, recordatorio)$de_mas, 0L)
})
