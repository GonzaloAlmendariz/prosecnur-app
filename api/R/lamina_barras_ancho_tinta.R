# lamina_barras_ancho_tinta.R — la columna de rótulos de las barras mide su tinta, y obedece el ancho declarado
#
# Revisión del PPT v7.25 de CCSS, lámina 54 (perspectivas a cinco años, ítem 8). Gonzalo: «esta extensión del eje y es
# un poco larga, puede ser igual que la siguiente; no sé qué tan configurable eso sea de cara a la UI». Con un rótulo
# largo la columna se acotaba al tope (la mitad del ancho útil con el panel de tarjetas) y quedaba de ese ancho aunque
# sus líneas, ya partidas, midieran menos. Ahora:
#   - acotada, la columna mide la línea más ancha de los rótulos partidos más su aire (nunca más que el tope);
#   - el gráfico puede declarar su ancho (`canvas_w_etiquetas`, «Espacio para etiquetas», fracción del ancho útil): con
#     el mismo valor, dos láminas vecinas del mismo tipo tienen la misma columna. Si los rótulos no caben ahí en tres
#     líneas por fila, el motor avisa y vuelve al automático.

#' Ancho de la columna con los rótulos partidos a `w`: la línea más ancha más su aire (0.3 in, como la columna natural)
#' @keywords internal
.lam_barras_ancho_tinta_partida <- function(rotulos, w, size, nb = FALSE) {
  lineas <- unlist(lapply(rotulos, function(r) .lam_tyc_envolver(r, w - 0.22, size, nb)))
  min(w, max(1.4, max(.lam_ancho_tinta(lineas, size, nb)) + 0.3))
}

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
