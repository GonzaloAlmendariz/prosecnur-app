# Areas verdes INEI 2017 de Lima Metropolitana y Callao.
#
# Capa empaquetada por `inst/hojas_ruta/build_inei2017_areas_verdes_lima_callao.R`
# (inst/hojas_ruta/cartografia/areas_verdes_inei2017_lima_callao/<ubigeo>.geojson.gz).
# Cada poligono viene con `feature_class = "green"`, asi que se suma tal cual al
# contexto urbano y lo pintan los mapas de la ficha por UMP y de la hoja de zona
# (el contexto OSM empaquetado no trae parques).

hojas_ruta_areas_verdes_manifest_path <- function() {
  .hojas_ruta_inst_path("hojas_ruta", "cartografia_areas_verdes_inei2017_lima_callao.json")
}

.hojas_ruta_areas_verdes_dir <- function() {
  .hojas_ruta_inst_path("hojas_ruta", "cartografia", "areas_verdes_inei2017_lima_callao")
}

.hojas_ruta_areas_verdes_manifest <- local({
  cache <- NULL
  function() {
    if (is.null(cache)) {
      path <- hojas_ruta_areas_verdes_manifest_path()
      cache <<- if (file.exists(path)) {
        tryCatch(jsonlite::read_json(path, simplifyVector = FALSE), error = function(e) list())
      } else {
        list()
      }
    }
    cache
  }
})

#' Areas verdes que tocan una caja (`min_lon`, `max_lon`, `min_lat`, `max_lat`).
#'
#' Lee el distrito activo y los vecinos cuya caja declarada en el manifiesto
#' cruza la caja pedida, para que una zona en el borde no pierda el parque del
#' distrito de al lado. Sin caja devuelve solo las del distrito.
#' @keywords internal
.hojas_ruta_areas_verdes_features <- function(ubigeo, bbox = NULL) {
  ubigeo <- .pulso_ceros_izq(6L, as.character(ubigeo %||% ""))
  dir <- .hojas_ruta_areas_verdes_dir()
  cajas <- .hojas_ruta_areas_verdes_manifest()$bbox_by_district %||% list()
  ubigeos <- ubigeo
  if (!is.null(bbox) && length(cajas)) {
    cruza <- vapply(cajas, function(b) {
      b <- as.numeric(unlist(b))
      length(b) == 4L &&
        b[[1]] <= bbox[["max_lon"]] && b[[3]] >= bbox[["min_lon"]] &&
        b[[2]] <= bbox[["max_lat"]] && b[[4]] >= bbox[["min_lat"]]
    }, logical(1))
    ubigeos <- unique(c(ubigeo, names(cajas)[cruza]))
  }
  out <- list()
  for (u in ubigeos) {
    path <- file.path(dir, sprintf("%s.geojson.gz", u))
    if (!file.exists(path)) next
    feats <- tryCatch(.hojas_ruta_read_json_any(path)$features, error = function(e) NULL) %||% list()
    if (!is.null(bbox) && length(feats)) {
      feats <- feats[vapply(feats, .hojas_ruta_street_feature_intersects, logical(1), bbox = bbox)]
    }
    out <- c(out, feats)
  }
  out
}

#' Dibuja las areas verdes encima de las manzanas.
#'
#' En la cartografia INEI un parque es una manzana sin poblacion con su poligono
#' de area verde superpuesto. Dibujado debajo de las manzanas, como el resto del
#' contexto, el parque quedaba tapado por el gris de "sin poblacion". Por eso
#' va despues de las manzanas y antes de limites, rutas y rotulos.
#' @param polygons `urbano$polygons` de `.hojas_ruta_pdf_context_features()`.
#' @param project proyeccion lon/lat -> npc del viewport del mapa.
#' @return TRUE si dibujo al menos un area verde (para la leyenda).
#' @keywords internal
.hojas_ruta_mapa_areas_verdes_encima <- function(polygons, project) {
  verdes <- Filter(function(f) identical(f$class, "green"), polygons %||% list())
  for (feature in verdes) {
    for (ring in feature$rings) {
      p <- project(ring)
      grid::grid.polygon(x = p$x, y = p$y, default.units = "npc",
                         gp = grid::gpar(fill = "#e6f3df", col = "#2f5527", lwd = 0.32))
      .hojas_ruta_mapa_trama_puntos(p) # hojas_ruta_mapa_bn.R: puntos, no las rayas de "sin poblacion"
    }
  }
  invisible(length(verdes) > 0L)
}
