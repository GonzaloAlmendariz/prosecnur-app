# Categorías de GET /fuente con un filtro opcional (dashboard_tablero_categorias.R; hallazgo M9 de la revisión
# metodológica del 2026-11-24).
#
# Al comparar, la app elige "los 12 grupos de mayor base" con `variables[].categorias[].n`. Sin filtro ese n es
# el de toda la base; el cruce elige sus grupos con la base que tiene el filtro. Lo que fija este archivo:
#   1. Sin filtro, las categorías son las de siempre.
#   2. Con un filtro, cada n cuenta los casos de la categoría que además cumplen el filtro: es la base del grupo
#      en el cruce de una pregunta que todos respondieron, con el mismo filtro.
#   3. La lista de categorías no cambia con el filtro y la respuesta dice qué filtro usó.
#   4. Un filtro mal formado falla con E_TABLERO_CORTE.

source("setup-load-all.R")

.tcat_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tcat_var <- function(resp, v) Find(function(x) identical(x$variable, v), resp$variables)
.tcat_n <- function(cats) stats::setNames(vapply(cats, `[[`, integer(1), "n"), vapply(cats, `[[`, "", "codigo"))

test_that("con un filtro, el n de cada grupo es su base con ese filtro; sin él, el de siempre (acnur_acg)", {
  sid <- .tcat_abrir()
  sin <- .tablero_fuente_respuesta(sid)
  expect_null(sin$filtro)
  d <- .tablero_fuente(sid)$data
  n_sin <- .tcat_n(.tcat_var(sin, "M3_edu")$categorias)
  expect_identical(unname(n_sin[["1"]]), as.integer(sum(as.character(d$M3_edu) == "1", na.rm = TRUE)))
  filtro <- list(list(variable = "E2_sex", codigo = "2"))
  con <- .tablero_fuente_respuesta(sid, filtro = filtro)
  expect_identical(con$filtro, filtro)
  n_con <- .tcat_n(.tcat_var(con, "M3_edu")$categorias)
  # Misma lista de categorías, en el mismo orden.
  expect_identical(names(n_con), names(n_sin))
  mujer <- as.character(d$E2_sex) == "2"
  esperado <- vapply(names(n_con), function(cod) as.integer(sum(mujer & as.character(d$M3_edu) == cod, na.rm = TRUE)), integer(1))
  expect_identical(n_con, esperado)
  expect_true(any(n_con < n_sin))
  # Es la base de cada grupo en el cruce de una pregunta que todos respondieron, con el mismo filtro.
  f <- .tablero_fuente(sid)
  f$proteccion <- "aviso"   # modo de partida del documento: el cruce publica la base de cada grupo
  cr <- .tablero_resolver_consulta(f, list(medida = "cruce", variables = list("E2_sex"), cruce = "M3_edu"), filtro)
  den <- vapply(names(n_con), function(cod) {
    c <- Find(function(x) identical(x$segmento_codigo, cod), cr$celdas)
    if (is.null(c)) 0L else as.integer(c$denominador)
  }, integer(1))
  expect_identical(n_con[n_con > 0L], den[n_con > 0L])
  # Los casos del estudio no cambian con el filtro.
  expect_identical(con$casos, sin$casos)
})

test_that("un filtro mal formado falla con E_TABLERO_CORTE (acnur_acg)", {
  sid <- .tcat_abrir()
  e <- tryCatch(.tablero_fuente_respuesta(sid, filtro = list(list(variable = "no_existe", codigo = "1"))),
                api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
})
