# =============================================================================
# reporte_word_resumen_diferencias.R — el resumen de diferencias en el Word: la tabla "Diferencias entre grupos" (G3)
# =============================================================================
#
# Decisión G3 (2026-12-19): el Word dice lo mismo que la lámina. Una fila por diferencia marcada en el informe, agrupadas
# por capítulo: la pregunta y, debajo, el cruce y el grupo; a la derecha, la cifra del grupo y la del total de la
# pregunta. Al pie, la regla con la que se formó (`espec$nota`). Sin triángulos, pastillas ni naranja.

#' Figura de Word del resumen de diferencias, en pulgadas sobre un lienzo de `ancho`
#' @return ggplot con `alto_word`, o NULL si no hay ninguna diferencia marcada.
#' @keywords internal
.resumen_dif_word_ggplot <- function(espec, ancho = .std_word("pagina", "ancho_util")) {
  caps <- espec$diferencias %||% list()
  if (!.resumen_dif_n(caps)) return(NULL)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  w_num <- 0.85; x_g <- ancho - 1.5 * w_num; x_t <- ancho - 0.5 * w_num; w_txt <- ancho - 2 * w_num - 0.15
  txt <- list(); rec <- list()
  add_t <- function(x, y, s, pt, col, bold = FALSE, hj = 0) txt[[length(txt) + 1L]] <<- data.frame(x = x, y = y, s = s, pt = pt, col = col,
                                                                                         f = if (bold) "bold" else "plain", hj = hj,
                                                                                         stringsAsFactors = FALSE)
  add_r <- function(x0, x1, y0, y1, fill) rec[[length(rec) + 1L]] <<- data.frame(x0 = x0, x1 = x1, y0 = y0, y1 = y1, fill = fill,
                                                                                 stringsAsFactors = FALSE)
  envolver <- function(s, w, pt, max_l = 2L) {
    lin <- .lam_tyc_envolver(s, w, pt)
    if (length(lin) > max_l) lin <- c(lin[seq_len(max_l - 1L)], .lam_dif_recortar(paste(lin[max_l:length(lin)], collapse = " "), w, pt)$texto)
    lin
  }
  # Encabezado de la tabla.
  y <- 0
  add_t(0.06, y + 0.11, "Diferencias entre grupos", 8, azul, TRUE)
  add_t(x_g, y + 0.11, "Grupo", 8, azul, TRUE, 0.5)
  add_t(x_t, y + 0.11, "Total", 8, azul, TRUE, 0.5)
  add_r(0, ancho, y + 0.21, y + 0.218, azul)
  y <- y + 0.26
  for (cp in caps) {
    if (nzchar(cp$titulo %||% "")) {
      add_t(0.06, y + 0.11, toupper(cp$titulo), 7, .std_color("coral"), TRUE)
      y <- y + 0.22
    }
    for (f in cp$filas) {
      lp <- envolver(f$pregunta %||% "", w_txt, 8)
      lg <- envolver(paste0(f$cruce_rotulo %||% f$cruce, ": ", f$grupo %||% ""), w_txt, 7)
      h <- max(0.34, length(lp) * 0.125 + length(lg) * 0.11 + 0.1)
      add_r(0, ancho, y + 0.012, y + h - 0.012, .std_color("tarjeta_fondo"))
      yt <- y + (h - (length(lp) * 0.125 + length(lg) * 0.11)) / 2
      for (j in seq_along(lp)) add_t(0.06, yt + (j - 0.5) * 0.125, lp[j], 8, azul)
      yg <- yt + length(lp) * 0.125
      for (j in seq_along(lg)) add_t(0.06, yg + (j - 0.5) * 0.11, lg[j], 7, suave)
      add_t(x_g, y + h / 2, .tarjetas_pct(f$p_grupo), 8.5, azul, TRUE, 0.5)
      add_t(x_t, y + h / 2, .tarjetas_pct(f$p_total), 8.5, suave, FALSE, 0.5)
      y <- y + h
    }
  }
  # La regla al pie, en el ancho de la tabla.
  nota <- espec$nota %||% ""
  if (nzchar(nota)) {
    y <- y + 0.08
    for (l in .lam_tyc_envolver(nota, ancho - 0.12, 7)) { add_t(0.06, y + 0.07, l, 7, suave); y <- y + 0.12 }
  }
  td <- do.call(rbind, txt); rd <- do.call(rbind, rec)
  td$sz <- td$pt / ggplot2::.pt
  g <- ggplot2::ggplot() +
    ggplot2::geom_rect(data = rd, ggplot2::aes(xmin = .data$x0, xmax = .data$x1, ymin = .data$y0, ymax = .data$y1, fill = .data$fill),
                       colour = NA) +
    ggplot2::geom_text(data = td, ggplot2::aes(x = .data$x, y = .data$y, label = .data$s, hjust = .data$hj, size = .data$sz,
                                               colour = .data$col, fontface = .data$f), vjust = 0.5, family = "Arial") +
    ggplot2::scale_fill_identity() + ggplot2::scale_colour_identity() + ggplot2::scale_size_identity() +
    ggplot2::scale_y_reverse(limits = c(y + 0.04, -0.02), expand = c(0, 0)) +
    ggplot2::scale_x_continuous(limits = c(0, ancho), expand = c(0, 0)) +
    ggplot2::theme_void()
  attr(g, "alto") <- y + 0.06
  attr(g, "alto_word") <- y + 0.06   # el marco del Word (`.word_g_marco`) lee este
  attr(g, "pulso_espec") <- espec
  g
}
