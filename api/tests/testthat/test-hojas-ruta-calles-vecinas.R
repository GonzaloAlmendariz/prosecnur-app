# 10-F2: el mapa de un distrito lee solo las calles de los distritos que tocan su encuadre.

test_that("la caja medida de una vez es la misma que la medida por partes", {
  lento <- function(g) .hojas_ruta_bbox_from_rings(c(.hojas_ruta_geometry_rings(g), .hojas_ruta_geometry_line_parts(g)))
  linea <- list(type = "LineString", coordinates = list(list(-77.1, -12.2), list(-77.0, -12.1), list(-77.05, -12.3)))
  multi <- list(type = "MultiLineString", coordinates = list(linea$coordinates, list(list(-76.9, -12), list(-76.8, -12.4))))
  poligono <- list(type = "Polygon", coordinates = list(list(list(0, 0), list(1, 0), list(1, 2), list(0, 0))))
  con_altura <- list(type = "LineString", coordinates = list(list(-77.1, -12.2, 5), list(-77.0, -12.1, 6)))
  for (g in list(linea, multi, poligono, con_altura)) expect_equal(.hojas_ruta_geometry_bbox(g), lento(g))
  expect_null(.hojas_ruta_geometry_bbox(list(type = "LineString", coordinates = list())))
})

test_that("se descartan sin leerlos los archivos que quedan fuera; uno que cambió de tamaño se lee", {
  d <- withr::local_tempdir(); files <- file.path(d, c("a.geojson", "b.geojson", "c.geojson")); for (f in files) writeLines("{}", f)
  tabla <- data.frame(archivo = .hojas_ruta_calles_extension_clave(files), bytes = file.size(files) + c(0, 0, 1),
                      min_lon = c(0, 10, 10), max_lon = c(1, 11, 11), min_lat = 0, max_lat = 1)
  testthat::local_mocked_bindings(.hojas_ruta_calles_extension = function() tabla)
  caja <- c(min_lon = 0.5, max_lon = 2, min_lat = 0, max_lat = 1)
  expect_identical(.hojas_ruta_calles_archivos_en_caja(files, caja), files[c(1, 3)])
  testthat::local_mocked_bindings(.hojas_ruta_calles_extension = function() data.frame(archivo = character(0), bytes = numeric(0)))
  expect_identical(.hojas_ruta_calles_archivos_en_caja(files, caja), files)
})

test_that("la tabla empaquetada describe los archivos de calles del paquete", {
  tabla <- .hojas_ruta_calles_extension()
  dirs <- file.path(.hojas_ruta_inst_path("hojas_ruta", "cartografia"), c("calles_inei2017_lima_callao", "calles_osm_ciudades", "calles_osm_lima_callao"))
  files <- list.files(dirs, pattern = "[.]geojson([.]gz)?$", full.names = TRUE)
  skip_if_not(length(files) > 0L)
  i <- match(.hojas_ruta_calles_extension_clave(files), tabla$archivo)
  # Si se regenera la cartografía, la tabla se rehace con .hojas_ruta_calles_extension_calcular().
  con_calles <- !is.na(i)
  expect_gt(mean(con_calles), 0.95)
  expect_equal(tabla$bytes[i[con_calles]], file.size(files[con_calles]))
  muestra <- files[con_calles][which.min(file.size(files[con_calles]))]
  expect_equal(unlist(.hojas_ruta_calles_extension_calcular(muestra)[3:6]), unlist(tabla[match(.hojas_ruta_calles_extension_clave(muestra), tabla$archivo), 3:6]), tolerance = 1e-9)
})

test_that("los puntos de las titulares caen en el centro de su manzana y no exigen el mapa completo", {
  manzanas <- list(features = list(
    list(properties = list(ID_MANZANA = "999901001000010"), geometry = list(type = "Polygon", coordinates = list(list(list(-76.99, -12.03), list(-76.98, -12.03), list(-76.98, -12.02))))),
    list(properties = list(ID_MANZANA = "999901001000020"), geometry = list(type = "Polygon", coordinates = list()))))
  f <- withr::local_tempfile(); writeLines("", f)
  testthat::local_mocked_bindings(.hojas_ruta_cartografia_profile_for_ubigeo = function(ubigeo) list(id = "x"),
    .hojas_ruta_block_map_packaged_file = function(profile, ubigeo) f, .hojas_ruta_block_map_read_cached_json = function(path) manzanas)
  p <- hojas_ruta_geometria_puntos(c("999901001000010", "999901001000020", "999901009999999", "x"))
  expect_length(p, 1L)
  expect_identical(p[[1]]$id, "999901001000010")
  expect_gt(p[[1]]$x, 0); expect_lt(p[[1]]$y, 0)
  expect_identical(hojas_ruta_geometria_puntos(character(0)), list())
})
