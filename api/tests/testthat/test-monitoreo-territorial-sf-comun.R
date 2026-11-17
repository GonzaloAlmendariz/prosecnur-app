test_that("las manzanas de Lima y de otra ciudad se unen en una sola capa", {
  skip_if_not_installed("sf")
  lima <- data.frame(ubigeo = "150101", zona = "001", manzana = "A", stringsAsFactors = FALSE)
  arequipa <- data.frame(ubigeo = "040101", zona = "002", manzana = "B", stringsAsFactors = FALSE)
  b <- rbind(lima, arequipa)
  b$id_manzana <- NA_character_
  b$entrevistas <- 8L
  b$tipo_manzana <- "titular"
  # Reproduce el armado real: lee la cartografía empaquetada de cada ciudad.
  piezas <- lapply(c("150101", "040101"), function(u) .monitoreo_territorial_read_block_sf(u))
  skip_if(any(vapply(piezas, is.null, logical(1))), "cartografía de manzanas no empaquetada")
  expect_false(identical(sort(names(piezas[[1]])), sort(names(piezas[[2]]))))
  uno <- lapply(piezas, function(p) p[1, ])
  expect_error(do.call(rbind, uno))
  unidas <- do.call(rbind, .monitoreo_sf_columnas_comunes(uno))
  expect_equal(nrow(unidas), 2L)
  expect_true(all(c(".__id_manzana", ".__ubigeo", ".__zona", ".__manzana") %in% names(unidas)))
  expect_identical(attr(unidas, "sf_column"), "geometry")
})

test_that("una sola pieza pasa tal cual", {
  expect_identical(.monitoreo_sf_columnas_comunes(list(1L)), list(1L))
})
