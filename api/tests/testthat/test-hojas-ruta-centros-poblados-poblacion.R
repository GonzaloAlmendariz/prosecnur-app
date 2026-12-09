# Poblacion y viviendas de los centros poblados (Directorio Nacional de Centros
# Poblados del CPV 2017, inst/hojas_ruta/fuentes/). La capa de puntos y el
# directorio se cruzan por idccpp.

test_that("el directorio cubre el pais con el total oficial del CPV 2017", {
  d <- .hojas_ruta_centros_poblados_directorio()
  expect_equal(nrow(d), 94922L)
  expect_false(anyDuplicated(d$idccpp) > 0L)
  expect_equal(sum(d$poblacion), 29381884L)
  expect_true(all(d$region_natural %in% c(
    "Chala", "Yunga marítima", "Yunga fluvial", "Quechua", "Suni", "Puna",
    "Janca", "Rupa Rupa", "Omagua"
  )))
})

test_that("cada centro poblado de un distrito trae su poblacion, viviendas y altitud", {
  r <- hojas_ruta_centros_poblados("010101")
  expect_true(all(c("poblacion", "viviendas", "altitud", "region_natural") %in% names(r$centros)))
  expect_false(anyNA(r$centros$poblacion))
  capital <- r$centros[r$centros$idccpp == "0101010001", ]
  expect_equal(capital$poblacion, 32026L)
  expect_equal(capital$viviendas, 9304L)
  expect_equal(capital$altitud, 2483L)
  expect_equal(capital$region_natural, "Quechua")
  # La capa del contorno comun 120699 tambien trae la poblacion.
  expect_false(anyNA(hojas_ruta_centros_poblados("120699")$centros$poblacion))
})

test_that("un centro poblado que no esta en el directorio queda sin poblacion, no en cero", {
  c0 <- data.frame(idccpp = c("0101010001", "9999999999"))
  out <- .hojas_ruta_centros_con_directorio(c0)
  expect_equal(out$poblacion[[1]], 32026L)
  expect_true(is.na(out$poblacion[[2]]))
})
