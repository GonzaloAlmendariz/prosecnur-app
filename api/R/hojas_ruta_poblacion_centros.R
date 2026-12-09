# Población y viviendas de cada centro poblado (CPV 2017, ADR 0158).
#
# Tabla del "Directorio Nacional de Centros Poblados" del INEI (publicación
# 1541), armada por `inst/hojas_ruta/build_cpv2017_directorio_poblacion.py` en
# `inst/hojas_ruta/fuentes/cpv2017_directorio_centros_poblados.csv.gz`. Cruza
# con la capa de centros poblados por el código IDCCPP de 10 dígitos: casan los
# 94,922 centros de la capa y la población suma 29,381,884, el total del censo.

.hojas_ruta_directorio_cache <- new.env(parent = emptyenv())

.HOJAS_RUTA_DIRECTORIO_COLUMNAS <- c(
  poblacion = "poblacion_total", viviendas = "viviendas_particulares",
  region_natural = "region_natural", altitud = "altitud_msnm"
)

#' Directorio de centros poblados del CPV 2017 (una fila por centro, en caché).
#' @keywords internal
hojas_ruta_directorio_cpv2017 <- function() {
  if (!is.null(.hojas_ruta_directorio_cache$tabla)) return(.hojas_ruta_directorio_cache$tabla)
  path <- .hojas_ruta_inst_path("hojas_ruta", "fuentes", "cpv2017_directorio_centros_poblados.csv.gz")
  if (!file.exists(path)) return(NULL)
  con <- gzfile(path, encoding = "UTF-8")  # read.csv la cierra
  tabla <- utils::read.csv(
    con, colClasses = c(idccpp = "character", ubigeo = "character", codccpp = "character",
                        centro_poblado = "character", region_natural = "character"),
    stringsAsFactors = FALSE, encoding = "UTF-8"
  )
  .hojas_ruta_directorio_cache$tabla <- tabla
  tabla
}

#' Agrega población, viviendas, región natural y altitud a los centros de la capa,
#' por IDCCPP. Un centro sin fila en el directorio queda con NA, nunca con 0.
#' @keywords internal
.hojas_ruta_centros_con_poblacion <- function(centros) {
  dir <- hojas_ruta_directorio_cpv2017()
  i <- if (is.null(dir) || !nrow(centros)) rep(NA_integer_, nrow(centros)) else match(centros$idccpp, dir$idccpp)
  for (campo in names(.HOJAS_RUTA_DIRECTORIO_COLUMNAS)) {
    origen <- .HOJAS_RUTA_DIRECTORIO_COLUMNAS[[campo]]
    centros[[campo]] <- if (is.null(dir)) rep(if (campo == "region_natural") NA_character_ else NA_real_, nrow(centros)) else dir[[origen]][i]
  }
  centros$poblacion <- as.numeric(centros$poblacion)
  centros$viviendas <- as.numeric(centros$viviendas)
  centros$altitud <- as.numeric(centros$altitud)
  centros
}

#' Marco rural de la muestra por centros poblados (ADR 0158 §1)
#'
#' @param ubigeos distritos del ámbito.
#' @param area "rural" para los distritos con ciudad del atlas; NULL para todos
#'   los centros (distritos sin ciudad). Puede ser un vector alineado con `ubigeos`.
#' @return data.frame con codigo, nombre, ubigeo, poblacion, viviendas, lat, lon,
#'   listo para `hojas_ruta_muestra_rural()`.
#' @keywords internal
hojas_ruta_marco_rural <- function(ubigeos, area = NULL) {
  ubigeos <- as.character(ubigeos)
  areas <- if (is.null(area)) rep(list(NULL), length(ubigeos)) else as.list(rep_len(area, length(ubigeos)))
  partes <- Map(function(u, a) {
    r <- hojas_ruta_centros_poblados(u, area = a)
    cp <- r$centros
    if (!nrow(cp)) return(NULL)
    data.frame(
      codigo = cp$idccpp, nombre = cp$nombre, ubigeo = substr(cp$idccpp, 1L, 6L),
      poblacion = cp$poblacion, viviendas = cp$viviendas, lat = cp$lat, lon = cp$lon,
      stringsAsFactors = FALSE
    )
  }, ubigeos, areas)
  partes <- Filter(Negate(is.null), partes)
  if (!length(partes)) {
    return(data.frame(codigo = character(0), nombre = character(0), ubigeo = character(0),
                      poblacion = numeric(0), viviendas = numeric(0), lat = numeric(0), lon = numeric(0)))
  }
  out <- do.call(rbind, partes)
  rownames(out) <- NULL
  out[!duplicated(out$codigo), , drop = FALSE]
}
