# El tablero viaja en el .pulso (ADR 0151 §3 y §5; ADR 0005).
#
# Lo que fija este archivo:
#   1. Ida y vuelta: el documento completo de `tablero/v1` (todas sus capas,
#      ítems de una fila de cifras, vistas y recorridos) vuelve idéntico al
#      abrir el .pulso guardado, sobre un proyecto real.
#   2. El manifiesto declara `requiere dashboard_tablero` solo si el tablero se
#      guardó alguna vez; un proyecto sin tablero no lo pide.
#   3. Lo derivable (resultados resueltos) no viaja: al abrir se recalcula igual.

source("setup-load-all.R")

.tpu_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpu_manifiesto <- function(ruta) {
  x <- withr::local_tempdir()
  zip::unzip(ruta, files = "manifest.json", exdir = x)
  jsonlite::fromJSON(file.path(x, "manifest.json"), simplifyVector = FALSE)
}

.tpu_reabrir <- function(ruta, envir = parent.frame()) {
  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

test_that("el documento completo vuelve idéntico del .pulso y el manifiesto pide dashboard_tablero (acnur_acg)", {
  sid <- .tpu_abrir()
  fx <- jsonlite::fromJSON(testthat::test_path("fixtures", "tablero", "documento-v1-completo.json"),
                           simplifyVector = FALSE)
  guardado <- .tablero_guardar(sid, fx, .tablero_leer(session_get(sid))$revision)
  expect_gte(guardado$revision, 1L)
  ruta <- file.path(withr::local_tempdir(), "con-tablero.pulso")
  build_pulso(sid, ruta, project_name = "con-tablero")

  m <- .tpu_manifiesto(ruta)
  expect_identical(m$requiere$dashboard_tablero, "tablero/v1")

  sid2 <- .tpu_reabrir(ruta)
  vuelto <- .tablero_leer(session_get(sid2))
  expect_identical(vuelto, guardado)
  # Las capas que más fácil se pierden en un rds filtrado, una por una.
  for (k in c("paletas", "rotulos", "excluidas", "agrupaciones", "territorio", "vistas", "recorridos")) {
    expect_identical(vuelto[[k]], guardado[[k]], info = k)
  }
  expect_identical(vuelto$paginas[[1]]$bloques[[1]]$consulta$items, guardado$paginas[[1]]$bloques[[1]]$consulta$items)
  expect_false(isTRUE(.pulso_version_de_sesion(sid2)$bloqueado))
  # Abrir no marca el proyecto ni sube la revisión: guardar sobre ella funciona.
  expect_false(isTRUE(session_get(sid2)$project_dirty))
  expect_identical(.tablero_guardar(sid2, vuelto, vuelto$revision)$revision, vuelto$revision + 1L)
})

test_that("un proyecto sin tablero guardado no pide la capacidad (acnur_acg)", {
  sid <- .tpu_abrir()
  ruta <- file.path(withr::local_tempdir(), "sin-tablero.pulso")
  build_pulso(sid, ruta, project_name = "sin-tablero")
  expect_null(.tpu_manifiesto(ruta)$requiere$dashboard_tablero)
  sid2 <- .tpu_reabrir(ruta)
  expect_identical(.tablero_leer(session_get(sid2))$revision, 0L)
})

test_that("tras la ida y vuelta, una escala y una fila de cifras se resuelven igual (acnur_acg)", {
  sid <- .tpu_abrir()
  bloque <- function(id, fila, tipo, consulta) list(id = id, tipo = tipo,
    posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 2L), consulta = consulta)
  doc <- list(cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
    paginas = list(list(id = "p1", bloques = list(
      bloque("cifras", 0L, "fila_cifras", list(medida = "conteo", items = list(
        list(id = "i_casos", medida = "conteo", variables = list(), codigo = NULL),
        list(id = "i_trust", medida = "frecuencia", variables = list("A7_trust"), codigo = "1")))),
      bloque("escala", 2L, "escala", list(medida = "frecuencia", variables = list("A1_leg", "A7_trust")))))))
  .tablero_guardar(sid, doc, 0L)
  corte <- list(list(variable = "E2_sex", codigo = "1"))
  antes <- .tablero_resolver_documento(sid, NULL, corte)
  ruta <- file.path(withr::local_tempdir(), "partes.pulso")
  build_pulso(sid, ruta, project_name = "partes")
  sid2 <- .tpu_reabrir(ruta)
  despues <- .tablero_resolver_documento(sid2, NULL, corte)
  expect_identical(despues, antes)
  expect_length(despues$resultados$escala$partes, 2L)
})
