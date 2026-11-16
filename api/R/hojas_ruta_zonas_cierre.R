# hojas_ruta_zonas_cierre.R — contorno de una zona censal derivada de sus manzanas.
#
# Fuera de Lima y Callao no hay capa oficial de zonas: la zona se arma con sus manzanas INEI 2017.
# Unirlas tal cual deja un hueco en cada calle (un multipolígono por manzana) y el mapa dibuja el
# borde de cada manzana en lugar del de la zona. Aquí se cierra la unión con un cierre
# morfológico (ampliar d metros y volver a reducir d metros) que tapa el ancho de una calle, y se
# simplifica con la tolerancia que ya usa la geometría compacta para las zonas (3 m).

# Medio ancho de calle que el cierre tapa; d = 15 m cierra calles de hasta ~30 m.
.HOJAS_RUTA_ZONAS_CIERRE_M <- 15
.HOJAS_RUTA_ZONAS_SIMPLIFICA_M <- 3
# Huecos que el cierre no tapa (avenidas anchas, plazas): se rellenan si miden menos de 2 ha y no
# encierran manzanas de otra zona, para que el mapa no dibuje un anillo suelto dentro de la zona.
.HOJAS_RUTA_ZONAS_HUECO_MAX_M2 <- 20000

#' Quita los huecos chicos de un (multi)polígono que no tocan las manzanas de otra zona.
#' @keywords internal
.hojas_ruta_zonas_sin_huecos_chicos <- function(g, otras, hueco_max) {
  crs <- sf::st_crs(otras)
  polis <- sf::st_cast(sf::st_sfc(g, crs = crs), "POLYGON")
  partes <- lapply(polis, function(p) {
    anillos <- unclass(p)
    if (length(anillos) < 2L) return(anillos)
    quedan <- vapply(anillos[-1], function(r) {
      hueco <- sf::st_sfc(sf::st_polygon(list(r)), crs = crs)
      as.numeric(sf::st_area(hueco)) >= hueco_max ||
        (length(otras) > 0L && any(lengths(sf::st_intersects(hueco, otras)) > 0L))
    }, logical(1))
    c(anillos[1], anillos[-1][quedan])
  })
  sf::st_multipolygon(partes)
}

#' EPSG UTM WGS84 del centro de una caja lon/lat.
#' @keywords internal
.hojas_ruta_zonas_utm <- function(bbox) {
  lon <- mean(as.numeric(bbox[c("xmin", "xmax")]))
  lat <- mean(as.numeric(bbox[c("ymin", "ymax")]))
  (if (lat < 0) 32700L else 32600L) + as.integer(floor((lon + 180) / 6) + 1)
}

#' Zonas cerradas a partir de manzanas: una fila por zona con `zona`, `n_geom_manzanas` y su
#' contorno en EPSG:4326. `manzanas` es un sf con columna `zona` (ya sin vacíos) en lon/lat.
#' @keywords internal
.hojas_ruta_zonas_por_cierre <- function(manzanas, d = .HOJAS_RUTA_ZONAS_CIERRE_M,
                                         tol = .HOJAS_RUTA_ZONAS_SIMPLIFICA_M,
                                         hueco_max = .HOJAS_RUTA_ZONAS_HUECO_MAX_M2) {
  if (is.null(manzanas) || !nrow(manzanas)) return(NULL)
  crs <- .hojas_ruta_zonas_utm(sf::st_bbox(sf::st_transform(manzanas, 4326)))
  m <- sf::st_make_valid(sf::st_transform(manzanas, crs))
  zonas <- sort(unique(as.character(m$zona)), method = "radix")
  geoms <- lapply(zonas, function(z) {
    g <- sf::st_union(sf::st_buffer(sf::st_geometry(m)[m$zona == z], d))
    g <- sf::st_buffer(g, -d)
    g <- sf::st_simplify(g, dTolerance = tol, preserveTopology = TRUE)
    g <- sf::st_make_valid(g)
    if (any(sf::st_is(g, "GEOMETRYCOLLECTION"))) g <- sf::st_collection_extract(g, "POLYGON")
    otras <- sf::st_buffer(sf::st_geometry(m)[m$zona != z], -1) # -1 m: tocar un borde no cuenta
    .hojas_ruta_zonas_sin_huecos_chicos(sf::st_union(g)[[1]], otras, hueco_max)
  })
  out <- sf::st_sf(
    zona = zonas,
    n_geom_manzanas = as.integer(table(factor(m$zona, levels = zonas))),
    geometry = sf::st_sfc(geoms, crs = crs)
  )
  sf::st_transform(out, 4326)
}
