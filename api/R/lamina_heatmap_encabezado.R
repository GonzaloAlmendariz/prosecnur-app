# =============================================================================
# lamina_heatmap_encabezado.R — reparto del mapa de calor por cruce cuando los rótulos son largos
# =============================================================================
#
# Catálogo con datos al extremo (2026-12-20): con opciones de 40 caracteres ("Muy insatisfecho con la atención
# recibida") el encabezado de cada columna pide tres líneas, y con grupos de 40 caracteres ("Séptimo ciclo (cuarto año
# de estudios) (33)") el rótulo de la fila pide dos a 13 pt. La lámina caía al gráfico de respaldo. Ahora se adapta en
# este orden: el encabezado baja la tabla lo que miden sus líneas de más (hasta tres; si no, achica a 10 pt), y el
# rótulo de la fila prueba 13, 12 y 11 pt, ensanchando su columna hasta 0.4 in para quedar en una línea si eso alcanza.

#' Reparto del mapa de calor: cuerpos, anchos y alturas que usan la compuerta y el dibujo
#' @return Lista `wf` (columna de filas), `wc` (columna de calor), `pt_fila`, `pt_col`, `extra` (lo que baja la tabla
#'   por el encabezado), `y0` (tope de la primera fila) y `hc` (alto de fila); `NULL` si ningún cuerpo cabe.
#' @keywords internal
.lam_calor_plan <- function(espec) {
  g_ <- .std_geom; W <- g_("ancho"); ml <- g_("margen_izq"); mr <- g_("margen_der")
  nc <- ncol(espec$valores); nf <- max(1L, nrow(espec$valores)); wb <- .lam_calor_box_ancho(espec)
  n_calor <- max(1L, nc - length(espec$col_box))
  wf0 <- espec$ancho_filas %||% 2.75
  dos <- isTRUE(espec$encabezado_dos_lineas)
  rot_col <- sub(" ciclo$", "", espec$columnas$rotulo[setdiff(seq_len(nc), espec$col_box)])
  for (pt_fila in c(13, 12, 11)) {
    una <- max(.lam_ancho_tinta(espec$filas, pt_fila, TRUE)) + 0.24
    wf <- if (una > wf0 && una <= wf0 + 0.4) una else wf0
    wc <- (W - mr - ml - wf - 0.15 - wb) / n_calor
    pt_col <- 11; extra <- 0
    if (dos) {
      lin <- max(.lam_lineas_tinta(rot_col, wc, 11, TRUE))
      if (lin > 3L) { pt_col <- 10; lin <- max(.lam_lineas_tinta(rot_col, wc, 10, TRUE)) }
      if (lin > 3L) next
      extra <- max(0, (lin - 2L) * pt_col * 1.2 / 72)
    } else if (!all(.lam_ancho_txt(rot_col, 11, TRUE) <= wc - 0.05)) next
    y0 <- g_("zona_datos_y0") + 0.85 + extra
    hc <- min(0.95, (g_("contenido_y1") - y0 - 1.0) / nf)
    filas_ok <- all(.lam_lineas_tinta(espec$filas, wf, pt_fila, TRUE) <= 2L) && all(.lam_alto_tinta(espec$filas, wf, pt_fila, TRUE) <= hc)
    if (filas_ok) return(list(wf = wf, wc = wc, pt_fila = pt_fila, pt_col = pt_col, extra = extra, y0 = y0, hc = hc))
  }
  NULL
}
