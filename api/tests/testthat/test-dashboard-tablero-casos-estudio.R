# Casos del estudio con una sola definición (hallazgo M5 de la revisión metodológica del 2026-11-24).
#
# La cabecera de la app escribía los "casos en el estudio" con `fuente.casos.cuentan`, que contaba todas las filas
# de la base (1,283 en acnur_acg), y el paquete cuenta los de peso mayor que 0 con la definición del bloque de
# conteo (355 con un peso que tiene ceros). Lo que fija este archivo: con un peso que tiene ceros, `cuentan` y
# `con_peso` de GET /fuente son la cifra del bloque de conteo sin filtro y la de `indice.resumen.casos` del
# paquete; sin peso, siguen siendo todas las filas.

source("setup-load-all.R")

.tce_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tce_doc <- function() {
  list(cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
       paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
         list(id = "casos", tipo = "cifra", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 2L),
              consulta = list(medida = "conteo", variables = list()))))))
}

test_that("con un peso que tiene ceros, los casos de la fuente son los del bloque de conteo y los del paquete (acnur_acg)", {
  sid <- .tce_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "D1_information.1")
  .analitica_config_set(sid, cfg)
  .tablero_guardar(sid, .tce_doc(), .tablero_leer(session_get(sid))$revision)
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  expect_gt(sum(.peso_vec(f$data) == 0), 0L)
  resp <- .tablero_fuente_respuesta(sid)
  paquete <- .tablero_paquete_casos_de_base(f, ctx$documento$minimo_casos)
  bloque <- .tablero_resolver_documento(sid, NULL, NULL)$resultados$casos$celdas[[1]]$valor
  expect_identical(paquete, 355L)
  expect_identical(resp$casos$cuentan, paquete)
  expect_identical(resp$casos$con_peso, paquete)
  expect_equal(bloque, paquete)
  expect_lt(resp$casos$cuentan, nrow(f$data))
})

test_that("sin peso, los casos de la fuente siguen siendo todas las filas (acnur_acg)", {
  sid <- .tce_abrir()
  .tablero_guardar(sid, .tce_doc(), .tablero_leer(session_get(sid))$revision)
  resp <- .tablero_fuente_respuesta(sid)
  expect_identical(resp$casos, list(cuentan = 1283L, con_peso = 1283L))
})
