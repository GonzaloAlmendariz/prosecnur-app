# Ruta larga de la copia del tablero junto al proyecto (dashboard_tablero_publicar_ruta.R).
#
# Lo que fija este archivo: con una carpeta de proyecto cuya copia pasaría de 240 caracteres,
# publicar falla antes de lanzar el trabajo con E_TABLERO_RUTA_LARGA (409) y un mensaje que
# dice qué hacer; con una ruta corta, sin proyecto guardado o en modo público, no falla.

source("setup-load-all.R")

.tpr_sesion <- function(carpeta, env = parent.frame()) {
  sid <- session_create()
  withr::defer(session_delete(sid), envir = env)
  if (!is.null(carpeta)) session_set(sid, "project_path", file.path(carpeta, "Estudio.pulso"))
  sid
}

.tpr_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("una copia de más de 240 caracteres falla antes de escribir, con su código y qué hacer", {
  larga <- file.path(withr::local_tempdir(), strrep("carpeta_del_estudio_", 12L))
  sid <- .tpr_sesion(larga)
  e <- .tpr_error(.tablero_publicar_exigir_ruta_corta(session_get(sid), TABLERO_PUBLICAR_ENTREGABLE, "Tablero_resultados.zip"))
  expect_false(is.null(e))
  expect_identical(e$code, "E_TABLERO_RUTA_LARGA")
  expect_identical(as.integer(e$status), 409L)
  expect_gt(e$details$largo, 240L)
  expect_identical(e$details$maximo, 240L)
  expect_match(conditionMessage(e), "Acorta el título del tablero o el nombre del proyecto", fixed = TRUE)
  expect_match(conditionMessage(e), "carpeta más cercana a la raíz", fixed = TRUE)
  # No escribió nada: ni la carpeta de Entregables.
  expect_false(dir.exists(file.path(larga, "Entregables")))
})

test_that("con una ruta corta, sin proyecto guardado o en modo público no falla", {
  corta <- .tpr_sesion(withr::local_tempdir())
  expect_lte(.tablero_publicar_exigir_ruta_corta(session_get(corta), TABLERO_HTML_ENTREGABLE, "Tablero.html"), 240L)
  sin <- .tpr_sesion(NULL)
  expect_true(is.na(.tablero_publicar_exigir_ruta_corta(session_get(sin), TABLERO_PUBLICAR_ENTREGABLE, "Tablero.zip")))
  larga <- .tpr_sesion(file.path(withr::local_tempdir(), strrep("x", 260L)))
  local_mocked_bindings(is_public_mode = function() TRUE)
  expect_true(is.na(.tablero_publicar_exigir_ruta_corta(session_get(larga), TABLERO_PUBLICAR_ENTREGABLE, "Tablero.zip")))
})

test_that("publicar con la ruta larga falla al lanzar y no llega a armar el paquete", {
  sid <- .tpr_sesion(file.path(withr::local_tempdir(), strrep("carpeta_del_estudio_", 12L)))
  doc <- .tablero_vacio()
  doc$paginas <- list(list(id = "p1", nombre = "Resumen", bloques = list()))
  lanzado <- FALSE
  local_mocked_bindings(
    .tablero_leer = function(s) doc,
    .tablero_exigir_base_fijada = function(...) invisible(TRUE),
    job_submit = function(...) { lanzado <<- TRUE; "job" })
  for (formato in c("zip", "html")) {
    if (identical(formato, "html")) local_mocked_bindings(.tablero_html_unico_visor_partes = function(...) invisible(TRUE))
    e <- .tpr_error(.tablero_publicar_lanzar(sid, formato))
    expect_identical(e$code, "E_TABLERO_RUTA_LARGA", info = formato)
  }
  expect_false(lanzado)
})
