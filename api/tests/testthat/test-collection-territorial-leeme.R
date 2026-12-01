# LEEME de impresión del juego territorial (ADR 0155 §6): la forma de LEEME_impresion.md de Ser Adolescente,
# con las cantidades de las mismas cabeceras que dibujan las hojas.

.mtl_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}

test_that("el LEEME lista fichas, ruteo y consolidados con páginas, impresión y cantidad de la muestra enviada", {
  sid <- .mtl_sesion(); on.exit(session_delete(sid), add = TRUE)
  uds <- .mta_unidades(.mcamp_territorial_envio(session_get(sid), "field"))
  n_tit <- sum(vapply(uds, function(u) identical(u$role, "titular"), logical(1)))
  n_rem <- sum(vapply(uds, function(u) identical(u$role, "reemplazo"), logical(1)))
  m <- collection_territorial_leeme_modelo(sid, fecha = as.Date("2026-10-06"))
  expect_identical(m$titulo, "Para imprimir (6 de octubre de 2026)")
  expect_identical(vapply(m$filas, `[[`, "", "documento"), c("Fichas por UMP", "Hoja de ruteo", "Hoja de consolidados"))
  expect_identical(m$filas[[2]]$paginas, "2 por UMP")
  expect_identical(m$filas[[2]]$impresion, "A4, doble cara")
  expect_identical(m$filas[[2]]$cantidad, sprintf("Una por UMP (%d)", n_tit))
  expect_identical(m$filas[[3]]$impresion, "A4 horizontal, una cara")
  expect_match(m$filas[[1]]$cantidad, sprintf("^%d fichas titulares", n_tit))
  if (n_rem > 1L) expect_match(m$filas[[1]]$cantidad, sprintf("las %d de reemplazo van aparte", n_rem), fixed = TRUE)
  # A una cara, la hoja de ruteo cambia en el LEEME igual que en el PDF.
  collection_territorial_formatos_put(sid, caras_ruteo = 1L)
  m1 <- collection_territorial_leeme_modelo(sid)
  expect_identical(m1$filas[[2]]$paginas, "1 por UMP")
  expect_identical(m1$filas[[2]]$impresion, "A4, una cara")
  md <- collection_territorial_leeme_markdown(m)
  expect_match(md, "| N.º | Documento | Páginas | Cómo se imprime | Cantidad |", fixed = TRUE)
  expect_match(md, "| 02 | Hoja de ruteo | 2 por UMP | A4, doble cara |", fixed = TRUE)
  expect_false(grepl("·|—|«|»", md))
})

test_that("el LEEME no inventa: sin muestra enviada falla con el error de la campaña", {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid); s$hojas_ruta_runs$field$envio <- NULL; .session_env[[sid]] <- s
  code <- tryCatch({ collection_territorial_leeme_modelo(sid); NA_character_ }, api_error = function(e) e$code)
  expect_identical(code, "E_COLLECTION_TERRITORIAL_SIN_FUENTE")
})
