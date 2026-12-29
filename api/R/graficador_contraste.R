# Contraste de públicos: el dumbbell del resumen ejecutivo (ADR 0134)
# ===================================================================
#
# `graficar_dumbbell(estilo = "resumen")` llega aquí. La metodología vive en `.espec_contraste()`
# (graficos_espec_contraste.R) y la lámina nativa en `.lam_laminas_contraste()` (lamina_contraste.R); este archivo
# sólo dibuja la misma especificación con ggplot, para el Word y para la lámina que no cabe en nativo.

#' Dibujo ggplot de una especificación `contraste/1`
#' @keywords internal
.graficar_contraste_gg <- function(espec, titulo = NULL, subtitulo = NULL, nota_pie = NULL, font_family = "Arial") {
  n <- length(espec$rotulos); k <- length(espec$grupos); dibujo <- .dif_dibujo(espec)
  if (identical(dibujo, "barras")) return(.graficar_diferencias_gg(espec, titulo, subtitulo, nota_pie, font_family))
  secc <- .cgr_secciones_de(espec$opciones, n); desde <- vapply(secc, `[[`, 0, "desde")
  centro <- n - seq_len(n) + 1 - 0.8 * vapply(seq_len(n), function(i) sum(desde <= i), 0L)
  poco <- .dif_pocos(espec); extremos <- identical(dibujo, "extremos")
  largo <- do.call(rbind, lapply(seq_len(k), function(j) {
    data.frame(fila = seq_len(n), grupo = espec$grupos[j], x = espec$valores[, j], y = centro, cifra = espec$cifras[, j], poco = poco[, j],
               stringsAsFactors = FALSE)
  }))
  largo$grupo <- factor(largo$grupo, levels = espec$grupos)
  oculta <- poco & identical(.dif_op(espec, "pocos_casos"), "ocultar"); largo <- largo[!oculta[cbind(largo$fila, as.integer(largo$grupo))], , drop = FALSE]   # "Sin cifra": ni punto ni cifra, como en la lámina
  eje <- espec$eje; ancho <- eje[["hi"]] - eje[["lo"]]
  formas_gg <- stats::setNames(unname(c(ellipse = 21, rect = 22, triangle = 24, diamond = 23)[espec$formas]), espec$grupos)
  con_base <- identical(espec$base_en %||% "tabla", "tabla")
  x_tabla <- eje[["hi"]] + ancho * c(0.18, if (con_base) 0.18 + 0.26 * seq_len(k))
  p <- ggplot2::ggplot()   # P10: sin bandas alternas, sobre el fondo de la lámina
  for (s in espec$separadores %||% integer(0)) {
    p <- p + ggplot2::geom_hline(yintercept = centro[s] - 0.5, linetype = "dashed", colour = .std_color("texto_tenue"), linewidth = 0.3)
  }
  visto <- espec$valores; visto[oculta] <- NA; quedan <- which(rowSums(!is.na(visto)) > 0L); visto <- visto[quedan, , drop = FALSE]
  seg <- data.frame(y = centro[quedan], x0 = apply(visto, 1, min, na.rm = TRUE), x1 = apply(visto, 1, max, na.rm = TRUE))
  p <- p + ggplot2::geom_segment(data = seg, ggplot2::aes(x = .data$x0, xend = .data$x1, y = .data$y, yend = .data$y),
                                 colour = .lam_aclarar(.std_color("no_sustantivo"), 0.35), linewidth = 1.4)
  # La cifra más baja va a la izquierda de su punto y la más alta, a la derecha; las del medio, encima (lamina_diferencias.R).
  orden <- stats::ave(largo$x + ifelse(largo$poco & extremos, NA, 0), largo$fila, FUN = function(v) rank(v, ties.method = "first", na.last = "keep"))
  tope <- stats::ave(orden, largo$fila, FUN = function(v) max(v, na.rm = TRUE))
  largo$lugar <- ifelse(!is.na(orden) & orden == 1, "izq", ifelse(!is.na(orden) & orden == tope, "der", "medio"))
  largo$relleno <- ifelse(largo$poco | (extremos & largo$lugar == "medio"), .std_color("no_sustantivo"), espec$colores[as.integer(largo$grupo)])
  ext <- largo[largo$lugar != "medio", ]; medio <- largo[largo$lugar == "medio", ]
  p <- p + ggplot2::geom_text(data = ext, ggplot2::aes(x = .data$x, y = .data$y, label = .data$cifra, hjust = ifelse(.data$lugar == "izq", 1.6, -0.6)),
                              size = 3, colour = .std_color("texto_suave"), family = font_family)
  if (extremos) p <- p + ggplot2::geom_text(data = ext, ggplot2::aes(x = .data$x, y = .data$y - 0.36, label = .data$grupo, hjust = ifelse(.data$lugar == "izq", 1, 0)),
                                            size = 2.6, colour = .std_color("texto_suave"), family = font_family)
  else if (nrow(medio)) {
    limites <- merge(medio, ext[, c("fila", "cifra")], by = c("fila", "cifra"))   # la cifra igual a la de un extremo ya se lee ahí
    medio <- medio[!paste(medio$fila, medio$cifra) %in% paste(limites$fila, limites$cifra), ]
    medio <- medio[order(medio$fila, medio$x), ]
    medio$xt <- stats::ave(medio$x, medio$fila, FUN = function(v) .dif_repartir(v, ancho * 0.045))
    p <- p + ggplot2::geom_text(data = medio, ggplot2::aes(x = .data$xt, y = .data$y + 0.36, label = .data$cifra), size = 2.8, colour = .std_color("texto_suave"), family = font_family)
  }
  if (length(secc)) p <- p + ggplot2::annotate("text", x = eje[["lo"]], y = centro[desde] + 0.9, label = vapply(secc, `[[`, "", "texto"), hjust = 0, size = 3.4,
                                               colour = .std_color("coral"), fontface = "bold", family = font_family)
  tabla <- data.frame(x = x_tabla[1], y = centro, t = espec$textos_diferencia, stringsAsFactors = FALSE)
  if (con_base) for (j in seq_len(k)) tabla <- rbind(tabla, data.frame(x = x_tabla[j + 1], y = centro, t = espec$bases[, j], stringsAsFactors = FALSE))
  if (isFALSE(espec$mostrar_diferencia)) tabla$t[seq_len(n)] <- ""
  alto_cab <- 0.9 + 0.8 * sum(desde == 1L)
  cab <- data.frame(x = x_tabla, y = max(centro) + alto_cab, t = c(if (isFALSE(espec$mostrar_diferencia)) "" else espec$encabezado_diferencia, if (con_base) espec$grupos), stringsAsFactors = FALSE)
  # El color de fuera de la escala (pocos casos, los demás públicos) se pinta aparte: la leyenda conserva el de cada público.
  gris <- largo$relleno != espec$colores[as.integer(largo$grupo)]
  p <- p +
    (if (any(gris)) ggplot2::geom_point(data = largo[gris, ], ggplot2::aes(x = .data$x, y = .data$y), shape = 21, fill = .std_color("no_sustantivo"), size = 2.8, colour = "white", stroke = 0.6)) +
    ggplot2::geom_point(data = largo[!gris, ], ggplot2::aes(x = .data$x, y = .data$y, fill = .data$grupo, shape = .data$grupo),
                        size = 3.6, colour = "white", stroke = 0.6, show.legend = !extremos) +
    ggplot2::geom_text(data = tabla, ggplot2::aes(x = .data$x, y = .data$y, label = .data$t), size = 3, colour = .std_color("texto_suave"), family = font_family) +
    ggplot2::geom_text(data = cab, ggplot2::aes(x = .data$x, y = .data$y, label = .data$t), size = 3, fontface = "bold",
                       colour = .std_color("texto_suave"), family = font_family) +
    ggplot2::scale_fill_manual(values = stats::setNames(espec$colores, espec$grupos), labels = espec$leyenda %||% espec$grupos, name = NULL) +
    ggplot2::scale_shape_manual(values = formas_gg, labels = espec$leyenda %||% espec$grupos, name = NULL) +
    ggplot2::scale_x_continuous(limits = c(eje[["lo"]], max(x_tabla) + ancho * 0.12), breaks = seq(eje[["lo"]], eje[["hi"]], by = eje[["paso"]]),
                                labels = function(x) paste0(x, "%"), expand = c(0, 0)) +
    # Los rótulos van partidos en una columna de 4 in y hasta tres líneas, con «…» si no caben: un enunciado entero de
    # 200 caracteres se quedaba con todo el ancho, el panel quedaba en negativo y rvg pintaba un rectángulo del color de
    # un grupo sobre la lámina, sin puntos (Arte, 2026-11-07).
    ggplot2::scale_y_continuous(breaks = centro, labels = .gg_rotulos_resumen(espec$rotulos, 4, 10, .gg_rotulos_max_lineas(n)),
                                expand = ggplot2::expansion(add = c(0.6, alto_cab + 0.4))) +
    ggplot2::coord_cartesian(clip = "off") +
    # La base de cada grupo va al pie de la lámina, abajo a la izquierda (`note_outside`), no dentro del dibujo.
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = NULL, x = NULL, y = NULL) +
    ggplot2::theme_minimal(base_family = font_family) +
    ggplot2::theme(legend.position = "top", legend.justification = "left",
                   panel.grid.minor = ggplot2::element_blank(), panel.grid.major.y = ggplot2::element_blank(),
                   panel.grid.major.x = ggplot2::element_line(colour = .PULSO_COLOR_GRID, linewidth = 0.3),
                   axis.text.y = ggplot2::element_text(colour = .std_color("azul"), size = 10, hjust = 1, lineheight = 0.95),
                   axis.text.x = ggplot2::element_text(colour = .std_color("texto_tenue"), size = 9),
                   plot.background = ggplot2::element_rect(fill = NA, colour = NA))
  attr(p, "pulso_espec") <- espec
  .graficar_contraste_nota(p, espec, nota_pie)
}

#' Quién menos quién va en el pie, como en la lámina nativa («Diferencia: Docentes menos Estudiantes, en puntos»)
#' @keywords internal
.graficar_contraste_nota <- function(p, espec, nota_pie) {
  nota <- .lam_unir_base(espec$nota_base, nota_pie, .dif_nota(espec, .contraste_sentido_nota(espec)))
  if (nzchar(nota)) attr(p, "note_outside") <- nota
  p
}

#' Barras de diferencia con ggplot, para el Word y para la lámina que no cabe en nativo (lamina_diferencias.R)
#' @keywords internal
.graficar_diferencias_gg <- function(espec, titulo = NULL, subtitulo = NULL, nota_pie = NULL, font_family = "Arial") {
  n <- length(espec$rotulos); azul <- .std_color("azul"); suave <- .std_color("texto_suave"); op <- espec$opciones %||% list()
  secc <- .cgr_secciones_de(op, n); desde <- vapply(secc, `[[`, 0, "desde")
  y <- n - seq_len(n) + 1 - 0.8 * vapply(seq_len(n), function(i) sum(desde <= i), 0L)
  L <- .dif_barras_limite(espec); lados <- .dif_barras_lados(espec); cifras <- isTRUE(.dif_op(espec, "cifras_publicos"))
  grande <- vapply(seq_len(n), function(i) .dif_grande(espec, i), TRUE); unico <- identical(.dif_op(espec, "color_diferencia"), "unico")
  oculta <- .dif_pocos(espec) & identical(op$pocos_casos, "ocultar")
  d <- data.frame(y = y, x = pmax(-L, pmin(L, espec$diferencia)), stringsAsFactors = FALSE)
  d$col <- ifelse(!grande, .lam_aclarar(.std_color("no_sustantivo"), 0.35), if (unico) op$color_barra_diferencia %||% azul else espec$colores[ifelse(d$x >= 0, 1L, 2L)])
  d$t <- if (isTRUE(.dif_op(espec, "signo_diferencia"))) espec$textos_diferencia else sub("^[+-]", "", espec$textos_diferencia)
  if (isFALSE(espec$mostrar_diferencia)) d$t <- ""
  x0 <- -L * 1.3; paso <- L * 0.42; xs <- x0 - paso * c(1.5, 0.5); izq <- if (cifras) x0 - 2 * paso else x0
  p <- ggplot2::ggplot(d, ggplot2::aes(y = .data$y))
  arriba <- max(y) + 0.5 + 0.8 * sum(desde == 1L)
  if (isTRUE(.dif_op(espec, "filas_alternas"))) p <- p + ggplot2::annotate("rect", xmin = izq, xmax = L * 1.3, ymin = y[seq(1, n, 2)] - 0.5, ymax = y[seq(1, n, 2)] + 0.5, fill = .lam_aclarar(.std_color("banda_clara"), 0.35))
  if (isTRUE(.dif_op(espec, "banda_diferencia"))) {
    u <- min(L, .dif_op(espec, "umbral_diferencia"))
    p <- p + ggplot2::annotate("rect", xmin = -u, xmax = u, ymin = min(y) - 0.5, ymax = arriba, fill = .std_color("banda_clara")) +
      ggplot2::annotate("text", x = 0, y = min(y) - 0.8, label = sprintf("Franja: menos de %s puntos", format(.dif_op(espec, "umbral_diferencia"), trim = TRUE)), size = 3, colour = suave, family = font_family)
  }
  p <- p + ggplot2::geom_tile(ggplot2::aes(x = .data$x / 2, width = abs(.data$x), fill = .data$col), height = c(fina = 0.32, media = 0.52, gruesa = 0.74)[[.dif_op(espec, "grosor_diferencia")]]) +
    ggplot2::geom_text(ggplot2::aes(x = .data$x, label = .data$t, hjust = ifelse(.data$x >= 0, -0.3, 1.3)), size = 3.4, colour = azul, fontface = "bold", family = font_family) +
    ggplot2::annotate("segment", x = 0, xend = 0, y = min(y) - 0.5, yend = arriba, colour = azul, linewidth = 0.5) +
    ggplot2::annotate("text", x = c(-1, 1) * L * 0.04, y = arriba + 0.35, label = stringr::str_wrap(lados, 24), hjust = c(1, 0), vjust = 0, lineheight = 0.95, size = 3.2, colour = suave, fontface = "bold", family = font_family)
  if (cifras) for (j in 1:2) p <- p +
    ggplot2::annotate("text", x = xs[j], y = y, label = ifelse(oculta[, j], "", espec$cifras[, j]), size = 3.4, colour = azul, family = font_family) +
    ggplot2::annotate("text", x = xs[j], y = arriba + 0.35, label = stringr::str_wrap(espec$grupos[j], 14), vjust = 0, lineheight = 0.95, size = 3.2, colour = azul, fontface = "bold", family = font_family)
  if (length(secc)) p <- p + ggplot2::annotate("text", x = izq, y = y[desde] + 0.9, label = vapply(secc, `[[`, "", "texto"), hjust = 0, size = 3.4, colour = .std_color("coral"), fontface = "bold", family = font_family)
  p <- p + ggplot2::scale_fill_identity() +
    ggplot2::scale_x_continuous(limits = c(izq, L * 1.3), expand = c(0, 0)) +
    ggplot2::scale_y_continuous(breaks = y, labels = .gg_rotulos_resumen(espec$rotulos, 4, 10, .gg_rotulos_max_lineas(n)), expand = ggplot2::expansion(add = c(0.6, 1.6))) +
    ggplot2::coord_cartesian(clip = "off") + ggplot2::labs(title = titulo, subtitle = subtitulo, x = NULL, y = NULL) +
    ggplot2::theme_minimal(base_family = font_family) +
    ggplot2::theme(panel.grid = ggplot2::element_blank(), axis.text.x = ggplot2::element_blank(), legend.position = "none",
                   axis.text.y = ggplot2::element_text(colour = azul, size = 10, hjust = 1, lineheight = 0.95), plot.background = ggplot2::element_rect(fill = NA, colour = NA))
  attr(p, "pulso_espec") <- espec
  .graficar_contraste_nota(p, espec, nota_pie)
}
