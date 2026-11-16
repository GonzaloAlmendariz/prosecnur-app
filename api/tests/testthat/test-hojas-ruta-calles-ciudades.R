# Capa vial OSM de las ciudades fuera de Lima y Callao (api/R/hojas_ruta_calles_ciudades.R,
# api/inst/hojas_ruta/build_osm_streets_ciudades.R). Sin red: lee lo empaquetado en inst/.

.calles_ciudad_geo <- function(ubigeo) {
  cache <- withr::local_tempdir(.local_envir = parent.frame())
  withr::local_envvar(PROSECNUR_CARTOGRAFIA_CACHE = cache, .local_envir = parent.frame())
  rm(list = ls(.hojas_ruta_geometria_cache), envir = .hojas_ruta_geometria_cache)
  hojas_ruta_geometria_compacta(ubigeo)
}

test_that("calles ciudades: Miraflores de Arequipa (040110) resuelve el archivo de la carpeta de ciudades", {
  expect_identical(.hojas_ruta_calles_osm_ambito("040110"), "ciudades")
  archivo <- .hojas_ruta_street_map_packaged_file("040110", source = "osm")
  expect_true(file.exists(archivo))
  expect_identical(basename(dirname(archivo)), "calles_osm_ciudades")
  meta <- .hojas_ruta_cartografia_calles_meta_source("osm", "040110")
  expect_true(meta$ok)
  expect_identical(basename(meta$manifest_path), "cartografia_calles_osm_ciudades.json")
  expect_match(meta$license, "ODbL")
  expect_gt(meta$packaged_districts, 100L)
})

test_that("calles ciudades: Lima y Callao siguen saliendo de su carpeta y su manifiesto", {
  for (ub in c("150101", "070106")) {
    expect_identical(.hojas_ruta_calles_osm_ambito(ub), "lima_callao")
    archivo <- .hojas_ruta_street_map_packaged_file(ub, source = "osm")
    expect_true(file.exists(archivo))
    expect_identical(basename(dirname(archivo)), "calles_osm_lima_callao")
    expect_identical(basename(hojas_ruta_cartografia_calles_manifest_path("osm", ub)), "cartografia_calles_osm_lima_callao.json")
  }
  # Sin ubigeo, el resumen general sigue en Lima y Callao.
  expect_identical(basename(.hojas_ruta_street_cartography_dir("osm")), "calles_osm_lima_callao")
})

test_that("calles ciudades: un distrito sin capa avisa con la cobertura, sin decir solo Lima", {
  expect_identical(.hojas_ruta_calles_osm_ambito("999999"), "lima_callao")
  out <- .hojas_ruta_street_map_preview_source("999999", source = "osm")
  expect_false(out$ok)
  alerta <- Filter(function(a) identical(a$code, "W_STREET_MAP_NOT_PACKAGED_LOCAL"), out$alerts)
  expect_length(alerta, 1L)
  expect_match(alerta[[1]]$message, "ciudades del registro territorial", fixed = TRUE)
})

test_that("calles ciudades: el contexto vecino de 040110 solo abre distritos de su misma ciudad", {
  files <- .hojas_ruta_calles_archivos_contexto("osm", "040110")
  ubs <- sub("[.]geojson([.]gz)?$", "", basename(files))
  expect_gt(length(ubs), 1L)
  expect_true(all(vapply(ubs, .hojas_ruta_ciudad_de_ubigeo, "") == .hojas_ruta_ciudad_de_ubigeo("040110")))
  expect_true("040109" %in% ubs)
})

test_that("calles ciudades: el preview de 040110 trae vías con rango y la geometría las lleva a los tres rangos", {
  prev <- hojas_ruta_street_map_preview("040110")
  expect_true(prev$ok)
  feats <- prev$geojson$features
  expect_gt(length(feats), 100L)
  rangos <- vapply(feats, function(f) as.integer(f$properties$rank %||% NA_integer_), integer(1))
  expect_false(anyNA(rangos))
  expect_true(all(rangos %in% c(1L, 2L, 3L, 4L, 5L, 7L)))

  geo <- .calles_ciudad_geo("040110")
  expect_true(geo$ok)
  expect_gt(length(geo$calles), 50L)
  rg <- vapply(geo$calles, function(c) as.integer(c[[1]]), integer(1))
  expect_true(all(rg %in% 1:3))
  # Misma forma que Lima: las mismas posiciones (rango, nombre, ..., id, largo).
  lima <- .calles_ciudad_geo("070106")
  expect_identical(length(geo$calles[[1]]), length(lima$calles[[1]]))
})

test_that("geometría ciudades: las zonas derivadas de manzanas traen su código, igual que la zona de cada manzana", {
  geo <- .calles_ciudad_geo("040110")
  expect_gt(length(geo$zonas), 0L)
  cod_zonas <- vapply(geo$zonas, function(z) as.character(z[[1]]), "")
  expect_true(all(nzchar(cod_zonas)))
  cod_manz <- unique(vapply(geo$manz, function(m) as.character(m[[3]]), ""))
  expect_setequal(cod_zonas, cod_manz)
})

test_that("zonas ciudades: en 040109 cada zona derivada sale cerrada, con código y sin montarse con la vecina", {
  prev <- hojas_ruta_zone_map_preview("040109")
  feats <- prev$geojson$features
  expect_gt(length(feats), 10L)
  codigos <- vapply(feats, function(f) as.character(f$properties$zona %||% ""), "")
  expect_true(all(nzchar(codigos)))
  expect_false(anyDuplicated(codigos) > 0L)
  # Antes del cierre, cada zona era un multipolígono con un polígono por manzana (52 de mediana).
  partes <- vapply(feats, function(f) {
    g <- f$geometry
    if (identical(g$type, "Polygon")) 1L else length(g$coordinates)
  }, integer(1))
  expect_true(all(partes <= 6L))
  expect_lte(stats::median(partes), 2)

  sf::sf_use_s2(FALSE)
  tmp <- withr::local_tempfile(fileext = ".geojson")
  writeLines(jsonlite::toJSON(prev$geojson[c("type", "features")], auto_unbox = TRUE, digits = NA, null = "null"), tmp)
  z <- sf::st_transform(sf::st_read(tmp, quiet = TRUE), .hojas_ruta_zonas_utm(sf::st_bbox(sf::st_read(tmp, quiet = TRUE))))
  inter <- suppressWarnings(sf::st_intersection(z[, "zona"], z[, "zona"]))
  inter <- inter[inter$zona != inter$zona.1, ]
  solape <- if (nrow(inter)) sum(as.numeric(sf::st_area(inter))) / 2 else 0
  expect_lt(solape, 0.001 * sum(as.numeric(sf::st_area(z))))
})

test_that("zonas cierre: dos manzanas separadas por una calle de 20 m quedan en un solo polígono sin hueco", {
  sf::sf_use_s2(FALSE)
  # Dos cuadrados de 100 m separados 20 m, en metros UTM 18S cerca de Lima, llevados a lon/lat.
  cuad <- function(x0) {
    r <- rbind(c(x0, 0), c(x0 + 100, 0), c(x0 + 100, 100), c(x0, 100), c(x0, 0))
    sf::st_polygon(list(cbind(r[, 1] + 280000, r[, 2] + 8670000)))
  }
  m <- sf::st_sf(zona = c("00100", "00100", "00200"),
                 geometry = sf::st_sfc(cuad(0), cuad(120), cuad(400), crs = 32718))
  z <- .hojas_ruta_zonas_por_cierre(sf::st_transform(m, 4326))
  expect_identical(z$zona, c("00100", "00200"))
  expect_identical(z$n_geom_manzanas, c(2L, 1L))
  zu <- sf::st_transform(z, 32718)
  polis <- sf::st_cast(sf::st_geometry(zu)[1], "POLYGON")
  expect_length(polis, 1L)
  expect_length(unclass(polis[[1]]), 1L)
  # Crece solo lo que tapa la calle: 20 000 m2 de manzanas + ~2 000 m2 de calle.
  expect_lt(as.numeric(sf::st_area(zu[1, ])), 22500)
  expect_false(as.logical(sf::st_intersects(sf::st_geometry(zu)[1], sf::st_geometry(zu)[2], sparse = FALSE)[1, 1]))
})
