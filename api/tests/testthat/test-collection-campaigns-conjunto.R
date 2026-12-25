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

  expect_identical(vapply(est, `[[`, "", "conciliado_por"), c("id", "id", NA_character_))

  # Docentes: la app no registró ningún envío suyo; la ronda armada en Mailchimp ocupa el primer envío del plan y
  # lo declara (por orden de fecha, no por registro).
  doc <- g$publicos[[2]]
  expect_identical(vapply(doc$envios, `[[`, "", "estado"), c("enviado", "previsto"))
  expect_identical(vapply(doc$envios, `[[`, "", "conciliado_por"), c("orden", NA_character_))
  expect_identical(doc$envios[[1]]$enviados, 120L)
  expect_identical(doc$envios[[1]]$mc_ids, list("fuera"))
  expect_identical(doc$envios[[1]]$enviado_at, "2026-11-04T08:00:00+00:00")
  expect_length(doc$fuera_del_plan, 0L)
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
  local_mocked_bindings(.mcamp_correo_estado = function(session, campaign, ...) list(envios_detalle = lapply(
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
  expect_identical(g$anteriores_al_inicio, 1L)
  # Las rondas, por fecha, ocupan los envíos del plan: la del 3 (tres grupos) es la invitación y la del 6, el
  # recordatorio 1. El recordatorio 2 sigue previsto.
  env <- g$publicos[[1]]$envios
  expect_identical(vapply(env, `[[`, "", "estado"), c("enviado", "enviado", "previsto"))
  expect_identical(vapply(env, `[[`, "", "conciliado_por"), c("orden", "orden", NA_character_))
  expect_identical(c(env[[1]]$enviados, env[[1]]$grupos), c(900L, 3L))
  expect_identical(env[[1]]$enviado_at, "2026-11-03T13:00:00+00:00")
  expect_identical(env[[2]]$enviados, 700L)
  expect_length(g$publicos[[1]]$fuera_del_plan, 0L)
  est <- Filter(function(c) identical(c$id, "correo.pregrado"), collection_campaigns_get(sid)$campaigns)[[1]]$estado
  expect_identical(est$rondas_mailchimp, 2L)
})


# --- Efectividad por envío y ronda (collection_campaigns_efectividad.R) --------------------------------------------

.ccj_universo <- function(sid) {
  s <- session_get(sid)
  fila <- function(tok, actor, at = "") list(case_key = paste0("codigo:", tok), actor = actor, channel = "Correo",
                                              counts_in_advance = nzchar(at), response_datetime = at)
  s$monitoreo_dashboard_cache <- list(acreditacion_reports = list(internal_queries = list(case_rollup = list(
    fila("E1", "Estudiantes", "2026-10-30T10:00:00"), fila("E2", "Estudiantes"), fila("E3", "Estudiantes"),
    fila("E4", "Estudiantes", "2026-11-03T20:00:00"),
    fila("D1", "Docentes", "2026-11-07T10:00:00"), fila("D2", "Docentes")
  ))))
  per <- function(cid, tok, abrio = FALSE, clic = FALSE, clic_at = "") {
    data.frame(campaign_id = cid, token = tok, entrega = "", abrio = abrio, clic = clic, clic_at = clic_at, stringsAsFactors = FALSE)
  }
  s$monitoreo_mailchimp$envios$multi <- .ccj_envio("Recordatorio a todos", "2026-11-06T08:00:00+00:00", "Estudiantes, Docentes", 2L)
  s$monitoreo_mailchimp$personas <- rbind(
    per("inv_e", "E1", TRUE, TRUE, "2026-10-29T09:00:00"), per("inv_e", "E2", TRUE), per("inv_e", "E3"), per("inv_e", "E4"),
    per("r1_a", "E3"), per("r1_a", "E4", TRUE), per("r1_b", "E2"),
    per("multi", "E3"), per("multi", "D1", TRUE)
  )
  .session_env[[sid]] <- s
  invisible(sid)
}

test_that("sin universo de Monitoreo: recibieron sale del reporte de Mailchimp y no hay respuestas atribuidas", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  .ccj_leido(sid)
  g <- collection_campaigns_conjunto(sid)
  expect_identical(g$efectividad_fuente, "sin_universo")
  r1 <- g$publicos[[1]]$envios[[2]]$efectividad
  expect_identical(r1$recibieron, 610L)
  expect_true(is.na(r1$respondieron))
  expect_true(is.na(r1$aporte))
  expect_null(g$publicos[[1]]$envios[[3]]$efectividad)
})

test_that("con universo: cifras de Monitoreo por público, grupos sumados y una ronda a dos públicos repartida", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  .ccj_leido(sid); .ccj_universo(sid)
  g <- collection_campaigns_conjunto(sid)
  expect_identical(g$efectividad_fuente, "monitoreo")
  est <- g$publicos[[1]]
  expect_identical(est$base_alcanzable, 4L)
  inv <- est$envios[[1]]$efectividad
  expect_identical(c(inv$recibieron, inv$abrieron, inv$clic, inv$respondieron), c(4L, 2L, 1L, 1L))
  expect_equal(inv$aporte, 0.25)
  r1 <- est$envios[[2]]$efectividad
  expect_identical(c(r1$recibieron, r1$respondieron), c(3L, 1L))
  # La ronda del 6 de noviembre llevaba las dos etiquetas: a cada público, lo suyo.
  # Docentes, sin envíos registrados: sus dos rondas ocupan por orden la invitación y el recordatorio 1.
  doc <- g$publicos[[2]]
  expect_identical(vapply(doc$envios, `[[`, "", "conciliado_por"), c("orden", "orden"))
  d6 <- doc$envios[[2]]$efectividad
  expect_identical(c(d6$recibieron, d6$abrieron, d6$respondieron), c(1L, 1L, 1L))
  expect_equal(d6$aporte, 0.5)
  e6 <- est$fuera_del_plan[[which(vapply(est$fuera_del_plan, `[[`, "", "dia") == "2026-11-06")]]$efectividad
  expect_identical(c(e6$recibieron, e6$respondieron), c(1L, 0L))
  # Sin destinatarios leídos (el envío a Docentes del 4) manda el reporte agregado.
  expect_identical(doc$envios[[1]]$efectividad$recibieron, 120L)
})

test_that("audiencia compartida: un envío con la etiqueta 'Docentes' a destinatarios de otro estudio no se cuenta", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  .ccj_leido(sid); .ccj_universo(sid)
  s <- session_get(sid)
  s$monitoreo_mailchimp$envios$otro_estudio <- .ccj_envio("Docentes DCI", "2026-11-10T08:00:00+00:00", "Docentes", 3L)
  s$monitoreo_mailchimp$personas <- rbind(s$monitoreo_mailchimp$personas, data.frame(
    campaign_id = "otro_estudio", token = c("X1", "X2", "D2"), entrega = "", abrio = FALSE, clic = FALSE, clic_at = "",
    stringsAsFactors = FALSE))
  .session_env[[sid]] <- s
  g <- collection_campaigns_conjunto(sid)
  expect_identical(g$de_otro_estudio, 1L)
  expect_false("2026-11-10" %in% vapply(g$publicos[[2]]$fuera_del_plan, `[[`, "", "dia"))
  expect_false("otro_estudio" %in% unlist(lapply(g$publicos[[2]]$envios, `[[`, "mc_ids")))
})

test_that("dos campañas con la misma etiqueta no cuentan dos veces el mismo envío de Mailchimp", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  rev <- function() collection_mail_campaigns_get(sid)$state_revision
  collection_mail_campaign_create(sid, rev(), name = "Docentes copia", actor = "Docentes")
  .ccj_leido(sid)
  g <- collection_campaigns_conjunto(sid)
  doc <- g$publicos[[which(vapply(g$publicos, `[[`, "", "publico") == "Docentes")]]
  ocupados <- Filter(function(e) identical(e$conciliado_por, "orden"), doc$envios)
  expect_length(ocupados, 1L)
  expect_identical(ocupados[[1]]$enviados, 120L)
  expect_identical(ocupados[[1]]$mc_ids, list("fuera"))
  expect_length(doc$fuera_del_plan, 0L)
})

test_that("por orden: lo que excede el plan sigue fuera, y un público con un envío registrado o un borrador no se toca", {
  envio <- function(estado = "previsto") list(estado = estado, enviado_at = NA_character_, enviados = NA_integer_)
  ronda <- function(dia, id) list(dia = dia, enviados = 10L, mc_ids = list(id))
  fecha_de <- function(id) c(a = "2026-11-03T13:00:00+00:00", b = "2026-11-06T13:00:00+00:00",
                             c = "2026-11-09T13:00:00+00:00")[[id]]
  # Las rondas llegan desordenadas: se ocupan por fecha.
  p <- list(envios = list(envio(), envio()), fuera_del_plan = list(ronda("2026-11-09", "c"), ronda("2026-11-03", "a"),
                                                                    ronda("2026-11-06", "b")))
  out <- .mcamp_conj_por_orden(p, fecha_de)
  expect_identical(lapply(out$envios, `[[`, "mc_ids"), list(list("a"), list("b")))
  expect_identical(vapply(out$fuera_del_plan, `[[`, "", "dia"), "2026-11-09")

  con_registro <- .mcamp_conj_por_orden(list(envios = list(envio("enviado"), envio()), fuera_del_plan = list(ronda("2026-11-03", "a"))), fecha_de)
  expect_identical(vapply(con_registro$envios, `[[`, "", "estado"), c("enviado", "previsto"))
  expect_identical(vapply(con_registro$envios, `[[`, "", "conciliado_por"), c("id", NA_character_))
  expect_length(con_registro$fuera_del_plan, 1L)

  con_borrador <- .mcamp_conj_por_orden(list(envios = list(envio("borrador"), envio()), fuera_del_plan = list(ronda("2026-11-03", "a"))), fecha_de)
  expect_identical(vapply(con_borrador$envios, `[[`, "", "estado"), c("borrador", "previsto"))
  expect_length(con_borrador$fuera_del_plan, 1L)

  # Un envío registrado que luego salió del plan queda fuera del plan: no ocupa la invitación.
  retirado <- .mcamp_conj_por_orden(list(envios = list(envio(), envio()), fuera_del_plan = list(ronda("2026-11-03", "a"))),
                                    fecha_de, registrados = "a")
  expect_identical(vapply(retirado$envios, `[[`, "", "estado"), c("previsto", "previsto"))
  expect_length(retirado$fuera_del_plan, 1L)

  # Una exportación (archivo para otra plataforma) sí se ocupa: el equipo armó el envío fuera de la app.
  exportado <- .mcamp_conj_por_orden(list(envios = list(envio("exportado")), fuera_del_plan = list(ronda("2026-11-03", "a"))), fecha_de)
  expect_identical(exportado$envios[[1]]$conciliado_por, "orden")
})

# --- Conciliación a mano con Mailchimp (collection_campaigns_conciliar.R) ------------------------------------------

test_that("conciliar a mano: un envío del plan, un grupo y fuera del plan quedan en el registro por id", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$mail_seguimiento <- list(schema = .MSEG_SCHEMA)
  s$monitoreo_mailchimp <- list(leido_at = "2026-11-20T09:00:00-0500", envios = list(
    a1 = .ccj_envio("R1 mañana", "2026-11-03T13:00:00+00:00", "Estudiantes", 400L),
    a2 = .ccj_envio("R1 tarde", "2026-11-03T18:00:00+00:00", "Estudiantes", 410L),
    b1 = .ccj_envio("Recordatorio extra", "2026-11-06T13:00:00+00:00", "Estudiantes", 700L),
    c1 = .ccj_envio("Invitación", "2026-10-29T13:00:00+00:00", "Estudiantes", 900L)
  ))
  .session_env[[sid]] <- s

  # Antes: todo emparejado por orden y el diálogo lo dice.
  antes <- collection_campaigns_conjunto(sid)$publicos[[1]]
  expect_setequal(vapply(antes$mailchimp, `[[`, "", "por"), "orden")

  g <- collection_campaigns_conciliar(sid, list(
    list(mc_id = "c1", campaign_id = "pregrado", send_id = "invitacion", uso = "envio"),
    list(mc_id = "a1", campaign_id = "pregrado", send_id = "recordatorio-1", uso = "grupo", grupo = "a"),
    list(mc_id = "a2", campaign_id = "pregrado", send_id = "recordatorio-1", uso = "grupo", grupo = "B"),
    list(mc_id = "b1", campaign_id = "pregrado", uso = "fuera")
  ))
  p <- g$publicos[[1]]
  expect_identical(vapply(p$envios, `[[`, "", "estado"), c("enviado", "enviado", "previsto"))
  expect_identical(vapply(p$envios, `[[`, "", "conciliado_por"), c("id", "id", NA_character_))
  expect_identical(c(p$envios[[2]]$enviados, p$envios[[2]]$grupos), c(810L, 2L))
  expect_identical(p$fuera_del_plan[[1]]$mc_ids, list("b1"))
  mc <- p$mailchimp
  expect_identical(vapply(mc, `[[`, "", "mc_id"), c("c1", "a1", "a2", "b1"))
  expect_identical(vapply(mc, `[[`, "", "por"), rep("registro", 4L))
  expect_identical(vapply(mc, `[[`, "", "grupo"), c("", "A", "B", ""))
  expect_identical(session_get(sid)$mail_seguimiento$envios_mc$b1$uso, "fuera")

  # Devolverla al automático borra la decisión: la ronda vuelve a quedar sin asignar.
  g2 <- collection_campaigns_conciliar(sid, list(list(mc_id = "b1", uso = "automatico")))
  expect_null(session_get(sid)$mail_seguimiento$envios_mc$b1)
  expect_identical(tail(g2$publicos[[1]]$mailchimp, 1)[[1]]$por, "sin_asignar")
})

test_that("conciliar a mano rechaza lo que no está en la lectura o en el plan", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  .ccj_leido(sid)
  expect_error(collection_campaigns_conciliar(sid, list()), class = "api_error")
  expect_error(collection_campaigns_conciliar(sid, list(list(mc_id = "no_leido", uso = "fuera", campaign_id = "pregrado"))), class = "api_error")
  expect_error(collection_campaigns_conciliar(sid, list(list(mc_id = "fuera", uso = "envio", campaign_id = "pregrado", send_id = "no-existe"))), class = "api_error")
  expect_error(collection_campaigns_conciliar(sid, list(list(mc_id = "fuera", uso = "grupo", campaign_id = "docentes", send_id = "invitacion", grupo = "AB"))), class = "api_error")
  expect_error(collection_campaigns_conciliar(sid, list(list(mc_id = "fuera", uso = "otra"))), class = "api_error")
  # La lista de prueba no se reasigna.
  collection_campaigns_conciliar(sid, list(list(mc_id = "prb", uso = "fuera", campaign_id = "pregrado")))
  expect_identical(session_get(sid)$mail_seguimiento$envios_mc$prb$uso, "prueba")
})

test_that("una supervisión por lote de antes no sale como campaña del plan: es un corte de su telefónica", {
  # Decisión de Gonzalo (2026-12-11). Rojo sin el cambio: "Supervisión del lote 1" salía junto a la telefónica.
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido de usuarios")
  s <- session_get(sid)
  s$material_campaigns$campaigns[[length(s$material_campaigns$campaigns) + 1L]] <- list(
    id = "supervision.ronda-1", tipo = "supervision", name = "Supervisión del lote 1", created_at = "2026-11-17T09:45:54Z",
    archived = FALSE, ref = list(store = "monitoreo_supervision_lotes", lote_id = "ronda-1"),
    relacion = list(publico = NULL, ronda = NULL, viene_de = "telefonica.principal"))
  .session_env[[sid]] <- s
  otras <- unlist(lapply(collection_campaigns_conjunto(sid)$publicos, function(p) vapply(p$otras, `[[`, "", "tipo")))
  expect_identical(unname(otras), "telefonica")
})

test_that("cada envío dice la ronda del público que abre su campaña, solo si el estudio tiene rondas", {
  sid <- .ccj_sesion(); on.exit(session_delete(sid), add = TRUE)
  rondas <- function(g) lapply(g$publicos, function(p) unique(vapply(p$envios, `[[`, 1L, "ronda")))
  expect_identical(rondas(collection_campaigns_conjunto(sid)), list(NA_integer_, NA_integer_))
  testthat::local_mocked_bindings(
    .mcamp_proposito = function(...) "acreditacion",
    .macr_relacion_de_correo = function(s, reg, campaign_id) {
      list(publico = campaign_id, ronda = if (campaign_id == "docentes") 3L else 1L, viene_de = NULL)
    }
  )
  expect_identical(rondas(collection_campaigns_conjunto(sid)), list(1L, 3L))
})
