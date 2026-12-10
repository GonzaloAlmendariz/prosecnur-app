# Material de campo › Campañas: el plan del estudio por público (collection_campaigns_conjunto.R).
# Fixtures sintéticos: dos campañas de correo con su plan de envíos, un registro envío <-> Mailchimp y una lectura
# de Monitoreo con lo que Mailchimp ya envió (un recordatorio partido en grupos A y B y otro solo a un público).

.ccj_sesion <- function() {
  sid <- session_create()
  rev <- function() collection_mail_campaigns_get(sid)$state_revision
  collection_mail_campaign_create(sid, rev(), name = "Pregrado", actor = "Estudiantes")
  collection_mail_campaign_create(sid, rev(), name = "Docentes", actor = "Docentes")
  collection_mail_template_put(sid, NULL, rev(), campaign_id = "pregrado", sends = list(
    list(date = "2026-10-29"),
    list(date = "2026-11-03", audience = "sin_respuesta"),
    list(date = "2026-11-18", audience = "ambos")))
  collection_mail_template_put(sid, NULL, rev(), campaign_id = "docentes", sends = list(
    list(date = "2026-10-29"), list(date = "2026-11-03", audience = "sin_respuesta")))
  sid
}

.ccj_envio <- function(titulo, at, etiqueta, enviados) {
  list(titulo = titulo, enviado_at = at, etiqueta = etiqueta, excluye = "", enviados = enviados)
}

.ccj_leido <- function(sid) {
  s <- session_get(sid)
  s$mail_seguimiento <- list(schema = .MSEG_SCHEMA, envios_mc = list(
    inv_e = list(campaign_id = "pregrado", send_id = "invitacion", kind = "invitacion", label = "Invitación", uso = "envio"),
    r1_a = list(campaign_id = "pregrado", send_id = "recordatorio-1", kind = "recordatorio", uso = "grupo", grupo = "A"),
    r1_b = list(campaign_id = "pregrado", send_id = "recordatorio-1", kind = "recordatorio", uso = "grupo", grupo = "B"),
    prb = list(campaign_id = "pregrado", send_id = "invitacion", kind = "invitacion", uso = "prueba")
  ))
  s$monitoreo_mailchimp <- list(leido_at = "2026-11-05T09:00:00-0500", envios = list(
    inv_e = .ccj_envio("Invitación pregrado", "2026-10-29T08:00:00+00:00", "Estudiantes", 900L),
    r1_a = .ccj_envio("Recordatorio 1 A", "2026-11-03T08:00:00+00:00", "Estudiantes", 300L),
    r1_b = .ccj_envio("Recordatorio 1 B", "2026-11-03T14:00:00+00:00", "Estudiantes", 310L),
    prb = .ccj_envio("Prueba", "2026-10-28T08:00:00+00:00", "Estudiantes", 3L),
    # Armado fuera de la app: la etiqueta es la del público Docentes, pero no hay registro del envío.
    fuera = .ccj_envio("Recordatorio docentes", "2026-11-04T08:00:00+00:00", "Docentes", 120L),
    otro = .ccj_envio("Boletín", "2026-11-01T08:00:00+00:00", "Boletín mensual", 50L)
  ))
  .session_env[[sid]] <- s
  invisible(sid)
}

test_that("sin lectura de Mailchimp: un público por campaña con su plan, y la lectura no escribe estado", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  antes <- collection_mail_campaigns_get(sid)$state_revision
  g <- collection_campaigns_conjunto(sid)
  expect_identical(collection_mail_campaigns_get(sid)$state_revision, antes)
  expect_true(g$ok)
  expect_identical(vapply(g$publicos, `[[`, "", "publico"), c("Estudiantes", "Docentes"))
  est <- g$publicos[[1]]$envios
  expect_identical(vapply(est, `[[`, "", "label"), c("Invitación", "Recordatorio 1", "Recordatorio 2"))
  expect_identical(vapply(est, `[[`, "", "fecha"), c("2026-10-29", "2026-11-03", "2026-11-18"))
  expect_identical(vapply(est, `[[`, "", "estado"), rep("previsto", 3L))
  expect_identical(est[[2]]$audiencia, "sin_respuesta")
  expect_length(g$sin_publico_mailchimp, 0L)
})

test_that("lo enviado se reconoce por el registro; grupos A y B suman y la lista de prueba no cuenta", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  .ccj_leido(sid)
  g <- collection_campaigns_conjunto(sid)
  est <- g$publicos[[1]]$envios
  expect_identical(vapply(est, `[[`, "", "estado"), c("enviado", "enviado", "previsto"))
  expect_identical(est[[1]]$enviados, 900L)
  expect_identical(est[[2]]$enviados, 610L)
  expect_identical(est[[2]]$grupos, 2L)
  expect_identical(est[[2]]$enviado_at, "2026-11-03T08:00:00+00:00")
  expect_identical(g$lectura_mailchimp_at, "2026-11-05T09:00:00-0500")

  # Docentes: su plan sigue previsto (no se empareja por orden) y el envío armado fuera aparece aparte.
  doc <- g$publicos[[2]]
  expect_identical(vapply(doc$envios, `[[`, "", "estado"), c("previsto", "previsto"))
  expect_length(doc$fuera_del_plan, 1L)
  expect_identical(doc$fuera_del_plan[[1]]$titulo, "Recordatorio docentes")
  expect_identical(doc$fuera_del_plan[[1]]$enviados, 120L)
  expect_identical(doc$fuera_del_plan[[1]]$campana_id, "correo.docentes")

  # La tarjeta de la campaña lee la misma fecha de envío.
  pre <- Filter(function(c) identical(c$id, "correo.pregrado"), collection_campaigns_get(sid)$campaigns)[[1]]
  expect_identical(vapply(pre$estado$envios_detalle, function(e) as.character(e$enviado_at), ""),
                   c("2026-10-29T08:00:00+00:00", "2026-11-03T08:00:00+00:00", NA_character_))

  # Una etiqueta que no es de ninguna campaña del estudio no se asigna a ningún público.
  expect_identical(vapply(g$sin_publico_mailchimp, `[[`, "", "titulo"), "Boletín")
})

test_that("borrador y exportación se distinguen de lo enviado", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(.mcamp_correo_estado = function(session, campaign) list(envios_detalle = lapply(
    .cmail_sends_of(campaign), function(x) list(
      borrador_at = if (identical(x$send_id, "invitacion")) "2026-10-20T10:00:00-0500" else NA_character_,
      last_export_at = if (identical(x$send_id, "recordatorio-1")) "2026-10-21T10:00:00-0500" else NA_character_))))
  g <- collection_campaigns_conjunto(sid)
  expect_identical(vapply(g$publicos[[2]]$envios, `[[`, "", "estado"), c("borrador", "exportado"))
})

test_that("el router monta la lectura del plan del estudio", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores_conjunto(plumber::pr())
  rutas <- vapply(pr$endpoints[[1]], function(e) e$path, "")
  expect_true("/api/recopiladores/campaigns/conjunto" %in% rutas)
})
