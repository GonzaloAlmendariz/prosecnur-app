# Copia automática del proyecto y recuperación tras un cierre inesperado.

preparar <- function(entorno = parent.frame()) {
  dir <- withr::local_tempdir(.local_envir = entorno)
  withr::local_envvar(PULSO_RECUPERACION_DIR = file.path(dir, "copias"), .local_envir = entorno)
  previas <- .pulso_recuperacion$copias
  .pulso_recuperacion$copias <- list()
  sid <- session_create()
  otros <- setdiff(ls(.session_env), sid)
  guardados <- mget(otros, envir = .session_env)
  rm(list = otros, envir = .session_env)
  withr::defer({
    .pulso_recuperacion$copias <- previas
    rm(list = ls(.session_env), envir = .session_env)
    list2env(guardados, envir = .session_env)
  }, envir = entorno)
  ruta <- file.path(dir, "estudio.pulso")
  session_set(sid, "estudio", list(nombre = "Estudio de prueba", bases = list()))
  build_pulso(sid, ruta)
  list(sid = sid, ruta = ruta, md5 = tools::md5sum(ruta))
}

# Como si el proceso que escribió las copias ya no existiera.
dejar_huerfanas <- function() {
  for (id in .pulso_recuperacion_ids()) {
    ficha <- .pulso_recuperacion_leer(id)
    ficha$proceso$inicio <- ficha$proceso$inicio - 1000
    .pulso_recuperacion_guardar_ficha(id, ficha)
  }
  .pulso_recuperacion$copias <- list()
}

test_that("con cambios sin guardar escribe una copia a los 5 minutos y no toca el archivo ni la sesión", {
  p <- preparar()
  t0 <- Sys.time()
  .pulso_recuperacion_revisar(t0)
  expect_length(.pulso_recuperacion$copias, 0)

  session_set(p$sid, "monitoreo_config", list(meta = 10))
  .pulso_recuperacion_revisar(t0)
  .pulso_recuperacion_revisar(t0 + 299)
  expect_length(.pulso_recuperacion_ids(), 0)
  antes <- .session_env[[p$sid]]
  .pulso_recuperacion_revisar(t0 + 300)

  expect_length(.pulso_recuperacion_ids(), 1)
  expect_identical(.session_env[[p$sid]], antes)
  expect_identical(tools::md5sum(p$ruta), p$md5)
  expect_identical(ls(.session_env), p$sid)
  # Mientras la app sigue abierta la copia no se ofrece a nadie.
  expect_length(.pulso_recuperacion_listar(), 0)
})

test_that("sin cambios nuevos no reescribe la copia, y con cambios nuevos usa la misma", {
  p <- preparar()
  t0 <- Sys.time()
  session_set(p$sid, "monitoreo_config", list(meta = 10))
  .pulso_recuperacion_revisar(t0)
  .pulso_recuperacion_revisar(t0 + 300)
  id <- .pulso_recuperacion_ids()
  .pulso_recuperacion_revisar(t0 + 900)
  expect_equal(.pulso_recuperacion_leer(id)$hora, t0 + 300)
  session_set(p$sid, "monitoreo_config", list(meta = 12))
  .pulso_recuperacion_revisar(t0 + 901)
  expect_identical(.pulso_recuperacion_ids(), id)
  expect_equal(.pulso_recuperacion_leer(id)$hora, t0 + 901)
})

test_that("guardar, cerrar y apagar con normalidad retiran la copia", {
  p <- preparar()
  copiar <- function() {
    session_set(p$sid, "monitoreo_config", list(meta = stats::runif(1)))
    .pulso_recuperacion_revisar(cada = 0)
    expect_length(.pulso_recuperacion_ids(), 1)
  }
  copiar(); build_pulso(p$sid, p$ruta); .pulso_recuperacion_revisar()
  expect_length(list.files(.pulso_recuperacion_dir()), 0)
  copiar(); .pulso_recuperacion_al_salir(inesperado = FALSE)
  expect_length(list.files(.pulso_recuperacion_dir()), 0)
  copiar(); project_close(p$sid); .pulso_recuperacion_revisar()
  expect_length(list.files(.pulso_recuperacion_dir()), 0)
})

test_that("si la app desaparece se escribe lo último aunque no hayan pasado 5 minutos", {
  p <- preparar()
  session_set(p$sid, "monitoreo_config", list(meta = 10))
  .pulso_recuperacion_al_salir(inesperado = TRUE)
  expect_length(.pulso_recuperacion_ids(), 1)
})

test_that("la copia de un cierre inesperado se ofrece y se abre sobre el archivo original, sin guardar", {
  p <- preparar()
  session_set(p$sid, "monitoreo_config", list(meta = 10))
  .pulso_recuperacion_al_salir(inesperado = TRUE)
  dejar_huerfanas()

  copias <- .pulso_recuperacion_listar()
  expect_length(copias, 1)
  expect_identical(copias[[1]]$ruta, p$ruta)
  expect_true(copias[[1]]$archivo_existe)
  expect_match(copias[[1]]$hora_archivo, "^\\d{4}-")
  expect_identical(copias[[1]]$motivos[[1]]$motivo, "monitoreo_config")

  abierta <- .pulso_abrir(copias[[1]]$ruta_copia)
  expect_true(abierta$recuperado)
  expect_identical(abierta$project_path, p$ruta)
  estado <- project_status(abierta$session_id)
  expect_true(estado$dirty)
  expect_identical(estado$path, p$ruta)
  expect_equal(session_get(abierta$session_id)$monitoreo_config$meta, 10)
  expect_identical(tools::md5sum(p$ruta), p$md5)
  # Abierta, deja de ofrecerse, pero no se borra hasta guardar.
  expect_length(.pulso_recuperacion_listar(), 0)
  .pulso_recuperacion_al_salir(inesperado = FALSE)
  expect_length(.pulso_recuperacion_ids(), 1)
  build_pulso(abierta$session_id, p$ruta)
  .pulso_recuperacion_revisar()
  expect_length(list.files(.pulso_recuperacion_dir()), 0)
})

test_that("descartar borra solo la copia y rechaza la de un proyecto abierto", {
  p <- preparar()
  session_set(p$sid, "monitoreo_config", list(meta = 10))
  .pulso_recuperacion_revisar(cada = 0)
  id <- .pulso_recuperacion_ids()
  expect_error(.pulso_recuperacion_descartar(id), class = "api_error")
  expect_error(.pulso_recuperacion_descartar("../estudio"), class = "api_error")
  dejar_huerfanas()
  expect_true(.pulso_recuperacion_descartar(id)$ok)
  expect_length(list.files(.pulso_recuperacion_dir()), 0)
  expect_true(file.exists(p$ruta))
})

test_that("si falla la escritura, la sesión sigue igual y queda la copia anterior", {
  p <- preparar()
  t0 <- Sys.time()
  session_set(p$sid, "monitoreo_config", list(meta = 10))
  .pulso_recuperacion_revisar(t0, cada = 0)
  id <- .pulso_recuperacion_ids()
  session_set(p$sid, "monitoreo_config", list(meta = 11))
  testthat::local_mocked_bindings(build_pulso = function(...) stop("sin espacio"))
  expect_message(.pulso_recuperacion_revisar(t0 + 400), "sin espacio")
  expect_equal(.pulso_recuperacion_leer(id)$hora, t0)
  expect_true(session_get(p$sid)$project_dirty)
})
