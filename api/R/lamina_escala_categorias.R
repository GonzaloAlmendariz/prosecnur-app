# =============================================================================
# lamina_escala_categorias.R — una pregunta de escala con un solo público: una barra por categoría y la llave del box
# =============================================================================
#
# Una sola barra apilada llenaba 1.30 cm de una lámina entera. Con una sola fila no hay nada que comparar entre barras, así
# que cada categoría va en la suya, sobre el fondo gris de las demás categóricas, con su color de la escala y la de mayor
# acuerdo arriba; la llave de la columna apilada (lamina_columna_llave.R) abarca las del Top Two Box y escribe su cifra.
#
# Solo en la lámina entera: achicada en un panel o junto a las tarjetas sigue su composición de siempre. La Sí/No tampoco
# cambia: va como fila de escala (lamina_dicotomia_como_escala.R). `ppt.composicion.escala_unica.forma` la apaga
# ("apilada").

#' ¿La única fila de la escala se dibuja con una barra por categoría?
#' @param espec Espec de escala. @param i Fila de la espec.
#' @keywords internal
.lam_escala_categorias_aplica <- function(espec, i = 1L) {
  if (!identical(.std_comp("escala_unica", "forma"), "categorias") || .std_reserva_derecha() > 0 || length(getOption("prosecnur.lam_panel_titulo"))) return(FALSE)
  propias <- !(espec$categorias$especial %in% TRUE)
  is.null(espec$box2$unidades) && sum(propias) >= 3L && !isTRUE(.lam_dicotomia_es_sino(espec)) && !is.null(.lam_escala_categorias_geom(espec, i, strrep("Texto de prueba ", 14)))
}

#' Geometría de las barras por categoría: filas, columna de rótulos y largo de la barra
#' @param texto La afirmación que va encima, o "". @return Lista, o `NULL` si las filas no caben.
#' @keywords internal
.lam_escala_categorias_geom <- function(espec, i, texto = "") {
  E <- .std_comp("escala_unica"); g_ <- .std_geom; seg <- .lam_escala_seg(espec, i)
  propias <- !(espec$categorias$especial %in% TRUE)
  # Con Top Two Box, de mayor a menor acuerdo; sin él (una frecuencia), en su orden. Al final, las especiales con casos.
  con_box <- !is.null(espec$box$unidades); k <- which(propias)
  # Un instrumento puede declarar la escala en cualquiera de los dos sentidos: las del box van arriba en los dos.
  if (con_box && mean(match(espec$box$cols, espec$categorias$col), na.rm = TRUE) > mean(k)) k <- rev(k)
  k <- c(k, which(!propias & seg$dibujar)); n <- length(k)
  pt <- .std_pt("rotulo_barra"); rot <- as.character(espec$categorias$rotulo)[k]
  x0 <- g_("margen_izq") + .LAM_SANGRIA_TXT; x1 <- g_("ancho") - g_("margen_der")
  w_box <- if (!con_box) 0 else max(.lam_ancho_tinta(.lam_rotulo_box(espec$box$rotulo %||% .PPT_ROTULO_TOP_TWO_BOX), .std_pt("rotulo_top_two_box"), TRUE), 1) + 0.25
  wlab <- min(E$columna_max * (x1 - x0), max(E$columna_min, max(.lam_ancho_tinta(rot, pt, FALSE)) + 0.3))
  h_txt <- if (nzchar(texto)) .lam_alto_txt(texto, x1 - g_("margen_izq"), E$texto_pt, TRUE) else 0
  y0 <- g_("zona_datos_y0") + (if (h_txt > 0) max(E$alto_texto, h_txt + 0.15 + (if (isTRUE(espec$mostrar_respuestas)) 0.26 else 0)) else 0.1); y1 <- g_("contenido_y1") - 0.05
  fila <- min(E$fila_max, (y1 - y0) / n); lin <- .lam_lineas_tinta(rot, wlab, pt, FALSE)
  if (fila < E$fila_min || any(lin > 2L) || any(lin * pt * 1.2 / 72 > fila - 0.05)) return(NULL)
  g <- min(.lam_reparto_grosor(1L), fila * E$barra_frac); xb <- x0 + wlab + 0.12
  list(k = k, seg = seg, rot = rot, lin = lin, pt = pt, x0 = x0, wlab = wlab, xb = xb, wb = x1 - w_box - (if (con_box) E$llave else 0) - xb, fila = fila, g = g,
       y0 = y0 + max(0, y1 - y0 - n * fila) / 2, w_box = w_box, h_txt = h_txt, w_txt = x1 - g_("margen_izq"))
}

#' Dibuja la escala de una sola fila con una barra por categoría
#' @param p Premisa (`.lam_escala_premisas`), con su única fila. @param titulo_lamina Título y subtítulo: lo que los repite no se escribe.
#' @keywords internal
.lam_escala_categorias_dibujar <- function(lz, espec, p, titulo_lamina = NULL) {
  E <- .std_comp("escala_unica"); azul <- .std_color("azul"); fl <- p$filas[[1]]; i <- fl$i
  # Lo que encabeza: la afirmación que el título no dice y, si es otro, el público de la barra.
  texto <- if (.lam_mismo_texto_alguno(p$texto, titulo_lamina)) "" else p$texto %||% ""
  if (nzchar(fl$actor) && !grepl(tolower(fl$actor), tolower(texto), fixed = TRUE)) texto <- if (nzchar(texto)) paste0(texto, " (", tolower(fl$actor), ")") else fl$actor
  G <- .lam_escala_categorias_geom(espec, i, texto); y_txt <- .std_geom("zona_datos_y0")
  if (nzchar(texto)) .lam_txt(lz, texto, G$x0 - .LAM_SANGRIA_TXT, y_txt, G$w_txt, G$h_txt, E$texto_pt, azul, bold = TRUE, nombre = "pregunta")
  casos <- isTRUE(espec$mostrar_respuestas)
  if (casos) .lam_txt(lz, .lam_n_respuestas(fl$valid), G$x0 - .LAM_SANGRIA_TXT, y_txt + max(0, G$h_txt - 0.04), 3, 0.26, .std_pt("n"), .std_color("texto_tenue"), nombre = "respuestas")
  pt_c <- .std_pt("cifra"); hc <- pt_c * 1.25 / 72 + 0.05
  for (j in seq_along(G$k)) {
    k <- G$k[j]; yc <- G$y0 + (j - 0.5) * G$fila; yb <- yc - G$g / 2; bw <- if (isTRUE(G$seg$dibujar[k])) G$wb * G$seg$ancho[k] else 0
    h <- G$lin[j] * G$pt * 1.2 / 72 + 0.1
    .lam_txt(lz, G$rot[j], G$x0, yc - h / 2, G$wlab, h, G$pt, azul, align = "right", nombre = "rotulo")
    .lam_barras_pista(lz, G$xb, yb, G$wb, G$g)
    if (bw > 0.004) .lam_caja(lz, G$xb, yb, bw, G$g, G$seg$color[k], nombre = "barra", borde = NA)
    cifra <- G$seg$cifra[k]; if (!nzchar(cifra)) cifra <- "0%"
    .lam_cifra_barra(lz, cifra, G$xb, bw + 0.02, yc - hc / 2, hc, pt_c, azul, G$seg$color[k], x_tope = G$xb + G$wb, w_fuera = 1, bold = TRUE, nombre = "cifra")
  }
  filas <- which(G$k %in% match(espec$box$cols, espec$categorias$col))
  if (length(filas) && !is.null(espec$box$unidades)) .lam_escala_categorias_llave(lz, espec, i, G, G$y0 + (min(filas) - 0.5) * G$fila - G$g / 2, G$y0 + (max(filas) - 0.5) * G$fila + G$g / 2)
  invisible(lz)
}

#' La llave del box a la derecha de sus barras, con su rótulo y su cifra
#' @keywords internal
.lam_escala_categorias_llave <- function(lz, espec, i, G, arriba, abajo) {
  verde <- .color_top_two_box(espec); g <- 0.02; x <- G$xb + G$wb + 0.1; ym <- (arriba + abajo) / 2
  .lam_caja(lz, x, arriba, 0.12, g, verde, nombre = "llave")
  .lam_caja(lz, x, abajo - g, 0.12, g, verde, nombre = "llave")
  .lam_caja(lz, x + 0.12 - g, arriba, g, abajo - arriba, verde, nombre = "llave")
  .lam_caja(lz, x + 0.12, ym - g / 2, 0.1, g, verde, nombre = "llave")
  xt <- x + 0.22
  .lam_txt(lz, .lam_rotulo_box(espec$box$rotulo %||% .PPT_ROTULO_TOP_TWO_BOX), xt, ym - 0.29, G$w_box, 0.28, .std_pt("rotulo_top_two_box"), verde, bold = TRUE, nombre = "box:rotulo")
  .lam_txt(lz, as.character(espec$box$cifras[i]), xt, ym - 0.04, G$w_box, 0.32, .std_pt("cifra"), verde, bold = TRUE, nombre = "box:cifra")
  casos <- if (isTRUE(espec$mostrar_respuestas) && .lam_base_chica(espec)) .lam_casos_texto(espec$box, espec, i)   # con base chica, "x de y"
  if (!is.null(casos)) .lam_txt(lz, casos, xt, ym + 0.28, G$w_box, 0.24, .std_pt("n"), .std_color("texto_tenue"), nombre = "box:casos")
  invisible(lz)
}
