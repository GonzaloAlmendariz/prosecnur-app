# Calles de los distritos vecinos que entran en el encuadre de un distrito.
#
# Para el mapa de un distrito se leía el archivo de calles de toda la ciudad (49 en Lima y Callao) y se medía cada calle:
# 20 de los 24 segundos que tardaba un distrito. La extensión de cada archivo viene empaquetada en
# `cartografia/calles_extension.csv` y solo se leen los que tocan el encuadre. Un archivo que no está en la tabla, o que
# cambió de tamaño, se lee como antes.

.hojas_ruta_calles_extension_cache <- new.env(parent = emptyenv())

.hojas_ruta_calles_extension <- function() {
  if (is.null(.hojas_ruta_calles_extension_cache$tabla)) {
    path <- .hojas_ruta_inst_path("hojas_ruta", "cartografia", "calles_extension.csv")
    .hojas_ruta_calles_extension_cache$tabla <- if (file.exists(path)) {
      utils::read.csv(path, stringsAsFactors = FALSE)
    } else {
      data.frame(archivo = character(0), bytes = numeric(0))
    }
  }
  .hojas_ruta_calles_extension_cache$tabla
}

#' Tabla de extensiones de los archivos de calles dados; con ella se regenera `calles_extension.csv`
#' @noRd
.hojas_ruta_calles_extension_calcular <- function(files) {
  filas <- lapply(files, function(path) {
    feats <- .hojas_ruta_read_json_any(path)$features %||% list()
    cajas <- Filter(Negate(is.null), lapply(feats, function(f) .hojas_ruta_geometry_bbox(f$geometry)))
    if (!length(cajas)) return(NULL)
    m <- do.call(rbind, cajas)
    data.frame(archivo = .hojas_ruta_calles_extension_clave(path), bytes = file.size(path),
               min_lon = min(m[, "min_lon"]), max_lon = max(m[, "max_lon"]), min_lat = min(m[, "min_lat"]), max_lat = max(m[, "max_lat"]))
  })
  do.call(rbind, filas)
}

.hojas_ruta_calles_extension_clave <- function(files) paste(basename(dirname(files)), basename(files), sep = "/")

# Los archivos que pueden tener calles dentro de la caja.
.hojas_ruta_calles_archivos_en_caja <- function(files, bbox) {
  tabla <- .hojas_ruta_calles_extension()
  if (!nrow(tabla)) return(files)
  i <- match(.hojas_ruta_calles_extension_clave(files), tabla$archivo)
  conocido <- !is.na(i) & tabla$bytes[i] == file.size(files)
  conocido[is.na(conocido)] <- FALSE
  fuera <- tabla$max_lon[i] < bbox[["min_lon"]] | tabla$min_lon[i] > bbox[["max_lon"]] |
    tabla$max_lat[i] < bbox[["min_lat"]] | tabla$min_lat[i] > bbox[["max_lat"]]
  files[!(conocido & fuera)]
}

# Caja de una geometría GeoJSON. Las coordenadas de dos valores, que son las de todo el paquete, se miden de una vez.
.hojas_ruta_geometry_bbox <- function(geometry) {
  tipo <- geometry$type %||% ""
  coords <- geometry$coordinates
  lineas <- if (identical(tipo, "LineString")) list(coords) else if (identical(tipo, "MultiLineString")) coords else list()
  if (length(lineas) && is.list(lineas[[1]]) && all(lengths(lineas) >= 2L)) {
    v <- suppressWarnings(as.numeric(unlist(lineas, use.names = FALSE)))
    if (length(v) == 2L * sum(lengths(lineas)) && !anyNA(v)) {
      x <- v[c(TRUE, FALSE)]
      y <- v[c(FALSE, TRUE)]
      return(c(min_lon = min(x), max_lon = max(x), min_lat = min(y), max_lat = max(y)))
    }
  }
  rings <- .hojas_ruta_geometry_rings(geometry)
  lines <- .hojas_ruta_geometry_line_parts(geometry)
  points <- .hojas_ruta_geometry_points(geometry)
  .hojas_ruta_bbox_from_rings(c(rings, lines, if (nrow(points)) list(points) else list()))
}

# Las calles que cumplen `solo`; el lienzo descarta calles y pasajes, que son la mayoría, antes de medirlos.
.hojas_ruta_calles_solo <- function(features, solo = NULL) {
  if (is.null(solo) || !length(features)) return(features)
  features[vapply(features, solo, logical(1))]
}

.hojas_ruta_street_neighbor_features <- function(ubigeo, bbox, source = "osm", solo = NULL) {
  source <- match.arg(as.character(source %||% "osm"), c("inei", "osm"))
  if (is.null(bbox)) return(list(features = list(), ubigeos = character(0)))
  files <- .hojas_ruta_calles_archivos_contexto(source, ubigeo) # en ciudades, solo la misma ciudad
  active_name <- sprintf("%s.geojson", ubigeo)
  files <- files[!basename(files) %in% c(active_name, paste0(active_name, ".gz"))]
  if (!length(files)) return(list(features = list(), ubigeos = character(0)))
  out <- list()
  used <- character(0)
  for (path in .hojas_ruta_calles_archivos_en_caja(files, bbox)) {
    local <- tryCatch(.hojas_ruta_read_json_any(path), error = function(e) NULL)
    features <- .hojas_ruta_calles_solo(local$features %||% list(), solo)
    if (!length(features)) next
    keep <- vapply(features, .hojas_ruta_street_feature_intersects, logical(1), bbox = bbox)
    if (!any(keep)) next
    out <- c(out, features[keep])
    used <- c(used, sub("[.]geojson([.]gz)?$", "", basename(path)))
  }
  list(features = out, ubigeos = unique(used))
}
