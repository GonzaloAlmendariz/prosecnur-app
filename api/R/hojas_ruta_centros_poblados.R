# Centros poblados del Censo 2017 por distrito.
#
# Capa empaquetada por `inst/hojas_ruta/build_cpv2017_centros_poblados.R`
# (inst/hojas_ruta/cartografia/centros_poblados_cpv2017/<ubigeo>.geojson.gz).
# Sirve a los estudios rurales que quedan fuera de las ciudades con marco de
# manzanas: Hojas de ruta y Material de campo ubican y listan las localidades
# de un distrito con su codigo del censo.

hojas_ruta_centros_poblados_manifest_path <- function() {
  .hojas_ruta_inst_path("hojas_ruta", "cartografia_centros_poblados_cpv2017.json")
}

.hojas_ruta_centros_poblados_dir <- function() {
  .hojas_ruta_inst_path("hojas_ruta", "cartografia", "centros_poblados_cpv2017")
}

.hojas_ruta_centros_poblados_vacio <- function() {
  data.frame(
    idccpp = character(0), codccpp = character(0), nombre = character(0),
    area = character(0), lon = numeric(0), lat = numeric(0),
    poblacion = integer(0), viviendas = integer(0), altitud = integer(0),
    region_natural = character(0)
  )
}

# Poblacion y viviendas de cada centro poblado: Directorio Nacional de Centros
# Poblados del CPV 2017 (INEI, Lib1541), extraido por
# `inst/hojas_ruta/build_cpv2017_directorio_poblacion.py`. Se lee una vez por
# proceso; si el archivo falta, los centros salen con NA en esas columnas.
hojas_ruta_centros_poblados_directorio_path <- function() {
  .hojas_ruta_inst_path("hojas_ruta", "fuentes", "cpv2017_directorio_centros_poblados.csv.gz")
}

.hojas_ruta_ccpp_cache <- new.env(parent = emptyenv())

.hojas_ruta_centros_poblados_directorio <- function() {
  if (!is.null(.hojas_ruta_ccpp_cache$dir)) return(.hojas_ruta_ccpp_cache$dir)
  path <- hojas_ruta_centros_poblados_directorio_path()
  d <- if (nzchar(path) && file.exists(path)) {
    x <- utils::read.csv(
      gzfile(path, encoding = "UTF-8"), colClasses = "character", encoding = "UTF-8"
    )
    data.frame(
      idccpp = x$idccpp,
      poblacion = as.integer(x$poblacion_total),
      viviendas = as.integer(x$viviendas_particulares),
      altitud = as.integer(x$altitud_msnm),
      region_natural = x$region_natural
    )
  } else {
    data.frame(idccpp = character(0), poblacion = integer(0), viviendas = integer(0),
               altitud = integer(0), region_natural = character(0))
  }
  .hojas_ruta_ccpp_cache$dir <- d
  d
}

.hojas_ruta_centros_con_directorio <- function(centros) {
  d <- .hojas_ruta_centros_poblados_directorio()
  i <- match(centros$idccpp, d$idccpp)
  centros$poblacion <- d$poblacion[i]
  centros$viviendas <- d$viviendas[i]
  centros$altitud <- d$altitud[i]
  centros$region_natural <- d$region_natural[i]
  centros
}

#' Centros poblados de un distrito (CPV 2017)
#'
#' @param ubigeo ubigeo del distrito (6 digitos; se completa con ceros).
#' @param area filtro opcional: "urbana", "rural" o NULL para todos.
#' @return list(ok, ubigeo, departamento, provincia, distrito, count,
#'   centros = data.frame(idccpp, codccpp, nombre, area, lon, lat, poblacion,
#'   viviendas, altitud, region_natural), source,
#'   alerts). `ok = FALSE` con `centros` vacio si el distrito no esta en la capa.
#' @keywords internal
hojas_ruta_centros_poblados <- function(ubigeo, area = NULL) {
  ubigeo <- .pulso_ceros_izq(6L, trimws(as.character(ubigeo %||% "")))
  area <- if (is.null(area) || !nzchar(area %||% "")) NULL else match.arg(area, c("urbana", "rural"))
  source <- list(
    id = "cpv2017-centros-poblados",
    source = "INEI, Censos Nacionales 2017",
    source_layer = "CPV2017_CENTROS_POBLADOS",
    source_population = "Directorio Nacional de Centros Poblados (INEI, 2018)"
  )
  # Contorno comun del IGN (120699 "MAZAMARI - PANGOA"): sus centros son los de los distritos que junta.
  juntos <- .HOJAS_RUTA_CONTORNO_COMUN[[ubigeo]]
  if (length(juntos)) return(.hojas_ruta_centros_poblados_comun(ubigeo, juntos, area))
  path <- file.path(.hojas_ruta_centros_poblados_dir(), sprintf("%s.geojson.gz", ubigeo))
  if (!grepl("^[0-9]{6}$", ubigeo) || !file.exists(path)) {
    return(list(
      ok = FALSE, ubigeo = ubigeo, departamento = "", provincia = "", distrito = "",
      count = 0L, centros = .hojas_ruta_centros_poblados_vacio(), source = source,
      alerts = list(list(
        level = "warn",
        code = "W_CENTROS_POBLADOS_SIN_DISTRITO",
        message = "El distrito no figura en la capa de centros poblados del Censo 2017."
      ))
    ))
  }
  j <- .hojas_ruta_read_json_any(path)
  feats <- j$features %||% list()
  centros <- if (length(feats)) {
    .hojas_ruta_centros_con_directorio(data.frame(
      idccpp = vapply(feats, function(f) as.character(f$properties$idccpp %||% ""), character(1)),
      codccpp = vapply(feats, function(f) as.character(f$properties$codccpp %||% ""), character(1)),
      nombre = vapply(feats, function(f) as.character(f$properties$nombre %||% ""), character(1)),
      area = vapply(feats, function(f) as.character(f$properties$area %||% ""), character(1)),
      lon = vapply(feats, function(f) as.numeric(f$geometry$coordinates[[1]]), numeric(1)),
      lat = vapply(feats, function(f) as.numeric(f$geometry$coordinates[[2]]), numeric(1))
    ))
  } else {
    .hojas_ruta_centros_poblados_vacio()
  }
  if (!is.null(area)) centros <- centros[centros$area == area, , drop = FALSE]
  rownames(centros) <- NULL
  props <- j$properties %||% list()
  list(
    ok = TRUE,
    ubigeo = ubigeo,
    departamento = as.character(props$departamento %||% ""),
    provincia = as.character(props$provincia %||% ""),
    distrito = as.character(props$distrito %||% ""),
    count = nrow(centros),
    centros = centros,
    source = source,
    alerts = list()
  )
}

#' Centro poblado por su codigo del censo (IDCCPP_17, 10 digitos)
#'
#' @return la fila de `hojas_ruta_centros_poblados()$centros` o NULL si no existe.
#' @keywords internal
hojas_ruta_centro_poblado <- function(idccpp) {
  idccpp <- trimws(as.character(idccpp %||% ""))
  if (!grepl("^[0-9]{10}$", idccpp)) return(NULL)
  r <- hojas_ruta_centros_poblados(substr(idccpp, 1L, 6L))
  fila <- r$centros[r$centros$idccpp == idccpp, , drop = FALSE]
  if (!nrow(fila)) return(NULL)
  as.list(fila[1L, , drop = FALSE])
}

# Los centros de un contorno comun del IGN: la union de los distritos del censo que junta, con un aviso que lo dice.
.hojas_ruta_centros_poblados_comun <- function(ubigeo, juntos, area) {
  partes <- lapply(juntos, hojas_ruta_centros_poblados, area = area)
  partes <- Filter(function(p) isTRUE(p$ok), partes)
  centros <- if (length(partes)) do.call(rbind, lapply(partes, `[[`, "centros")) else .hojas_ruta_centros_poblados_vacio()
  rownames(centros) <- NULL
  nombres <- vapply(partes, `[[`, "", "distrito")
  list(
    ok = length(partes) > 0L, ubigeo = ubigeo,
    departamento = if (length(partes)) partes[[1]]$departamento else "",
    provincia = if (length(partes)) partes[[1]]$provincia else "",
    distrito = paste(nombres, collapse = " - "),
    count = nrow(centros), centros = centros,
    source = list(id = "cpv2017-centros-poblados", source = "INEI, Censos Nacionales 2017", source_layer = "CPV2017_CENTROS_POBLADOS"),
    alerts = list(list(
      level = "info", code = "I_CENTROS_POBLADOS_CONTORNO_COMUN",
      message = sprintf("El IGN publica %s con un solo contorno; la lista junta los centros poblados de los %d distritos del censo.",
                        paste(nombres, collapse = " y "), length(nombres))
    ))
  )
}
