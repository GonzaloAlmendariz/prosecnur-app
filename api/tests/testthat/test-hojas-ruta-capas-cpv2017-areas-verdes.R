# Capas de la carpeta GIZ incorporadas el 2026-12-03: centros poblados del
# CPV 2017 (todo el pais) y areas verdes INEI 2017 de Lima y Callao.

.capa_manifiesto <- function(path_fn, dir_fn) {
  m <- jsonlite::read_json(path_fn(), simplifyVector = FALSE)
  list(m = m, dir = dir_fn())
}

.contrato_capa <- function(cap, source_layer, n_min_distritos) {
  m <- cap$m
  expect_equal(m$source_layer, source_layer)
  expect_equal(m$packaging_mode, "local_only")
  expect_match(m$source_origin, "no versionada")
  files <- list.files(cap$dir, pattern = "[.]geojson[.]gz$")
  expect_gte(length(files), n_min_distritos)
  expect_equal(length(files), m$packaged_districts)
  expect_setequal(names(m$checksum), files)
  expect_equal(sum(unlist(m$counts_by_district)), m$packaged_features)
  md5 <- tools::md5sum(file.path(cap$dir, files))
  expect_equal(unname(md5), unname(unlist(m$checksum[files])))
  expect_equal(sum(file.info(file.path(cap$dir, files))$size), m$packaged_bytes)
}

test_that("la capa de centros poblados declara su origen y cuadra con sus archivos", {
  cap <- .capa_manifiesto(hojas_ruta_centros_poblados_manifest_path, .hojas_ruta_centros_poblados_dir)
  .contrato_capa(cap, "CPV2017_CENTROS_POBLADOS", 1800L)
  expect_equal(cap$m$packaged_features, 94922L)
  expect_equal(cap$m$packaged_urbanos + cap$m$packaged_rurales, cap$m$packaged_features)
})

test_that("la capa de areas verdes declara origen y criterio de simplificacion", {
  cap <- .capa_manifiesto(hojas_ruta_areas_verdes_manifest_path, .hojas_ruta_areas_verdes_dir)
  .contrato_capa(cap, "Av_LimaMetropolitana", 50L)
  s <- cap$m$simplification
  expect_equal(s$tolerance_m, 1)
  expect_match(s$method, "Douglas-Peucker")
  expect_true(nzchar(s$reason))
  # Se descartan solo los vacios o invalidos, no los chicos.
  expect_gte(cap$m$packaged_features, cap$m$source_features - 20L)
  expect_setequal(names(cap$m$bbox_by_district), names(cap$m$counts_by_district))
})

test_that("los centros poblados se consultan por distrito con codigo, nombre y area", {
  r <- hojas_ruta_centros_poblados("140308")
  expect_true(r$ok)
  expect_equal(r$distrito, "OLMOS")
  expect_gt(r$count, 10L)
  expect_true(all(startsWith(r$centros$idccpp, "140308")))
  expect_true(all(r$centros$area %in% c("urbana", "rural")))
  expect_true(all(is.finite(r$centros$lon) & is.finite(r$centros$lat)))
  capital <- hojas_ruta_centro_poblado("1403080001")
  expect_equal(capital$nombre, "OLMOS")
  expect_equal(capital$area, "urbana")
  rur <- hojas_ruta_centros_poblados("140308", area = "rural")
  expect_true(all(rur$centros$area == "rural"))
  expect_lt(rur$count, r$count)
  # Ubigeo de 5 digitos se completa con ceros (Amazonas, Chachapoyas).
  expect_true(hojas_ruta_centros_poblados("10101")$ok)
})

test_that("un distrito fuera de la capa avisa y no inventa centros poblados", {
  r <- hojas_ruta_centros_poblados("999999")
  expect_false(r$ok)
  expect_equal(nrow(r$centros), 0L)
  expect_equal(r$alerts[[1]]$code, "W_CENTROS_POBLADOS_SIN_DISTRITO")
  expect_null(hojas_ruta_centro_poblado("9999990001"))
  expect_null(hojas_ruta_centro_poblado("abc"))
})

test_that("las areas verdes entran al contexto urbano del distrito y de sus vecinos", {
  p <- hojas_ruta_context_map_preview("150122")
  props <- lapply(p$geojson$features, `[[`, "properties")
  verdes <- Filter(function(x) identical(x$source_kind, "inei2017") && identical(x$feature_class, "green"), props)
  expect_gt(length(verdes), 100L)
  # Sin caja solo el distrito; con la caja ampliada entran parques vecinos.
  solo <- .hojas_ruta_areas_verdes_features("150122")
  caja <- .hojas_ruta_bbox_expand(.hojas_ruta_block_map_bbox_for_ubigeo("150122"), pad = 0.10)
  con_vecinos <- .hojas_ruta_areas_verdes_features("150122", caja)
  ub <- unique(vapply(con_vecinos, function(f) f$properties$ubigeo, ""))
  expect_true(all(vapply(solo, function(f) f$properties$ubigeo, "") == "150122"))
  expect_gt(length(ub), 1L)
})

test_that("los limites del mapa se distinguen en blanco y negro por patron, no por color", {
  e <- .hojas_ruta_mapa_limites_bn
  lty <- c(e$zona$lty, e$distrito_activo$lty, e$otra_zona$lty)
  expect_equal(length(unique(lty)), 3L)
  expect_equal(e$zona$lty, "solid")
  expect_gt(e$zona$lwd, e$distrito_activo$lwd)
  # El rojo de las otras zonas era lo unico que las separaba de la zona: ya no.
  fuentes <- c("hojas_ruta_hoja_zona_pdf.R", "hojas_ruta_mapa_marco.R")
  txt <- unlist(lapply(fuentes, function(f) readLines(testthat::test_path("..", "..", "R", f), warn = FALSE)))
  expect_false(any(grepl("#d7191c", txt, fixed = TRUE)))
})

test_that("la hoja de zona dibuja las areas verdes y las nombra en la leyenda", {
  skip_if_not_installed("pdftools")
  cfg <- list(n_objetivo = 24, territorios = "150122", sampling_method = "pps", seed = 7,
              entrevistas_por_manzana = 6, replacements_per_titular = 1, route_jump_mode = "auto",
              sample_size = list(response_rate = 0.6))
  sm <- hojas_ruta_sample_preview_integrado(cfg)
  blocks <- .hojas_ruta_rows_df(sm$blocks)
  z <- blocks[1, , drop = FALSE]
  zb <- blocks[blocks$zona == z$zona & blocks$ubigeo == z$ubigeo, , drop = FALSE]
  zr <- list(ubigeo = z$ubigeo, zona = z$zona, distrito = z$distrito, poblacion = 1000L, viviendas = 300L, manzanas_zona = 40L)
  dibujadas <- 0L
  local_mocked_bindings(.hojas_ruta_mapa_trama_puntos = function(p, ...) { dibujadas <<- dibujadas + 1L; invisible(TRUE) })
  out <- tempfile(fileext = ".pdf")
  expect_true(isTRUE(hojas_ruta_hoja_zona_pdf(zr, zb, sm$config, out)))
  expect_gt(dibujadas, 0L)
  expect_match(paste(pdftools::pdf_text(out), collapse = "\n"), "Parque, plaza o agua", fixed = TRUE)
})

test_that("los contornos distritales del pais cubren los distritos de los centros poblados", {
  m <- jsonlite::read_json(file.path(dirname(hojas_ruta_centros_poblados_manifest_path()), "cartografia_contornos_distritos_peru.json"))
  expect_equal(m$license, "CC BY 3.0 IGO")
  expect_equal(m$packaged_departments, 25L)
  dir <- .hojas_ruta_inst_path("hojas_ruta", "contornos_distritos")
  ub <- unlist(lapply(list.files(dir, full.names = TRUE), function(f) {
    j <- jsonlite::fromJSON(hojas_ruta_contornos_distritos_json(sub("[.]json[.]gz$", "", basename(f))), simplifyVector = FALSE)
    vapply(j$features, function(x) x$properties$ubigeo, "")
  }))
  expect_equal(length(ub), m$packaged_districts)
  cp <- names(jsonlite::read_json(hojas_ruta_centros_poblados_manifest_path())$counts_by_district)
  # Excepcion conocida (2026-12-03): Junin, Satipo. El CPV 2017 separa 120604 y 120606;
  # la capa del IGN los trae como un area unica 120699. Sus centros poblados se listan
  # igual; solo no tienen contorno propio.
  expect_setequal(setdiff(cp, ub), c("120604", "120606"))
  expect_equal(hojas_ruta_contornos_distritos_json("99"), "")
})

test_that("el indice nacional de distritos trae nombre, provincia y departamento de cada uno", {
  idx <- hojas_ruta_indice_distritos_peru()
  # 1,873 contornos del IGN más Mazamari y Pangoa, que van con el contorno común 120699.
  expect_length(idx, 1875L)
  olmos <- Filter(function(x) identical(x$ubigeo, "140308"), idx)[[1]]
  expect_equal(olmos$distrito, "OLMOS")
  expect_equal(olmos$departamento, "LAMBAYEQUE")
})

test_that("Satipo: Mazamari y Pangoa entran al indice con su ubigeo y el contorno comun 120699", {
  idx <- hojas_ruta_indice_distritos_peru()
  de <- function(u) Filter(function(x) identical(x$ubigeo, u), idx)
  for (u in c("120604", "120606")) {
    d <- de(u)
    expect_length(d, 1L)
    expect_identical(d[[1]]$contorno, "120699")
    expect_identical(d[[1]]$contorno_nombre, "MAZAMARI - PANGOA")
    expect_identical(d[[1]]$provincia, "SATIPO")
  }
  expect_identical(de("120604")[[1]]$distrito, "MAZAMARI")
  expect_identical(de("120606")[[1]]$distrito, "PANGOA")
  expect_identical(unlist(de("120699")[[1]]$contorno_comun), c("120604", "120606"))
  # Ningun otro distrito del indice queda sin contorno ni capa de centros poblados.
  cp <- names(jsonlite::read_json(hojas_ruta_centros_poblados_manifest_path())$counts_by_district)
  ub <- vapply(idx, function(x) x$ubigeo, "")
  expect_length(setdiff(cp, ub), 0L)
})

test_that("los centros del contorno comun 120699 son los de Mazamari y Pangoa juntos, con un aviso", {
  m <- hojas_ruta_centros_poblados("120604")
  p <- hojas_ruta_centros_poblados("120606")
  j <- hojas_ruta_centros_poblados("120699")
  expect_true(j$ok)
  expect_equal(j$count, m$count + p$count)
  expect_setequal(j$centros$idccpp, c(m$centros$idccpp, p$centros$idccpp))
  expect_identical(j$distrito, "MAZAMARI - PANGOA")
  expect_identical(j$alerts[[1]]$code, "I_CENTROS_POBLADOS_CONTORNO_COMUN")
  expect_equal(nrow(hojas_ruta_centros_poblados("120699", area = "urbana")$centros),
               sum(m$centros$area == "urbana") + sum(p$centros$area == "urbana"))
})
