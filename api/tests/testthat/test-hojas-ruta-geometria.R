# Geometría compacta para el lienzo de Hojas de ruta (ADR 0114 §7).
# Ver api/R/hojas_ruta_geometria.R.

test_that("geometría: un anillo cerrado no colapsa al simplificarse", {
  # Cuadrado de 100 m con puntos intermedios alineados y primer = último punto.
  # Douglas-Peucker sobre el anillo entero lo dejaba en dos puntos (largo 0
  # entre extremos iguales); partido en su punto más lejano conserva las cuatro
  # esquinas.
  anillo <- rbind(c(0, 0), c(50, 0), c(100, 0), c(100, 50), c(100, 100), c(50, 100), c(0, 100), c(0, 50), c(0, 0))
  plano <- .hojas_ruta_geometria_simplificar(anillo, tol = 1)
  pts <- matrix(plano, ncol = 2, byrow = TRUE)
  expect_true(nrow(pts) >= 5L)
  expect_true(all(c(0, 100) %in% pts[, 1]) && all(c(0, 100) %in% pts[, 2]))
  expect_equal(pts[1, ], pts[nrow(pts), ])
})

test_that("geometría: una línea abierta pierde solo los puntos alineados", {
  linea <- rbind(c(0, 0), c(10, 0.2), c(20, 0), c(20, 30))
  pts <- matrix(.hojas_ruta_geometria_simplificar(linea, tol = 1), ncol = 2, byrow = TRUE)
  expect_equal(pts, rbind(c(0, 0), c(20, 0), c(20, 30)))
})

test_that("geometría: el NSE sale del nivel en texto, no del código numérico", {
  expect_equal(.hojas_ruta_geometria_nivel_nse("ALTO"), 1L)
  expect_equal(.hojas_ruta_geometria_nivel_nse("medio alto"), 2L)
  expect_equal(.hojas_ruta_geometria_nivel_nse(" BAJO "), 5L)
  expect_equal(.hojas_ruta_geometria_nivel_nse(NULL), 0L)
  expect_equal(.hojas_ruta_geometria_nivel_nse(NA), 0L)
  expect_equal(.hojas_ruta_geometria_nivel_nse("SIN DATA"), 0L)
})

test_that("geometría: la proyección pone el origen común en (0, 0) y crece hacia el sur", {
  p <- .hojas_ruta_geometria_proyectar(rbind(c(-76.99, -12.03), c(-76.98, -12.04)))
  expect_equal(p[1, ], c(0, 0))
  expect_true(p[2, 1] > 1000 && p[2, 1] < 1200)
  expect_true(p[2, 2] > 1000 && p[2, 2] < 1200)
})

test_that("geometría: un distrito empaquetado sale completo, sin anillos colapsados y se cachea", {
  ubigeo <- "070106" # La Punta: el distrito más chico del marco
  perfil <- .hojas_ruta_cartografia_profile_for_ubigeo(ubigeo)
  skip_if(is.null(perfil) || !file.exists(.hojas_ruta_block_map_packaged_file(perfil, ubigeo)), "sin cartografía empaquetada de La Punta")
  cache <- withr::local_tempdir()
  withr::local_envvar(PROSECNUR_CARTOGRAFIA_CACHE = cache)
  rm(list = ls(.hojas_ruta_geometria_cache), envir = .hojas_ruta_geometria_cache)

  geo <- hojas_ruta_geometria_compacta(ubigeo)
  expect_true(geo$ok)
  expect_identical(geo$version, 2L)
  expect_gt(length(geo$manz), 0L)
  # Cada manzana: id, viviendas, zona, NSE 0–5 y al menos un anillo con tres puntos
  expect_true(all(vapply(geo$manz, function(m) is.character(m[[1]]) && nzchar(m[[1]]), logical(1))))
  expect_true(all(vapply(geo$manz, function(m) m[[4]] %in% 0:5, logical(1))))
  expect_true(all(vapply(geo$manz, function(m) all(vapply(m[[5]], length, 1L) >= 6L), logical(1))))
  expect_length(geo$bbox, 4L)
  expect_true(geo$bbox[[3]] > geo$bbox[[1]] && geo$bbox[[4]] > geo$bbox[[2]])

  json <- hojas_ruta_geometria_compacta_json(ubigeo)
  archivo <- .hojas_ruta_geometria_archivo(ubigeo)
  expect_true(file.exists(archivo))
  expect_identical(hojas_ruta_geometria_compacta_json(ubigeo), json)
  leido <- jsonlite::fromJSON(json, simplifyVector = FALSE)
  expect_identical(length(leido$manz), length(geo$manz))
})

# Versión 2 de las vías (checklist zonas y monitoreo territorial, Z2): tres
# rangos, nombre con respaldo OSM `name`, id estable y longitud en metros.

.geo_test_via <- function(id, highway, rank, name, display = name, name_es = "", source = "inei2017",
                          coords = list(c(-76.99, -12.03), c(-76.98, -12.03))) {
  list(
    type = "Feature",
    properties = list(osm_id = id, name = name, highway = highway, class_group = "major", rank = rank,
                      display_name = display, name_es = name_es, source = source),
    geometry = list(type = "LineString", coordinates = coords)
  )
}

.geo_test_mock_distrito <- function(features) {
  manzana <- list(type = "Feature",
                  properties = list(ID_MANZANA = "M1", inei_viviendas = 10L, inei_zona = "001", nse_nivel = "MEDIO"),
                  geometry = list(type = "Polygon", coordinates = list(list(c(-76.99, -12.03), c(-76.989, -12.03), c(-76.989, -12.031), c(-76.99, -12.031), c(-76.99, -12.03)))))
  testthat::local_mocked_bindings(
    hojas_ruta_block_map_preview = function(ubigeo, limit = 0L) list(ok = TRUE, geojson = list(features = list(manzana)), territory = list(distrito = "PRUEBA")),
    hojas_ruta_street_map_preview = function(ubigeo, solo = NULL) list(geojson = list(features = features)),
    hojas_ruta_zone_map_preview = function(ubigeo) list(geojson = list(features = list())),
    .env = parent.frame()
  )
}

test_that("geometría v2: las vías INEI salen en tres rangos y calles y pasajes quedan fuera", {
  rm(list = ls(.hojas_ruta_geometria_cache), envir = .hojas_ruta_geometria_cache)
  .geo_test_mock_distrito(list(
    .geo_test_via("INEI2017-999999-000001", "trunk", 2L, "VIA EXPRESA", "OTROS VIA EXPRESA"),
    .geo_test_via("INEI2017-999999-000002", "secondary", 4L, "ARENALES", "AV. ARENALES"),
    .geo_test_via("INEI2017-999999-000003", "primary", 3L, "CENTRAL", "CARRETERA CENTRAL"),
    .geo_test_via("INEI2017-999999-000004", "residential", 6L, "CAJAMARCA", "JR. CAJAMARCA"),
    .geo_test_via("INEI2017-999999-000005", "residential", 7L, "LOS PINOS", "CAL. LOS PINOS"),
    .geo_test_via("INEI2017-999999-000006", "living_street", 8L, "BURGOS", "PSJ. BURGOS"),
    .geo_test_via("INEI2017-999999-000007", "trunk", 2L, "PARQUE UNION PANAMERICANA", "CAL. PARQUE UNION PANAMERICANA"),
    .geo_test_via("INEI2017-999999-000008", "secondary", 4L, "SN", "AV. SN")
  ))
  geo <- hojas_ruta_geometria_compacta("999999")
  expect_identical(geo$version, 2L)
  rangos <- vapply(geo$calles, function(c) c[[1]], integer(1))
  ids <- vapply(geo$calles, function(c) c[[4]], character(1))
  expect_identical(ids, sprintf("INEI2017-999999-%06d", c(1L, 2L, 3L, 4L, 8L)))
  expect_identical(rangos, c(3L, 2L, 2L, 1L, 2L))
  expect_identical(geo$calles[[1]][[2]], "VIA EXPRESA")
  expect_identical(geo$calles[[2]][[2]], "AV. ARENALES")
  expect_identical(geo$calles[[4]][[2]], "JR. CAJAMARCA")
  # Sin nombre: null, nunca el id
  expect_null(geo$calles[[5]][[2]])
  # 0.01 grados de longitud a -12.03 son ~1089 m
  largo <- geo$calles[[2]][[5]]
  expect_true(is.numeric(largo) && largo == round(largo) && largo > 1080 && largo < 1095)
})

test_that("geometría v2: con el respaldo OSM el nombre sale de name_es y si no de name", {
  rm(list = ls(.hojas_ruta_geometria_cache), envir = .hojas_ruta_geometria_cache)
  .geo_test_mock_distrito(list(
    .geo_test_via("100", "motorway", 1L, "Vía Expresa Paseo de la República", source = "osm"),
    .geo_test_via("101", "trunk_link", 1L, "", source = "osm"),
    .geo_test_via("200", "secondary", 3L, "Avenida Arequipa", name_es = "Avenida Arequipa", source = "both"),
    .geo_test_via("201", "primary", 2L, "Avenida Benavides", name_es = "", source = "osm"),
    .geo_test_via("300", "tertiary", 4L, "Malecón de la Marina", source = "osm"),
    .geo_test_via("400", "residential", 7L, "Calle Berlín", source = "osm"),
    .geo_test_via("401", "living_street", 7L, "Pasaje Burgos", source = "osm")
  ))
  geo <- hojas_ruta_geometria_compacta("999998")
  ids <- vapply(geo$calles, function(c) c[[4]], character(1))
  expect_identical(ids, c("100", "101", "200", "201", "300"))
  expect_identical(vapply(geo$calles, function(c) c[[1]], integer(1)), c(3L, 3L, 2L, 2L, 1L))
  expect_identical(geo$calles[[1]][[2]], "Vía Expresa Paseo de la República")
  expect_identical(geo$calles[[4]][[2]], "Avenida Benavides")
  expect_identical(geo$calles[[5]][[2]], "Malecón de la Marina")
  expect_null(geo$calles[[2]][[2]])
})

test_that("geometría v2: el id no se repite cuando un mismo eje llega partido por distrito", {
  rm(list = ls(.hojas_ruta_geometria_cache), envir = .hojas_ruta_geometria_cache)
  .geo_test_mock_distrito(list(
    .geo_test_via("500", "primary", 2L, "Avenida Javier Prado", source = "osm"),
    .geo_test_via("500", "primary", 2L, "Avenida Javier Prado", source = "osm",
                  coords = list(c(-76.98, -12.03), c(-76.97, -12.03)))
  ))
  geo <- hojas_ruta_geometria_compacta("999997")
  ids <- vapply(geo$calles, function(c) c[[4]], character(1))
  expect_length(ids, 2L)
  expect_false(anyDuplicated(ids) > 0L)
  expect_true(all(startsWith(ids, "500")))
  expect_identical(vapply(geo$calles, function(c) c[[2]], character(1)), rep("Avenida Javier Prado", 2L))
})

test_that("geometría v2: el JSON lleva version 2, nombre null y la caché en geometria_v2", {
  rm(list = ls(.hojas_ruta_geometria_cache), envir = .hojas_ruta_geometria_cache)
  cache <- withr::local_tempdir()
  withr::local_envvar(PROSECNUR_CARTOGRAFIA_CACHE = cache)
  .geo_test_mock_distrito(list(.geo_test_via("INEI2017-999996-000001", "secondary", 4L, "SN", "AV. SN")))
  testthat::local_mocked_bindings(.hojas_ruta_geometria_firma = function(ubigeo) paste0(ubigeo, "_1"))
  json <- hojas_ruta_geometria_compacta_json("999996")
  leido <- jsonlite::fromJSON(json, simplifyVector = FALSE)
  expect_identical(leido$version, 2L)
  via <- leido$calles[[1]]
  expect_length(via, 5L)
  expect_null(via[[2]])
  expect_identical(via[[4]], "INEI2017-999996-000001")
  expect_true(is.numeric(via[[5]]))
  expect_identical(basename(dirname(.hojas_ruta_geometria_archivo("999996"))), "geometria_v2")
})
