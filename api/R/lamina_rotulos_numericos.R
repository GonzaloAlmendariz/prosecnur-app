# lamina_rotulos_numericos.R — la columna de rótulos de la caja y de media y rango crece con rótulos largos.
#
# La caja y la media y rango nativas tenían la columna de rótulos fija (1.75 y 2.05 in). Un grupo de tres líneas a ese
# ancho ("Trabaja como dependiente en una empresa pública o privada") mandaba la lámina entera al gráfico anterior, que
# dibuja las cajas en vertical y escribe los cinco rótulos en una sola línea cada uno: se encimaban entre sí y el
# primero salía por el borde izquierdo de la lámina (auditoría de desbordes, 2026-12-19). Ahora la columna se ensancha
# lo justo para que cada rótulo quepa en dos líneas, hasta un tope; el eje cede ese ancho.

#' Ancho de la columna de rótulos (in): el menor entre `base` y `tope` con el que todos caben en `lineas` líneas
#'
#' Con rótulos que no caben ni al tope devuelve el tope: quien decide si la lámina es nativa vuelve a medir con él.
#' @keywords internal
.lam_num_ancho_rotulo <- function(rotulos, base, pt, tope = 3.4, lineas = 2L) {
  rotulos <- as.character(rotulos); rotulos <- rotulos[!is.na(rotulos)]
  if (!length(rotulos)) return(base)
  for (w in seq(base, tope, by = 0.05)) {
    if (all(.lam_lineas_tinta(rotulos, w, pt, TRUE) <= lineas)) return(w)   # corte por palabras, como PowerPoint
  }
  tope
}
