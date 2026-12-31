# collection_mail_ingresos.R: personas que entran a la lista cuando la invitación ya salió. Mailchimp en memoria, datos
# sintéticos, sin red.

.cmail_fx_usar_plantilla_de_lista()

.mi_csv <- function(correos) paste(c("Código,Apellidos y nombres,Correo institucional,Carrera,Enlace",
  sprintf("%s,\"PERSONA, %s\",%s,Derecho,https://ejemplo.org/r/X?t=tok-%s", toupper(names(correos)), names(correos), correos, names(correos))), collapse = "\n")
.mi_importar <- function(e, correos) {
  collection_mail_recipients_import(e$sid, file_name = "contactos.csv", campaign_id = e$cid,
                                    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.mi_csv(correos)))))
}
.mi_cargar <- function(e) {
  input <- .mc_audience_prepare(e$sid, e$cid, "L1")
  res <- .mc_audience_run(input)
  .metq_registrar_cargado(e$sid, e$cid, input$tag, input$emails, input$merge)
  .mruta_registrar_carga(e$sid, e$cid, res)
}
.mi_estudio <- function(mc, correos, env = parent.frame()) {
  local_mocked_bindings(.mc_http = mc$http, .mc_sleep = function(...) NULL,
                        .connections_token_require = function(provider, sid = NULL, ...) paste0(strrep("c", 32), "-us21"),
                        .connections_token_state = function(provider, sid = NULL, ...) list(token = paste0(strrep("c", 32), "-us21"), status = list()),
                        .env = env)
  sid <- .cmail_fx_session()
  rev <- collection_campaigns_get(sid)$state_revision
  cid <- collection_mail_campaign_create(sid, rev, name = "Correo Docentes", actor = "Docentes", platform = "mailchimp")$campaign$campaign_id
  invisible(utils::capture.output(.cmail_fx_completar(sid, cid)))
  cfg <- .mseg_get(sid); cfg$list_id <- "L1"; cfg$remitente <- list(from_name = "PULSO", reply_to = "pulso@ejemplo.org"); .mseg_put(sid, cfg)
  e <- list(sid = sid, cid = cid)
  .mi_importar(e, correos)
  .mi_cargar(e)
  e
}
.mi_salio <- function(mc, id, hace = 0) {
  mc$campanas_[[id]]$status <- "sent"
  mc$campanas_[[id]]$send_time <- format(Sys.time() - hace, "%Y-%m-%dT%H:%M:%S+00:00", tz = "UTC")
}
.mi_ingresos <- function(e) collection_mail_ruta_estado(e$sid, e$cid)$ingresos
# La carga ocurrió hace un día: la invitación salió después.
.mi_envejecer <- function(e) {
  s <- session_get(e$sid); st <- .cmail_recipients_load(s, e$cid)
  st$primera_carga[] <- format(Sys.time() - 86400, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  .cmail_recipients_save(s, e$cid, st)
}

test_that("quienes entran después de la invitación reciben la suya, y nadie más", {
  mc <- .mcm_nuevo(); base <- c(ana = "ana@e.org", luis = "luis@e.org")
  e <- .mi_estudio(mc, base); on.exit(session_delete(e$sid), add = TRUE)
  inv <- collection_mail_mailchimp_campaign_draft(e$sid, e$cid, NULL, "L1", "PULSO", "pulso@ejemplo.org", registrar = TRUE)$mailchimp_campaign_id
  .mi_envejecer(e)
  # Antes de salir, quien entra recibe la invitación con los demás.
  expect_null(.mi_ingresos(e))
  .mi_salio(mc, inv, hace = 3600)
  expect_null(.mi_ingresos(e))

  .mi_importar(e, c(base, eva = "eva@e.org", paz = "paz@e.org"))
  x <- .mi_ingresos(e)
  expect_identical(x[c("personas", "por_cargar", "sin_borrador")], list(personas = 2L, por_cargar = 2L, sin_borrador = 2L))
  expect_error(collection_mail_ingresos_invitar(e$sid, e$cid), "Carga primero")
  .mi_cargar(e)
  expect_identical(.mi_ingresos(e)$por_cargar, 0L)
  r <- collection_mail_ingresos_invitar(e$sid, e$cid)
  expect_setequal(mc$destinatarios(r$mailchimp_campaign_id), c("eva@e.org", "paz@e.org"))
  # El borrador de la invitación sigue siendo el que salió, y el nuevo no aparece como uno que sobra.
  envio <- collection_mail_ruta_estado(e$sid, e$cid)$envios[[1]]
  expect_identical(envio$borrador$mailchimp_campaign_id, inv)
  expect_length(envio$borrador$anteriores, 0L)
  expect_identical(.mc_envios_registro(session_get(e$sid))[[r$mailchimp_campaign_id]]$send_id, envio$send_id)

  # Entra alguien más antes de que salga: se suma al mismo borrador.
  .mi_importar(e, c(base, eva = "eva@e.org", paz = "paz@e.org", sol = "sol@e.org"))
  .mi_cargar(e)
  expect_identical(.mi_ingresos(e)$sin_borrador, 1L)
  r2 <- collection_mail_ingresos_invitar(e$sid, e$cid)
  expect_identical(r2[c("mailchimp_campaign_id", "creado")], list(mailchimp_campaign_id = r$mailchimp_campaign_id, creado = FALSE))
  expect_length(mc$destinatarios(r$mailchimp_campaign_id), 3L)
  .mi_salio(mc, r$mailchimp_campaign_id)
  expect_null(.mi_ingresos(e))
  expect_error(collection_mail_ingresos_invitar(e$sid, e$cid), class = "api_error")
})

test_that("quien pidió no recibir o ya respondió no se invita, y sin saber cuándo se cargó no se señala a nadie", {
  store <- list(rows = data.frame(Correo = c("a@e.org", "b@e.org")), mapping = list(email_column = "Correo"),
                cargado = list(emails = "a@e.org"))
  # Una carga anterior no guardó la hora: a esos correos se les supone la invitación.
  expect_identical(.ming_nuevos(store, "2026-12-07T13:00:00+00:00", c("a@e.org", "b@e.org")), "b@e.org")
  expect_null(.ming_nuevos(store[c("rows", "mapping")], "2026-12-07T13:00:00+00:00", "b@e.org"))
  store$primera_carga <- c("a@e.org" = "2026-12-07T12:59:00Z", "b@e.org" = "2026-12-07T13:01:00Z")
  expect_identical(.ming_nuevos(store, "2026-12-07T08:00:00-05:00", c("a@e.org", "b@e.org")), "b@e.org")

  mc <- .mcm_nuevo(); e <- .mi_estudio(mc, c(ana = "ana@e.org")); on.exit(session_delete(e$sid), add = TRUE)
  inv <- collection_mail_mailchimp_campaign_draft(e$sid, e$cid, NULL, "L1", "PULSO", "pulso@ejemplo.org", registrar = TRUE)$mailchimp_campaign_id
  .mi_envejecer(e); .mi_salio(mc, inv, hace = 3600)
  .mi_importar(e, c(ana = "ana@e.org", eva = "eva@e.org", paz = "paz@e.org"))
  collection_mail_no_contactar_put(e$sid, e$cid, "eva@e.org", "pidio_no_recibir")
  expect_identical(.mi_ingresos(e)$personas, 1L)
})
