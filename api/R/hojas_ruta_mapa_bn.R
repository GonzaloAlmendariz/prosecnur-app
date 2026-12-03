# Estilos de los mapas de la ficha por UMP y de la hoja de zona que deben
# leerse impresos en blanco y negro.
#
# Las fichas salen de una impresora monocroma: el azul de la zona, el negro del
# distrito y el rojo de las otras zonas se volvian tres grises parecidos, y el
# parque y la manzana sin poblacion compartian la misma trama de rayas. Aqui se
# distinguen por grosor, tipo de linea y trama, no por color. El mapa y su
# leyenda leen los mismos estilos para que no se separen.

# Limites: grosor y patron de linea. `lty` en hex de grid (trazo, hueco, ...).
.hojas_ruta_mapa_limites_bn <- list(
  zona = list(col = "#083f88", lwd = 2.1, lty = "solid"),
  distrito_activo = list(col = "#111111", lwd = 1.1, lty = "8222"),
  distrito_vecino = list(col = "#555555", lwd = 0.8, lty = "8222"),
  otra_zona = list(col = "#555555", lwd = 0.8, lty = "33")
)

#' gpar de un limite (`zona`, `distrito_activo`, `distrito_vecino`, `otra_zona`).
#' @keywords internal
.hojas_ruta_mapa_limite_gp <- function(tipo) {
  e <- .hojas_ruta_mapa_limites_bn[[tipo]]
  grid::gpar(fill = NA, col = e$col, lwd = e$lwd, lty = e$lty, linejoin = "round", lineend = "butt")
}

#' Muestra de un limite en la leyenda, de `x0` a `x1` a la altura `y` (npc).
#' @keywords internal
.hojas_ruta_mapa_muestra_limite <- function(tipo, x0, x1, y) {
  grid::grid.lines(x = c(x0, x1), y = c(y, y), gp = .hojas_ruta_mapa_limite_gp(tipo))
}

#' Trama de puntos de las areas verdes: en blanco y negro se distingue de las
#' rayas diagonales de "sin poblacion".
#' @keywords internal
.hojas_ruta_mapa_trama_puntos <- function(p, paso = 0.009, r_pt = 0.75) {
  p <- p[stats::complete.cases(p), , drop = FALSE]
  if (nrow(p) < 3L) return(invisible(FALSE))
  rx <- range(p$x); ry <- range(p$y)
  if (diff(rx) < paso / 2 || diff(ry) < paso / 2) return(invisible(FALSE))
  pts <- expand.grid(x = seq(rx[[1]] + paso / 2, rx[[2]], by = paso),
                     y = seq(ry[[1]] + paso / 2, ry[[2]], by = paso))
  # Filas alternas corridas medio paso: se lee como trama y no como cuadricula.
  fila <- round((pts$y - ry[[1]]) / paso)
  pts$x <- pts$x + ifelse(fila %% 2 == 1, paso / 2, 0)
  pts <- pts[.hojas_ruta_points_in_polygon(pts$x, pts$y, p$x, p$y), , drop = FALSE]
  if (!nrow(pts)) return(invisible(FALSE))
  grid::grid.points(x = pts$x, y = pts$y, default.units = "npc", pch = 16,
                    size = grid::unit(r_pt * 2, "pt"), gp = grid::gpar(col = "#2f5527"))
  invisible(TRUE)
}

#' Muestra de area verde en la leyenda: caja con la misma trama de puntos.
#' @keywords internal
.hojas_ruta_mapa_muestra_parque <- function(x, y, w, h) {
  grid::grid.rect(x = x, y = y, width = w, height = h, just = c("left", "center"),
                  gp = grid::gpar(fill = "#e6f3df", col = "#2f5527", lwd = 0.4))
  xs <- x + w * c(0.2, 0.5, 0.8, 0.35, 0.65)
  ys <- y + h * c(0.22, 0.22, 0.22, -0.22, -0.22)
  grid::grid.points(x = xs, y = ys, default.units = "npc", pch = 16,
                    size = grid::unit(1.5, "pt"), gp = grid::gpar(col = "#2f5527"))
}
