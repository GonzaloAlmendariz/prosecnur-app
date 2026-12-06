# Nombres de los cuadrantes y rótulos de las líneas de la lámina 91 (graficos_matriz_cuadrantes.R), sin pisarse.
#
# Verificador F3.4 (2026-12-06): con el corte en 65 de un eje de 60 a 80, el nombre "Alto en el eje vertical" (centrado
# en un cuadrante de 1.8 in con una caja fija de 2.8) se montaba sobre el rótulo "Corte 65", que iba encima de la línea
# vertical en la misma fila. Ahora cada nombre mide su tinta y se queda en su mitad de la fila; si el rótulo del corte
# choca con un nombre, baja al área de puntos junto a la línea, como el de la línea horizontal.

#' Cajas de los cuatro nombres de cuadrante y de los dos rótulos de las líneas
#'
#' @param espec Espec "cuadrantes/1".
#' @param px,py Coordenadas de la lámina (pulgadas) de un valor de cada eje.
#' @param xl,wl,yt,hy Área de puntos.
#' @param rot Rótulo de las líneas ("Corte", "Promedio", "Total").
#' @return Lista `nombres` (por cuadrante: `l`, `t`, `w`, `h`, `size`), `corte_x`, `corte_y` (`l`, `t`, `w`, `h`, `align`)
#'   y `apretados` (cuadrantes cuyo nombre no cupo en una línea ni a 10 pt).
#' @keywords internal
.lam_cuadrantes_cabecera <- function(espec, px, py, xl, wl, yt, hy, rot) {
  xc <- px(espec$cx); yc <- py(espec$cy); hi <- xl + wl; gap <- 0.15
  nombres <- list(); apretados <- character(0)
  fila <- function(izq, der, t) {
    s_izq <- as.character(espec$nombres[[izq]] %||% ""); s_der <- as.character(espec$nombres[[der]] %||% "")
    for (size in c(12, 11, 10)) {
      wi <- .lam_ancho_tinta(s_izq, size, bold = TRUE) + 0.22; wd <- .lam_ancho_tinta(s_der, size, bold = TRUE) + 0.22
      if (wi + gap + wd <= wl) break
    }
    cabe <- wi + gap + wd <= wl
    if (!cabe) {   # ni a 10 pt: cada uno se queda con su parte de la fila y parte la línea; se avisa
      wi <- (wl - gap) * wi / (wi + wd); wd <- wl - gap - wi
      apretados <<- c(apretados, izq, der)
    }
    # Centrado en su cuadrante, dentro del área y cada uno en su lado de un punto de corte que deja caber a los dos.
    li <- min(max(xl, (xl + xc) / 2 - wi / 2), hi - wi)
    ld <- min(max(xl, (xc + hi) / 2 - wd / 2), hi - wd)
    if (li + wi + gap > ld) {
      s <- min(max(xc, xl + wi + gap / 2), hi - wd - gap / 2)
      li <- min(li, s - gap / 2 - wi); ld <- max(ld, s + gap / 2)
    }
    h <- if (cabe) 0.28 else 0.46
    tt <- if (t < yt) t + 0.28 - h else t   # la fila de arriba crece hacia arriba; la de abajo, hacia abajo
    nombres[[izq]] <<- list(l = li, t = tt, w = wi, h = h, size = size)
    nombres[[der]] <<- list(l = ld, t = tt, w = wd, h = h, size = size)
  }
  fila("arriba_izq", "arriba_der", yt - 0.3)
  fila("abajo_izq", "abajo_der", yt + hy + 0.3)

  choca <- function(a, b) a$l < b$l + b$w && b$l < a$l + a$w && a$t < b$t + b$h && b$t < a$t + a$h
  # Rótulo de la línea horizontal: al final de la línea, debajo; si se saldría por abajo del área, encima.
  txt_y <- sprintf("%s %s", rot, .cuadrantes_fmt(espec$cy, espec$unidad_y))
  wy <- .lam_ancho_tinta(txt_y, 9) + 0.22
  corte_y <- list(l = hi - wy, t = if (yc + 0.28 <= yt + hy) yc + 0.04 else yc - 0.28, w = wy, h = 0.24, align = "right")
  # Rótulo de la línea vertical: encima del área, centrado en la línea; si pisa un nombre, dentro del área junto a la
  # línea (a la derecha o, sin espacio, a la izquierda), arriba o, si ahí está el de la horizontal, abajo.
  txt_x <- sprintf("%s %s", rot, .cuadrantes_fmt(espec$cx, espec$unidad_x))
  wx <- .lam_ancho_tinta(txt_x, 9) + 0.22
  corte_x <- list(l = min(max(xl, xc - wx / 2), hi + 0.3 - wx), t = yt - 0.27, w = wx, h = 0.24, align = "center")
  if (choca(corte_x, nombres$arriba_izq) || choca(corte_x, nombres$arriba_der)) {
    der <- xc + 0.04 + wx <= hi
    corte_x <- list(l = if (der) xc + 0.04 else xc - 0.04 - wx, t = yt + 0.04, w = wx, h = 0.24, align = if (der) "left" else "right")
    if (choca(corte_x, corte_y)) corte_x$t <- yt + hy - 0.28
  }
  list(nombres = nombres, corte_x = corte_x, corte_y = corte_y, apretados = unique(apretados))
}
