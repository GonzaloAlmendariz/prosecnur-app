#!/usr/bin/env Rscript

# Empaqueta por distrito los centros poblados del Censo 2017 (CPV2017,
# capa de puntos CPV2017_CENTROS_POBLADOS del INEI). Sirven para estudios
# rurales fuera de las ciudades con manzanas: Hojas de ruta y Material de
# campo ubican y listan los centros poblados de un distrito.
#
# La carpeta de origen es de un cliente y su ruta se pasa por variable de
# entorno (HOJAS_RUTA_CPV2017_CCPP_SHP); no se escribe aqui porque el repo es publico.
# La carpeta: se lee en su sitio y solo entra al
# repo la capa derivada (punto, codigo, nombre y area urbana o rural).
#
# AREA_17: 1 urbano, 2 rural. Se comprobo sobre la capa el 2026-12-03: los
# 3,747 puntos con 1 incluyen la capital de cada distrito (codigo 0001), y los
# 91,175 con 2 son caserios y anexos.

options(stringsAsFactors = FALSE, warn = 1)

for (pkg in c("sf", "jsonlite")) {
  if (!requireNamespace(pkg, quietly = TRUE)) {
    stop(sprintf("Package '%s' is required.", pkg), call. = FALSE)
  }
}

`%||%` <- function(x, y) if (is.null(x) || length(x) == 0L) y else x

script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% ".")
script_dir <- dirname(normalizePath(script_path, mustWork = FALSE))

source_shp <- Sys.getenv("HOJAS_RUTA_CPV2017_CCPP_SHP", "")
out_dir <- Sys.getenv(
  "HOJAS_RUTA_CPV2017_CCPP_OUT_DIR",
  file.path(script_dir, "cartografia", "centros_poblados_cpv2017")
)
manifest_path <- Sys.getenv(
  "HOJAS_RUTA_CPV2017_CCPP_MANIFEST",
  file.path(script_dir, "cartografia_centros_poblados_cpv2017.json")
)
digits <- 6L

if (!nzchar(source_shp) || !file.exists(source_shp)) {
  stop(sprintf("No se encontro el shapefile del CPV2017: %s", source_shp), call. = FALSE)
}

unlink(out_dir, recursive = TRUE)
dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)

clean_text <- function(x) {
  x <- trimws(as.character(x))
  x[is.na(x)] <- ""
  gsub("\\s+", " ", x)
}

write_geojson_gz <- function(collection, path) {
  con <- gzfile(path, open = "wt", encoding = "UTF-8")
  on.exit(close(con), add = TRUE)
  json <- jsonlite::toJSON(collection, auto_unbox = TRUE, null = "null", digits = NA)
  writeLines(enc2utf8(json), con, useBytes = TRUE)
}

message("Leyendo centros poblados CPV2017: ", source_shp)
cp <- sf::st_read(source_shp, quiet = TRUE, stringsAsFactors = FALSE)
cp <- sf::st_transform(sf::st_zm(cp, drop = TRUE, what = "ZM"), 4326)
xy <- round(sf::st_coordinates(cp)[, 1:2, drop = FALSE], digits)
d <- sf::st_drop_geometry(cp)
d$UBIGEO <- sprintf("%06s", clean_text(d$UBIGEO))
d$IDCCPP_17 <- clean_text(d$IDCCPP_17)
d$CODCCPP <- clean_text(d$CODCCPP)
area <- suppressWarnings(as.integer(d$AREA_17))
area_txt <- ifelse(area == 1L, "urbana", ifelse(area == 2L, "rural", ""))

ok <- nzchar(d$UBIGEO) & nzchar(d$IDCCPP_17) & stats::complete.cases(xy)
if (any(duplicated(d$IDCCPP_17[ok]))) stop("IDCCPP_17 repetido en la capa de origen.", call. = FALSE)
if (any(substr(d$IDCCPP_17[ok], 1, 6) != d$UBIGEO[ok])) {
  stop("Hay IDCCPP_17 que no empiezan con su UBIGEO.", call. = FALSE)
}

ubigeos <- sort(unique(d$UBIGEO[ok]))
checksums <- list()
counts <- list()

for (ubigeo in ubigeos) {
  idx <- which(ok & d$UBIGEO == ubigeo)
  idx <- idx[order(d$CODCCPP[idx])]
  features <- lapply(idx, function(i) list(
    type = "Feature",
    properties = list(
      idccpp = d$IDCCPP_17[[i]],
      codccpp = d$CODCCPP[[i]],
      nombre = clean_text(d$NOMCCPP_17[[i]]),
      area = area_txt[[i]],
      ubigeo = ubigeo
    ),
    geometry = list(type = "Point", coordinates = as.numeric(xy[i, ]))
  ))
  i0 <- idx[[1L]]
  collection <- list(
    type = "FeatureCollection",
    name = sprintf("centros_poblados_cpv2017_%s", ubigeo),
    crs = list(type = "name", properties = list(name = "urn:ogc:def:crs:OGC:1.3:CRS84")),
    properties = list(
      source = "INEI, CPV 2017",
      source_layer = "CPV2017_CENTROS_POBLADOS",
      ubigeo = ubigeo,
      departamento = clean_text(d$DEPARTAMEN[[i0]]),
      provincia = clean_text(d$PROVINCIA[[i0]]),
      distrito = clean_text(d$DISTRITO[[i0]])
    ),
    features = features
  )
  out_path <- file.path(out_dir, sprintf("%s.geojson.gz", ubigeo))
  write_geojson_gz(collection, out_path)
  checksums[[basename(out_path)]] <- as.character(tools::md5sum(out_path)[[1]])
  counts[[ubigeo]] <- length(features)
}

files <- list.files(out_dir, full.names = TRUE)
manifest <- list(
  id = "cpv2017-centros-poblados",
  version = "cpv2017-centros-poblados-v1",
  schema_version = 1L,
  coverage = "Peru, 25 departamentos",
  provider = "Instituto Nacional de Estadistica e Informatica (INEI)",
  source = "Base espacial del Censo Nacional de Poblacion y Vivienda 2017 (CPV2017)",
  source_layer = "CPV2017_CENTROS_POBLADOS",
  source_origin = "Carpeta de insumos de un estudio (leida en su sitio, no versionada)",
  source_features = as.integer(nrow(cp)),
  year = 2017L,
  geometry = "punto_centro_poblado",
  spatial_reference = "EPSG:4326 / WGS84",
  native_id_field = "IDCCPP_17",
  fields = list(
    idccpp = "IDCCPP_17: ubigeo (6) + codigo del centro poblado (4)",
    codccpp = "CODCCPP",
    nombre = "NOMCCPP_17",
    area = "AREA_17: 1 urbana, 2 rural",
    ubigeo = "UBIGEO del distrito"
  ),
  packaging_mode = "local_only",
  compression = "gzip_por_distrito",
  coordinate_digits = digits,
  packaged_scope = "Centros poblados CPV2017 por distrito para ubicar y listar localidades en estudios rurales",
  packaged_districts = as.integer(length(counts)),
  packaged_features = as.integer(sum(unlist(counts))),
  packaged_urbanos = as.integer(sum(area[ok] == 1L, na.rm = TRUE)),
  packaged_rurales = as.integer(sum(area[ok] == 2L, na.rm = TRUE)),
  packaged_bytes = as.integer(sum(file.info(files)$size)),
  packaged_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
  counts_by_district = counts,
  checksum = checksums,
  attribution = "Fuente: INEI, Censos Nacionales 2017"
)
jsonlite::write_json(manifest, manifest_path, auto_unbox = TRUE, pretty = TRUE, null = "null", digits = NA)
message(sprintf(
  "Centros poblados: %s puntos en %s distritos, %s KB.",
  manifest$packaged_features, manifest$packaged_districts, round(manifest$packaged_bytes / 1024)
))
