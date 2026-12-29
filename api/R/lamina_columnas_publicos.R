# =============================================================================
# lamina_columnas_publicos.R — una pregunta de escala en columnas: un panel por público
# =============================================================================
#
# Vista opcional (Gonzalo, 2026-12-29: "Es una vista opcional, aunque muy buena"). Cada público tiene su panel con una columna
# por respuesta, en el color que esa respuesta lleva en el resto del informe; todas las columnas miden con la misma escala. Las
# cifras, el Top Two Box y SIN INF son los de la barra apilada de la misma pregunta: esta lámina dibuja su especificación
# (`escala`, graficos_espec_escala.R) y no recalcula nada.

.COLUMNAS_MAX_PUBLICOS <- 5L

#' Lo que se dibuja de cada público, desde la especificación de la barra apilada
#' @param niveles Respuestas de la pregunta: `code` y `label`.
#' @param nombres,claves Nombre visible y clave de la base de cada fila.
#' @keywords internal
.espec_columnas <- function(e, nombres, claves, opciones = list(), nota = "", filas = NULL, niveles = NULL) {
  o <- if (is.null(filas)) seq_len(nrow(e$filas)) else filas; cat <- e$categorias; esp <- cat$especial %in% TRUE; dec <- e$redondeo$decimales %||% 0L
  pct <- e$unidades / 10^dec
  # Número de la respuesta: el código con que está en la base; si no es un número, su lugar en la escala.
  # Sale de la lista de la pregunta: una respuesta que nadie eligió no corre el número de las siguientes.
  cod <- as.character(niveles$code)[match(.contraste_clave(cat$rotulo), .contraste_clave(niveles$label))]
  if (anyNA(cod[!esp])) cod <- sub("^.*_", "", sub("^pct_", "", cat$col))
  if (!all(grepl("^[0-9]+$", cod[!esp]))) cod[!esp] <- as.character(seq_len(sum(!esp)))
  num <- suppressWarnings(as.numeric(cat$rotulo[!esp])); if (!anyNA(num)) cod[!esp] <- cat$rotulo[!esp]
  list(version = "sintesis_columnas/1", tipo = "sintesis_columnas", publicos = nombres, claves = claves, items = "", opciones = opciones, nota = nota,
       categorias = data.frame(rotulo = cat$rotulo[!esp], codigo = cod[!esp], color = cat$color[!esp], stringsAsFactors = FALSE),
       valores = pct[o, !esp, drop = FALSE], cifras = e$cifras[o, !esp, drop = FALSE],
       especiales = lapply(o, function(i) { j <- which(esp & e$unidades[i, ] > 0); paste(cat$rotulo[j], e$cifras[i, j]) }),
       casos = .espec_casos(e$filas)[o], box = if (is.null(e$box$cifras)) NULL else list(rotulo = e$box$rotulo, cifras = e$box$cifras[o], color = .color_top_two_box(e)))
}

#' Texto de los extremos: "1: totalmente en desacuerdo. 7: totalmente de acuerdo."
#' @keywords internal
.lam_columnas_extremos <- function(espec) {
  op <- espec$opciones %||% list(); c_ <- espec$categorias; k <- nrow(c_)
  if (!isTRUE(.cgr_valor(op, "mostrar_extremos")) || !identical(.cgr_valor(op, "neutras_etiquetas"), "codigo") || k < 2L) return("")
  ex <- c(1L, k); if (any(grepl("^[0-9]+$", c_$rotulo[ex]))) return("")
  minus <- function(x) if (grepl("^[[:upper:]]{2}", x)) x else paste0(tolower(substr(x, 1, 1)), substring(x, 2))
  paste0(paste0(c_$codigo[ex], ": ", vapply(c_$rotulo[ex], minus, "")), collapse = ". ")
}

#' @keywords internal
.lam_columnas_geom <- function(espec, titulo = NULL, sub = NULL) {
  g_ <- .std_geom; k <- length(espec$publicos); m <- nrow(espec$categorias); op <- espec$opciones %||% list()
  if (k < 1L || k > .COLUMNAS_MAX_PUBLICOS || m < 2L) return(NULL)
  x0 <- g_("margen_izq"); x1 <- g_("ancho") - g_("margen_der"); gap <- if (k > 3L) 0.35 else 0.5
  wp <- min(6, (x1 - x0 - gap * (k - 1)) / k); wc <- wp / m; if (wc < 0.22) return(NULL)
  x0 <- x0 + (x1 - x0 - wp * k - gap * (k - 1)) / 2
  y0 <- if (is.null(titulo)) g_("zona_datos_y0") else .lam_titulo_fin(titulo, sub) + .LAM_AIRE_BAJO_TITULO_IN
  y1 <- g_("contenido_y1") - 0.1
  nombres <- .cgr_nombres(op, espec$publicos, espec$claves); pn <- 13; con_n <- isTRUE(.cgr_valor(op, "casos_publico"))
  enc <- max(.lam_lineas_tinta(nombres, wp + 0.1, pn, TRUE)) * pn * 1.2 / 72 + (if (con_n) 0.22 else 0) + 0.12
  # Con la respuesta escrita bajo la columna, su letra baja hasta 9 pt; si no entra en cuatro líneas, va el número y se avisa.
  eti <- if (identical(.cgr_valor(op, "neutras_etiquetas"), "texto")) espec$categorias$rotulo else espec$categorias$codigo
  pe <- 12; ne <- 1L; aviso <- FALSE
  if (identical(.cgr_valor(op, "neutras_etiquetas"), "texto")) {
    ok <- FALSE
    for (pe in c(11, 10, 9)) {
      palabra <- max(vapply(strsplit(eti, "\\s+"), function(p) max(.lam_ancho_tinta(p, pe, FALSE)), 0)); ne <- max(.lam_lineas_tinta(eti, wc + 0.12, pe, FALSE))
      if (palabra <= wc - 0.1 && ne <= 4L) { ok <- TRUE; break }
    }
    if (!ok) { eti <- espec$categorias$codigo; pe <- 12; ne <- 1L; aviso <- TRUE }
  }
  h_eti <- ne * pe * 1.2 / 72 + 0.1
  con_box <- isTRUE(.cgr_valor(op, "mostrar_corte")) && !is.null(espec$box); con_esp <- any(lengths(espec$especiales) > 0L)
  pie <- h_eti + (if (con_box) 0.3 else 0) + (if (con_esp) 0.26 else 0) + (if (nzchar(.lam_columnas_extremos(espec))) 0.36 else 0)
  alto <- y1 - y0 - enc - pie - 0.3; if (alto < 1.2) return(NULL)
  pt <- if (wc >= 0.42) 12 else if (wc >= 0.36) 10.5 else 9
  list(x0 = x0, wp = wp, wc = wc, gap = gap, y0 = y0, enc = enc, yb = y0 + enc + 0.3 + alto, alto = alto, pt = pt, pn = pn, pe = pe, h_eti = h_eti, eti = eti, nombres = nombres,
       con_n = con_n, con_box = con_box, con_esp = con_esp, aviso = aviso, tope = max(espec$valores, 1, na.rm = TRUE))
}

#' @keywords internal
.lam_columnas_dibujar <- function(lz, espec, ge) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); m <- nrow(espec$categorias); a <- min(0.05, ge$wc * 0.08)
  if (ge$aviso) .pulso_aviso(.aviso_en_lamina("Las respuestas no caben bajo sus columnas: va el número de cada una."))
  y <- ge$yb + ge$h_eti
  for (j in seq_along(espec$publicos)) {
    x <- ge$x0 + (j - 1) * (ge$wp + ge$gap)
    .lam_encabezado_casos(lz, ge$nombres[j], if (ge$con_n && is.finite(espec$casos[j])) paste0("N = ", .base_n(espec$casos[j])) else "", x - 0.1, ge$y0, ge$wp + 0.2, ge$enc - 0.08, ge$pn, azul)
    for (i in seq_len(m)) {
      xc <- x + (i - 1) * ge$wc; h <- ge$alto * espec$valores[j, i] / ge$tope
      if (h > 0) .lam_caja(lz, xc + a, ge$yb - h, ge$wc - 2 * a, h, espec$categorias$color[i], nombre = "columnas:barra", borde = NA)
      .lam_txt(lz, espec$cifras[j, i], xc - 0.1, ge$yb - h - 0.29, ge$wc + 0.2, 0.28, ge$pt, azul, bold = TRUE, align = "center", nombre = "columnas:cifra")
      .lam_txt(lz, ge$eti[i], xc - 0.06, ge$yb + 0.02, ge$wc + 0.12, ge$h_eti, ge$pe, azul, align = "center", nombre = "columnas:respuesta")
    }
    .lam_linea(lz, x, ge$yb, x + ge$wp, ge$yb, .std_color("filete"), pt = 1, nombre = "columnas:base")
    if (ge$con_box) .lam_txt(lz, paste(espec$box$rotulo, espec$box$cifras[j]), x - 0.1, y, ge$wp + 0.2, 0.3, 13, espec$box$color, bold = TRUE, align = "center", nombre = "columnas:box")
    if (ge$con_esp && length(espec$especiales[[j]])) .lam_txt(lz, paste(espec$especiales[[j]], collapse = ", "), x - 0.1, y + (if (ge$con_box) 0.28 else 0), ge$wp + 0.2, 0.26, 11, suave, align = "center", nombre = "columnas:especial")
  }
  t <- .lam_columnas_extremos(espec)
  if (nzchar(t)) .lam_txt(lz, paste0(t, "."), .std_geom("margen_izq"), y + (if (ge$con_box) 0.3 else 0) + (if (ge$con_esp) 0.26 else 0) + 0.06, .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der"), 0.3, 12, azul, align = "center", nombre = "columnas:extremos")
  invisible(lz)
}

#' El mismo dibujo en ggplot, para el Word y el respaldo
#' @keywords internal
.columnas_gg <- function(espec, titulo = NULL, font_family = "Arial") {
  op <- espec$opciones %||% list(); m <- nrow(espec$categorias); k <- length(espec$publicos); nombres <- .cgr_nombres(op, espec$publicos, espec$claves)
  pie <- vapply(seq_len(k), function(j) paste(c(if (isTRUE(.cgr_valor(op, "mostrar_corte")) && !is.null(espec$box)) paste(espec$box$rotulo, espec$box$cifras[j]),
                                                 if (length(espec$especiales[[j]])) paste(espec$especiales[[j]], collapse = ", ")), collapse = "\n"), "")
  enc <- if (isTRUE(.cgr_valor(op, "casos_publico"))) paste0(nombres, "\nN = ", vapply(espec$casos, .base_n, "")) else nombres
  d <- expand.grid(j = seq_len(k), i = seq_len(m)); at <- cbind(d$j, d$i)
  d$v <- espec$valores[at]; d$t <- espec$cifras[at]; d$col <- espec$categorias$color[d$i]; d$panel <- factor(enc[d$j], levels = unique(enc))
  eti <- if (identical(.cgr_valor(op, "neutras_etiquetas"), "texto")) stringr::str_wrap(espec$categorias$rotulo, max(6, floor(60 / (k * m)))) else espec$categorias$codigo
  tp <- data.frame(panel = factor(enc, levels = unique(enc)), t = pie); tope <- max(d$v, 1)
  ex <- .lam_columnas_extremos(espec)
  p <- ggplot2::ggplot(d, ggplot2::aes(x = .data$i, y = .data$v)) + ggplot2::geom_col(ggplot2::aes(fill = .data$col), width = 0.9) +
    ggplot2::geom_text(ggplot2::aes(label = .data$t), vjust = -0.5, size = 3.2, fontface = "bold", colour = .std_color("azul"), family = font_family) +
    ggplot2::geom_text(data = tp, ggplot2::aes(x = (m + 1) / 2, y = -tope * 0.2, label = .data$t), inherit.aes = FALSE, size = 3.4, lineheight = 1, fontface = "bold", colour = espec$box$color %||% .std_color("texto_suave"), family = font_family) +
    ggplot2::facet_wrap(ggplot2::vars(.data$panel), nrow = 1L) + ggplot2::scale_fill_identity() +
    ggplot2::geom_text(data = expand.grid(i = seq_len(m), j = 1), ggplot2::aes(x = .data$i, y = -tope * 0.06, label = eti[.data$i]), inherit.aes = FALSE, size = 3, colour = .std_color("azul"), family = font_family) +
    ggplot2::scale_y_continuous(limits = c(-tope * 0.3, tope * 1.12), expand = c(0, 0)) + ggplot2::labs(title = titulo, caption = if (nzchar(ex)) paste0(ex, ".")) +
    .sintesis_tema(font_family) + ggplot2::theme(axis.text = ggplot2::element_blank(), axis.text.x = ggplot2::element_blank(), axis.text.y = ggplot2::element_blank(),
      strip.text = ggplot2::element_text(colour = .std_color("azul"), face = "bold", size = 11), plot.caption = ggplot2::element_text(hjust = 0.5))
  attr(p, "pulso_espec") <- espec
  p
}
