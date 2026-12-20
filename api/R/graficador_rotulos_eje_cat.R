# graficador_rotulos_eje_cat.R — los rótulos de grupo del eje se parten en líneas aunque el gráfico no declare el ancho.
#
# La caja y la media y rango en ggplot (la ruta que toma la lámina cuando la nativa no cabe) escribían cada grupo en una
# sola línea si nadie declaraba `ancho_max_eje_cat`: con cinco grupos de 50 caracteres los rótulos se encimaban y el
# primero salía por el borde de la lámina (auditoría de desbordes, 2026-12-19). Sin declaración, el ancho se reparte
# entre los grupos: unos 100 caracteres de eje, nunca menos de 10 por grupo.

#' Ancho de partición (caracteres) de los rótulos de grupo cuando el gráfico no lo declara
#' @keywords internal
.graficador_ancho_eje_cat_auto <- function(ancho_max_eje_cat, k) {
  if (!is.null(ancho_max_eje_cat)) return(ancho_max_eje_cat)
  max(10L, as.integer(floor(100 / max(1L, k))))
}
