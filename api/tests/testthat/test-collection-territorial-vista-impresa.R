# Vista impresa de la campaña territorial (checklist campañas territorial y aulas 2026-12-09, T1 a T3): una cara del
# PDF real de una pieza, en PNG, con el total de caras.

.mtvi_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}

.mtvi_png <- function(v) {
  expect_match(v$imagen, "^data:image/png;base64,")
  raw <- openssl::base64_decode(sub("^data:image/png;base64,", "", v$imagen))
  png::readPNG(raw)
}

T1 <- "150101001001"

test_that("ruteo: cada cara de la UMP sale como imagen, vertical, con el total de caras de sus formatos", {
  sid <- .mtvi_sesion(); on.exit(session_delete(sid), add = TRUE)
  v1 <- collection_territorial_vista_impresa(sid, pieza = "ruteo", unidad = T1, cara = 1)
  expect_identical(v1$cara, 1L)
  expect_identical(v1$caras, 2L)
  expect_lt(v1$ancho_pt, v1$alto_pt)
  img <- .mtvi_png(v1)
  expect_gt(dim(img)[1], dim(img)[2])
  v2 <- collection_territorial_vista_impresa(sid, pieza = "ruteo", unidad = T1, cara = 2)
  expect_identical(v2$cara, 2L)
  expect_false(identical(v1$imagen, v2$imagen))
  # Una cara que no existe da la última: la hoja de una cara no inventa un reverso.
  collection_territorial_formatos_put(sid, caras_ruteo = 1L)
  v3 <- collection_territorial_vista_impresa(sid, pieza = "ruteo", unidad = T1, cara = 2)
  expect_identical(v3$caras, 1L)
  expect_identical(v3$cara, 1L)
})

test_that("consolidados: una cara apaisada; cambiar los formatos cambia la clave y vuelve a dibujar", {
  sid <- .mtvi_sesion(); on.exit(session_delete(sid), add = TRUE)
  a <- collection_territorial_vista_impresa(sid, pieza = "consolidados", unidad = T1)
  expect_identical(a$caras, 1L)
  expect_gt(a$ancho_pt, a$alto_pt)
  antes <- length(list.files(.mtvi_cache_dir(sid), pattern = "\\.pdf$"))
  collection_territorial_vista_impresa(sid, pieza = "consolidados", unidad = T1)
  expect_identical(length(list.files(.mtvi_cache_dir(sid), pattern = "\\.pdf$")), antes)  # la misma clave no redibuja
  collection_territorial_formatos_put(sid, extras_consolidado = list("nse"))
  collection_territorial_vista_impresa(sid, pieza = "consolidados", unidad = T1)
  expect_identical(length(list.files(.mtvi_cache_dir(sid), pattern = "\\.pdf$")), antes + 1L)
})

test_that("una pieza desconocida o sin unidad se rechaza con su código", {
  sid <- .mtvi_sesion(); on.exit(session_delete(sid), add = TRUE)
  code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
  expect_identical(code(collection_territorial_vista_impresa(sid, pieza = "afiche", unidad = T1)), "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA")
  expect_identical(code(collection_territorial_vista_impresa(sid, pieza = "ruteo", unidad = "")), "E_BAD_REQUEST")
  expect_identical(code(collection_territorial_vista_impresa(sid, pieza = "conteo", unidad = T1)), "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA")
})

test_that("ruteo: la guía marca la línea de cada quinta fila por su número impreso, también en la cara 2", {
  expect_true(.mtp_primera_es_guia(1:48, 5L, 5L))
  expect_false(.mtp_primera_es_guia(1:48, 4L, 5L))
  expect_true(.mtp_primera_es_guia(49:106, 2L, 5L))   # la fila 50
  expect_false(.mtp_primera_es_guia(49:106, 1L, 5L))
})
