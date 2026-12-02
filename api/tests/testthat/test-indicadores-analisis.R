# Análisis guardados en el documento de indicadores (ADR 0153, F2.5).
#
# Lo que fija este archivo:
#   1. Un documento con análisis vuelve igual tras normalizar y guardar, con la
#      configuración opaca intacta.
#   2. Un tipo fuera de la lista, un id repetido o sin nombre dan 422.
#   3. Un análisis que cita un indicador inexistente se acepta.
#   4. Una base sin análisis los devuelve como lista vacía.

source("setup-load-all.R")

.ia_sesion <- function(envir = parent.frame()) {
  sid <- session_create()
  withr::defer(session_delete(sid), envir = envir)
  sid
}

.ia_error <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  expect_false(is.null(e), info = "se esperaba un api_error")
  e
}

.ia_an <- function(id = "an1", tipo = "cuadrantes", ...) list(id = id, tipo = tipo, nombre = "Cuadrantes", ...)

.ia_doc <- function(analisis, bases = NULL) {
  base <- list(dimensiones = list(), indicadores = list(), analisis = analisis)
  list(schema = "indicadores/v1", revision = 0L, bases = bases %||% list(b = base))
}

test_that("un documento con análisis vuelve igual tras normalizar y guardar, con la configuración opaca intacta", {
  config <- list(eje_x = "ind:a", eje_y = "ind:b", cortes = list(2.5, 3), opciones = list(etiquetas = TRUE, nota = "x"))
  an <- list(do.call(.ia_an, c(list("an1", "cuadrantes"), config)),
             .ia_an("an2", "brechas", grupos = list("1", "2")))
  doc <- .ia_doc(an)
  n1 <- .indicadores_normalizar(doc)
  expect_identical(n1$bases$b$analisis, an)
  expect_identical(.indicadores_normalizar(n1), n1)   # idempotente
  sid <- .ia_sesion()
  g <- .indicadores_guardar(sid, doc, 0L)
  expect_identical(g$bases$b$analisis, an)
  expect_identical(.indicadores_de_base(session_get(sid), "b")$analisis, an)
  expect_identical(g$revision, 1L)
})

test_that("el nombre del análisis se recorta y los seis tipos se aceptan", {
  an <- lapply(seq_along(INDICADORES_ANALISIS_TIPOS), function(i)
    list(id = paste0("a", i), tipo = INDICADORES_ANALISIS_TIPOS[[i]], nombre = "  Mi análisis  "))
  out <- .indicadores_normalizar(.ia_doc(an))$bases$b$analisis
  expect_length(out, 6L)
  expect_true(all(vapply(out, function(a) identical(a$nombre, "Mi análisis"), logical(1))))
})

test_that("un tipo fuera de la lista da 422 E_INDICADORES_INVALIDO", {
  e <- .ia_error(.indicadores_normalizar(.ia_doc(list(.ia_an("an1", "radar")))))
  expect_identical(e$status, 422)
  expect_identical(e$code, "E_INDICADORES_INVALIDO")
  expect_match(e$message, "tipo que no se conoce: 'radar'")
  e2 <- .ia_error(.indicadores_normalizar(.ia_doc(list(list(id = "an1", nombre = "x")))))
  expect_identical(e2$code, "E_INDICADORES_INVALIDO")
})

test_that("ids repetidos, id mal formado y nombre vacío dan 422", {
  e <- .ia_error(.indicadores_normalizar(.ia_doc(list(.ia_an("an1"), .ia_an("an1", "brechas")))))
  expect_identical(e$code, "E_INDICADORES_INVALIDO")
  expect_match(e$message, "repite el identificador de análisis 'an1'")
  expect_identical(.ia_error(.indicadores_normalizar(.ia_doc(list(.ia_an("a b")))))$code, "E_INDICADORES_INVALIDO")
  vacio <- .ia_an("an1"); vacio$nombre <- "   "
  expect_identical(.ia_error(.indicadores_normalizar(.ia_doc(list(vacio))))$code, "E_INDICADORES_INVALIDO")
  expect_identical(.ia_error(.indicadores_normalizar(.ia_doc("no es lista")))$code, "E_INDICADORES_INVALIDO")
})

test_that("los mismos ids en bases distintas no chocan", {
  b <- list(dimensiones = list(), indicadores = list(), analisis = list(.ia_an("an1")))
  out <- .indicadores_normalizar(.ia_doc(NULL, bases = list(b1 = b, b2 = b)))
  expect_length(out$bases$b1$analisis, 1L)
  expect_length(out$bases$b2$analisis, 1L)
})

test_that("un análisis que cita un indicador inexistente se acepta", {
  an <- list(.ia_an("an1", "cuadrantes", eje_x = "ind:retirado", indicadores = list("tampoco_existe")))
  out <- .indicadores_normalizar(.ia_doc(an))
  expect_identical(out$bases$b$analisis, an)
})

test_that("una base sin análisis los devuelve como lista vacía, en todas las lecturas", {
  doc <- list(schema = "indicadores/v1", revision = 0L, bases = list(b = list(indicadores = list())))
  expect_identical(.indicadores_normalizar(doc)$bases$b$analisis, list())
  sin <- .indicadores_normalizar(list(bases = list(b = list(analisis = NULL))))
  expect_identical(sin$bases$b$analisis, list())
  s <- list(indicadores = NULL)
  expect_identical(.indicadores_de_base(s, "no_existe")$analisis, list())
})

test_that("guardar sin análisis no toca a la base hermana y la revisión vencida da 409", {
  sid <- .ia_sesion()
  .indicadores_guardar(sid, .ia_doc(list(.ia_an("an1"))), 0L)
  doc <- .indicadores_leer(session_get(sid))
  doc$bases$otra <- list(dimensiones = list(), indicadores = list(), analisis = list())
  g <- .indicadores_guardar(sid, doc, 1L)
  expect_length(g$bases$b$analisis, 1L)
  expect_identical(g$bases$otra$analisis, list())
  e <- .ia_error(.indicadores_guardar(sid, doc, 1L))
  expect_identical(e$code, "E_INDICADORES_REVISION")
})
