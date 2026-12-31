# Una fecha del correo posterior al cierre del campo se advierte en su párrafo; se cambia o se deja. Datos SINTÉTICOS.

.mfc_tpl <- function(texto, asunto = "Tu opinión") list(subject = asunto, preheader = "", blocks = list(
  list(block_id = "p1", type = "paragraph", text = texto)))
.mfc_sesion <- function(...) list(id = "s", monitoreo_config = list(strategy_phases = list(
  list(id = "f1", end_date = "2026-12-11", extensions = list(...)))))
.mfc_camp <- list(campaign_id = "c1", actor = "Estudiantes")

test_that("una fecha posterior al cierre se señala en su bloque con la fecha que corresponde", {
  tpl <- .mfc_tpl("Puedes responder hasta el **viernes 18 de diciembre**.")
  chk <- .cmail_field_dates_check(.mfc_sesion(), tpl, .mfc_camp, hoy = as.Date("2026-12-11"))
  expect_identical(chk$status, "warning")
  expect_identical(chk$detail, "El correo dice \"viernes 18 de diciembre\" y el campo cierra el viernes 11 de diciembre.")
  cerrado <- .cmail_field_dates_check(.mfc_sesion(), tpl, .mfc_camp, hoy = as.Date("2026-12-12"))
  expect_identical(cerrado$detail, "El correo dice \"viernes 18 de diciembre\" y el campo cerró el viernes 11 de diciembre.")
  expect_identical(chk$targets[[1]]$block_id, "p1")
  expect_identical(chk$items[[1]]$texto, "viernes 18 de diciembre")
  expect_identical(chk$items[[1]]$propuesta, "viernes 11 de diciembre")
  # Sin el día de la semana, la propuesta tampoco lo lleva.
  expect_identical(.cmail_field_dates_check(.mfc_sesion(), .mfc_tpl("Hasta el 5 de enero de 2027."), .mfc_camp)$items[[1]]$propuesta, "11 de diciembre de 2026")
})

test_that("no se señala una fecha hasta el cierre, un correo sin fechas ni un estudio sin cierre", {
  expect_identical(.cmail_field_dates_check(.mfc_sesion(), .mfc_tpl("Hasta el 11 de diciembre."), .mfc_camp)$status, "ok")
  expect_null(.cmail_field_dates_check(.mfc_sesion(), .mfc_tpl("Toma 10 minutos."), .mfc_camp))
  expect_null(.cmail_field_dates_check(list(id = "s"), .mfc_tpl("Hasta el 18 de diciembre."), .mfc_camp))
})

test_that("la extensión del campo de un público mueve su cierre y no el de los demás", {
  s <- .mfc_sesion(list(actors = list("Estudiantes"), end_date = "2026-12-18"))
  tpl <- .mfc_tpl("Hasta el 18 de diciembre.")
  expect_identical(.cmail_field_dates_check(s, tpl, .mfc_camp)$status, "ok")
  expect_identical(.cmail_field_dates_check(s, tpl, list(campaign_id = "c2", actor = "Docentes"))$status, "warning")
})

test_that("una fecha que se deja no vuelve a salir en esa campaña", {
  .cmail_fx_usar_plantilla_de_lista()
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  camp <- collection_mail_campaign_create(sid, collection_campaigns_get(sid)$state_revision, name = "Uno", platform = "mailchimp")$campaign
  collection_mail_fecha_campo_dejar(sid, camp$campaign_id, "2026-12-18")
  s <- session_get(sid)
  s$monitoreo_config <- .mfc_sesion()$monitoreo_config
  tpl <- .mfc_tpl("Hasta el 18 de diciembre.")
  expect_identical(.cmail_field_dates_check(s, tpl, list(campaign_id = camp$campaign_id))$status, "ok")
  expect_identical(.cmail_field_dates_check(s, tpl, list(campaign_id = "otra"))$status, "warning")
  expect_error(collection_mail_fecha_campo_dejar(sid, camp$campaign_id, "18 de diciembre"), class = "api_error")
})

test_that("el estado de los envíos trae el cierre del campo de su público, y vacío sin plan", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  cid <- collection_mail_campaign_create(sid, 0L, name = "Docentes", actor = "Docentes", platform = "mailchimp")$campaign$campaign_id
  expect_identical(collection_mail_ruta_estado(sid, cid)$cierre, "")
  s <- session_get(sid)
  s$monitoreo_config <- list(strategy_phases = list(list(phase_id = "f1", start_date = "2026-12-01", end_date = "2026-12-11")))
  .session_env[[sid]] <- s
  expect_identical(collection_mail_ruta_estado(sid, cid)$cierre, "2026-12-11")
})
