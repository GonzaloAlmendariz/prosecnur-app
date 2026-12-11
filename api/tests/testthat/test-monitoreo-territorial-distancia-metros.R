# La distancia del GPS a su manzana se da en metros reales. La proyección web
# (EPSG:3857) estira las distancias por 1/cos(latitud): sin corregir, en
# Arequipa (lat -16.4) un punto a 145 m reales de su manzana se medía 151 m y
# caía en "De 150 a 300 m". Caso armado a mano con un cuadrado sintético.

test_that("el factor de escala es el coseno de la latitud", {
  expect_equal(monitoreo_territorial_escala_mercator(0), 1)
  expect_equal(monitoreo_territorial_escala_mercator(-60), 0.5)
  expect_equal(monitoreo_territorial_escala_mercator(c(NA, "x")), c(1, 1))
})

test_that("un GPS a 145 m reales de su manzana en Arequipa queda en Hasta 150 m", {
  skip_if_not_installed("sf")
  lat0 <- -16.40; lon0 <- -71.54; lado <- 0.00045
  leer <- function(ub) {
    pol <- sf::st_polygon(list(rbind(c(lon0, lat0), c(lon0 + lado, lat0), c(lon0 + lado, lat0 + lado),
                                     c(lon0, lat0 + lado), c(lon0, lat0))))
    out <- sf::st_sf(IDMANZANA = "04010100100018", UBIGEO = ub, geometry = sf::st_sfc(pol, crs = 4326))
    out$.__id_manzana <- out$IDMANZANA
    out$.__id_norm <- sub("0$", "", out$.__id_manzana)
    out$.__ubigeo <- ub
    out
  }
  # 145 m al este del borde, a media altura de la manzana.
  m_por_grado <- 111320 * cos(lat0 * pi / 180)
  geo <- data.frame(lat = lat0 + lado / 2, lon = lon0 + lado + 145 / m_por_grado,
                    gps_parseable = TRUE, geo_estado = "geo_ok", stringsAsFactors = FALSE)
  # A mano: el punto está 145 m al este del borde, a la misma latitud; el
  # elipsoide WGS84 suma menos de 0.1 m a esa distancia.
  real <- 145
  out <- monitoreo_territorial_distancia_propia(
    geo, "040101001000180", operational_blocks = list(list(id_manzana = "040101001000180", ubigeo = "040101")),
    leer_distrito = leer
  )
  expect_equal(out$own_block_distance_m[[1]], real, tolerance = 0.005)
  expect_lt(out$own_block_distance_m[[1]], 150)
  expect_identical(out$geo_estado[[1]], "geo_cerca")
})

# GPS impreciso (Gonzalo, 2026-12-11): a 200 m de su manzana ("De 150 a 300 m")
# pero con 250 m de precisión declarada, el punto puede estar en su manzana: no
# se juzga fuera de zona. Con 50 m de precisión sí queda en revisión.
test_that("un GPS cuya precisión es peor que su distancia se marca impreciso", {
  skip_if_not_installed("sf")
  lat0 <- -16.40; lon0 <- -71.54; lado <- 0.00045
  leer <- function(ub) {
    pol <- sf::st_polygon(list(rbind(c(lon0, lat0), c(lon0 + lado, lat0), c(lon0 + lado, lat0 + lado),
                                     c(lon0, lat0 + lado), c(lon0, lat0))))
    out <- sf::st_sf(IDMANZANA = "04010100100018", UBIGEO = ub, geometry = sf::st_sfc(pol, crs = 4326))
    out$.__id_manzana <- out$IDMANZANA
    out$.__id_norm <- sub("0$", "", out$.__id_manzana)
    out$.__ubigeo <- ub
    out
  }
  m_por_grado <- 111320 * cos(lat0 * pi / 180)
  geo <- data.frame(lat = rep(lat0 + lado / 2, 3), lon = lon0 + lado + c(200, 200, 100) / m_por_grado,
                    gps_parseable = TRUE, geo_estado = "geo_ok", gps_effective_accuracy_m = c(250, 50, 400),
                    stringsAsFactors = FALSE)
  out <- monitoreo_territorial_distancia_propia(
    geo, rep("040101001000180", 3), operational_blocks = list(list(id_manzana = "040101001000180", ubigeo = "040101")),
    leer_distrito = leer
  )
  expect_identical(out$geo_estado, c("geo_impreciso", "geo_revision", "geo_cerca"))
  expect_identical(out$gps_impreciso, c(TRUE, FALSE, FALSE))
  # Sin precisión efectiva se usa la del GPS principal.
  geo2 <- geo[1, ]; geo2$gps_effective_accuracy_m <- NA_real_; geo2$gps_accuracy_m <- 250
  out2 <- monitoreo_territorial_distancia_propia(
    geo2, "040101001000180", operational_blocks = list(list(id_manzana = "040101001000180", ubigeo = "040101")),
    leer_distrito = leer
  )
  expect_identical(out2$geo_estado, "geo_impreciso")
  expect_identical(monitoreo_territorial_gps_banda_publicacion(list(), "geo_impreciso")$label, "GPS impreciso")
})
