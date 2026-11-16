# hojas_ruta_calles_ciudades.R — capa vial OSM de las ciudades fuera de Lima y Callao.
#
# La capa OSM se empaqueta en dos carpetas: `calles_osm_lima_callao/` (50 distritos de Lima y
# Callao, con Overture) y `calles_osm_ciudades/` (distritos de las ciudades del registro
# territorios.json; build_osm_streets_ciudades.R). Cada una trae su manifiesto. Aquí se decide,
# por ubigeo, qué carpeta y qué manifiesto valen: primero Lima y Callao; si el distrito no está
# ahí, ciudades. El motor solo pregunta por el ámbito; no conoce las carpetas.

.HOJAS_RUTA_CALLES_OSM_AMBITOS <- list(
  lima_callao = list(dir = "calles_osm_lima_callao", manifest = "cartografia_calles_osm_lima_callao.json"),
  ciudades = list(dir = "calles_osm_ciudades", manifest = "cartografia_calles_osm_ciudades.json")
)

.hojas_ruta_calles_osm_dir_ambito <- function(ambito) {
  .hojas_ruta_inst_path("hojas_ruta", "cartografia", .HOJAS_RUTA_CALLES_OSM_AMBITOS[[ambito]]$dir)
}

.hojas_ruta_calles_osm_existe <- function(ambito, ubigeo) {
  base <- file.path(.hojas_ruta_calles_osm_dir_ambito(ambito), sprintf("%s.geojson", ubigeo))
  file.exists(base) || file.exists(paste0(base, ".gz"))
}

#' Ámbito de la capa OSM que contiene el distrito: "lima_callao" si su archivo está en la
#' carpeta de Lima y Callao; si no, "ciudades" cuando está en la de ciudades; sin ubigeo o sin
#' archivo en ninguna, "lima_callao" (el archivo resultante no existe y el motor avisa).
#' @keywords internal
.hojas_ruta_calles_osm_ambito <- function(ubigeo = NULL) {
  ub <- as.character(ubigeo %||% "")
  if (length(ub) != 1L || is.na(ub) || !nzchar(ub)) return("lima_callao")
  ub <- .pulso_ceros_izq(6L, ub)
  if (.hojas_ruta_calles_osm_existe("lima_callao", ub)) return("lima_callao")
  if (.hojas_ruta_calles_osm_existe("ciudades", ub)) return("ciudades")
  "lima_callao"
}

#' Carpeta OSM del distrito.
#' @keywords internal
.hojas_ruta_calles_osm_dir <- function(ubigeo = NULL) {
  .hojas_ruta_calles_osm_dir_ambito(.hojas_ruta_calles_osm_ambito(ubigeo))
}

#' Manifiesto OSM del distrito.
#' @keywords internal
.hojas_ruta_calles_osm_manifest <- function(ubigeo = NULL) {
  .hojas_ruta_inst_path("hojas_ruta", .HOJAS_RUTA_CALLES_OSM_AMBITOS[[.hojas_ruta_calles_osm_ambito(ubigeo)]]$manifest)
}

#' Archivos de la capa vial que pueden aportar contexto alrededor del distrito activo: en Lima y
#' Callao, toda la carpeta (el lienzo es una sola ciudad); en ciudades, solo los distritos de la
#' misma ciudad según el registro (`.hojas_ruta_ciudad_de_ubigeo`), para no abrir los 114
#' archivos en cada vista. El distrito activo se excluye en el llamador.
#' @keywords internal
.hojas_ruta_calles_archivos_contexto <- function(source, ubigeo) {
  if (!identical(source, "osm") || !identical(.hojas_ruta_calles_osm_ambito(ubigeo), "ciudades")) {
    dir <- .hojas_ruta_street_cartography_dir(source, ubigeo)
    return(list.files(dir, pattern = "[.]geojson([.]gz)?$", full.names = TRUE))
  }
  files <- list.files(.hojas_ruta_calles_osm_dir_ambito("ciudades"), pattern = "[.]geojson([.]gz)?$", full.names = TRUE)
  ciudad <- .hojas_ruta_ciudad_de_ubigeo(ubigeo)
  if (is.na(ciudad)) return(character(0))
  ubs <- sub("[.]geojson([.]gz)?$", "", basename(files))
  files[vapply(ubs, function(u) identical(.hojas_ruta_ciudad_de_ubigeo(u), ciudad), logical(1))]
}
