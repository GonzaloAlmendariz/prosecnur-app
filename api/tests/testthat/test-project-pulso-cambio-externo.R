# Guardar no reemplaza en silencio lo que otra sesión guardó en el mismo .pulso.

.pce_proyecto <- function(envir = parent.frame()) {
  dir <- withr::local_tempdir(.local_envir = envir)
  ruta <- file.path(dir, "estudio.pulso")
  sid <- session_create()
  session_set(sid, "dashboard_config", list(titulo = "Primera versión"))
  build_pulso(sid, ruta, project_name = "Estudio")
  ruta
}

.pce_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("guardar sobre un archivo que cambió responde 409 y no lo toca", {
  ruta <- .pce_proyecto()
  a <- suppressMessages(load_pulso(ruta))$session_id
  b <- suppressMessages(load_pulso(ruta))$session_id
  session_set(b, "analitica_config", list(version = 6L, orden = "de b"))
  build_pulso(b, ruta)
  de_b <- unname(tools::md5sum(ruta))

  session_set(a, "dashboard_config", list(titulo = "De a"))
  e <- .pce_error(build_pulso(a, ruta))
  expect_identical(e$status, 409)
  expect_identical(e$code, "E_PULSO_CAMBIO_EXTERNO")
  expect_true("analitica_config" %in% e$details$claves)
  expect_false("dashboard_config" %in% e$details$claves)
  expect_match(e$details$guardado, "^20")
  expect_identical(unname(tools::md5sum(ruta)), de_b)
  expect_true(isTRUE(session_get(a)$project_dirty))

  # La decisión explícita de reemplazar sí guarda, y la siguiente ya no pregunta.
  expect_true(build_pulso(a, ruta, forzar = TRUE)$ok)
  expect_true(build_pulso(a, ruta)$ok)
})

test_that("una fecha nueva con el mismo contenido no es un cambio", {
  ruta <- .pce_proyecto()
  a <- suppressMessages(load_pulso(ruta))$session_id
  Sys.setFileTime(ruta, Sys.time() + 60)
  expect_true(build_pulso(a, ruta)$ok)
})

test_that("si la carpeta cambió de nombre no se crea otra con el nombre anterior", {
  ruta <- .pce_proyecto()
  a <- suppressMessages(load_pulso(ruta))$session_id
  nueva <- paste0(dirname(ruta), "-nueva")
  file.rename(dirname(ruta), nueva)
  withr::defer(unlink(nueva, recursive = TRUE))
  e <- .pce_error(build_pulso(a, ruta))
  expect_identical(e$code, "E_PULSO_CARPETA_AUSENTE")
  expect_false(dir.exists(dirname(ruta)))
  expect_true(build_pulso(a, file.path(nueva, "otra.pulso"))$ok)
})

test_that("la huella no viaja dentro del .pulso", {
  ruta <- .pce_proyecto()
  dir <- withr::local_tempdir()
  zip::unzip(ruta, exdir = dir)
  expect_null(readRDS(file.path(dir, "state.rds"))$project_huella)
})
