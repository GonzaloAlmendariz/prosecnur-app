# Unir manzanas de cartografías distintas en una sola capa
# =============================================================================
#
# La cartografía empaquetada de Lima y Callao trae 17 columnas (OBJECTID, ubigeo,
# cartografia_id, manzana_label...) y la de las otras ciudades 20 (UBIGEO,
# CODZONA, SUFZONA, CODMZNA, CODCCPP, NOMCCPP...). `rbind` de sf exige las mismas
# columnas, así que una muestra que mezcla Lima con otra ciudad tumbaba los
# reportes territoriales de Monitoreo (demo nacional, 2026-11-16). Lo que se lee
# después de unir son las columnas `.__*` que `.monitoreo_territorial_read_block_sf`
# arma igual para todas, la geometría y las que comparten: se conserva la
# intersección y la geometría se llama igual en todas las piezas.
.monitoreo_sf_columnas_comunes <- function(pieces) {
  if (length(pieces) < 2L) return(pieces)
  pieces <- lapply(pieces, function(p) {
    if (!identical(attr(p, "sf_column"), "geometry")) sf::st_geometry(p) <- "geometry"
    p
  })
  comunes <- Reduce(intersect, lapply(pieces, names))
  lapply(pieces, function(p) p[, comunes])
}
