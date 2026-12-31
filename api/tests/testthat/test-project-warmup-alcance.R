# La apertura prepara solo lo que el estudio usa y deja de preparar al cambiar de proyecto.

.sesion_con <- function(...) {
  sid <- session_create()
  campos <- list(...)
  s <- session_get(sid)
  for (nm in names(campos)) s[[nm]] <- campos[[nm]]
  .session_env[[sid]] <- s
  sid
}

test_that("una configuración vacía de Hojas de ruta no la da por usada", {
  vacia <- list(territorios = list(), n_total = 100L)
  ui <- list(active_stage = "territorio", map_ubigeo = "", draft_territories = list())
  salidas <- list(population = NULL, sample = list())
  s <- list(
    hojas_ruta_config = vacia, hojas_ruta_ui_state = ui, hojas_ruta_workspace_outputs = salidas,
    hojas_ruta_runs = list(field = list(config = vacia, ui_state = ui, workspace_outputs = salidas))
  )
  expect_false(.project_warmup_hojas_ruta_en_uso(s))
  expect_false(.project_warmup_hojas_ruta_en_uso(list()))

  con <- function(...) {
    cambios <- list(...)
    s[names(cambios)] <- cambios
    .project_warmup_hojas_ruta_en_uso(s)
  }
  expect_true(con(hojas_ruta_config = list(territorios = list(list(ubigeo = "150103")))))
  expect_true(con(hojas_ruta_ui_state = list(draft_territories = list(list(ubigeo = "150103")))))
  expect_true(con(hojas_ruta_workspace_outputs = list(population = list(total = 10))))
  expect_true(con(hojas_ruta_runs = list(pilot = list(config = list(territorios = list(list(ubigeo = "150103")))))))
})

test_that("el plan de apertura omite Hojas de ruta y sus mapas si el estudio no las usa", {
  vacia <- list(territorios = list())
  sid <- .sesion_con(hojas_ruta_config = vacia, hojas_ruta_ui_state = list(active_stage = "territorio"))
  uso <- .sesion_con(hojas_ruta_config = list(territorios = list(list(ubigeo = "150103"))))
  on.exit(for (x in c(sid, uso)) session_delete(x), add = TRUE)
  expect_false(any(grepl("^hojas_ruta", unlist(.project_warmup_plan(sid)$backend_modules))))
  expect_true(all(c("hojas_ruta", "hojas_ruta_cartografia") %in% unlist(.project_warmup_plan(uso)$backend_modules)))
})

test_that("el piloto territorial se prepara solo si existe", {
  etapas <- function(territorial, runs = list(field = list())) {
    .project_warmup_etapas_territoriales(list(monitoreo_config = list(territorial = territorial), hojas_ruta_runs = runs))
  }
  sin_piloto <- list(active_route_phase = "field", phase_sources = list(
    pilot = list(source_id = "", asset_uid = ""), field = list(source_id = "campo")
  ))
  expect_identical(etapas(sin_piloto), "field")
  expect_identical(etapas(utils::modifyList(sin_piloto, list(active_route_phase = "pilot"))), c("field", "pilot"))
  expect_identical(etapas(sin_piloto, runs = list(pilot = list(config = list()))), c("field", "pilot"))
  expect_identical(etapas(utils::modifyList(sin_piloto, list(phase_sources = list(pilot = list(source_id = "p"))))),
                   c("field", "pilot"))
  expect_identical(etapas(utils::modifyList(sin_piloto, list(phase_windows = list(pilot = list(start_at = "2026-10-01T00:00:00Z"))))),
                   c("field", "pilot"))
  expect_identical(etapas(list()), c("field", "pilot"))

  specs <- .project_warmup_paralelo_especificaciones("field")
  expect_identical(vapply(specs$resto$tramos, `[[`, character(1), "phase"), "field")
  expect_length(specs$resto$map_phases, 0L)
  expect_length(.project_warmup_paralelo_especificaciones()$resto$tramos, 2L)
})

test_that("al cambiar de proyecto se cancela la preparación y no una exportación", {
  sid <- session_create()
  otra <- session_create()
  on.exit(for (x in c(sid, otra)) session_delete(x), add = TRUE)
  trabajos <- list(
    "alcance-1" = list(sid = sid, status = "running", kind = "project.warmup"),
    "alcance-2" = list(sid = sid, status = "running", kind = "graficos.ppt"),
    "alcance-3" = list(sid = otra, status = "running", kind = "project.warmup"),
    "alcance-4" = list(sid = sid, status = "done", kind = "project.warmup")
  )
  on.exit(rm(list = intersect(names(trabajos), ls(.jobs)), envir = .jobs), add = TRUE)
  for (id in names(trabajos)) assign(id, trabajos[[id]], envir = .jobs)
  cancelados <- character(0)
  local_mocked_bindings(job_cancel = function(job_id) { cancelados <<- c(cancelados, job_id); TRUE })
  project_close(sid)
  expect_identical(cancelados, "alcance-1")
  expect_identical(.project_warmup_cancelar(NULL), 0L)
})

test_that("cancelar un trabajo detiene también los procesos que lanzó", {
  skip_on_os("windows")
  skip_if_not_installed("ps")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  marca <- tempfile("pid-")
  padre <- callr::r_bg(function(marca) {
    hijo <- callr::r_bg(function() Sys.sleep(60))
    writeLines(as.character(hijo$get_pid()), marca)
    Sys.sleep(60)
  }, args = list(marca = marca))
  limite <- Sys.time() + 20
  while (!file.exists(marca) && Sys.time() < limite) Sys.sleep(0.1)
  Sys.sleep(0.2)
  pid <- as.integer(readLines(marca))
  expect_true(ps::ps_is_running(ps::ps_handle(pid)))
  .jobs[["alcance-arbol"]] <- list(id = "alcance-arbol", sid = sid, kind = "project.warmup", status = "running", rx = padre)
  on.exit(rm(list = intersect("alcance-arbol", ls(.jobs)), envir = .jobs), add = TRUE)
  expect_true(job_cancel("alcance-arbol"))
  Sys.sleep(0.3)
  vivo <- tryCatch(ps::ps_is_running(ps::ps_handle(pid)) && ps::ps_status(ps::ps_handle(pid)) != "zombie", error = function(e) FALSE)
  expect_false(vivo)
  expect_false(padre$is_alive())
})
