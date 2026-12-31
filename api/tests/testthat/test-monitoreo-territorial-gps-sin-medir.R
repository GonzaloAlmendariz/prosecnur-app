gps_sm <- function(match, propia = NA_real_, estado = "geo_sin_cruce", con_gps = TRUE) data.frame(
  gps_parseable = con_gps, geo_estado = estado, geometry_match = match, own_block_distance_m = propia, stringsAsFactors = FALSE
)

test_that("solo cuenta como sin medir lo que no se pudo comprobar", {
  geo <- rbind(gps_sm("route_context_missing"), gps_sm("distance_unavailable"), gps_sm("geometry_unresolved"),
               gps_sm("district_outside_route"), gps_sm("distance_unavailable", propia = 12, estado = "geo_ok"),
               gps_sm("", estado = "geo_sin_gps", con_gps = FALSE))
  expect_identical(monitoreo_territorial_gps_sin_medir(geo), c(TRUE, TRUE, TRUE, FALSE, FALSE, FALSE))
  expect_identical(monitoreo_territorial_gps_sin_medir(data.frame()), logical(0))
})

test_that("una distancia que falla al calcularse no pone la entrevista en observación", {
  skip_if_not_installed("sf")
  cuadro <- sf::st_polygon(list(rbind(c(-77, -12), c(-76.99, -12), c(-76.99, -11.99), c(-77, -11.99), c(-77, -12))))
  sel <- sf::st_sf(.__ubigeo = "150133", .__id_manzana = "m1", .__tipo_manzana = "titular", geometry = sf::st_sfc(cuadro, crs = 4326))
  gps <- data.frame(lat = -12.05, lon = -77.05, gps_parseable = TRUE)
  testthat::local_mocked_bindings(.monitoreo_territorial_geo_build_out = function(gps, n) data.frame(
    lat = gps$lat, lon = gps$lon, gps_parseable = TRUE, geo_estado = "geo_sin_gps", geometry_match = "",
    distance_m = NA_real_, nearest_block_id = "", nearest_block_type = "", stringsAsFactors = FALSE))
  # Las manzanas en otra proyección que los puntos: la medición falla.
  out <- .monitoreo_territorial_classify_gps(gps, sel, sf::st_transform(sel, 32718), district_ubigeo = "150133")
  expect_identical(out$geometry_match, "distance_unavailable")
  expect_true(monitoreo_territorial_gps_sin_medir(out))
})

test_that("medir de nuevo descarta las distancias y los reportes guardados", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  err <- tryCatch(monitoreo_territorial_gps_medir(sid), api_error = function(e) e$code)
  expect_identical(err, "E_MONITOREO_SIN_CORTE")
  session_set(sid, "monitoreo_snapshot", list(data = data.frame(a = 1), territorial_report_cache = list(entries = list(x = 1))))
  .monitoreo_territorial_map_cache_set_layer(sid, "field", "gps_points", list(status = "valid", hash = "h"))
  monitoreo_territorial_gps_medir(sid, "field")
  s <- session_get(sid)
  expect_null(s$monitoreo_snapshot$territorial_report_cache)
  expect_identical(.monitoreo_territorial_map_cache_get(sid)$phases$field$gps_points$status, "stale")
})
