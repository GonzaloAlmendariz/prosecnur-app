# Conservar una manzana observada con una nota (Origen de la muestra).

.tco_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}
.tco_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.tco_de <- function(r, id) Find(function(u) identical(u$unit_id, id), r$units)$conservada

test_that("conservar una manzana guarda el motivo y la nota, y quitarla la devuelve a la revisión", {
  sid <- .tco_sesion(); on.exit(session_delete(sid), add = TRUE)
  C <- "territorial.principal"
  u <- collection_territorial_unidades(sid, C)$units[[1]]
  expect_true(is.na(u$conservada))
  r <- collection_territorial_conservar(sid, C, u$unit_id, "muy grande", " Condominio con acceso ")
  expect_identical(.tco_de(r, u$unit_id)[c("motivo", "nota")], list(motivo = "muy grande", nota = "Condominio con acceso"))
  expect_identical(sum(!vapply(r$units, function(x) identical(x$conservada, NA), TRUE)), 1L)
  # Una segunda nota reemplaza a la primera.
  collection_territorial_conservar(sid, C, u$unit_id, "muy grande", "Otra nota")
  expect_length(session_get(sid)$material_territorial_conservadas, 1L)
  expect_true(is.na(.tco_de(collection_territorial_conservar_quitar(sid, C, u$unit_id), u$unit_id)))
})

test_that("si las viviendas de la manzana cambian, la constancia deja de valer", {
  sid <- .tco_sesion(); on.exit(session_delete(sid), add = TRUE)
  C <- "territorial.principal"
  u <- collection_territorial_unidades(sid, C)$units[[1]]
  collection_territorial_conservar(sid, C, u$unit_id, "muy grande", "Nota")
  x <- session_get(sid)$material_territorial_conservadas
  x[[1]]$viviendas <- "1"
  session_set(sid, "material_territorial_conservadas", x)
  expect_true(is.na(.tco_de(collection_territorial_unidades(sid, C), u$unit_id)))
})

test_that("sin nota, con una nota larga o con una manzana ajena no se guarda nada", {
  sid <- .tco_sesion(); on.exit(session_delete(sid), add = TRUE)
  C <- "territorial.principal"
  id <- collection_territorial_unidades(sid, C)$units[[1]]$unit_id
  expect_identical(.tco_code(collection_territorial_conservar(sid, C, id, "muy grande", " ")), "E_COLLECTION_TERRITORIAL_CONSERVADA_INVALIDA")
  expect_identical(.tco_code(collection_territorial_conservar(sid, C, id, "muy grande", strrep("a", 301))), "E_COLLECTION_TERRITORIAL_CONSERVADA_INVALIDA")
  expect_identical(.tco_code(collection_territorial_conservar(sid, C, "999", "muy grande", "Nota")), "E_COLLECTION_TERRITORIAL_CONSERVADA_UNIDAD")
  expect_length(session_get(sid)$material_territorial_conservadas %||% list(), 0L)
})
