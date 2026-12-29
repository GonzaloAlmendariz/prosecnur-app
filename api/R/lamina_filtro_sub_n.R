# lamina_filtro_sub_n.R — la base del dependiente como «N = 77» encima de su barra (G16, revisión de Gabriela Palacios al
# informe de Arte, 2026-10-28: «ese n 77 ahí no se lee, es mejor que esté como estaba antes, encima de la barra»).
#
# La dicotomía partida con su escala dependiente debajo (lámina «¿Conoce el reglamento…?») decía la base del dependiente
# en gris chico bajo su premisa («Sólo los 77 que conocen el reglamento»). Contabilidad (motor antiguo, vf.pdf p. 9) la
# pone como «N = 75» en cursiva chica, sobre el extremo derecho de la barra. El pie sigue diciendo «Sólo los 77 que…».

#' «N = 77»: los casos del dependiente, o `NULL` si no se conocen
#' @keywords internal
.lam_filtro_sub_n_texto <- function(espec) {
  n <- suppressWarnings(as.numeric(espec$n_sub %||% NA)[1])
  if (is.finite(n)) .lam_n_texto(n)
}

#' Cuadro de texto de un párrafo en cursiva (el de `.lam_txt`, con `i="1"`)
#' @keywords internal
.lam_txt_cursiva <- function(lz, s, l, t, w, h, size = 12, color = .std_color("azul"), bold = FALSE,
                             align = c("left", "center", "right"), nombre = "texto") {
  .lam_txt(lz, s, l, t, w, h, size, color, bold = bold, align = align, nombre = nombre)
  k <- length(lz$formas)
  lz$formas[[k]] <- sub(' i="0" ', ' i="1" ', lz$formas[[k]], fixed = TRUE)
  invisible(lz)
}

#' Hasta dónde llega la tinta de una cifra que va encima de la barra: antes del N, o sin tope si la barra no lo lleva
#' @param x_der Extremo derecho de la barra (in).
#' @keywords internal
.lam_n_encima_tope <- function(texto, x_der, size = .std_pt("n")) {
  if (is.null(texto)) Inf else x_der - .lam_ancho_tinta(texto, size, FALSE) - .LAM_N_AIRE
}

#' Aire entre la tinta del N y la de la cifra que tiene a su izquierda (in)
#' @keywords internal
.LAM_N_AIRE <- 0.1

#' «N = 77» en cursiva, alineado al extremo derecho de una barra y justo encima de ella
#'
#' No se mueve: en una lámina de varias barras, todos los N quedan en la misma columna. Si una cifra chica sale en ese lugar,
#' la que se corre a la izquierda es la cifra, con su guía (Gonzalo, 2026-12-29; antes se corría el N). El lugar se lo deja
#' `.lam_barra_apilada`.
#' @param x_der Extremo derecho de la barra (in); `yb` su borde superior.
#' @keywords internal
.lam_n_encima_barra <- function(lz, texto, x_der, yb, size = .std_pt("n"), color = .std_color("azul")) {
  h <- size * 1.2 / 72 + 0.1; w <- max(1, .lam_ancho_tinta(texto, size, FALSE) + 0.3)
  # La caja lleva 0,1 in de margen interno: la tinta acaba en el borde de la barra.
  .lam_txt_cursiva(lz, texto, x_der - w + 0.1, yb - h + 0.02, w, h, size, color, align = "right", nombre = "filtro_sub:n")
}
