#!/usr/bin/env Rscript

# Empaqueta por distrito las areas verdes de la cartografia urbano censal INEI
# 2017 de Lima Metropolitana y Callao (Av_LimaMetropolitana.shp). Sirven para
# orientar en los mapas de la ficha por UMP y de la hoja de zona: el motor las
# suma al contexto urbano como poligonos `feature_class = "green"`.
#
# La carpeta de origen es de un cliente y su ruta se pasa por variable de
# entorno (HOJAS_RUTA_AREAS_VERDES_SHP); no se escribe aqui porque el repo es publico.
# La carpeta: se lee en su sitio y solo entra al
# repo la capa derivada (geometria simplificada y los codigos de ubicacion).
#
# Criterio de simplificacion (medido el 2026-12-03 sobre los 20,586 poligonos):
#   sin simplificar                      2,201 KB
#   Douglas-Peucker 1 m                  1,319 KB  <- elegido
#   Douglas-Peucker 2 m                  1,181 KB
#   2 m y sin poligonos < 100 m2         1,102 KB (pierde 2,394 areas, 12 %)
# - Douglas-Peucker en UTM 18S (EPSG:32718) con tolerancia de 1 m
#   (HOJAS_RUTA_AREAS_VERDES_TOL_M), conservando topologia. A la escala del
#   mapa de zona (1:2,000 a 1:6,000) 1 m es medio milimetro impreso o menos.
# - No se descarta ningun poligono por tamano (HOJAS_RUTA_AREAS_VERDES_MIN_M2
#   = 0): quitar los chicos ahorra 80 KB y borra jardineras que si orientan
#   dentro de una zona. Solo se pierden los que quedan vacios o invalidos.
# - Coordenadas redondeadas a 6 decimales (unos 0.1 m).

options(stringsAsFactors = FALSE, warn = 1)

for (pkg in c("sf", "jsonlite")) {
  if (!requireNamespace(pkg, quietly = TRUE)) {
    stop(sprintf("Package '%s' is required.", pkg), call. = FALSE)
  }
}

`%||%` <- function(x, y) if (is.null(x) || length(x) == 0L) y else x

script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% ".")
script_dir <- dirname(normalizePath(script_path, mustWork = FALSE))

source_shp <- Sys.getenv("HOJAS_RUTA_AREAS_VERDES_SHP", "")
out_dir <- Sys.getenv(
  "HOJAS_RUTA_AREAS_VERDES_OUT_DIR",
  file.path(script_dir, "cartografia", "areas_verdes_inei2017_lima_callao")
)
manifest_path <- Sys.getenv(
  "HOJAS_RUTA_AREAS_VERDES_MANIFEST",
  file.path(script_dir, "cartografia_areas_verdes_inei2017_lima_callao.json")
)
tol_m <- as.numeric(Sys.getenv("HOJAS_RUTA_AREAS_VERDES_TOL_M", "1"))
min_m2 <- as.numeric(Sys.getenv("HOJAS_RUTA_AREAS_VERDES_MIN_M2", "0"))
digits <- 6L

if (!nzchar(source_shp) || !file.exists(source_shp)) {
  stop(sprintf("No se encontro el shapefile INEI: %s", source_shp), call. = FALSE)
}

unlink(out_dir, recursive = TRUE)
dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)

clean_text <- function(x) {
  x <- trimws(as.character(x))
  x[is.na(x)] <- ""
  gsub("\\s+", " ", x)
}

ring_coords <- function(mat) {
  mat <- round(as.matrix(mat)[, 1:2, drop = FALSE], digits)
  mat <- mat[stats::complete.cases(mat), , drop = FALSE]
  # Quita vertices repetidos que deja el redondeo.
  if (nrow(mat) > 1L) {
    keep <- c(TRUE, rowSums(abs(mat[-1, , drop = FALSE] - mat[-nrow(mat), , drop = FALSE])) > 0)
    mat <- mat[keep, , drop = FALSE]
  }
  if (nrow(mat) < 4L) return(NULL)
  lapply(seq_len(nrow(mat)), function(i) as.numeric(mat[i, ]))
}

polygon_coords <- function(poly) {
  rings <- lapply(poly, ring_coords)
  if (is.null(rings[[1L]])) return(NULL)
  rings[!vapply(rings, is.null, logical(1))]
}

geometry_to_geojson <- function(geom) {
  polys <- if (inherits(geom, "POLYGON")) list(unclass(geom)) else unclass(geom)
  parts <- lapply(polys, polygon_coords)
  parts <- parts[!vapply(parts, is.null, logical(1))]
  if (!length(parts)) return(NULL)
  if (length(parts) == 1L) return(list(type = "Polygon", coordinates = parts[[1L]]))
  list(type = "MultiPolygon", coordinates = parts)
}

write_geojson_gz <- function(collection, path) {
  con <- gzfile(path, open = "wt", encoding = "UTF-8")
  on.exit(close(con), add = TRUE)
  json <- jsonlite::toJSON(collection, auto_unbox = TRUE, null = "null", digits = NA)
  writeLines(enc2utf8(json), con, useBytes = TRUE)
}

message("Leyendo areas verdes INEI: ", source_shp)
av <- suppressWarnings(sf::st_read(source_shp, quiet = TRUE, stringsAsFactors = FALSE))
source_rows <- nrow(av)
av <- sf::st_zm(av, drop = TRUE, what = "ZM")
if (is.na(sf::st_crs(av))) sf::st_crs(av) <- 4326
av$UBIGEO <- sprintf("%06s", clean_text(av$UBIGEO))

utm <- sf::st_make_valid(sf::st_transform(av, 32718))
area_m2 <- as.numeric(sf::st_area(utm))
keep <- is.finite(area_m2) & area_m2 >= min_m2 & nzchar(av$UBIGEO)
dropped_small <- sum(!keep)
utm <- utm[keep, ]
area_m2 <- area_m2[keep]
if (tol_m > 0) {
  utm <- sf::st_simplify(utm, preserveTopology = TRUE, dTolerance = tol_m)
}
utm <- utm[!sf::st_is_empty(utm), ]
wgs <- sf::st_transform(sf::st_collection_extract(utm, "POLYGON", warn = FALSE), 4326)
area_m2 <- as.numeric(sf::st_area(sf::st_transform(wgs, 32718)))

geoms <- sf::st_geometry(wgs)
ubigeos <- sort(unique(wgs$UBIGEO))
checksums <- list()
counts <- list()
bboxes <- list()

for (ubigeo in ubigeos) {
  idx <- which(wgs$UBIGEO == ubigeo)
  features <- list()
  for (i in idx) {
    g <- geometry_to_geojson(geoms[[i]])
    if (is.null(g)) next
    features[[length(features) + 1L]] <- list(
      type = "Feature",
      properties = list(
        osm_id = sprintf("INEI2017-AV-%s-%05d", ubigeo, length(features) + 1L),
        name = "",
        display_name = "",
        feature_class = "green",
        kind = "park",
        rank = 6L,
        area_m2 = round(area_m2[[i]], 1),
        source_kind = "inei2017",
        source = "INEI 2017",
        source_layer = "Av_LimaMetropolitana",
        ubigeo = ubigeo,
        codccpp = clean_text(wgs$CODCCPP[[i]])
      ),
      geometry = g
    )
  }
  if (!length(features)) next
  bb <- sf::st_bbox(geoms[idx])
  collection <- list(
    type = "FeatureCollection",
    name = sprintf("areas_verdes_inei2017_%s", ubigeo),
    crs = list(type = "name", properties = list(name = "urn:ogc:def:crs:OGC:1.3:CRS84")),
    properties = list(source = "INEI 2017", source_layer = "Av_LimaMetropolitana", ubigeo = ubigeo),
    features = features
  )
  out_path <- file.path(out_dir, sprintf("%s.geojson.gz", ubigeo))
  write_geojson_gz(collection, out_path)
  checksums[[basename(out_path)]] <- as.character(tools::md5sum(out_path)[[1]])
  counts[[ubigeo]] <- length(features)
  bboxes[[ubigeo]] <- round(as.numeric(bb[c("xmin", "ymin", "xmax", "ymax")]), 6)
}

files <- list.files(out_dir, full.names = TRUE)
manifest <- list(
  id = "inei2017-areas-verdes-lima-callao",
  version = "inei2017-areas-verdes-lima-callao-v1",
  schema_version = 1L,
  coverage = "Lima Metropolitana y Callao",
  provider = "Instituto Nacional de Estadistica e Informatica (INEI)",
  source = "Informacion Digital Urbano Censal Ciudad Lima Metropolitana 2017",
  source_layer = "Av_LimaMetropolitana",
  source_origin = "Carpeta de insumos de un estudio (leida en su sitio, no versionada)",
  source_features = as.integer(source_rows),
  year = 2017L,
  geometry = "poligono_area_verde",
  spatial_reference = "EPSG:4326 / WGS84",
  feature_class = "green",
  packaging_mode = "local_only",
  compression = "gzip_por_distrito",
  packaged_scope = "Areas verdes INEI 2017 por distrito para orientar en los mapas de ficha por UMP y hoja de zona",
  simplification = list(
    method = "Douglas-Peucker en EPSG:32718 conservando topologia (sf::st_simplify)",
    tolerance_m = tol_m,
    min_area_m2 = min_m2,
    coordinate_digits = digits,
    dropped_small = as.integer(dropped_small),
    measured_kb = list(sin_simplificar = 2201L, tol_1m = 1319L, tol_2m = 1181L, tol_2m_min_100m2 = 1102L),
    reason = "A escala de mapa de zona (1:2,000 a 1:6,000) 1 m es medio milimetro impreso o menos; descartar poligonos chicos ahorraba 80 KB y borraba el 12 % de las areas."
  ),
  packaged_districts = as.integer(length(counts)),
  packaged_features = as.integer(sum(unlist(counts))),
  packaged_bytes = as.integer(sum(file.info(files)$size)),
  packaged_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
  counts_by_district = counts,
  bbox_by_district = bboxes,
  checksum = checksums,
  attribution = "Fuente: INEI, Informacion Digital Urbano Censal 2017"
)
jsonlite::write_json(manifest, manifest_path, auto_unbox = TRUE, pretty = TRUE, null = "null", digits = NA)
message(sprintf(
  "Areas verdes: %s de %s poligonos en %s distritos, %s KB (tolerancia %s m, minimo %s m2).",
  manifest$packaged_features, source_rows, manifest$packaged_districts,
  round(manifest$packaged_bytes / 1024), tol_m, min_m2
))
