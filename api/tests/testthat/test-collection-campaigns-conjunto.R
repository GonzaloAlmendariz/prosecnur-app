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
  expect_identical(doc$fuera_del_plan[[1]]$titulos, list("Recordatorio docentes"))
  expect_identical(doc$fuera_del_plan[[1]]$enviados, 120L)
  expect_identical(doc$fuera_del_plan[[1]]$dia, "2026-11-04")
  expect_identical(doc$fuera_del_plan[[1]]$campana_id, "correo.docentes")
  docentes <- Filter(function(c) identical(c$id, "correo.docentes"), collection_campaigns_get(sid)$campaigns)[[1]]
  expect_identical(docentes$estado$rondas_mailchimp, 1L)
  expect_identical(docentes$estado$ultima_ronda_mailchimp, "2026-11-04")

  # La tarjeta de la campaña lee la misma fecha de envío.
  pre <- Filter(function(c) identical(c$id, "correo.pregrado"), collection_campaigns_get(sid)$campaigns)[[1]]
  expect_identical(vapply(pre$estado$envios_detalle, function(e) as.character(e$enviado_at), ""),
                   c("2026-10-29T08:00:00+00:00", "2026-11-03T08:00:00+00:00", NA_character_))

  # Una etiqueta que no es de ninguna campaña del estudio no se asigna a ningún público.
  expect_identical(g$sin_publico_mailchimp[[1]]$titulos, list("Boletín"))
  expect_identical(g$inicio, "2026-10-29")
  expect_identical(g$anteriores_al_inicio, 0L)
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

test_that("un envío que Mailchimp hizo y luego salió del plan queda como fuera del plan, no desaparece", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  .ccj_leido(sid)
  s <- session_get(sid)
  # Recordatorio 2 de Pregrado: enviado y registrado, y luego retirado del plan (el registro queda sin posición).
  s$mail_seguimiento$envios_mc$r9 <- list(campaign_id = "pregrado", send_id = "recordatorio-9", kind = "recordatorio",
                                          label = "Recordatorio retirado", uso = "envio")
  s$monitoreo_mailchimp$envios$r9 <- .ccj_envio("Recordatorio retirado", "2026-11-10T08:00:00+00:00", "Otra etiqueta", 200L)
  .session_env[[sid]] <- s
  g <- collection_campaigns_conjunto(sid)
  fuera <- g$publicos[[1]]$fuera_del_plan
  expect_identical(fuera[[1]]$titulos, list("Recordatorio retirado"))
  expect_identical(fuera[[1]]$campana_id, "correo.pregrado")
  expect_identical(vapply(g$publicos[[1]]$envios, `[[`, "", "estado"), c("enviado", "enviado", "previsto"))
})

test_that("estudio armado en Mailchimp fuera de la app: rondas por día, grupos juntos y audiencia compartida filtrada", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$mail_seguimiento <- list(schema = .MSEG_SCHEMA)
  s$monitoreo_mailchimp <- list(leido_at = "2026-11-20T09:00:00-0500", envios = list(
    a1 = .ccj_envio("R1 mañana", "2026-11-03T13:00:00+00:00", "Estudiantes", 400L),
    a2 = .ccj_envio("R1 tarde", "2026-11-03T15:00:00+00:00", "Estudiantes", 410L),
    a3 = .ccj_envio("R1 correo personal", "2026-11-03T16:00:00+00:00", "Estudiantes", 90L),
    b1 = .ccj_envio("R2", "2026-11-06T13:00:00+00:00", "Estudiantes", 700L),
    # Otro estudio sobre la misma audiencia y con la misma etiqueta, antes de que empiece este.
    x1 = .ccj_envio("Encuesta del año pasado", "2025-11-03T13:00:00+00:00", "Estudiantes", 999L)
  ))
  .session_env[[sid]] <- s
  g <- collection_campaigns_conjunto(sid)
  r <- g$publicos[[1]]$fuera_del_plan
  expect_identical(vapply(r, `[[`, "", "dia"), c("2026-11-03", "2026-11-06"))
  expect_identical(vapply(r, `[[`, integer(1), "campanas"), c(3L, 1L))
  expect_identical(r[[1]]$enviados, 900L)
  expect_identical(g$anteriores_al_inicio, 1L)
  # El plan no se da por enviado: sus envíos siguen previstos y las rondas van aparte.
  expect_identical(vapply(g$publicos[[1]]$envios, `[[`, "", "estado"), rep("previsto", 3L))
  est <- Filter(function(c) identical(c$id, "correo.pregrado"), collection_campaigns_get(sid)$campaigns)[[1]]$estado
  expect_identical(est$rondas_mailchimp, 2L)
})

