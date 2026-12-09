# Abrir otro proyecto libera la sesión anterior si no tiene cambios (casos límite, 2026-12-09).

test_that("la sesión anterior sin cambios se borra y con cambios se conserva", {
  limpia <- session_create()
  sucia <- session_create()
  nueva <- session_create()
  on.exit(for (x in c(limpia, sucia, nueva)) session_delete(x), add = TRUE)
  s <- session_get(sucia); s$project_dirty <- TRUE; .session_env[[sucia]] <- s
  dir_limpia <- session_get(limpia)$dir

  expect_true(.pulso_soltar_sesion_anterior(limpia, nueva))
  expect_null(session_get(limpia, required = FALSE))
  expect_false(dir.exists(dir_limpia))

  expect_false(.pulso_soltar_sesion_anterior(sucia, nueva))
  expect_false(is.null(session_get(sucia, required = FALSE)))

  # La misma sesión, una vacía o una que ya no existe: no se toca nada.
  expect_false(.pulso_soltar_sesion_anterior(nueva, nueva))
  expect_false(.pulso_soltar_sesion_anterior(NULL, nueva))
  expect_false(.pulso_soltar_sesion_anterior("no-existe", nueva))
  expect_false(is.null(session_get(nueva, required = FALSE)))
})

test_that("el borrado se programa con espera y vuelve a mirar los cambios al cumplirse", {
  vieja <- session_create()
  nueva <- session_create()
  on.exit(for (x in c(vieja, nueva)) session_delete(x), add = TRUE)
  programado <- NULL
  local_mocked_bindings(later = function(func, delay = 0, ...) { programado <<- list(f = func, delay = delay) },
                        .package = "later")
  expect_true(.pulso_programar_soltar_sesion(vieja, nueva))
  expect_identical(programado$delay, .PULSO_ESPERA_SESION_ANTERIOR_S)
  # Todavía existe: una consulta tardía de la página anterior sigue respondiendo.
  expect_false(is.null(session_get(vieja, required = FALSE)))
  # Si en la espera quedó con cambios, no se borra.
  s <- session_get(vieja); s$project_dirty <- TRUE; .session_env[[vieja]] <- s
  expect_false(programado$f())
  s$project_dirty <- FALSE; .session_env[[vieja]] <- s
  expect_true(programado$f())
  expect_null(session_get(vieja, required = FALSE))
  expect_false(.pulso_programar_soltar_sesion(nueva, nueva))
})

test_that("al soltar la sesión se cancelan sus trabajos en curso y no los de otra", {
  vieja <- session_create()
  otra <- session_create()
  on.exit(for (x in c(vieja, otra)) session_delete(x), add = TRUE)
  cancelados <- character(0)
  ids <- c("job-vieja-1", "job-vieja-2", "job-otra")
  on.exit(rm(list = intersect(ids, ls(.jobs)), envir = .jobs), add = TRUE)
  assign("job-vieja-1", list(sid = vieja, status = "running"), envir = .jobs)
  assign("job-vieja-2", list(sid = vieja, status = "done"), envir = .jobs)
  assign("job-otra", list(sid = otra, status = "running"), envir = .jobs)
  local_mocked_bindings(job_cancel = function(job_id) { cancelados <<- c(cancelados, job_id); TRUE })
  expect_true(.pulso_soltar_sesion_anterior(vieja, otra))
  expect_identical(cancelados, "job-vieja-1")
})
