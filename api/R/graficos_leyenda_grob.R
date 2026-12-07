# Leyenda de un ggplot como grob, sea cual sea su posición.
#
# Con ggplot2 4 cada posición tiene su caja ("guide-box-right", "guide-box-bottom", ...) y `cowplot::get_legend()`
# 1.1.3 devuelve la primera, que con la leyenda abajo es la de la derecha y está vacía (`zeroGrob`). La barra agrupada
# con cruce medía ese grob vacío y abortaba ("Not a unit object"): la lámina salía "Sin datos" (práctica de
# Procesamiento, 2026-12-06). Aquí se toma la caja que tiene la leyenda.

#' Grob de la leyenda de `p`, o `NULL` si el gráfico no tiene leyenda
#' @keywords internal
.pulso_leyenda_grob <- function(p) {
  leg <- suppressWarnings(tryCatch(cowplot::get_legend(p), error = function(e) NULL))
  if (inherits(leg, "gtable")) return(leg)
  gt <- tryCatch(ggplot2::ggplotGrob(p), error = function(e) NULL)
  if (is.null(gt)) return(NULL)
  for (k in grep("^guide-box", gt$layout$name)) {
    g <- gt$grobs[[k]]
    if (inherits(g, "gtable")) return(g)
  }
  NULL
}
