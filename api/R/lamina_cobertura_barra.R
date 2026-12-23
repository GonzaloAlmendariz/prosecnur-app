# =============================================================================
# lamina_cobertura_barra.R: la barra de la tasa de respuesta con la marca de su meta
# =============================================================================
#
# Gonzalo, 2026-12-23, sobre "Cobertura y participación": "este gráfico no se ve tan bien, mejorémoslo". Eran dos barras por
# público (la tasa y la meta, del mismo peso), con el público escrito dos veces, cifras a 10.5 pt y un vacío en medio. Ahora
# cada público es una sola fila: sus casos, su nombre y su padrón, y al lado una barra de la tasa sobre la pista del 100 %
# con la meta marcada encima; las dos cifras van en su columna, a la derecha. La usan la lámina completa
# (lamina_cobertura.R) y el gráfico en una ranura (lamina_resumen_ranura.R).

#' La barra de un público: pista del 100 %, tasa y marca de la meta
#' @param pb Tabla de públicos de la espec. @param i Fila. @param x,w Inicio y largo del 100 % (in). @param yc Centro. @param g Grosor.
#' @keywords internal
.lam_cobertura_barra <- function(lz, pb, i, x, w, yc, g, color = .std_color("azul"), pista = TRUE) {
  en <- function(v) w * min(100, max(0, v)) / 100
  if (!is.finite(pb$tasa[i]) && !is.finite(pb$meta[i])) return(invisible(lz))
  if (pista) .lam_barras_pista(lz, x, yc - g / 2, w, g)
  if (is.finite(pb$tasa[i])) .lam_caja(lz, x, yc - g / 2, max(0.01, en(pb$tasa[i])), g, color, nombre = "cobertura:barra_tasa", borde = NA)
  if (is.finite(pb$meta[i])) .lam_caja(lz, x + en(pb$meta[i]) - 0.02, yc - g / 2 - 0.07, 0.04, g + 0.14, .std_color("coral"), nombre = "cobertura:barra_meta", borde = NA)
  invisible(lz)
}

#' Las cifras de un público en su columna: la tasa grande y, debajo, su meta
#' @param pt Cuerpo de la tasa y de la meta.
#' @keywords internal
.lam_cobertura_cifras <- function(lz, pb, i, x, w, yc, pt = c(20, 12)) {
  h <- pt * 1.2 / 72; con <- c(is.finite(pb$tasa[i]), is.finite(pb$meta[i]))
  y <- yc - sum(h[con]) / 2
  if (con[1]) .lam_txt(lz, pb$texto_tasa[i], x, y - 0.05, w, h[1] + 0.1, pt[1], .std_color("azul"), bold = TRUE, nombre = "cobertura:valor")
  if (con[2]) .lam_txt(lz, paste("Meta", pb$texto_meta[i]), x, y + (if (con[1]) h[1] else 0) - 0.05, w, h[2] + 0.1, pt[2], .std_color("texto_suave"), nombre = "cobertura:valor_meta")
  invisible(lz)
}

#' Ancho de la columna de cifras (in)
#' @keywords internal
.lam_cobertura_cifras_ancho <- function(pb, pt = c(20, 12)) {
  tasa <- pb$texto_tasa[is.finite(pb$tasa)]; meta <- pb$texto_meta[is.finite(pb$meta)]
  max(0, if (length(tasa)) .lam_ancho_tinta(tasa, pt[1], TRUE), if (length(meta)) .lam_ancho_tinta(paste("Meta", meta), pt[2])) + 0.24
}

#' Leyenda centrada: el cuadro de la tasa y la marca de la meta, sólo las series que hay
#' @keywords internal
.lam_cobertura_leyenda <- function(lz, espec, x0, x1, y, pt = .std_pt("leyenda"), color = .std_color("azul")) {
  rot <- espec$leyenda; if (!length(rot)) return(invisible(lz))
  w <- 0.26 + .lam_ancho_tinta(unname(rot), pt); sep <- 0.45; h <- pt * 1.2 / 72
  x <- x0 + max(0, (x1 - x0 - sum(w) - sep * (length(w) - 1L)) / 2)
  for (k in seq_along(rot)) {
    if (identical(names(rot)[k], "meta")) .lam_caja(lz, x + 0.07, y - 0.02, 0.04, h + 0.04, .std_color("coral"), nombre = "leyenda:marca", borde = NA)
    else .lam_caja(lz, x, y + (h - 0.17) / 2, 0.17, 0.17, color, nombre = "leyenda:cuadro")
    .lam_txt(lz, rot[[k]], x + 0.16, y - 0.05, w[k] + 0.1, h + 0.1, pt, .std_color("azul"), nombre = "leyenda:texto")
    x <- x + w[k] + sep
  }
  invisible(lz)
}
