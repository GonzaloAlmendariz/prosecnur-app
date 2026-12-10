# Campañas tipadas de Material de campo (ADR 0111): registro
# `material_campaigns/v1`, proyección de las de correo desde
# `collection_state$mail_campaigns`, migración en lectura sin dirty, una sola
# campaña de aulas, territorial no disponible, archivar, registro de
# exportación por envío y resumen del inicio del proyecto. Fixtures sintéticos.

.mct_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.mct_status <- function(expr) tryCatch({ force(expr); NA_integer_ }, api_error = function(e) as.integer(e$status))

.mct_filas <- function(n = 3L) {
  lapply(seq_len(n), function(i) list(
    selection_run_id = "sel-campanas",
    classroom_id = sprintf("AULA-%02d", i),
    operational_code = sprintf("AULA %d", i),
    label = sprintf("Aula %d", i),
    wave = "M1",
    faculty = "Ingenieria",
    link = if (i < n) sprintf("https://kf.kobotoolbox.org/x/a?d%%5BcollectorID%%5D=AULA-%02d", i) else ""
  ))
}

# Sesión con plan de aulas sembrado.
.mct_con_plan <- function(logos = FALSE) {
  sid <- .cmail_fx_session(logos = logos)
  session_set(sid, "monitoreo_aulas_plan", .mct_filas())
  collection_state_seed(sid)
  sid
}

# Estado de antes de E1h: una plantilla singular en collection_state$mail_template.
.mct_legacy_mail <- function(sid, title = "Recuperación de estudiantes", edit = TRUE) {
  s <- session_get(sid)
  tpl <- .cmail_template_normalize(.cmail_preset_recuperacion(), revision = 3L)
  if (edit) tpl$title <- title
  tpl <- .cmail_template_normalize(tpl)
  if (!is.list(s$collection_state)) s$collection_state <- .collection_empty_state(7L)
  s$collection_state$mail_template <- tpl
  .session_env[[sid]] <- s
  invisible(tpl)
}

.mct_srev <- function(sid) as.integer(session_get(sid)$collection_state$state_revision %||% 0L)
.mct_ids <- function(g) vapply(g$campaigns, `[[`, "", "id")

test_that("proyecto vacío: sin campañas, tipos con aulas y correo disponibles y territorial con motivo", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_campaigns_get(sid)
  expect_identical(g$schema, "material_campaigns/v1")
  expect_identical(g$registry_revision, 0L)
  expect_length(g$campaigns, 0L)
  tipos <- setNames(g$tipos, vapply(g$tipos, `[[`, "", "tipo"))
  expect_true(tipos$aulas$disponible)
  expect_true(tipos$correo$disponible)
  expect_false(tipos$territorial$disponible)
  expect_identical(tipos$territorial$motivo, "Primero envía la muestra desde Hojas de ruta")
  # La virtual `correo-1` no es tarjeta, y leer no escribe nada.
  expect_null(session_get(sid)$material_campaigns)
})

test_that("plan existente se proyecta como aulas.principal con su estado, sin escribir el registro", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_campaigns_get(sid)
  expect_identical(.mct_ids(g), "aulas.principal")
  a <- g$campaigns[[1]]
  expect_identical(a$tipo, "aulas")
  expect_identical(a$name, "Campo en aulas")
  expect_false(a$persisted)
  expect_false(a$archived)
  expect_true(is.na(a$created_at))
  expect_identical(a$estado$unidades, 3L)
  expect_identical(a$estado$titulares, 3L)
  expect_identical(a$estado$con_enlace, 2L)
  expect_false(a$estado$plan_desfasado)
  expect_true(is.character(a$estado$deployment_status))
  expect_identical(a$ref$plan_id, session_get(sid)$collection_state$plan$plan_id)
  expect_null(session_get(sid)$material_campaigns)
  tipos <- setNames(g$tipos, vapply(g$tipos, `[[`, "", "tipo"))
  expect_false(tipos$aulas$disponible)
})

# Regresión (hsvg2026 sembrado, 2026-10-20): el resumen leía las cifras de
# `monitoreo_aulas_plan` —la proyección de Monitoreo, que solo existe tras el
# traspaso— y un plan con 30 titulares y 2.373 accesos `ready` salía con 0 y 0.
# El fixture separa las dos fuentes: el plan tiene roles mixtos y un deployment
# parcial; `monitoreo_aulas_plan` se borra o se llena con cifras que no casan.
.mct_plan_mixto <- function() {
  roles <- c("titular", "titular", "titular", "titular", "chain_reserve", "extra_reserve_pool")
  con_link <- c(TRUE, TRUE, TRUE, FALSE, TRUE, FALSE)
  filas <- lapply(seq_along(roles), function(i) list(
    selection_run_id = "sel-mixto",
    classroom_id = sprintf("AULA-%02d", i),
    operational_code = sprintf("AULA %d", i),
    label = sprintf("Aula %d", i),
    sample_role = roles[[i]],
    faculty = "Ingenieria",
    link = if (con_link[[i]]) sprintf("https://kf.kobotoolbox.org/x/a?d%%5BcollectorID%%5D=AULA-%02d", i) else ""
  ))
  sid <- .cmail_fx_session()
  session_set(sid, "monitoreo_aulas_plan", filas)
  collection_state_seed(sid)
  s <- session_get(sid)
  # Deployment parcial: el titular 3 queda `blocked` (sin enlace).
  bindings <- s$collection_state$deployment$bindings
  ids <- vapply(s$collection_state$plan$units, `[[`, "", "unit_id")
  bloqueado <- which(vapply(bindings, `[[`, "", "unit_id") == ids[[3]])
  bindings[[bloqueado]]$status <- "blocked"
  bindings[[bloqueado]]$access_ref <- NULL
  s$collection_state$deployment$bindings <- bindings
  .session_env[[sid]] <- s
  sid
}

test_that("titulares y con enlace salen del plan y del deployment, no de la proyección de Monitoreo", {
  sid <- .mct_plan_mixto(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  roles <- vapply(s$collection_state$plan$units, `[[`, "", "role")
  expect_identical(as.vector(table(roles)[c("titular", "chain_reserve", "extra_reserve_pool")]), c(4L, 1L, 1L))
  estados <- vapply(s$collection_state$deployment$bindings, `[[`, "", "status")
  expect_identical(sort(estados), c("blocked", "ready", "ready", "ready"))

  # Antes del traspaso: Monitoreo aún no tiene su proyección.
  s$monitoreo_aulas_plan <- NULL
  .session_env[[sid]] <- s
  a <- collection_campaigns_get(sid)$campaigns[[1]]
  expect_identical(a$estado$unidades, 6L)
  expect_identical(a$estado$titulares, 4L)
  # Titulares 1 y 2 con binding ready; el 3 está blocked, el 4 no tiene; la
  # reserva 5 está ready pero no es titular.
  expect_identical(a$estado$con_enlace, 2L)

  # Una proyección de Monitoreo que dice otra cosa no altera el resumen.
  s$monitoreo_aulas_plan <- lapply(1:9, function(i) list(wave = "M1", link = "https://x.example.org"))
  .session_env[[sid]] <- s
  a2 <- collection_campaigns_get(sid)$campaigns[[1]]
  expect_identical(c(a2$estado$titulares, a2$estado$con_enlace), c(4L, 2L))
})

test_that("conteos de aulas: sin titulares la base son todas las unidades; sin deployment, 0 con enlace", {
  plan <- list(units = list(
    list(unit_id = "u1", role = "chain_reserve"),
    list(unit_id = "u2", role = "chain_reserve"),
    list(unit_id = "u3", role = NULL)
  ))
  dep <- list(bindings = list(
    list(unit_id = "u1", status = "ready", access_ref = "https://kf.example.org/x"),
    list(unit_id = "u1", status = "ready", access_ref = "https://kf.example.org/x"),
    list(unit_id = "u2", status = "blocked")
  ))
  expect_identical(.mcamp_aulas_conteos(plan, dep), list(unidades = 3L, titulares = 0L, con_enlace = 1L))
  # Un acceso `ready` sin dirección no es un enlace (auditoría M43): ni aquí ni en la cobertura.
  sin_ref <- list(bindings = list(list(unit_id = "u3", status = "ready"), list(unit_id = "u2", status = "ready", access_ref = "  ")))
  expect_identical(.mcamp_aulas_conteos(plan, sin_ref)$con_enlace, 0L)
  expect_identical(.collection_coverage(plan, sin_ref)$units_with_access, 0L)
  expect_identical(.mcamp_aulas_conteos(plan, NULL), list(unidades = 3L, titulares = 0L, con_enlace = 0L))
  expect_identical(.mcamp_aulas_conteos(NULL, dep), list(unidades = 0L, titulares = 0L, con_enlace = 0L))
})

test_that("plan desfasado contra el sorteo vigente se dice en el estado de aulas", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  sel <- data.frame(selection_run_id = "sel-otra", classroom_id = "AULA-01", stringsAsFactors = FALSE)
  session_set(sid, "calc_muestra_aulas_selection", list(selection = sel))
  a <- collection_campaigns_get(sid)$campaigns[[1]]
  expect_true(a$estado$plan_desfasado)
})

test_that("ids: correo.<campaign_id>, todos casan el patrón del ADR", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, .mct_srev(sid), name = "Egresados 2026", actor = "Egresados")
  g <- collection_campaigns_get(sid)
  expect_identical(.mct_ids(g), c("aulas.principal", "correo.egresados-2026"))
  expect_true(all(grepl("^(aulas|territorial|correo)\\.[a-z0-9][a-z0-9-]{0,39}$", .mct_ids(g))))
  c1 <- g$campaigns[[2]]
  expect_identical(c1$actor, "Egresados")
  expect_true(c1$persisted)
  expect_identical(c1$ref$campaign_id, "egresados-2026")
  expect_identical(c1$estado$platform, "mailchimp")
  expect_identical(c1$estado$envios, 1L)
  expect_gt(c1$estado$bloques, 0L)
  expect_false(c1$estado$recipients_loaded)
  expect_identical(c1$estado$envios_detalle[[1]]$send_id, "invitacion")
  expect_true(is.na(c1$estado$envios_detalle[[1]]$last_export_at))
})

test_that(".pulso viejo con plan y mail_template legado: abre con dos campañas y sin dirty", {
  sid <- .mct_con_plan(logos = TRUE); on.exit(session_delete(sid), add = TRUE)
  .mct_legacy_mail(sid, title = "Recuperación ciclo 2026-1")
  s <- session_get(sid)
  s$material_campaigns <- NULL
  .session_env[[sid]] <- s
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  build_pulso(sid, tmp, project_name = "Campanas")
  loaded <- load_pulso(tmp); on.exit(session_delete(loaded$session_id), add = TRUE)
  lsid <- loaded$session_id
  antes <- session_get(lsid)
  expect_false(isTRUE(antes$project_dirty))

  g <- collection_campaigns_get(lsid)
  expect_identical(.mct_ids(g), c("aulas.principal", "correo.recuperacion-ciclo-2026-1"))
  expect_false(g$campaigns[[2]]$persisted)

  despues <- session_get(lsid)
  expect_false(isTRUE(despues$project_dirty))
  expect_null(despues$material_campaigns)
  expect_identical(despues$collection_state, antes$collection_state)
  expect_false(is.null(despues$collection_state$mail_template))
})

test_that("mail_template legado idéntico a la plantilla de fábrica no es tarjeta (sin contenido real)", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  .mct_legacy_mail(sid, edit = FALSE)
  expect_length(collection_campaigns_get(sid)$campaigns, 0L)
  # Con contenido propio, sí.
  .mct_legacy_mail(sid, title = "Invitación propia")
  expect_identical(.mct_ids(collection_campaigns_get(sid)), "correo.invitacion-propia")
})

test_that("aulas es única: POST con plan proyectado o con entrada guardada es 409", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mct_code(collection_campaign_create(sid, "aulas", "Otra")), "E_COLLECTION_CAMPAIGN_AULAS_UNICA")
  expect_identical(.mct_status(collection_campaign_create(sid, "aulas", "Otra")), 409L)

  sid2 <- session_create(); on.exit(session_delete(sid2), add = TRUE)
  r <- collection_campaign_create(sid2, "aulas", "Campo HSVG", expected_registry_revision = 0L)
  expect_identical(r$campaign$id, "aulas.principal")
  expect_true(r$campaign$persisted)
  expect_identical(r$registry_revision, 1L)
  expect_true(nzchar(r$campaign$created_at))
  expect_identical(r$campaign$estado$unidades, 0L)
  expect_identical(session_get(sid2)$material_campaigns$schema, "material_campaigns/v1")
  expect_identical(.mct_code(collection_campaign_create(sid2, "aulas", "Otra")), "E_COLLECTION_CAMPAIGN_AULAS_UNICA")
  # Con revisión vieja: 409 de registro.
  expect_identical(.mct_code(collection_campaign_meta_put(sid2, "aulas.principal", name = "X",
                                                          expected_registry_revision = 0L)),
                   "E_COLLECTION_CAMPAIGN_STALE")
  # Opciones de correo en aulas: 422.
  sid3 <- session_create(); on.exit(session_delete(sid3), add = TRUE)
  expect_identical(.mct_code(collection_campaign_create(sid3, "aulas", "A", platform = "surveymonkey")),
                   "E_COLLECTION_CAMPAIGN_INVALID")
})

test_that("territorial sin envío no se crea; tipo fuera del registro es 422; id inexistente 404", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  # Habilitada (F2 del ADR 0118): sin muestra enviada desde Hojas de ruta, 409.
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "UMP Arequipa")),
                   "E_COLLECTION_CAMPAIGN_TERRITORIAL_SIN_ENVIO")
  expect_identical(.mct_status(collection_campaign_create(sid, "territorial", "UMP Arequipa")), 409L)
  expect_identical(.mct_code(collection_campaign_create(sid, "presencial", "X")), "E_COLLECTION_CAMPAIGN_TIPO")
  expect_identical(.mct_code(collection_campaign_create(sid, NULL, "X")), "E_COLLECTION_CAMPAIGN_TIPO")
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "correo.no-existe", name = "X")),
                   "E_COLLECTION_CAMPAIGN_NOT_FOUND")
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "Aulas.Principal", name = "X")),
                   "E_COLLECTION_CAMPAIGN_NOT_FOUND")
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "territorial.x", name = "X")),
                   "E_COLLECTION_CAMPAIGN_NOT_FOUND")
})

test_that("archivar aulas proyectada la persiste, no borra el plan y se puede reabrir", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  plan_antes <- session_get(sid)$collection_state$plan
  r <- collection_campaign_meta_put(sid, "aulas.principal", archived = TRUE, expected_registry_revision = 0L)
  expect_true(r$campaign$archived)
  expect_true(r$campaign$persisted)
  expect_identical(r$registry_revision, 1L)
  expect_identical(session_get(sid)$collection_state$plan, plan_antes)
  tipos <- setNames(collection_campaigns_get(sid)$tipos, c("aulas", "territorial", "correo"))
  expect_match(tipos$aulas$motivo, "archivada")
  noop <- collection_campaign_meta_put(sid, "aulas.principal", archived = TRUE, expected_registry_revision = 1L)
  expect_true(noop$noop)
  expect_identical(noop$registry_revision, 1L)
  re <- collection_campaign_meta_put(sid, "aulas.principal", archived = FALSE, name = "Campo 2026-2",
                                     expected_registry_revision = 1L)
  expect_false(re$campaign$archived)
  expect_identical(re$campaign$name, "Campo 2026-2")
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "aulas.principal", archived = "si")),
                   "E_COLLECTION_CAMPAIGN_INVALID")
  # Un correo no se archiva.
  collection_mail_campaign_create(sid, .mct_srev(sid), name = "Docentes")
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "correo.docentes", archived = TRUE,
                                                          expected_state_revision = .mct_srev(sid))),
                   "E_COLLECTION_CAMPAIGN_INVALID")
})

test_that("nombre con correo se rechaza en aulas y en correo; correo delega crear y renombrar", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mct_code(collection_campaign_create(sid, "aulas", "Campo de ana@ejemplo.org")),
                   "E_COLLECTION_MAIL_CAMPAIGN_NAME")
  expect_identical(.mct_code(collection_campaign_create(sid, "correo", "Para ana@ejemplo.org",
                                                        expected_state_revision = 0L)),
                   "E_COLLECTION_MAIL_CAMPAIGN_NAME")
  c1 <- collection_campaign_create(sid, "correo", "Empleadores", actor = "Empleadores", platform = "surveymonkey",
                                   expected_state_revision = 0L)
  expect_identical(c1$campaign$id, "correo.empleadores")
  expect_identical(c1$campaign$estado$platform, "surveymonkey")
  expect_identical(c1$state_revision, 1L)
  expect_identical(c1$registry_revision, 0L)
  expect_null(session_get(sid)$material_campaigns)
  # Revisión de collection_state vieja: el 409 del engine de correo.
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "correo.empleadores", name = "Otra",
                                                          expected_state_revision = 0L)),
                   "E_COLLECTION_STATE_STALE")
  m <- collection_campaign_meta_put(sid, "correo.empleadores", name = "Empleadores 2026",
                                    expected_state_revision = 1L)
  expect_identical(m$campaign$id, "correo.empleadores")
  expect_identical(m$campaign$name, "Empleadores 2026")
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "correo.empleadores", name = "x@y.org",
                                                          expected_state_revision = m$state_revision)),
                   "E_COLLECTION_MAIL_CAMPAIGN_NAME")
})

test_that("round-trip .pulso conserva material_campaigns", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_meta_put(sid, "aulas.principal", name = "Campo HSVG", archived = TRUE)
  reg <- session_get(sid)$material_campaigns
  expect_true(isTRUE(session_get(sid)$project_dirty) || is.null(session_get(sid)$project_path))
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  build_pulso(sid, tmp, project_name = "Campanas")
  loaded <- load_pulso(tmp); on.exit(session_delete(loaded$session_id), add = TRUE)
  expect_identical(session_get(loaded$session_id)$material_campaigns, reg)
  g <- collection_campaigns_get(loaded$session_id)
  expect_identical(g$registry_revision, 1L)
  expect_identical(g$campaigns[[1]]$name, "Campo HSVG")
  expect_true(g$campaigns[[1]]$archived)
  expect_true(g$campaigns[[1]]$persisted)
})

# Campaña SurveyMonkey exportable (imágenes alojadas y campos mapeados).
.mct_sm_campaign <- function(sid, name = "Arte FG") {
  c <- collection_mail_campaign_create(sid, .mct_srev(sid), name = name, platform = "surveymonkey")
  t <- c$campaign$template
  t$images$`logo-cliente`$url <- "https://pulsopucp.github.io/correo-/logo-cliente.png"
  t$images$pulso$url <- "https://pulsopucp.github.io/correo-/pulso.png"
  for (i in seq_along(t$fields)) {
    if (identical(t$fields[[i]]$key, "carrera")) t$fields[[i]]$sm <- "CustomData1"
    if (identical(t$fields[[i]]$key, "codigo")) t$fields[[i]]$sm <- "CustomData2"
  }
  collection_mail_template_put(sid, t, .mct_srev(sid), campaign_id = c$campaign$campaign_id)
  c$campaign$campaign_id
}

test_that("exportar un envío anota last_export_at y plataforma, sin subir la revisión y sin datos personales", {
  skip_if_not_installed("zip")
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  id <- .mct_sm_campaign(sid)
  .cmail_fx_completar(sid, id)
  rev <- .mct_srev(sid)
  res <- collection_mail_export(sid, rev, id)
  expect_identical(res$export_recorded$send_id, "invitacion")
  expect_identical(res$export_recorded$last_export_platform, "surveymonkey")
  expect_match(res$export_recorded$last_export_at, "^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}Z$")
  expect_identical(.mct_srev(sid), rev)

  send <- .cmail_sends_of(.cmail_campaigns_of(session_get(sid)$collection_state)$campaigns[[1]])[[1]]
  expect_identical(send$last_export_at, res$export_recorded$last_export_at)
  expect_identical(send$last_export_platform, "surveymonkey")
  expect_false(any(grepl("@", unlist(send), fixed = TRUE)))

  g <- collection_campaigns_get(sid)
  det <- g$campaigns[[1]]$estado$envios_detalle[[1]]
  expect_identical(det$last_export_at, res$export_recorded$last_export_at)

  # Guardar los envíos (con o sin las claves de servidor en el cuerpo) las conserva.
  sends_cliente <- .cmail_sends_of(.cmail_campaigns_of(session_get(sid)$collection_state)$campaigns[[1]])
  sends_cliente[[1]]$last_export_at <- "1999-01-01T00:00:00Z"
  sends_cliente[[2]] <- list(kind = "recordatorio", label = "Recordatorio 1", audience = "sin_respuesta")
  p <- collection_mail_template_put(sid, NULL, .mct_srev(sid), campaign_id = id, sends = sends_cliente)
  expect_identical(p$sends[[1]]$last_export_at, res$export_recorded$last_export_at)
  expect_null(p$sends[[2]]$last_export_at)
  # Un segundo export con la revisión vigente sigue funcionando y actualiza el registro del recordatorio.
  r2 <- collection_mail_export(sid, .mct_srev(sid), id, send_id = p$sends[[2]]$send_id)
  expect_identical(r2$export_recorded$send_id, p$sends[[2]]$send_id)

  # Duplicar no copia el registro.
  d <- collection_mail_campaign_duplicate(sid, .mct_srev(sid), id, name = "Copia")
  expect_true(all(vapply(d$campaign$sends, function(s) is.null(s$last_export_at), NA)))

  # La reconstrucción del plan conserva mail_campaigns entero (registro incluido).
  expect_true("mail_campaigns" %in% .COLLECTION_RESEED_CONSERVA)
})

test_that("exportar mailchimp (plantilla) también registra y marca dirty en un proyecto abierto", {
  skip_if_not_installed("zip")
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, 0L, name = "Recuperación")
  # Se completa antes de guardar: en el proyecto abierto, completar lo marcaría dirty.
  .cmail_fx_completar(sid, "recuperacion")
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  build_pulso(sid, tmp, project_name = "Correo")
  loaded <- load_pulso(tmp); on.exit(session_delete(loaded$session_id), add = TRUE)
  lsid <- loaded$session_id
  expect_false(isTRUE(session_get(lsid)$project_dirty))
  res <- collection_mail_export(lsid, .mct_srev(lsid), "recuperacion", scope = "plantilla")
  expect_identical(res$export_recorded$last_export_platform, "mailchimp")
  expect_true(isTRUE(session_get(lsid)$project_dirty))
})

test_that("inicio del proyecto: facts material-campo trae campaigns sin perder las cifras de fichas", {
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, .mct_srev(sid), name = "Egresados")
  f <- .project_overview_payload(sid)$facts[["material-campo"]]
  expect_identical(f$titulares, 3L)
  expect_identical(f$with_link, 2L)
  expect_identical(vapply(f$campaigns, `[[`, "", "id"), c("aulas.principal", "correo.egresados"))
  expect_identical(f$campaigns[[1]]$resumen$unidades, 3L)
  expect_identical(f$campaigns[[2]]$resumen$platform, "mailchimp")
  expect_setequal(names(f$campaigns[[1]]), c("id", "tipo", "name", "archived", "resumen"))

  vacio <- session_create(); on.exit(session_delete(vacio), add = TRUE)
  fv <- .project_overview_payload(vacio)$facts[["material-campo"]]
  expect_length(fv$campaigns, 0L)
})

test_that("HTTP: GET/POST/PUT con el serializador de producción", {
  testthat::skip_if_not_installed("plumber")
  sid <- .mct_con_plan(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  g <- .cmail_fx_call(pr, sid, "GET", "/api/recopiladores/campaigns")
  expect_identical(g$status, 200L)
  expect_match(g$raw, '"created_at":null', fixed = TRUE)
  expect_identical(g$body$campaigns[[1]]$id, "aulas.principal")

  c1 <- .cmail_fx_call(pr, sid, "POST", "/api/recopiladores/campaigns",
                       .cmail_fx_json(list(tipo = "correo", name = "Docentes", actor = "Docentes",
                                           expected_state_revision = g$body$state_revision)))
  expect_identical(c1$status, 200L, info = substr(c1$raw, 1, 600))
  expect_identical(c1$body$campaign$id, "correo.docentes")
  expect_match(c1$raw, '"last_export_at":null', fixed = TRUE)

  t <- .cmail_fx_call(pr, sid, "POST", "/api/recopiladores/campaigns",
                      .cmail_fx_json(list(tipo = "territorial", name = "UMP")))
  expect_identical(t$status, 409L)
  expect_identical(t$body$error$code %||% t$body$code, "E_COLLECTION_CAMPAIGN_TERRITORIAL_SIN_ENVIO")

  u <- .cmail_fx_call(pr, sid, "PUT", "/api/recopiladores/campaigns/meta",
                      .cmail_fx_json(list(id = "aulas.principal", archived = TRUE,
                                          expected_registry_revision = 0L)))
  expect_identical(u$status, 200L, info = substr(u$raw, 1, 600))
  expect_true(u$body$campaign$archived)
  expect_identical(u$body$registry_revision, 1L)

  st <- .cmail_fx_call(pr, sid, "PUT", "/api/recopiladores/campaigns/meta",
                       .cmail_fx_json(list(id = "aulas.principal", name = "X", expected_registry_revision = 0L)))
  expect_identical(st$status, 409L)
})

test_that("registrar la exportación no pisa el registro de artefactos de la sesión", {
  skip_if_not_installed("zip")
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  id <- .mct_sm_campaign(sid)
  .cmail_fx_completar(sid, id)
  res <- collection_mail_export(sid, .mct_srev(sid), id)
  files <- session_get(sid)$files
  for (a in res$artifacts) expect_true(file.exists(files[[a$file_id]]$path))
  expect_false(is.null(.cmail_sends_of(.cmail_campaigns_of(session_get(sid)$collection_state)$campaigns[[1]])[[1]]$last_export_at))
})

# ---- campaña territorial sobre el envío de Hojas de ruta (ADR 0118, F1) ----

.mct_habilitar_territorial <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
}

# El interruptor sigue existiendo: apagado, el tipo vuelve a no disponible.
.mct_deshabilitar_territorial <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() FALSE, .env = env)
}

test_that("territorial habilitada en F2: sin envío no está disponible; enviado, sí", {
  expect_true(.MCAMP_TERRITORIAL_HABILITADA)
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  tipos <- setNames(collection_campaigns_get(sid)$tipos, c("aulas", "territorial", "correo"))
  expect_false(tipos$territorial$disponible)
  expect_identical(tipos$territorial$motivo, "Primero envía la muestra desde Hojas de ruta")
  hojas_ruta_enviar(sid)
  tipos <- setNames(collection_campaigns_get(sid)$tipos, c("aulas", "territorial", "correo"))
  expect_true(tipos$territorial$disponible)
  expect_null(tipos$territorial$motivo)
})

test_that("territorial apagada: el motivo dice que falta el envío y, enviado, sigue no disponible", {
  .mct_deshabilitar_territorial()
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  tipos <- setNames(collection_campaigns_get(sid)$tipos, c("aulas", "territorial", "correo"))
  expect_false(tipos$territorial$disponible)
  expect_identical(tipos$territorial$motivo, "Primero envía la muestra desde Hojas de ruta")
  hojas_ruta_enviar(sid)
  tipos <- setNames(collection_campaigns_get(sid)$tipos, c("aulas", "territorial", "correo"))
  expect_false(tipos$territorial$disponible)
  expect_identical(tipos$territorial$motivo, "Requiere leer las UMP de Hojas de ruta")
  # Apagada, crear responde como antes de F2.
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "UMP Lima")),
                   "E_COLLECTION_CAMPAIGN_TIPO_NO_DISPONIBLE")
})

test_that("territorial habilitada: exige envío en la fase, es única y se proyecta con su estado", {
  .mct_habilitar_territorial()
  sid <- .hre_session(pilot = .hre_sample(prefijo = "1501990010")); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "UMP Lima")),
                   "E_COLLECTION_CAMPAIGN_TERRITORIAL_SIN_ENVIO")
  expect_identical(.mct_status(collection_campaign_create(sid, "territorial", "UMP Lima")), 409L)
  hojas_ruta_enviar(sid, "pilot")
  # Hay envío en pilot, no en field (la activa).
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "UMP Lima")),
                   "E_COLLECTION_CAMPAIGN_TERRITORIAL_SIN_ENVIO")
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "UMP Lima", fase = "ensayo")),
                   "E_COLLECTION_CAMPAIGN_INVALID")
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "UMP Lima", fase = "pilot", actor = "X")),
                   "E_COLLECTION_CAMPAIGN_INVALID")
  r <- collection_campaign_create(sid, "territorial", "UMP Lima", fase = "pilot", expected_registry_revision = 0L)
  expect_identical(r$campaign$id, "territorial.principal")
  expect_identical(r$campaign$ref, list(store = "hojas_ruta_envio", fase = "pilot"))
  expect_identical(r$campaign$estado$titulares, 2L)
  expect_identical(r$campaign$estado$reemplazos, 1L)
  expect_false(r$campaign$estado$stale)
  expect_match(r$campaign$estado$enviado_at, "^\\d{4}-")
  entry <- session_get(sid)$material_campaigns$campaigns[[1]]
  expect_identical(entry$ref, list(store = "hojas_ruta_envio", fase = "pilot"))
  expect_identical(.mct_code(collection_campaign_create(sid, "territorial", "Otra", fase = "pilot")),
                   "E_COLLECTION_CAMPAIGN_TERRITORIAL_UNICA")
  tipos <- setNames(collection_campaigns_get(sid)$tipos, c("aulas", "territorial", "correo"))
  expect_false(tipos$territorial$disponible)
  expect_identical(tipos$territorial$motivo, "El proyecto ya tiene su campaña territorial.")
})

test_that("territorial: se renombra y archiva; sin campaña y sin habilitar sigue no disponible", {
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  local({
    .mct_deshabilitar_territorial()
    expect_identical(.mct_code(collection_campaign_meta_put(sid, "territorial.principal", name = "X")),
                     "E_COLLECTION_CAMPAIGN_TIPO_NO_DISPONIBLE")
  })
  local({
    .mct_habilitar_territorial()
    expect_identical(.mct_code(collection_campaign_meta_put(sid, "territorial.principal", name = "X")),
                     "E_COLLECTION_CAMPAIGN_NOT_FOUND")
    hojas_ruta_enviar(sid)
    collection_campaign_create(sid, "territorial", "UMP Lima")
  })
  # Existe: se edita aun con el interruptor apagado.
  .mct_deshabilitar_territorial()
  r <- collection_campaign_meta_put(sid, "territorial.principal", name = "UMP Lima Norte", archived = TRUE,
                                    expected_registry_revision = 1L)
  expect_identical(r$campaign$name, "UMP Lima Norte")
  expect_true(r$campaign$archived)
  expect_identical(r$campaign$ref$fase, "field")
  noop <- collection_campaign_meta_put(sid, "territorial.principal", archived = TRUE, expected_registry_revision = 2L)
  expect_true(noop$noop)
  expect_identical(.mct_code(collection_campaign_meta_put(sid, "territorial.principal", actor = "X")),
                   "E_COLLECTION_CAMPAIGN_INVALID")
})

test_that("unidades territoriales: proyección pura de la foto de la fase de la campaña, con stale", {
  .mct_habilitar_territorial()
  sid <- .hre_session(pilot = .hre_sample(prefijo = "1501990010")); on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid, "pilot")
  hojas_ruta_enviar(sid, "field")
  collection_campaign_create(sid, "territorial", "UMP piloto", fase = "pilot")
  s <- session_get(sid); s$project_dirty <- FALSE; s$project_dirty_reasons <- NULL; .session_env[[sid]] <- s
  antes <- session_get(sid)

  u <- collection_territorial_unidades(sid, "territorial.principal")
  expect_identical(session_get(sid), antes)
  expect_false(isTRUE(session_get(sid)$project_dirty))
  expect_identical(u$fase, "pilot")
  expect_identical(u$source, "ump_territorial_v1")
  expect_length(u$units, 3L)
  ids <- vapply(u$units, `[[`, "", "unit_id")
  # La foto del piloto, no la fase activa (field).
  expect_true(all(startsWith(ids, "1501990010")))
  expect_identical(vapply(u$units, `[[`, "", "role"), c("titular", "titular", "reemplazo"))
  expect_identical(vapply(u$units, `[[`, "", "label"), c("UMP 1", "UMP 2", "R 1"))
  expect_identical(unique(vapply(u$units, `[[`, "", "unit_type")), "territorial_ump")
  expect_true(is.na(u$units[[1]]$titular_id))
  expect_identical(u$units[[3]]$titular_id, "150199001001")
  expect_identical(u$units[[1]]$rango_fin, 5L)
  expect_identical(u$units[[1]]$viviendas, 120L)
  expect_identical(u$units[[1]]$distrito, "Lima")
  expect_identical(u$sample_fingerprint, session_get(sid)$hojas_ruta_runs$pilot$envio$sample_fingerprint)
  expect_false(u$stale)

  # Cambiar la muestra del campo no toca la campaña del piloto; re-sortear el piloto (forzado) la vuelve stale.
  s <- session_get(sid)
  s$hojas_ruta_runs$pilot$workspace_outputs$sample <- .hre_sample(prefijo = "1501990010", viviendas = 7L)
  .session_env[[sid]] <- s
  u2 <- collection_territorial_unidades(sid, "territorial.principal")
  expect_true(u2$stale)
  expect_identical(u2$units[[1]]$viviendas, 120L)
  g <- collection_campaigns_get(sid)
  terr <- Find(function(c) identical(c$tipo, "territorial"), g$campaigns)
  expect_true(terr$estado$stale)

  expect_identical(.mct_code(collection_territorial_unidades(sid, "aulas.principal")), "E_COLLECTION_CAMPAIGN_NOT_FOUND")
})

test_that("unidades territoriales: si la foto desaparece (campo recreado desde la piloto) es 409, no lista vacía", {
  .mct_habilitar_territorial()
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid)
  s$hojas_ruta_runs$field <- .hojas_ruta_run_normalize(list(pilot_exclusion_mode = "ignore"), "field")
  .session_env[[sid]] <- s
  expect_identical(.mct_code(collection_territorial_unidades(sid, "territorial.principal")),
                   "E_COLLECTION_TERRITORIAL_SIN_FUENTE")
  expect_identical(.mct_status(collection_territorial_unidades(sid, "territorial.principal")), 409L)
  terr <- Find(function(c) identical(c$tipo, "territorial"), collection_campaigns_get(sid)$campaigns)
  expect_identical(terr$estado$titulares, 0L)
  expect_true(terr$estado$stale)
})

test_that("HTTP: GET de unidades territoriales y POST con fase", {
  .mct_habilitar_territorial()
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  c1 <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns",
                  .hre_json(list(tipo = "territorial", name = "UMP Lima", fase = "field")))
  expect_identical(c1$status, 200L, info = substr(c1$raw, 1, 600))
  expect_identical(c1$body$campaign$ref$fase, "field")
  u <- .hre_call(pr, sid, "GET", "/api/recopiladores/campaigns/territorial/unidades", query = "id=territorial.principal")
  expect_identical(u$status, 200L, info = substr(u$raw, 1, 600))
  expect_length(u$body$units, 3L)
  expect_identical(u$body$units[[3]]$role, "reemplazo")
  no <- .hre_call(pr, sid, "GET", "/api/recopiladores/campaigns/territorial/unidades", query = "id=territorial.otra")
  expect_identical(no$status, 404L)
})

test_that("la tarjeta de correo trae cuándo se creó el borrador de cada envío en Mailchimp", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, 0L, name = "Egresados")
  correo <- function() {
    cs <- .mcamp_list(session_get(sid))$campaigns
    cs[[which(vapply(cs, `[[`, "", "id") == "correo.egresados")]]$estado
  }
  e <- correo()
  expect_true(all(is.na(vapply(e$envios_detalle, function(x) x$borrador_at, ""))))

  send_id <- e$envios_detalle[[1]]$send_id
  .mruta_registrar_borrador(sid, "egresados", send_id,
                            list(mailchimp_campaign_id = "mc1", web_id = "1", edit_url = "https://x", subject = "S",
                                 recipient_count = 10L), "lista1")
  e <- correo()
  expect_match(e$envios_detalle[[1]]$borrador_at, "^\\d{4}-\\d{2}-\\d{2}T")
  # Lo que está en otra campaña no se cruza.
  .mruta_registrar_borrador(sid, "otra", "x", list(mailchimp_campaign_id = "mc2"), "lista1")
  expect_identical(length(Filter(function(x) !is.na(x$borrador_at), correo()$envios_detalle)), 1L)
})
