# Mirar Monitoreo territorial no deja el proyecto "sin guardar" (H4): el
# precalentamiento y los cinco scopes solo agregan cachés derivables. Cambiar la
# fase activa sí es una edición y marca el proyecto.

.tcf_demo <- function() {
  rel <- file.path("reference_projects", "demo_nacional", "demo_nacional.pulso")
  ruta <- system.file(rel, package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", rel)
  testthat::skip_if_not(file.exists(ruta), "falta el demo nacional")
  ruta
}

.tcf_post <- function(ruta, sid, body) {
  pr <- mount_monitoreo(plumber::pr())
  eps <- unlist(pr$endpoints, recursive = FALSE)
  ep <- Find(function(e) identical(e$verbs, "POST") && identical(e$path, ruta), eps)
  req <- list(
    HTTP_X_PULSO_SESSION = sid,
    bodyRaw = charToRaw(enc2utf8(jsonlite::toJSON(body, auto_unbox = TRUE)))
  )
  ep$getFunc()(req = req, res = plumber:::PlumberResponse$new())
}

.tcf_motivos <- function(sid) {
  razones <- session_get(sid)$project_dirty_reasons %||% list()
  paste(vapply(razones, function(r) paste(unlist(r$motivo %||% r), collapse = "/"), character(1)), collapse = " | ")
}

test_that("precalentar y pedir los cinco scopes no marca el proyecto; cambiar la fase sí", {
  sid <- load_pulso(.tcf_demo())$session_id
  on.exit(session_delete(sid), add = TRUE)
  # El worker no se lanza: lo que se mide es lo que el endpoint escribe en la sesión viva.
  testthat::local_mocked_bindings(job_submit = function(...) "job-de-prueba")
  expect_false(isTRUE(session_get(sid)$project_dirty))
  fase <- session_get(sid)$monitoreo_config$territorial$active_route_phase

  .tcf_post("/api/monitoreo/territorial/prewarm", sid, list(phase = fase))
  expect_false(isTRUE(session_get(sid)$project_dirty), info = .tcf_motivos(sid))

  for (scope in c("source", "route_summary", "validation_summary", "queries_summary", "advance_summary")) {
    .monitoreo_state_payload(sid, include_reports = TRUE, report_scope = scope)
    expect_false(isTRUE(session_get(sid)$project_dirty), info = paste(scope, .tcf_motivos(sid)))
  }

  # Pedir la fase que ya está activa no es una edición.
  .tcf_post("/api/monitoreo/territorial/phase", sid, list(active_route_phase = fase))
  expect_false(isTRUE(session_get(sid)$project_dirty), info = .tcf_motivos(sid))

  otra <- setdiff(c("pilot", "field"), fase)[[1]]
  out <- .tcf_post("/api/monitoreo/territorial/phase", sid, list(active_route_phase = otra))
  expect_equal(out$active_route_phase, otra)
  expect_true(isTRUE(session_get(sid)$project_dirty))
  expect_equal(session_get(sid)$monitoreo_config$territorial$active_route_phase, otra)
})

test_that("el precalentamiento con otra fase marca el proyecto y la deja guardada", {
  sid <- load_pulso(.tcf_demo())$session_id
  on.exit(session_delete(sid), add = TRUE)
  testthat::local_mocked_bindings(job_submit = function(...) "job-de-prueba")
  otra <- setdiff(c("pilot", "field"), session_get(sid)$monitoreo_config$territorial$active_route_phase)[[1]]
  .tcf_post("/api/monitoreo/territorial/prewarm", sid, list(phase = otra))
  s <- session_get(sid)
  expect_true(isTRUE(s$project_dirty))
  expect_equal(s$monitoreo_config$territorial$active_route_phase, otra)
  expect_equal(s$monitoreo_snapshot$config$territorial$active_route_phase, otra)
})
