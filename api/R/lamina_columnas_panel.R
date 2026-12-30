# =============================================================================
# lamina_columnas_panel.R — "Dirección" de las barras: columnas u horizontales, a elección del analista
# =============================================================================
#
# Perfil con un gráfico según el tipo de pregunta (Gonzalo, 2026-12-29, aprobado como sugerencia): las respuestas con orden
# (edad, ciclo) van en columnas. La lámina de un gráfico ya elegía columnas cuando cabían, pero en las de dos a seis gráficos
# el panel probaba primero las barras y las columnas no se podían pedir. `direccion_barras` viaja por `overrides`:
#   "auto"     la regla de siempre;
#   "columnas" columnas si sus rótulos caben; si no, barras horizontales;
#   "barras"   barras horizontales.

#' La dirección que pide el analista: `"columnas"`, `"barras"` o `NA` (la regla de siempre)
#' @keywords internal
.lam_direccion_pedida <- function(espec) {
  d <- as.character(espec[["direccion"]] %||% "")[1]
  if (d %in% c("columnas", "barras")) d else NA_character_
}

.LAM_COLUMNAS_PANEL <- list(cifra = 0.44, hmin = 0.6, sangria = 0.1, aire = 0.1)

#' Geometría de las columnas de un panel: bajo su pregunta y su público, con el rótulo en una o dos líneas dentro de su paso
#'
#' El panel ya dice sus casos ("620 respuestas"), así que cada columna lleva solo su porcentaje.
#' @param y0 Donde empieza el gráfico, bajo el encabezado del panel. @param fin Borde inferior del panel.
#' @return La geometría `columnas` de `.lam_panel_mixto`, o `NULL` si los rótulos o el alto no alcanzan.
#' @keywords internal
.lam_columnas_panel_geo <- function(espec, x, w, y0, fin) {
  K <- .LAM_COLUMNAS_PANEL; n <- length(espec$largos); if (n < 2L || n > 10L) return(NULL)
  wv <- w - 2 * K$sangria; paso <- wv / n; pt <- .std_pt("rotulo_categoria")
  palabras <- unlist(strsplit(as.character(espec$rotulos), "\\s+"))
  if (any(.lam_ancho_tinta(palabras[nzchar(palabras)], pt, TRUE) > paso - 0.08)) return(NULL)
  if (any(.lam_ancho_tinta(espec$cifras, 16, TRUE) > paso - 0.04)) return(NULL)
  wrot <- paso + 0.12   # la caja suma 0.1 in de margen por lado: la tinta queda dentro de su paso
  if (any(vapply(as.character(espec$rotulos), function(r) .lam_lineas_tinta(r, wrot, pt, TRUE), 0) > 2)) return(NULL)
  pie <- K$aire + max(0.3, vapply(as.character(espec$rotulos), function(r) .lam_alto_tinta(r, wrot, pt, TRUE), 0))
  ybase <- fin - pie; hmax <- ybase - y0 - K$cifra
  if (hmax < K$hmin) return(NULL)
  list(tipo = "columnas", x0 = x + K$sangria, ybase = ybase, wv = wv, hmax = min(3.4, hmax * 1.1), wrot = wrot, casos = FALSE, pie = pie, cabe = TRUE)
}
