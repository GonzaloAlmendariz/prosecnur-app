#!/usr/bin/env Rscript

# Contornos de todos los distritos del Peru, partidos por departamento, para
# abrir en Hojas de ruta un distrito que no esta en las ciudades del atlas
# (estudios rurales: se ubican y listan sus centros poblados). Los contornos de
# las ciudades (contornos/<region>.json.gz) siguen siendo la huella urbana; estos
# son el limite politico completo del distrito.
#
# Fuente: limites administrativos del Instituto Geografico Nacional (IGN) via
# OCHA (COD-AB Peru, nivel 3), licencia CC BY 3.0 IGO: la misma fuente y
# licencia de las provincias de limitesPeru.json, asi que los bordes coinciden.
# Se descarga aparte (per_admin_boundaries.shp.zip de data.humdata.org,
# dataset cod-ab-per) y se pasa la ruta de per_admin3.shp por variable de
# entorno; no se versiona la capa cruda.
#
# Simplificacion: Douglas-Peucker en EPSG:32718 conservando topologia, con
# HOJAS_RUTA_DISTRITOS_TOL_M metros (100 por defecto) y coordenadas a 4
# decimales (unos 10 m), como los contornos de las ciudades. Un distrito rural
# se mira a escala de kilometros: 100 m no se notan en pantalla.
#
# Uso:
#   HOJAS_RUTA_DISTRITOS_SHP=/ruta/per_admin3.shp Rscript api/inst/hojas_ruta/build_contornos_distritos_peru.R

options(stringsAsFactors = FALSE, warn = 1)
for (pkg in c("sf", "jsonlite")) {
  if (!requireNamespace(pkg, quietly = TRUE)) stop(sprintf("Package '%s' is required.", pkg), call. = FALSE)
}
`%||%` <- function(x, y) if (is.null(x) || length(x) == 0L) y else x

script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% ".")
script_dir <- dirname(normalizePath(script_path, mustWork = FALSE))
source_shp <- Sys.getenv("HOJAS_RUTA_DISTRITOS_SHP", "")
out_dir <- Sys.getenv("HOJAS_RUTA_DISTRITOS_OUT_DIR", file.path(script_dir, "contornos_distritos"))
manifest_path <- file.path(script_dir, "cartografia_contornos_distritos_peru.json")
tol_m <- as.numeric(Sys.getenv("HOJAS_RUTA_DISTRITOS_TOL_M", "100"))
FUENTE <- "Límites: IGN vía OCHA, CC BY 3.0 IGO"

if (!nzchar(source_shp) || !file.exists(source_shp)) {
  stop("Falta HOJAS_RUTA_DISTRITOS_SHP con la ruta de per_admin3.shp (OCHA COD-AB Peru).", call. = FALSE)
}

a <- sf::st_read(source_shp, quiet = TRUE, stringsAsFactors = FALSE)
a <- sf::st_make_valid(sf::st_transform(sf::st_zm(a, drop = TRUE), 4326))
a$ubigeo <- sub("^PE", "", a$adm3_pcode)
if (any(!grepl("^[0-9]{6}$", a$ubigeo))) stop("Hay pcodes que no son PE + ubigeo de 6 digitos.", call. = FALSE)
if (anyDuplicated(a$ubigeo)) stop("Ubigeo repetido en la capa de origen.", call. = FALSE)

g <- sf::st_transform(sf::st_geometry(a), 32718)
g <- sf::st_simplify(g, dTolerance = tol_m, preserveTopology = TRUE)
rotulos <- sf::st_coordinates(sf::st_transform(sf::st_point_on_surface(g), 4326))
g <- sf::st_transform(g, 4326)

unlink(out_dir, recursive = TRUE)
dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)
nombre <- function(x) toupper(trimws(as.character(x)))

feature_de <- function(i) {
  polys <- sf::st_cast(sf::st_sfc(g[[i]], crs = 4326), "POLYGON")
  coords <- lapply(polys, function(p) lapply(unclass(p), function(r) round(r[, 1:2], 4)))
  list(
    type = "Feature",
    properties = list(
      ubigeo = a$ubigeo[[i]],
      distrito = nombre(a$adm3_name[[i]]),
      provincia = nombre(a$adm2_name[[i]]),
      departamento = nombre(a$adm1_name[[i]]),
      fuente = FUENTE,
      label_lon = round(rotulos[i, 1], 5),
      label_lat = round(rotulos[i, 2], 5)
    ),
    geometry = if (length(coords) == 1L) list(type = "Polygon", coordinates = coords[[1]])
               else list(type = "MultiPolygon", coordinates = coords)
  )
}

deps <- sort(unique(substr(a$ubigeo, 1, 2)))
conteos <- list()
checksums <- list()
for (dep in deps) {
  idx <- which(substr(a$ubigeo, 1, 2) == dep)
  idx <- idx[order(a$ubigeo[idx])]
  fc <- list(type = "FeatureCollection", departamento = dep, fuente = FUENTE, features = lapply(idx, feature_de))
  out <- file.path(out_dir, sprintf("%s.json.gz", dep))
  con <- gzfile(out, open = "wb")
  writeLines(jsonlite::toJSON(fc, auto_unbox = TRUE, digits = NA), con, useBytes = TRUE)
  close(con)
  conteos[[dep]] <- length(idx)
  checksums[[basename(out)]] <- as.character(tools::md5sum(out)[[1]])
}

files <- list.files(out_dir, full.names = TRUE)
manifest <- list(
  id = "contornos-distritos-peru",
  version = "contornos-distritos-peru-v1",
  provider = "Instituto Geografico Nacional (IGN) via OCHA",
  source = "COD-AB Peru, nivel administrativo 3 (data.humdata.org, dataset cod-ab-per)",
  source_layer = "per_admin3",
  license = "CC BY 3.0 IGO",
  attribution = FUENTE,
  source_features = nrow(a),
  simplification = list(method = "Douglas-Peucker en EPSG:32718 conservando topologia", tolerance_m = tol_m, coordinate_digits = 4L),
  packaged_departments = length(conteos),
  packaged_districts = sum(unlist(conteos)),
  packaged_bytes = sum(file.info(files)$size),
  packaged_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
  counts_by_department = conteos,
  checksum = checksums
)
jsonlite::write_json(manifest, manifest_path, auto_unbox = TRUE, pretty = TRUE, digits = NA)
message(sprintf("%d distritos en %d departamentos, %.0f KB (tolerancia %s m).",
                manifest$packaged_districts, manifest$packaged_departments, manifest$packaged_bytes / 1024, tol_m))
