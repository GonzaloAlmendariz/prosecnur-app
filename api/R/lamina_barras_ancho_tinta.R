# lamina_barras_ancho_tinta.R: los rótulos de las barras en una columna de ancho fijo, y el ancho declarado
#
# Gonzalo, 2026-10 (CCSS v7.25, lámina 54): «puede ser igual que la siguiente». Dos láminas vecinas llevan la misma columna.
# Desde el 2026-12-29 es la regla de todo el informe: la columna es la del inicio común (lamina_inicio.R). El gráfico puede
# declarar la suya (`canvas_w_etiquetas`, «Espacio para etiquetas», fracción del ancho útil); si los rótulos no caben ahí en
# tres líneas por fila, el motor avisa y vuelve al inicio común.

#' Los rótulos en una columna de ancho fijo `w`: el cuerpo (de `size` hasta el piso) con el que caben en su fila, o NULL
#' @return `list(wlab, size)` o NULL.
#' @keywords internal
.lam_barras_ancho_en <- function(rotulos, w, size, fila, nb = FALSE, aire = "minimo") {
  U <- .LAM_BARRAS_ANCHO
  piso <- .lam_barras_piso_pt(size)
  for (s in unique(c(seq(size, piso, by = -0.5), piso))) {
    if (s < piso) next
    lin <- .lam_lineas_tinta(rotulos, w, s, nb)
    if (all(lin <= U$lineas) && all(.lam_barras_fila_rotulo(rotulos, w, s, nb, aire) <= fila + 0.005)) return(list(wlab = w, size = s))
  }
  NULL
}

#' Ancho del cuadro con el que un rótulo partido reparte su texto parejo entre las mismas líneas
#'
#' A todo el ancho de la columna la última línea se quedaba con una palabra ("... necesidades del / mercado"). El cuadro se
#' angosta mientras el texto no pida otra línea, con una décima de pulgada de holgura por la letra del equipo que lo abra.
#' @return Ancho (in); el de la columna si el rótulo va en una línea.
#' @keywords internal
.lam_barras_ancho_parejo <- function(rotulo, wlab, size, nb = FALSE) {
  n <- .lam_lineas_tinta(rotulo, wlab, size, nb); if (n < 2L) return(wlab)
  w <- wlab
  while (w > 1 && .lam_lineas_tinta(rotulo, w - 0.05, size, nb) == n) w <- w - 0.05
  min(wlab, w + 0.1)
}
