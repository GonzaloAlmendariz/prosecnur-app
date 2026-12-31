test_that("project warmup reports module tasks without generating deliverables", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  project_path <- tempfile(fileext = ".pulso")
  session_set(sid, "project_path", project_path)

  before_files <- names(session_get(sid)$files %||% list())
  before_downloads <- list.files(file.path(session_get(sid)$dir, "downloads"), all.files = TRUE, no.. = TRUE)

  result <- .project_warmup_run(sid, mode = "full", budget_ms = 5000)

  expect_true(isTRUE(result$ok))
  expect_equal(result$kind, "project.warmup")
  expect_true(is.list(result$tasks))

  ids <- vapply(result$tasks, `[[`, character(1), "id")
  expect_setequal(
    intersect(.project_warmup_modules, ids),
    .project_warmup_modules
  )
  expect_true(all(vapply(result$tasks, function(task) {
    task$status %in% c("ready", "skipped", "timeout", "error")
  }, logical(1))))

  after_session <- session_get(sid)
  expect_identical(names(after_session$files %||% list()), before_files)
  after_downloads <- list.files(file.path(after_session$dir, "downloads"), all.files = TRUE, no.. = TRUE)
  expect_identical(after_downloads, before_downloads)
})

test_that("completar warmup fusiona caches sin marcar el proyecto como editado", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  project_path <- tempfile(fileext = ".pulso")
  s <- session_get(sid)
  s$project_path <- project_path
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s

  result <- .project_warmup_on_complete(list(
    sid = sid,
    result_data = list(
      ok = TRUE,
      project_path = project_path,
      session_patch = list(monitoreo = list(
        monitoreo_dashboard_light_cache = list(marker = "warmup"),
        monitoreo_dashboard_light_cache_token = "token-warmup"
      ))
    )
  ))
  after <- session_get(sid)

  expect_false(isTRUE(after$project_dirty))
  expect_identical(after$monitoreo_dashboard_light_cache$marker, "warmup")
  expect_identical(after$monitoreo_dashboard_light_cache_token, "token-warmup")
  expect_null(result$session_patch)
})

test_that("project warmup implementation does not call external sync, full reports or final artifact APIs", {
  candidates <- c(
    "R/project_warmup.R",
    file.path("api", "R", "project_warmup.R"),
    file.path("..", "..", "R", "project_warmup.R"),
    testthat::test_path("..", "..", "R", "project_warmup.R")
  )
  path <- candidates[file.exists(candidates)][1]
  expect_true(!is.na(path) && file.exists(path))
  source_text <- paste(readLines(path, warn = FALSE), collapse = "\n")

  expect_false(grepl("monitoreo_sync_sources\\s*\\(", source_text))
  expect_false(grepl("dashboard_publish", source_text, fixed = TRUE))
  expect_false(grepl("build_pulso\\s*\\(", source_text))
  expect_false(grepl("\\.register_output_file\\s*\\(", source_text))
  expect_false(grepl("report_scope\\s*=\\s*[\"']full[\"']", source_text))
  expect_true(grepl("report_scope\\s*=\\s*scope", source_text))
  expect_true(grepl("[\"']advance_summary[\"']", source_text))
  expect_true(grepl("[\"']queries_summary[\"']", source_text))
  expect_true(grepl("[\"']phone_summary[\"']", source_text))
})

test_that("project warmup plan selects concrete profile modules", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "monitoreo_config", list(
    monitoreo_profile = list(family = "acreditacion")
  ))
  session_set(sid, "hojas_ruta_config", list(enabled = TRUE, territorios = list(list(ubigeo = "150103"))))

  plan <- .project_warmup_plan(sid)
  backend_modules <- unlist(plan$backend_modules, use.names = FALSE)
  frontend_modules <- unlist(plan$frontend_modules, use.names = FALSE)

  expect_true(isTRUE(plan$ok))
  expect_true(all(backend_modules %in% .project_warmup_modules))
  expect_true("project" %in% backend_modules)
  expect_true("monitoreo" %in% backend_modules)
  expect_true("hojas_ruta" %in% backend_modules)
  expect_true("monitoreo_datos" %in% frontend_modules)
  expect_true("hojas_ruta_datos" %in% frontend_modules)
})

test_that("project warmup recognizes telefonico family aliases", {
  aliases <- c("telefonico", "telefónico", "telephone", "phone", "telephone_monitoring", "monitoreo_telefonico")
  observed <- vapply(aliases, function(family) {
    sid <- session_create()
    on.exit(session_delete(sid), add = TRUE)
    session_set(sid, "project_path", tempfile(fileext = ".pulso"))
    session_set(sid, "monitoreo_config", list(
      monitoreo_profile = list(family = family)
    ))
    .project_warmup_monitoreo_family(sid)
  }, character(1))

  expect_equal(unname(observed), rep("telefonico", length(aliases)))
})

test_that("project warmup prepares telefonico compact scopes before entering the app", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "monitoreo_config", list(
    monitoreo_profile = list(family = "telephone_monitoring")
  ))

  env <- environment(.project_warmup_monitoreo)
  original <- get(".monitoreo_state_payload", envir = env)
  was_locked <- bindingIsLocked(".monitoreo_state_payload", env)
  if (was_locked) unlockBinding(".monitoreo_state_payload", env)
  called_scopes <- character()
  assign(".monitoreo_state_payload", function(sid, include_reports = FALSE, report_scope = NULL, ...) {
    if (isTRUE(include_reports)) called_scopes <<- c(called_scopes, report_scope)
    list(
      ok = TRUE,
      n_rows = 17L,
      dashboard = list(
        acreditacion_reports = list(
          report_scope = report_scope %||% "light",
          client_report = list(
            summary = list(list(total = 17L)),
            actors = list(),
            daily_general = list()
          )
        )
      )
    )
  }, envir = env)
  on.exit({
    if (bindingIsLocked(".monitoreo_state_payload", env)) {
      unlockBinding(".monitoreo_state_payload", env)
    }
    assign(".monitoreo_state_payload", original, envir = env)
    if (was_locked) lockBinding(".monitoreo_state_payload", env)
  }, add = TRUE)
  if (was_locked) lockBinding(".monitoreo_state_payload", env)

  result <- .project_warmup_monitoreo(sid, remaining_ms = 60000)

  expect_equal(result$status, "ready")
  expect_equal(result$message, "Monitoreo telefónico preparado.")
  expect_equal(result$details$family, "telefonico")
  expect_equal(called_scopes, c("source", "advance_summary", "queries_summary", "phone_summary"))
  expect_equal(result$details$ready_scopes, called_scopes)
})

test_that("territorial warmup keeps hojas ruta complete out when only cartography is needed", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "monitoreo_config", list(
    monitoreo_profile = list(family = "territorial"),
    territorial = list(active_route_phase = "field")
  ))

  plan <- .project_warmup_plan(sid)
  backend_modules <- unlist(plan$backend_modules, use.names = FALSE)
  frontend_modules <- unlist(plan$frontend_modules, use.names = FALSE)

  expect_true("monitoreo" %in% backend_modules)
  expect_true("monitoreo_territorial" %in% backend_modules)
  expect_true("hojas_ruta_cartografia" %in% backend_modules)
  expect_false("hojas_ruta" %in% backend_modules)
  expect_true("hojas_ruta_cartografia" %in% frontend_modules)
  expect_false("hojas_ruta_datos" %in% frontend_modules)
})

test_that("hojas ruta warmup targets stay compact", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))

  targets <- .hojas_ruta_warmup_targets_payload(sid, max_ubigeos = 3L)

  expect_true(isTRUE(targets$ok))
  expect_true(isTRUE(targets$frame_ok))
  expect_lte(length(targets$ubigeos), 3L)
  expect_gt(targets$territories_count, 0L)
})

test_that("hojas ruta state counts active sample outputs as local data", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  session_set(sid, "hojas_ruta_active_phase", "field")
  session_set(sid, "hojas_ruta_runs", list(
    field = list(
      config = list(territorios = list("150103"), n_objetivo = 8L),
      ui_state = list(active_stage = "manzanas"),
      workspace_outputs = list(
        sample = list(
          total_entrevistas = 8L,
          blocks = list(list(
            id_manzana = "150103011000260",
            ubigeo = "150103",
            distrito = "ATE",
            zona = "01100",
            manzana = "0260",
            entrevistas = 8L
          ))
        )
      )
    )
  ))

  state <- .hojas_ruta_state_payload(sid)

  expect_true(isTRUE(state$has_data))
  expect_equal(state$active_phase, "field")
  expect_equal(length(state$workspace_outputs$sample$blocks), 1L)
})

test_that("el warmup aprende la duración de la apertura anterior sin marcar el proyecto como editado (L23)", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  project_path <- tempfile(fileext = ".pulso")
  s <- session_get(sid)
  s$project_path <- project_path
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s

  # Sin apertura anterior no hay estimación: ni total ni fases.
  antes <- .project_warmup_estimacion(sid, c("project", "monitoreo"))
  expect_null(antes$ultima_apertura)
  expect_length(antes$tareas_ms, 0L)

  .project_warmup_on_complete(list(
    sid = sid,
    result_data = list(
      ok = TRUE,
      project_path = project_path,
      elapsed_ms = 228000L,
      tasks = list(
        list(id = "project", status = "ready", elapsed_ms = 4000L),
        list(id = "monitoreo", status = "ready", elapsed_ms = 108000L)
      )
    )
  ))
  after <- session_get(sid)
  expect_false(isTRUE(after$project_dirty))

  # Mismo juego de módulos, en cualquier orden: total y fases conocidas.
  est <- .project_warmup_estimacion(sid, c("monitoreo", "project"))
  expect_identical(est$ultima_apertura$elapsed_ms, 228000L)
  expect_true(nzchar(est$ultima_apertura$at))
  expect_identical(est$tareas_ms$monitoreo, 108000L)
  expect_identical(est$tareas_ms$project, 4000L)

  # Otro juego de módulos no hereda ese total, sólo las fases que comparte.
  otro <- .project_warmup_estimacion(sid, c("project", "carga"))
  expect_null(otro$ultima_apertura)
  expect_identical(names(otro$tareas_ms), "project")
})

test_that("una fase cortada por presupuesto no se anota como duración prevista", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  .project_warmup_registrar_duracion(sid, list(
    elapsed_ms = 90000L,
    tasks = list(
      list(id = "project", status = "ready", elapsed_ms = 3000L),
      list(id = "monitoreo", status = "timeout", elapsed_ms = 87000L)
    )
  ))
  est <- .project_warmup_estimacion(sid, c("project", "monitoreo"))
  expect_identical(est$ultima_apertura$elapsed_ms, 90000L)
  expect_null(est$tareas_ms$monitoreo)
  expect_identical(est$tareas_ms$project, 3000L)
})

test_that("la duración aprendida viaja en state.rds: no es un cache derivable", {
  s <- list(
    warmup_duraciones = list(
      aperturas = list(project = list(elapsed_ms = 5000L, at = "2026-10-25T10:00:00-0500")),
      tareas = list(project = 5000L)
    )
  )
  limpio <- .pulso_strip_caches(s)
  expect_identical(limpio$warmup_duraciones, s$warmup_duraciones)
})

test_that("el plan y el arranque del warmup publican la estimación", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  plan <- .project_warmup_plan(sid)
  expect_true("estimacion" %in% names(plan))
  expect_null(plan$estimacion$ultima_apertura)
  json <- jsonlite::toJSON(plan$estimacion, auto_unbox = TRUE, null = "null")
  expect_match(as.character(json), '"tareas_ms":\\{\\}')
})

test_that("el mismo warm start pedido dos veces corre una sola vez (checklist F20)", {
  lanzados <- 0L
  testthat::local_mocked_bindings(
    r_bg = function(...) {
      lanzados <<- lanzados + 1L
      p <- new.env(parent = emptyenv())
      p$is_alive <- function() TRUE
      p$get_result <- function() list(ok = TRUE)
      p$kill <- function() invisible(TRUE)
      p
    },
    .package = "callr"
  )
  withr::defer(jobs_kill_all())
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "project_path", tempfile(fileext = ".pulso"))
  a <- .project_warmup_start(sid, modules = list("hojas-ruta"))
  b <- .project_warmup_start(sid, modules = list("hojas-ruta"))
  expect_identical(as.character(b$job_id), as.character(a$job_id))
  expect_true(isTRUE(b$ya_en_curso))
  expect_identical(lanzados, 1L)
  # Otros módulos son otro warm start.
  c3 <- .project_warmup_start(sid, modules = list("monitoreo"))
  expect_false(identical(as.character(c3$job_id), as.character(a$job_id)))
  expect_identical(lanzados, 2L)
})

test_that("una capa de cartografía que vence su tope dentro de código nativo queda en error, no corta el warmup", {
  # sf/GEOS (Rcpp) convierte el tope vencido en una interrupción: así se cortó el CI de 0.11.0 en un runner lento. Aquí la
  # capa desarma el tope para dormir más que él y luego recibe una interrupción real, como la que levanta Rcpp.
  skip_on_os("windows")
  capa <- tryCatch(
    .project_warmup_layer_call("manzanas", {
      setTimeLimit(elapsed = Inf)
      Sys.sleep(1.2)
      tools::pskill(Sys.getpid(), tools::SIGINT)
      Sys.sleep(2)
      "sin interrumpir"
    }, timeout_ms = 1000),
    interrupt = function(i) "la interrupción escapó de la capa"
  )
  expect_type(capa, "list")
  expect_identical(capa$status, "error")
  expect_match(capa$error, "time limit")
})
