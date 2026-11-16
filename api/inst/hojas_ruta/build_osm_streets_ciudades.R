#!/usr/bin/env Rscript

# Capa vial de referencia para los distritos de las ciudades fuera de Lima y Callao
# (registro inst/hojas_ruta/territorios.json, perfil de manzanas "ciudades").
# Misma clasificación y mismas propiedades por vía que build_osm_streets_lima_callao.R
# (schema v3: name, highway, class_group, rank, display_name, length_m, ...), para
# que el motor y el lienzo las lean igual.
#
# Contorno de recorte por distrito, cruzado SIEMPRE por ubigeo:
#   1. Límite político de OpenStreetMap (boundary=administrative, admin_level=8) cuyo
#      tag `pe:ubigeo` es el ubigeo INEI del distrito, intersecado con la huella urbana
#      censada (contornos/<región>.json.gz, unión de manzanas INEI 2017) ampliada
#      HOJAS_RUTA_CALLES_MARGEN_M metros. Así el recorte no cruza al distrito vecino y
#      no empaqueta las vías rurales lejanas de distritos enormes (Yura, La Joya). Se le une la
#      huella ampliada HOJAS_RUTA_CALLES_CERCA_M metros (150): donde el límite OSM deja fuera
#      manzanas censadas (Belén, Sapallanga), sus calles siguen en el archivo del distrito.
#   2. Si OSM no trae el límite de ese ubigeo (o trae más de uno), la huella ampliada
#      sola. El manifiesto registra qué contorno usó cada distrito.
#
# Overture no se une aquí: el parquet en caché solo cubre Lima y Callao y cubrir las
# ciudades exige descargas nuevas. El manifiesto lo declara.
#
# Uso:
#   Rscript api/inst/hojas_ruta/build_osm_streets_ciudades.R
# Variables:
#   HOJAS_RUTA_OSM_PBF                 extracto Geofabrik (por defecto ~/.prosecnurapp/osm_cache/peru-latest.osm.pbf)
#   HOJAS_RUTA_OSM_STREETS_CIUDADES_OUT_DIR  carpeta de salida
#   HOJAS_RUTA_OSM_STREETS_CIUDADES_MANIFEST manifiesto
#   HOJAS_RUTA_CALLES_MARGEN_M         margen alrededor de la huella urbana (por defecto 1000)
#   HOJAS_RUTA_CALLES_CERCA_M          huella que siempre entra aunque quede fuera del límite OSM (por defecto 150)
#   HOJAS_RUTA_CALLES_UBIGEOS          lista separada por comas para construir solo esos distritos

options(stringsAsFactors = FALSE, warn = 1)
for (pkg in c("sf", "jsonlite")) {
  if (!requireNamespace(pkg, quietly = TRUE)) stop(sprintf("Package '%s' is required.", pkg), call. = FALSE)
}
`%||%` <- function(x, y) if (is.null(x) || length(x) == 0L) y else x

script_path <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1] %||% ".")
script_dir <- dirname(normalizePath(script_path, mustWork = FALSE))
repo_root <- normalizePath(file.path(script_dir, "..", "..", ".."), mustWork = FALSE)
overture_streets_module <- file.path(repo_root, "api", "R", "overture_streets.R")
if (file.exists(overture_streets_module)) source(overture_streets_module)

source_url <- "https://download.geofabrik.de/south-america/peru-latest.osm.pbf"
pbf_path <- Sys.getenv("HOJAS_RUTA_OSM_PBF", "")
if (!nzchar(pbf_path)) {
  pbf_path <- file.path(
    Sys.getenv("HOJAS_RUTA_OSM_CACHE", file.path(path.expand("~"), ".prosecnurapp", "osm_cache")),
    "peru-latest.osm.pbf"
  )
}
if (!file.exists(pbf_path)) {
  stop("No existe el extracto OSM en ", pbf_path, ". Descárgalo de ", source_url,
       " o corre build_osm_streets_lima_callao.R, que lo baja a la caché.", call. = FALSE)
}

out_dir <- Sys.getenv("HOJAS_RUTA_OSM_STREETS_CIUDADES_OUT_DIR",
                      file.path(script_dir, "cartografia", "calles_osm_ciudades"))
manifest_path <- Sys.getenv("HOJAS_RUTA_OSM_STREETS_CIUDADES_MANIFEST",
                            file.path(script_dir, "cartografia_calles_osm_ciudades.json"))
margen_m <- as.numeric(Sys.getenv("HOJAS_RUTA_CALLES_MARGEN_M", "1000"))
cerca_m <- as.numeric(Sys.getenv("HOJAS_RUTA_CALLES_CERCA_M", "150"))
dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)

sf::sf_use_s2(FALSE)
osmconf <- system.file("gdal", "osmconf.ini", package = "sf")
if (nzchar(osmconf) && !nzchar(Sys.getenv("OSM_CONFIG_FILE"))) Sys.setenv(OSM_CONFIG_FILE = osmconf)

utm_de <- function(lon, lat) (if (lat < 0) 32700L else 32600L) + as.integer(floor((lon + 180) / 6) + 1)

# ---- Distritos: del registro, nunca de prefijos de ubigeo --------------------------------
registro <- jsonlite::read_json(file.path(script_dir, "territorios.json"), simplifyVector = FALSE)
provincias_ciudad <- Filter(function(p) identical(p$capas$manzanas$perfil %||% "", "ciudades"), registro$provincias)
ubigeos <- sort(unique(unlist(lapply(provincias_ciudad, function(p) unlist(p$distritos)))))
solo <- trimws(strsplit(Sys.getenv("HOJAS_RUTA_CALLES_UBIGEOS", ""), ",")[[1]])
solo <- solo[nzchar(solo)]
if (length(solo)) {
  fuera <- setdiff(solo, ubigeos)
  if (length(fuera)) stop("Ubigeos pedidos que no son distritos de ciudad en el registro: ", paste(fuera, collapse = ", "), call. = FALSE)
  ubigeos <- intersect(ubigeos, solo)
}
message(length(ubigeos), " distritos de ciudad en el registro.")

# ---- Huella urbana por ubigeo (contornos/<región>.json.gz) --------------------------------
leer_huellas <- function() {
  archivos <- list.files(file.path(script_dir, "contornos"), pattern = "[.]json[.]gz$", full.names = TRUE)
  partes <- lapply(archivos, function(f) {
    con <- gzfile(f, "rt", encoding = "UTF-8")
    js <- jsonlite::parse_json(paste(readLines(con, warn = FALSE), collapse = "\n"), simplifyVector = FALSE)
    close(con)
    fc <- js$distritos
    if (is.null(fc) || !length(fc$features)) return(NULL)
    tmp <- tempfile(fileext = ".geojson")
    on.exit(unlink(tmp), add = TRUE)
    writeLines(jsonlite::toJSON(fc, auto_unbox = TRUE, digits = NA), tmp, useBytes = TRUE)
    x <- sf::st_read(tmp, quiet = TRUE)
    x[, c("ubigeo", "distrito", "provincia", "departamento", "fuente")]
  })
  out <- do.call(rbind, Filter(Negate(is.null), partes))
  out$ubigeo <- as.character(out$ubigeo)
  out
}
huellas <- leer_huellas()
sin_huella <- setdiff(ubigeos, huellas$ubigeo)
if (length(sin_huella)) {
  stop("Distritos del registro sin huella urbana en contornos/: ", paste(sin_huella, collapse = ", "),
       ". Corre build_contornos_ciudades.R y build_contornos_por_region.R.", call. = FALSE)
}
huellas <- huellas[huellas$ubigeo %in% ubigeos, ]

# ---- Límites distritales OSM con pe:ubigeo -------------------------------------------------
extract_hstore_tag <- function(blob, key) {
  if (!length(blob)) return(character(0))
  blob <- ifelse(is.na(blob), "", as.character(blob))
  patt <- sprintf('"%s"=>"((?:[^"\\\\]|\\\\.)*)"', key)
  out <- rep("", length(blob))
  # regexpr() conserva la longitud (-1 sin match); regmatches() la acortaría.
  m <- regexpr(patt, blob, perl = TRUE)
  hits <- which(m != -1L)
  if (!length(hits)) return(out)
  s <- substring(blob[hits], m[hits], m[hits] + attr(m, "match.length")[hits] - 1L)
  vals <- sub(patt, "\\1", s, perl = TRUE)
  vals <- gsub("\\\\\"", "\"", vals)
  out[hits] <- gsub("\\\\\\\\", "\\\\", vals)
  out
}

message("Leyendo límites distritales OSM de ", pbf_path)
admin <- sf::st_read(
  pbf_path,
  query = "SELECT osm_id, osm_way_id, name, other_tags FROM multipolygons WHERE boundary = 'administrative' AND admin_level = '8'",
  quiet = TRUE
)
admin$pe_ubigeo <- extract_hstore_tag(admin$other_tags, "pe:ubigeo")
admin <- admin[admin$pe_ubigeo %in% ubigeos, ]

# ---- Vías OSM: misma clasificación que el script de Lima -----------------------------------
major_highways <- c("motorway", "motorway_link", "trunk", "trunk_link",
                    "primary", "primary_link", "secondary", "secondary_link")
detail_highways <- c("tertiary", "tertiary_link", "unclassified", "residential", "living_street")
keep_highways <- c(major_highways, detail_highways)

message("Leyendo vías OSM de ", pbf_path)
roads <- sf::st_read(
  pbf_path,
  query = sprintf("SELECT * FROM lines WHERE highway IN (%s)", paste0("'", keep_highways, "'", collapse = ", ")),
  quiet = TRUE
)
if (!"other_tags" %in% names(roads)) roads$other_tags <- rep("", nrow(roads))
roads$other_tags <- as.character(roads$other_tags)
roads$other_tags[is.na(roads$other_tags)] <- ""
roads$name_es       <- extract_hstore_tag(roads$other_tags, "name:es")
roads$name_short    <- extract_hstore_tag(roads$other_tags, "short_name")
roads$alt_name      <- extract_hstore_tag(roads$other_tags, "alt_name")
roads$old_name      <- extract_hstore_tag(roads$other_tags, "old_name")
roads$official_name <- extract_hstore_tag(roads$other_tags, "official_name")
roads$ref_tag       <- extract_hstore_tag(roads$other_tags, "ref")
roads$lanes_tag     <- extract_hstore_tag(roads$other_tags, "lanes")
roads$oneway_tag    <- extract_hstore_tag(roads$other_tags, "oneway")
roads$surface_tag   <- extract_hstore_tag(roads$other_tags, "surface")
roads$maxspeed_tag  <- extract_hstore_tag(roads$other_tags, "maxspeed")
roads$lit_tag       <- extract_hstore_tag(roads$other_tags, "lit")

roads$highway <- as.character(roads$highway)
if (!"name" %in% names(roads)) roads$name <- rep("", nrow(roads))
roads$name <- trimws(as.character(roads$name))
roads$name[is.na(roads$name)] <- ""
for (alt in list(roads$name_es, roads$official_name, roads$alt_name, roads$old_name, roads$name_short, roads$ref_tag)) {
  needs <- !nzchar(roads$name) & nzchar(alt)
  roads$name[needs] <- trimws(alt[needs])
}
roads <- roads[roads$highway %in% keep_highways, , drop = FALSE]
roads <- roads[roads$highway %in% c(major_highways, "tertiary", "tertiary_link") | nzchar(roads$name), , drop = FALSE]

normalize_ascii <- function(x) tolower(trimws(iconv(x, from = "", to = "ASCII//TRANSLIT") %||% ""))
street_name_norm <- normalize_ascii(roads$name)
roads$avenue_like <- grepl("(^|\\b)(av[.]?|avenida|via expresa|circuito)(\\b|[[:space:]])", street_name_norm)
roads$avenue_like[is.na(roads$avenue_like)] <- FALSE
roads$class_group <- ifelse(
  roads$highway %in% major_highways, "major",
  ifelse(roads$avenue_like | roads$highway %in% c("tertiary", "tertiary_link"), "avenue", "detail")
)
roads$rank <- ifelse(grepl("^motorway|^trunk", roads$highway), 1L,
  ifelse(grepl("^primary", roads$highway), 2L,
    ifelse(grepl("^secondary", roads$highway), 3L,
      ifelse(grepl("^tertiary", roads$highway), 4L, ifelse(roads$avenue_like, 5L, 7L)))))
roads$display_name <- ifelse(nzchar(roads$name), roads$name, "")

.norm_oneway <- function(s) {
  if (exists("parse_osm_oneway")) return(parse_osm_oneway(s))
  ifelse(s %in% c("yes", "true", "1"), "yes",
    ifelse(s %in% c("no", "false", "0"), "no",
      ifelse(s %in% c("-1", "reverse", "reversible", "alternating"), "reversible", NA_character_)))
}
.norm_lanes <- function(s) {
  if (exists("parse_osm_lanes")) return(parse_osm_lanes(s))
  v <- suppressWarnings(as.integer(round(as.numeric(s))))
  v[is.na(v) | v < 0L | v > 50L] <- 0L
  v
}
.norm_maxspeed <- function(s) {
  if (exists("parse_osm_maxspeed_kmh")) return(parse_osm_maxspeed_kmh(s))
  as.integer(round(suppressWarnings(as.numeric(gsub("[^0-9.]", "", s)))))
}
.norm_lit <- function(s) {
  if (exists("parse_osm_lit")) return(parse_osm_lit(s))
  ifelse(s %in% c("yes", "true", "24/7"), TRUE, ifelse(s %in% c("no", "false"), FALSE, NA))
}
alt_collapse <- function(a, b, c, nombre) {
  vapply(seq_along(a), function(i) {
    parts <- unique(c(a[[i]], b[[i]], c[[i]]))
    parts <- setdiff(parts[nzchar(parts)], nombre[[i]])
    if (length(parts)) paste(parts, collapse = " / ") else ""
  }, character(1))
}
roads$name_official <- roads$official_name
roads$name_alt <- alt_collapse(roads$alt_name, roads$old_name, roads$name_short, roads$name)
roads$name_ref <- roads$ref_tag
roads$lanes <- .norm_lanes(roads$lanes_tag)
roads$oneway <- .norm_oneway(roads$oneway_tag)
roads$surface <- ifelse(nzchar(roads$surface_tag), roads$surface_tag, NA_character_)
roads$maxspeed_kmh <- .norm_maxspeed(roads$maxspeed_tag)
roads$lit <- .norm_lit(roads$lit_tag)
roads$source <- "osm"
roads$overture_id <- NA_character_
roads <- sf::st_zm(roads, drop = TRUE, what = "ZM")
message(nrow(roads), " vías OSM candidatas en el extracto.")

cols_salida <- c("osm_id", "name", "highway", "class_group", "rank", "avenue_like", "display_name",
                 "length_m", "name_es", "name_official", "name_alt", "name_ref", "lanes", "oneway",
                 "surface", "maxspeed_kmh", "lit", "source", "overture_id")

write_street_geojson <- function(sf_obj, path) {
  tmp <- tempfile(fileext = ".geojson")
  on.exit(unlink(tmp, force = TRUE), add = TRUE)
  sf::st_write(sf_obj, tmp, driver = "GeoJSON", delete_dsn = TRUE, quiet = TRUE)
  txt <- paste(readLines(tmp, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
  con <- gzfile(path, open = "wt", encoding = "UTF-8", compression = 9)
  on.exit(close(con), add = TRUE)
  writeLines(txt, con = con, useBytes = TRUE)
}

# ---- Empaquetado por distrito -------------------------------------------------------------
roads_bbox <- do.call(rbind, lapply(sf::st_geometry(roads), function(g) as.numeric(sf::st_bbox(g))))
distritos <- list()
all_lengths <- 0
total_named <- 0L
total_with_lanes <- 0L
total_with_surface <- 0L
total_features <- 0L

for (ub in ubigeos) {
  huella <- huellas[huellas$ubigeo == ub, ]
  bb0 <- sf::st_bbox(huella)
  crs <- utm_de(mean(bb0[c("xmin", "xmax")]), mean(bb0[c("ymin", "ymax")]))
  huella_m <- sf::st_buffer(sf::st_union(sf::st_transform(sf::st_make_valid(huella), crs)), margen_m)
  lim <- admin[admin$pe_ubigeo == ub, ]
  if (nrow(lim) == 1L) {
    lim_m <- sf::st_union(sf::st_transform(sf::st_make_valid(lim), crs))
    # Unión con la huella a CERCA_M: donde el límite OSM deja manzanas censadas fuera, sus calles
    # siguen en el archivo del distrito.
    huella_cerca <- sf::st_buffer(sf::st_union(sf::st_transform(sf::st_make_valid(huella), crs)), cerca_m)
    contorno <- sf::st_union(suppressWarnings(sf::st_intersection(lim_m, huella_m)), huella_cerca)
    fuente_contorno <- "osm_limite_por_huella"
    osm_relacion <- as.character(lim$osm_id %||% lim$osm_way_id)
    osm_nombre <- as.character(lim$name %||% NA_character_)
    huella_dentro <- as.numeric(sf::st_area(suppressWarnings(sf::st_intersection(
      sf::st_union(sf::st_transform(sf::st_make_valid(huella), crs)), lim_m)))) /
      as.numeric(sf::st_area(sf::st_union(sf::st_transform(sf::st_make_valid(huella), crs))))
  } else {
    contorno <- huella_m
    fuente_contorno <- if (nrow(lim) == 0L) "huella_sin_limite_osm" else "huella_limite_osm_ambiguo"
    osm_relacion <- NA_character_
    osm_nombre <- NA_character_
    huella_dentro <- NA_real_
    message("  ", ub, ": ", nrow(lim), " límites OSM con ese pe:ubigeo; se recorta con la huella ampliada.")
  }
  bb <- as.numeric(sf::st_bbox(sf::st_transform(contorno, 4326)))
  cand <- which(roads_bbox[, 3] >= bb[1] & roads_bbox[, 1] <= bb[3] & roads_bbox[, 4] >= bb[2] & roads_bbox[, 2] <= bb[4])
  sub <- roads[cand, , drop = FALSE]
  sub <- sf::st_transform(sub, crs)
  sub <- suppressWarnings(sf::st_make_valid(sub))
  sub <- suppressWarnings(sf::st_intersection(sub, contorno))
  sub <- sub[!sf::st_is_empty(sub), , drop = FALSE]
  if (nrow(sub)) {
    gtypes <- as.character(sf::st_geometry_type(sub))
    if (any(gtypes == "GEOMETRYCOLLECTION")) sub <- sf::st_collection_extract(sub, "LINESTRING")
    sub <- sub[as.character(sf::st_geometry_type(sub)) %in% c("LINESTRING", "MULTILINESTRING"), , drop = FALSE]
  }
  n <- nrow(sub)
  if (n > 0L) {
    sub$length_m <- as.numeric(sf::st_length(sf::st_geometry(sub)))
    all_lengths <- all_lengths + sum(sub$length_m, na.rm = TRUE)
    total_features <- total_features + n
    total_named <- total_named + sum(nzchar(sub$name), na.rm = TRUE)
    total_with_lanes <- total_with_lanes + sum(sub$lanes > 0L, na.rm = TRUE)
    total_with_surface <- total_with_surface + sum(!is.na(sub$surface) & nzchar(sub$surface), na.rm = TRUE)
    tolerance <- ifelse(sub$rank <= 3, 0.75, ifelse(sub$class_group == "avenue", 1.25, 3))
    geom <- sf::st_geometry(sub)
    sf::st_geometry(sub) <- sf::st_sfc(lapply(seq_along(geom), function(j) {
      sf::st_simplify(geom[[j]], dTolerance = tolerance[[j]], preserveTopology = TRUE)
    }), crs = sf::st_crs(sub))
    sub <- sf::st_transform(sub[, cols_salida], 4326)
    sub <- sub[order(sub$rank, sub$osm_id, -sub$length_m), ]
    write_street_geojson(sub, file.path(out_dir, sprintf("%s.geojson.gz", ub)))
  } else {
    # Sin vías no se escribe archivo: el motor avisa que el distrito no está empaquetado.
    unlink(file.path(out_dir, sprintf("%s.geojson.gz", ub)))
  }
  message(sprintf("  %s %s: %d vías (%s)", ub, huella$distrito[[1]], n, fuente_contorno))
  distritos[[ub]] <- list(
    ubigeo = ub,
    distrito = as.character(huella$distrito[[1]]),
    provincia = as.character(huella$provincia[[1]]),
    vias = as.integer(n),
    longitud_km = if (n > 0L) round(sum(sub$length_m) / 1000, 1) else 0,
    contorno = fuente_contorno,
    osm_limite_id = osm_relacion,
    # Solo para auditar el cruce por pe:ubigeo; el nombre no interviene en el recorte.
    osm_limite_nombre = osm_nombre,
    huella_dentro_del_limite_pct = if (is.na(huella_dentro)) NA_real_ else round(huella_dentro, 4)
  )
}

# Archivos que ya no corresponden a un distrito de ciudad del registro.
if (length(solo)) {
  message("Corrida parcial (HOJAS_RUTA_CALLES_UBIGEOS): no se reescribe el manifiesto.")
  quit(save = "no", status = 0L)
}
sobran <- setdiff(list.files(out_dir, pattern = "[.]geojson[.]gz$"), sprintf("%s.geojson.gz", ubigeos))
if (length(sobran)) {
  message("Se borran archivos fuera del registro: ", paste(sobran, collapse = ", "))
  unlink(file.path(out_dir, sobran))
}

files <- sort(list.files(out_dir, pattern = "[.]geojson[.]gz$", full.names = TRUE))
vias <- vapply(distritos, function(d) d$vias, integer(1))
manifest <- list(
  id = "osm-streets-ciudades",
  version = "osm-geofabrik-peru-streets-ciudades-v3",
  schema_version = 3L,
  coverage = "Ciudades fuera de Lima y Callao (registro territorios.json)",
  provider = "OpenStreetMap contributors / Geofabrik GmbH",
  source = "OpenStreetMap Peru extract distributed by Geofabrik",
  source_url = "https://download.geofabrik.de/south-america/peru.html",
  extract_url = source_url,
  overture_release = NA_character_,
  overture_note = "Sin Overture: el parquet en caché cubre solo Lima y Callao; unirlo en las ciudades exige descargas nuevas.",
  license = "Open Database License (ODbL) 1.0",
  license_url = "https://www.openstreetmap.org/copyright",
  attribution = "© OpenStreetMap contributors, ODbL",
  geometry = "linea_vial",
  spatial_reference_api = "EPSG:4326",
  native_id_field = "osm_id",
  class_field = "highway",
  name_field = "name",
  packaging_mode = "local_only",
  compression = "gzip_por_distrito",
  packaged_scope = "Vias principales, avenidas por nombre y detalle nombrado por distrito de ciudad",
  contorno = list(
    criterio = paste(
      "Limite distrital OSM (boundary=administrative, admin_level=8) cruzado por el tag pe:ubigeo,",
      "intersecado con la huella urbana censada (union de manzanas INEI CPV 2017) ampliada",
      margen_m, "m, unido a la huella ampliada", cerca_m, "m para que ninguna manzana censada quede sin sus calles",
      "cuando el limite OSM la deja fuera. Sin limite OSM unico para el ubigeo, la huella ampliada", margen_m, "m sola."
    ),
    margen_m = margen_m,
    cerca_m = cerca_m,
    distritos_con_limite_osm = as.integer(sum(vapply(distritos, function(d) identical(d$contorno, "osm_limite_por_huella"), logical(1)))),
    distritos_solo_huella = as.integer(sum(vapply(distritos, function(d) !identical(d$contorno, "osm_limite_por_huella"), logical(1))))
  ),
  included_highways = keep_highways,
  excluded_highways = c("service", "path", "footway", "cycleway", "track", "steps", "pedestrian"),
  packaged_districts = as.integer(length(files)),
  packaged_streets = as.integer(sum(vias)),
  packaged_length_km = round(all_lengths / 1000, 1),
  districts_without_streets = as.list(names(vias)[vias == 0L]),
  name_coverage_pct = if (total_features > 0L) round(total_named / total_features, 4) else 0,
  lanes_coverage_pct = if (total_features > 0L) round(total_with_lanes / total_features, 4) else 0,
  surface_coverage_pct = if (total_features > 0L) round(total_with_surface / total_features, 4) else 0,
  packaged_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
  pbf_last_modified = as.character(file.info(pbf_path)$mtime),
  pbf_size = as.numeric(file.info(pbf_path)$size),
  districts = unname(distritos),
  checksum = as.list(stats::setNames(unname(tools::md5sum(files)), basename(files))),
  note = paste(
    "Capa de referencia para orientacion en campo con jerarquia visual de avenidas.",
    "No reemplaza cartografia censal ni rutas de navegacion."
  )
)
writeLines(jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE, null = "null", na = "null", digits = NA),
           con = manifest_path, useBytes = TRUE)
message("Escritos ", length(files), " distritos, ", sum(vias), " vías. Sin vías: ",
        if (any(vias == 0L)) paste(names(vias)[vias == 0L], collapse = ", ") else "ninguno")
