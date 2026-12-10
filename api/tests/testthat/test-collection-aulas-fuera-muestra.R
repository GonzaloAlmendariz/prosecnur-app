# Aulas fuera de la muestra en la campaña de aulas (collection_aulas_fuera_muestra.R y
# monitoreo_aulas_fuera_muestra.R): se cargan a mano, reciben enlace y QR, sobreviven a
# rehacer el plan, no son "bajas" en Origen y Monitoreo las guarda aparte del diseño.

.fm_filas <- function(n = 3L) {
  data.frame(
    selection_run_id = "sel_aulas_20261201120000_bbbb2222",
    classroom_id = sprintf("cur%03d_%04d", seq_len(n), 100L + seq_len(n)),
    operational_code = sprintf("CH %d", seq_len(n)),
    sample_role = "titular",
    operational_sequence = seq_len(n),
    label = sprintf("Curso %d", seq_len(n)),
    faculty = "Derecho",
    eligible_n = 30,
    stringsAsFactors = FALSE
  )
}

.fm_sid <- function(con_sorteo = TRUE) {
  sid <- session_create()
  s <- session_get(sid); s$project_path <- "/tmp/fuera-muestra-test.pulso"; s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  if (con_sorteo) {
    session_set(sid, "calc_muestra_aulas_selection", list(selection = .fm_filas()))
    collection_state_seed(sid)
  }
  sid
}

.fm_rev <- function(sid) as.integer(.collection_current(session_get(sid))$state_revision)

.fm_kobo <- function(sid) {
  st <- .collection_current(session_get(sid))
  dep <- .ca_preview_deployment("kobo_existing_v1", st$plan, list(
    base_access_url = "https://ee.kobotoolbox.org/x/abcd", asset_uid = "aAbBcC",
    asset_type = "survey", deployment_active = TRUE
  ))
  collection_deployment_put(sid, dep, st$state_revision)
  collection_deployment_prepare(sid, .fm_rev(sid))
}

test_that("agregar aulas las suma al plan con su rol, sin tocar las del sorteo", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  r <- collection_aulas_fuera_muestra_agregar(sid, list(
    list(codigo = "ACR 1", curso = "Contabilidad I", ciclo = "3", docente = "Docente A"),
    list(curso = "Auditoría")
  ), .fm_rev(sid))
  expect_identical(r$agregadas, 2L)
  units <- r$state$plan$units
  expect_length(units, 5L)
  fuera <- Filter(.collection_es_fuera_de_muestra, units)
  expect_length(fuera, 2L)
  expect_identical(fuera[[1]]$dimensions$legacy_ref, "ACR 1")
  expect_identical(fuera[[1]]$dimensions$cycle, "3")
  # Sin código se asigna el siguiente "FM n" libre.
  expect_identical(fuera[[2]]$dimensions$legacy_ref, "FM 1")
  expect_true(isTRUE(session_get(sid)$project_dirty))
})

test_that("un código repetido (con el sorteo o en la lista) se rechaza sin mutar", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  rev <- .fm_rev(sid)
  err <- tryCatch(collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ch 2")), rev),
                  api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_AULA_FUERA_INVALIDA")
  err2 <- tryCatch(collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "A"), list(codigo = "a")), rev),
                   api_error = function(e) e)
  expect_identical(err2$code, "E_COLLECTION_AULA_FUERA_INVALIDA")
  expect_identical(.fm_rev(sid), rev)
  err3 <- tryCatch(collection_aulas_fuera_muestra_agregar(sid, list(), rev), api_error = function(e) e)
  expect_identical(err3$code, "E_COLLECTION_AULA_FUERA_INVALIDA")
  # Monitoreo cruza "CH 1" y "CH1" como la misma aula: aquí también chocan.
  err4 <- tryCatch(collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "CH1")), rev),
                   api_error = function(e) e)
  expect_identical(err4$code, "E_COLLECTION_AULA_FUERA_INVALIDA")
  err5 <- tryCatch(collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "X 1"), list(codigo = "x1")), rev),
                   api_error = function(e) e)
  expect_identical(err5$code, "E_COLLECTION_AULA_FUERA_INVALIDA")
  expect_identical(.fm_rev(sid), rev)
})

test_that("rehacer el plan no descarta un aula agregada cuyo código trae la selección nueva", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "CH 4", curso = "Agregada")), .fm_rev(sid))
  sel <- session_get(sid)$calc_muestra_aulas_selection
  sel$selection <- .fm_filas(4L)
  session_set(sid, "calc_muestra_aulas_selection", sel)
  rev <- .fm_rev(sid)
  err <- tryCatch(collection_state_reseed(sid, rev), api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_AULA_FUERA_CHOCA")
  expect_match(conditionMessage(err), "CH 4")
  expect_identical(.fm_rev(sid), rev)
  codigos <- vapply(.collection_current(session_get(sid))$plan$units, function(u) u$dimensions$legacy_ref, "")
  expect_true("CH 4" %in% codigos)
})

test_that("sin sorteo ni agenda se arma un plan sólo con las aulas agregadas", {
  sid <- .fm_sid(con_sorteo = FALSE)
  on.exit(session_delete(sid), add = TRUE)
  r <- collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ACR 1", curso = "Ética")), 0L)
  expect_length(r$state$plan$units, 1L)
  expect_identical(r$state$plan$source_ref$module, "manual")
  expect_true(collection_state_validate(session_get(sid)$collection_state)$ok)
})

test_that("con despliegue de Kobo, el aula nueva recibe su enlace y el plan queda listo para entregar", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  .fm_kobo(sid)
  r <- collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ACR 1")), .fm_rev(sid))
  dep <- r$state$deployment
  expect_identical(dep$status, "prepared")
  expect_identical(dep$coverage$units_missing_access, 0L)
  b <- Filter(function(x) identical(x$unit_id, .collection_stable_id("unit-aulas-fm", .cafm_clave("ACR 1"))), dep$bindings)
  expect_length(b, 1L)
  expect_identical(b[[1]]$access_kind, "parameterized_link")
  expect_identical(unname(unlist(b[[1]]$prefill)), "ACR 1")
  url <- .collection_access_url(b[[1]], "operational", "kobo")
  expect_match(url, "collectorID%5D=ACR%201", fixed = TRUE)
  # Se entrega y Monitoreo la separa del plan del diseño.
  h <- collection_handoff(sid, .fm_rev(sid), dep$deployment_fingerprint)
  partes <- monitoreo_aulas_separar_fuera_de_muestra(h$monitoring_rows)
  expect_length(partes$muestra, 3L)
  expect_length(partes$fuera, 1L)
  expect_identical(partes$fuera[[1]]$operational_code, "ACR 1")
})

test_that("Monitoreo trae la entrega: las aulas fuera de la muestra no entran al plan", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  .fm_kobo(sid)
  collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ACR 1"), list(codigo = "ACR 2")), .fm_rev(sid))
  dep <- .collection_current(session_get(sid))$deployment
  collection_handoff(sid, .fm_rev(sid), dep$deployment_fingerprint)
  r <- monitoreo_aulas_traer_entrega(sid)
  expect_identical(r$fuera_de_muestra, 2L)
  s <- session_get(sid)
  codigos_plan <- vapply(s$monitoreo_aulas_plan, function(f) f$operational_code, "")
  expect_setequal(codigos_plan, c("CH 1", "CH 2", "CH 3"))
  expect_length(s$monitoreo_aulas_fuera_muestra, 2L)
  expect_identical(monitoreo_aulas_entrega_estado(sid)$estado, "aplicada")
})

test_that("quitar sólo quita aulas agregadas; las del sorteo no", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  r <- collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ACR 1")), .fm_rev(sid))
  fm <- Filter(.collection_es_fuera_de_muestra, r$state$plan$units)[[1]]
  titular <- r$state$plan$units[[1]]
  err <- tryCatch(collection_aulas_fuera_muestra_quitar(sid, titular$unit_id, .fm_rev(sid)), api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_AULA_FUERA_INVALIDA")
  q <- collection_aulas_fuera_muestra_quitar(sid, fm$unit_id, .fm_rev(sid))
  expect_length(q$state$plan$units, 3L)
})

test_that("Origen no las cuenta como bajas y rehacer el plan las conserva", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ACR 1")), .fm_rev(sid))
  g <- collection_origen_get(sid)
  expect_identical(g$estado, "al_dia")
  expect_equal(g$resumen$bajas, 0L)
  # La fuente cambia: rehacer trae el sorteo nuevo y deja el aula agregada.
  sel <- session_get(sid)$calc_muestra_aulas_selection
  sel$selection <- .fm_filas(4L)
  session_set(sid, "calc_muestra_aulas_selection", sel)
  v <- collection_state_reseed(sid, .fm_rev(sid), dry_run = TRUE)
  expect_equal(v$propuesto$diferencias$bajas, 0L)
  expect_equal(v$propuesto$diferencias$altas, 1L)
  r <- collection_state_reseed(sid, .fm_rev(sid))
  codigos <- vapply(r$state$plan$units, function(u) u$dimensions$legacy_ref, "")
  expect_setequal(codigos, c("CH 1", "CH 2", "CH 3", "CH 4", "ACR 1"))
  expect_identical(collection_origen_get(sid)$estado, "al_dia")
})

test_that("el tablero cuenta sus respuestas aparte y no las llama huérfanas", {
  fuera <- list(list(operational_code = "ACR 1", classroom_id = "ACR 1", course_name = "Ética",
                     sample_role = "fuera_de_muestra"))
  r <- monitoreo_aulas_fuera_muestra_resumen(fuera, c("ACR 1", "acr 1", "CH 1", ""), c(TRUE, TRUE, TRUE, FALSE))
  expect_identical(r$total, 1L)
  expect_identical(r$aulas[[1]]$respuestas_validas, 2L)
  expect_match(r$frase, "No cuentan en el avance")
  expect_null(monitoreo_aulas_fuera_muestra_resumen(list()))

  plan <- list(list(classroom_id = "CH 1", operational_code = "CH 1", sample_role = "titular",
                    faculty = "Derecho", eligible_n = 30))
  resp <- data.frame(collectorID = c("CH 1", "ACR 1", "OTRO"), stringsAsFactors = FALSE)
  d <- monitoreo_aulas_dashboard(plan, resp, list(plan = plan, fuera_de_muestra = fuera))
  expect_identical(d$fuera_de_muestra$respuestas, 1L)
  textos <- unlist(lapply(d$validation, function(v) v$detail))
  expect_true(any(grepl("1 respuesta válida no corresponde", textos)))
})

test_that("con enlaces armados a mano, el aula nueva copia el molde del enlace común", {
  sid <- .fm_sid()
  on.exit(session_delete(sid), add = TRUE)
  st <- .collection_current(session_get(sid))
  bindings <- lapply(st$plan$units, function(u) list(
    access_id = paste0("a-", u$unit_id), logical_collector_id = paste0("l-", u$unit_id), unit_id = u$unit_id,
    provider_collector_id = NULL, recipient_id = NULL, operator_id = NULL,
    access_kind = "parameterized_link", access_ref = "https://ejemplo.local/encuesta",
    prefill = list(unidad = u$unit_id, ola = "M1"), status = "ready"
  ))
  dep <- list(
    schema = COLLECTION_DEPLOYMENT_SCHEMA, deployment_id = "dep-1", plan_id = st$plan$plan_id,
    plan_fingerprint = st$plan$input_fingerprint, adapter_id = "manual_links_v1",
    target = list(provider = "manual", remote_ref = list(source = "manual")),
    capabilities = list(remote_write = list(observed = FALSE, source = "disabled_v1")),
    bindings = bindings, sensitivity = list(access_urls = "operational"), status = "draft"
  )
  collection_deployment_put(sid, dep, st$state_revision)
  r <- collection_aulas_fuera_muestra_agregar(sid, list(list(codigo = "ACR 1")), .fm_rev(sid))
  nuevo_id <- .collection_stable_id("unit-aulas-fm", .cafm_clave("ACR 1"))
  b <- Filter(function(x) identical(x$unit_id, nuevo_id), r$state$deployment$bindings)[[1]]
  expect_identical(b$status, "ready")
  expect_identical(b$prefill$unidad, nuevo_id)
  expect_identical(b$prefill$ola, "M1")
  expect_identical(r$state$deployment$coverage$units_missing_access, 0L)
})
