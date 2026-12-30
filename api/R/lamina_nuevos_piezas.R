# =============================================================================
# lamina_nuevos_piezas.R — dibujo de gn_tabla y gn_barras, nativo y de respaldo
# =============================================================================
#
# La geometría se calcula una vez, en pulgadas y para el rectángulo que toque (la lámina, un panel, la columna del Word), y
# la dibuja uno de dos lienzos: el nativo (`.lam_caja`, `.lam_txt`) o el de grid. Así la lámina, la vista previa y el
# documento no pueden discrepar.
#
# El gráfico empieza siempre en el mismo punto (`.gn_inicio()`): solo se corre si un rótulo no entra en su columna.

#' @keywords internal
.gn_color_celda <- function() .std_color("cebra")
#' @keywords internal
.gn_color_pista <- function() .lam_barras_pista_color()

# --- Los dos lienzos -------------------------------------------------------------------------------------------------

#' Lienzo nativo: escribe en el `.lam_lienzo()` de la lámina
#' @keywords internal
.gn_lienzo_nativo <- function(lz) list(
  caja = function(l, t, w, h, col, nombre) .lam_caja(lz, l, t, w, h, col, nombre = paste0("gn:", nombre), borde = NA),
  linea = function(x1, y1, x2, y2, col, pt = 0.75, nombre = "filete") .lam_linea(lz, x1, y1, x2, y2, col, pt, nombre = paste0("gn:", nombre)),
  # `t` y `h` son los de la tinta; el margen interno del cuadro (0.1 y 0.05 in) lo pone este lienzo.
  texto = function(s, l, t, w, h, pt, col, negrita = FALSE, alinear = "left", nombre = "texto", cola = NULL, cola_negrita = FALSE,
                   cola_pt = pt, cola_col = col, cola_italica = FALSE, debajo = FALSE) {
    .lam_txt(lz, s, l - 0.1, t - 0.05, w + 0.2, h + 0.1, pt, col, bold = negrita, align = alinear, nombre = paste0("gn:", nombre), anclaje = "ctr",
             una_linea = TRUE)
    if (length(cola) && !is.na(cola) && nzchar(cola)) .gn_cola(lz, cola, cola_pt, cola_col, cola_negrita, cola_italica, debajo)
  })

#' Agrega al último cuadro de texto un tramo con otra letra (los casos bajo el nombre, el porcentaje junto al puesto)
#' @keywords internal
.gn_cola <- function(lz, s, pt, col, negrita, italica, debajo) {
  k <- length(lz$formas); xml <- lz$formas[[k]]
  rpr <- regmatches(xml, regexpr("<a:rPr .*?</a:rPr>", xml, perl = TRUE))
  letra <- sub('sz="[0-9]+" b="[01]" i="0"', sprintf('sz="%d" b="%d" i="%d"', as.integer(round(pt * 100)), as.integer(negrita), as.integer(italica)), rpr)
  letra <- sub('<a:srgbClr val="[0-9A-Fa-f]{6}"/>', sprintf('<a:srgbClr val="%s"/>', .lam_hex(col)), letra)
  cola <- paste0(if (debajo) paste0("<a:br>", letra, "</a:br>"), "<a:r>", letra, "<a:t>",
                 .lam_xml_esc(.texto_espacio_duro(paste0(if (!debajo) "  ", s))), "</a:t></a:r>")
  lz$formas[[k]] <- sub("</a:p></p:txBody>", paste0(cola, "</a:p></p:txBody>"), xml, fixed = TRUE)
  invisible(lz)
}

#' Lienzo de grid: junta los grobs en pulgadas desde la esquina superior izquierda
#' @keywords internal
.gn_lienzo_grid <- function(alto) {
  e <- new.env(parent = emptyenv()); e$g <- list()
  pon <- function(g) e$g[[length(e$g) + 1L]] <- g
  inch <- function(x) grid::unit(x, "inches")
  letra <- function(pt, col, negrita, italica = FALSE) grid::gpar(
    fontsize = pt, col = col, fontfamily = .std_pt("fuente"), lineheight = 1,
    fontface = if (negrita && italica) "bold.italic" else if (negrita) "bold" else if (italica) "italic" else "plain")
  list(
    e = e,
    caja = function(l, t, w, h, col, nombre) if (w > 0 && h > 0) pon(grid::rectGrob(inch(l), inch(alto - t), inch(w), inch(h), just = c("left", "top"),
                                                                                gp = grid::gpar(fill = col, col = NA))),
    linea = function(x1, y1, x2, y2, col, pt = 0.75, nombre = "filete") pon(grid::segmentsGrob(inch(x1), inch(alto - y1), inch(x2), inch(alto - y2),
                                                                                gp = grid::gpar(col = col, lwd = pt * 96 / 72))),
    texto = function(s, l, t, w, h, pt, col, negrita = FALSE, alinear = "left", nombre = "texto", cola = NULL, cola_negrita = FALSE,
                     cola_pt = pt, cola_col = col, cola_italica = FALSE, debajo = FALSE) {
      j <- c(left = 0, center = 0.5, right = 1)[[alinear]]; x <- l + w * j; yc <- t + h / 2
      con <- length(cola) && !is.na(cola) && nzchar(cola)
      if (!con) return(pon(grid::textGrob(s, inch(x), inch(alto - yc), just = c(j, 0.5), gp = letra(pt, col, negrita))))
      if (debajo) {
        h1 <- .gn_nlin(s) * pt * 1.2 / 72; h2 <- cola_pt * 1.2 / 72; y1 <- yc - (h1 + h2) / 2
        pon(grid::textGrob(s, inch(x), inch(alto - y1 - h1 / 2), just = c(j, 0.5), gp = letra(pt, col, negrita)))
        pon(grid::textGrob(cola, inch(x), inch(alto - y1 - h1 - h2 / 2), just = c(j, 0.5), gp = letra(cola_pt, cola_col, cola_negrita, cola_italica)))
      } else {
        w1 <- .lam_ancho_tinta(s, pt, negrita); w2 <- .lam_ancho_tinta(paste0("  ", cola), cola_pt, cola_negrita); x0 <- x - (w1 + w2) * j
        pon(grid::textGrob(s, inch(x0), inch(alto - yc), just = c(0, 0.5), gp = letra(pt, col, negrita)))
        pon(grid::textGrob(cola, inch(x0 + w1 + w2), inch(alto - yc), just = c(1, 0.5), gp = letra(cola_pt, cola_col, cola_negrita, cola_italica)))
      }
    })
}

#' El gráfico de respaldo: un grob que calcula su geometría al dibujarse, con el tamaño real de su caja
#' @keywords internal
.gn_ggplot <- function(espec) {
  g <- grid::gTree(espec = espec, cl = "gn_grob", name = "gn")
  ggplot2::ggplot() + ggplot2::theme_void() + ggplot2::annotation_custom(g)
}

#' @exportS3Method grid::makeContent
#' @keywords internal
makeContent.gn_grob <- function(x) {
  w <- grid::convertWidth(grid::unit(1, "npc"), "inches", valueOnly = TRUE)
  h <- grid::convertHeight(grid::unit(1, "npc"), "inches", valueOnly = TRUE)
  d <- .gn_lienzo_grid(h)
  .gn_dibujar(d, x$espec, c(0.02, 0.02, w - 0.04, h - 0.04), forzar = TRUE)
  grid::setChildren(x, do.call(grid::gList, d$e$g))
}

# --- Medidas comunes -------------------------------------------------------------------------------------------------

#' @keywords internal
.gn_nlin <- function(s) lengths(strsplit(paste0(s, " "), "\n", fixed = TRUE))
#' @keywords internal
.gn_partir <- function(s, w, pt, negrita = FALSE) vapply(as.character(s), function(x) .lam_partir_tinta(x, w + 0.22, pt, negrita), "", USE.NAMES = FALSE)
#' Una palabra larga dividida con guion entre sílabas, si no entra en `w`
#'
#' Se corta entre una vocal y la consonante que abre la sílaba siguiente ("institucio-nales"), con cuatro letras o más a cada
#' lado, y solo en palabras de más de 12 letras. Si ningún corte sirve, la palabra queda entera.
#' @keywords internal
.gn_dividir_palabra <- function(p, w, pt) {
  if (nchar(p) <= 12L || !grepl("^[[:alpha:]]+[[:punct:]]?$", p) || .lam_ancho_tinta(p, pt, TRUE) <= w) return(p)
  i <- as.integer(gregexpr("[aeiouáéíóúü](?=[bcdfgjklmnñprstvz][aeiouáéíóú])", p, perl = TRUE)[[1]])
  i <- i[i >= 4L & nchar(p) - i >= 4L]
  i <- i[.lam_ancho_tinta(paste0(substring(p, 1, i), "-"), pt, TRUE) <= w & .lam_ancho_tinta(substring(p, i + 1L), pt, TRUE) <= w]
  if (length(i)) paste0(substr(p, 1L, max(i)), "- ", substring(p, max(i) + 1L)) else p
}

#' Un encabezado de columna partido: también tras la barra de "Correo/WhatsApp" y, con `dividir`, entre sílabas de una palabra
#' que no entra
#' @keywords internal
.gn_partir_encabezado <- function(s, w, pt, dividir = FALSE) {
  con <- grepl("[^ ]/[^ ]", s)
  if (dividir) s <- vapply(strsplit(as.character(s), " ", fixed = TRUE), function(p) paste(vapply(p, .gn_dividir_palabra, "", w = w, pt = pt), collapse = " "), "")
  out <- .gn_partir(gsub("/(?=[^ ])", "/ ", s, perl = TRUE), w, pt, TRUE)
  ifelse(con, gsub("/ ", "/", out, fixed = TRUE), out)
}
#' @keywords internal
.gn_alto_lin <- function(n, pt) n * pt * 1.2 / 72

#' Dónde empieza el gráfico y con qué letra van sus rótulos
#'
#' A todo el ancho de la lámina rige el inicio común y sus escalones (lamina_inicio.R): se corre solo si algún rótulo pasa
#' de dos líneas o tiene una palabra más ancha que su columna. En una caja más angosta (dos o más gráficos por lámina,
#' Word) la columna es una fracción de su ancho.
#' @param max_x Hasta dónde puede llegar el inicio para que las columnas o los paneles conserven su ancho mínimo.
#' @param reserva Ancho que ocupa otra columna entre el rótulo y el gráfico (los casos, el nombre del grupo).
#' @return `list(w, pt, txt)`: ancho de la columna de rótulos (sin la reserva), letra y rótulos ya partidos.
#' @keywords internal
.gn_inicio <- function(rotulos, ancho, reserva = 0, negrita = FALSE, fijo = min(3, 0.3 * ancho), tope = 0.42 * ancho, lineas = 2L,
                       pts = c(13, 12, 11, 10), comun = .gn_a_lo_ancho(ancho), max_x = Inf) {
  negrita <- rep_len(negrita, length(rotulos))
  mide <- function(w, pt) {
    txt <- vapply(seq_along(rotulos), function(i) .gn_partir(rotulos[i], w, pt, negrita[i]), "")
    lin <- unlist(strsplit(paste0(txt, ""), "\n", fixed = TRUE))
    list(w = w, pt = pt, txt = txt, ok = max(.gn_nlin(txt)) <= lineas && (!length(lin) || max(.lam_ancho_tinta(lin, pt, any(negrita))) <= w + 0.01))
  }
  borde <- .std_geom("ancho") - .std_geom("margen_der") - ancho
  pasos <- if (comun) c(.lam_inicio_corto(), .lam_inicio_pasos()) - borde else unique(seq(fijo, max(fijo, tope), length.out = 6L))
  if (any(pasos > max_x)) pasos <- c(pasos[pasos < max_x], max_x)
  # El inicio corto es para rótulos cortos: ahí ninguno se parte en dos líneas ni baja de 12 puntos.
  corto <- comun & pasos < .lam_inicio_x() - borde - 0.01 & pasos < max(pasos)
  for (i in seq_along(pasos)) for (pt in if (i <= sum(corto) + 1L && length(pasos) > 1L) pts[pts >= 12 | ancho < 7] else pts) {
    m <- mide(max(0.4, pasos[i] - reserva - 0.15), pt)
    if (m$ok && (!corto[i] || max(.gn_nlin(m$txt)) == 1L)) return(m)
  }
  # Ni en su columna más ancha: la letra baja y, si aun así una palabra no entra, la columna cede lo que le falta.
  lineas <- max(lineas, 3L)
  for (pt in c(9, 8, 7)) { m <- mide(m$w, pt); if (m$ok) return(m) }
  largo <- unlist(strsplit(as.character(rotulos), "[[:space:]]+"))
  if (length(largo)) m <- mide(max(m$w, max(.lam_ancho_tinta(largo, 8, any(negrita))) + 0.02), 8)
  m
}

#' Filas de la leyenda, centradas en su ancho
#' @keywords internal
.gn_leyenda_geo <- function(ley, w) {
  if (is.null(ley)) return(list(h = 0))
  if (identical(ley$tipo, "escala")) return(list(h = 0.56))
  for (pt in c(12, 11, 10, 9)) {
    wi <- 0.26 + .lam_ancho_tinta(ley$rotulos, pt) + 0.3; fila <- integer(length(wi)); f <- 1L; x <- 0
    for (i in seq_along(wi)) { if (x > 0 && x + wi[i] - 0.3 > w) { f <- f + 1L; x <- 0 }; fila[i] <- f; x <- x + wi[i] }
    if (f <= 2L) break
  }
  list(h = f * 0.27, wi = wi, fila = fila, pt = pt)
}

#' @keywords internal
.gn_leyenda <- function(d, ley, x, y, w) {
  if (is.null(ley)) return(invisible(NULL))
  suave <- .std_color("texto_suave")
  if (identical(ley$tipo, "escala")) {
    # Una franja continua con sus cortes debajo y su nombre a la izquierda.
    k <- length(ley$colores); wt <- if (nzchar(ley$titulo)) .lam_ancho_tinta(ley$titulo, 11) + 0.2 else 0
    we <- min(0.62 * k, w - wt); x0 <- x + (w - wt - we) / 2
    if (wt > 0) d$texto(ley$titulo, x0, y, wt - 0.2, 0.2, 11, suave, nombre = "leyenda_titulo")
    for (i in seq_len(k)) d$caja(x0 + wt + (i - 1) * we / k, y + 0.02, we / k + 0.004, 0.16, ley$colores[i], "leyenda_tramo")
    for (i in seq_along(ley$cortes)) if (nzchar(ley$cortes[i])) {
      d$texto(ley$cortes[i], x0 + wt + (i - 1) * we / k - 0.3, y + 0.22, 0.6, 0.18, 10, suave, alinear = "center", nombre = "leyenda_corte")
    }
    return(invisible(NULL))
  }
  g <- .gn_leyenda_geo(ley, w)
  for (f in unique(g$fila)) {
    i <- which(g$fila == f); xx <- x + (w - (sum(g$wi[i]) - 0.3)) / 2
    for (j in i) {
      yy <- y + (f - 1) * 0.27
      d$caja(xx, yy + 0.045, 0.14, 0.14, ley$colores[j], "leyenda_color")
      d$texto(ley$rotulos[j], xx + 0.22, yy, g$wi[j] - 0.5, 0.23, g$pt, .std_color("azul"), nombre = "leyenda")
      xx <- xx + g$wi[j]
    }
  }
  invisible(NULL)
}

#' Dibuja la especificación dentro de `caja` = c(x, y, ancho, alto)
#' @return El `y` donde termina.
#' @keywords internal
.gn_dibujar <- function(d, espec, caja, forzar = FALSE) {
  if (identical(espec$tipo, "gn_tabla")) .gn_tabla_dibujar(d, espec, caja, forzar) else .gn_barras_dibujar(d, espec, caja, forzar)
}

# --- Tabla -----------------------------------------------------------------------------------------------------------

#' @keywords internal
.gn_tabla_geo <- function(espec, w, h) {
  nc <- length(espec$columnas$rotulo); nf <- nrow(espec$filas)
  wn <- if (isTRUE(espec$con_n)) 0.62 else 0
  mejor <- NULL
  # Si los encabezados bajan de 11 puntos, los rótulos de fila ceden ancho a las columnas: se leen bien en dos líneas.
  for (tope in unique(pmax(0.24 * w, c(w - 0.95 * nc, 0.34 * w, 0.28 * w)))) {
    ini <- .gn_inicio(espec$filas$rotulo, w, reserva = wn, negrita = espec$filas$total, lineas = if (nf > 12L) 1L else 2L, max_x = tope)
    x0 <- ini$w + 0.15 + wn; wc <- (w - x0) / nc
    # Antes de dividir una palabra se prueba con un punto menos; antes de bajar de 10 puntos, se divide.
    for (i in 1:6) {
      pt <- c(12, 11, 11, 10, 9, 8)[i]
      enc <- .gn_partir_encabezado(espec$columnas$rotulo, wc - 0.06, pt, dividir = i > 2L)
      entra <- max(.lam_ancho_tinta(unlist(strsplit(enc, "\n", fixed = TRUE)), pt, TRUE)) <= wc - 0.02
      if (entra && max(.gn_nlin(enc)) <= (if (pt > 10) 4L else 5L)) break
    }
    if (is.null(mejor) || (pt > mejor$pt && ini$pt >= 11)) mejor <- list(ini = ini, x0 = x0, wc = wc, pt = pt, enc = enc)
    if (mejor$pt >= 11) break
  }
  ini <- mejor$ini; x0 <- mejor$x0; wc <- mejor$wc; pt <- mejor$pt; enc <- mejor$enc
  con_casos <- any(is.finite(espec$columnas$n)); con_franja <- any(!is.na(espec$columnas$color))
  h_enc <- .gn_alto_lin(max(.gn_nlin(enc)), pt) + (if (con_casos) .gn_alto_lin(1, .lam_secundario()$pt) else 0) + (if (con_franja) 0.13 else 0.06)
  ley <- .gn_leyenda_geo(espec$leyenda, w); h_ley <- if (ley$h > 0) ley$h + 0.2 else 0
  hueco <- if (any(espec$filas$total)) 0.08 else 0
  fila <- min(0.54, (h - h_enc - h_ley - hueco) / nf)
  list(ini = ini, wn = wn, x0 = x0, wc = wc, pt_enc = pt, enc = enc, h_enc = h_enc, con_casos = con_casos, con_franja = con_franja, h_ley = h_ley,
       hueco = hueco, fila = fila, alto = h_enc + nf * fila + hueco + h_ley, minima = max(.gn_nlin(ini$txt)) * min(10.5, ini$pt) * 1.2 / 72 + 0.03)
}

#' @keywords internal
.gn_tabla_dibujar <- function(d, espec, caja, forzar = FALSE) {
  x <- caja[1]; w <- caja[3]; G <- .gn_tabla_geo(espec, w, caja[4]); nf <- nrow(espec$filas); nc <- length(G$enc)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  y <- caja[2] + max(0, caja[4] - G$alto) / 2
  xc <- x + G$x0 + (seq_len(nc) - 1) * G$wc; h_txt <- G$h_enc - (if (G$con_franja) 0.13 else 0.06)
  n_txt <- .lam_n_texto(espec$columnas$n)
  for (j in seq_len(nc)) {
    ht <- .gn_alto_lin(.gn_nlin(G$enc[j]), G$pt_enc) + if (G$con_casos) .gn_alto_lin(1, .lam_secundario()$pt) else 0
    d$texto(G$enc[j], xc[j], y + h_txt - ht, G$wc, ht, G$pt_enc, azul, TRUE, "center", "columna", cola = n_txt[j], cola_pt = .lam_secundario()$pt, cola_col = suave,
            cola_italica = TRUE, debajo = TRUE)
    if (G$con_franja) d$caja(xc[j] + 0.02, y + h_txt + 0.04, G$wc - 0.04, 0.05, espec$columnas$color[j], "franja")
  }
  if (nzchar(espec$enc_filas %||% "")) {
    e <- .gn_partir(espec$enc_filas, G$ini$w, 11); he <- .gn_alto_lin(.gn_nlin(e), 11)
    d$texto(e, x, y + h_txt - he, G$ini$w, he, 11, suave, FALSE, "right", "encabezado_filas")
  }
  if (G$wn > 0) d$texto(espec$enc_n %||% "N", x + G$ini$w + 0.05, y + h_txt - .gn_alto_lin(1, 11), G$wn, .gn_alto_lin(1, 11), 11, suave, FALSE, "center", "encabezado_casos")
  y <- y + G$h_enc
  pt <- max(7, min(13, floor((G$fila - 0.03) * 72 / 1.2))); hay_cola <- !is.null(espec$cola)
  muestra <- if (hay_cola) paste0(espec$texto, "  ", espec$cola) else espec$texto
  while (pt > 7 && max(.lam_ancho_tinta(muestra, pt, TRUE)) > G$wc - 0.08) pt <- pt - 0.5
  pt_rot <- min(G$ini$pt, max(7, floor((G$fila - 0.02) * 72 / 1.2 / max(.gn_nlin(G$ini$txt)))))
  sep <- min(0.04, 0.1 * G$fila)
  for (i in seq_len(nf)) {
    tot <- espec$filas$total[i]; lleno <- tot && isTRUE(espec$total_lleno)
    if (lleno) d$caja(x, y + sep / 2, G$x0 + sep / 2, G$fila - sep, azul, "fila_total")
    tinta <- if (lleno) "#FFFFFF" else azul; dx <- if (isTRUE(espec$total_lleno)) 0.08 else 0
    d$texto(G$ini$txt[i], x + dx, y, G$ini$w - dx, G$fila, pt_rot, tinta, tot, "right", "fila")
    if (G$wn > 0) d$texto(.dumbbell_fmt_casos(espec$filas$n[i]), x + G$ini$w + 0.05, y, G$wn, G$fila, min(11, pt), if (lleno) "#FFFFFF" else suave, FALSE, "center", "casos")
    for (j in seq_len(nc)) {
      col <- espec$fondo[i, j]
      if (is.na(col)) next
      d$caja(xc[j] + sep / 2, y + sep / 2, G$wc - sep, G$fila - sep, col, "celda")
      if (!nzchar(espec$texto[i, j])) next
      tc <- .lam_texto_sobre(col)
      d$texto(espec$texto[i, j], xc[j], y, G$wc, G$fila, pt, tc, espec$negrita[i, j], "center", "cifra", cola = if (hay_cola) espec$cola[i, j])
    }
    y <- y + G$fila + if (tot) G$hueco else 0
  }
  if (G$h_ley > 0) .gn_leyenda(d, espec$leyenda, x, y + 0.2, w)
  invisible(y + G$h_ley)
}

#' ¿El gráfico ocupa la lámina de margen a margen?
#' @keywords internal
.gn_a_lo_ancho <- function(ancho) .lam_inicio_rige(.std_geom("margen_izq"), ancho)

# --- Barras ----------------------------------------------------------------------------------------------------------

#' @keywords internal
.gn_barras_geo <- function(espec, w, h) {
  nf <- nrow(espec$filas); P <- length(espec$tramos)
  sec <- espec$secciones; con_sec <- !is.null(sec); con_n <- any(is.finite(espec$filas$n))
  vacias <- all(!nzchar(espec$filas$rotulo))
  der <- espec$derecha; w_der <- 0; enc_der <- NULL
  if (length(der)) {
    enc_der <- lapply(der, function(k) {
      wt <- max(.lam_ancho_tinta(k$textos, 13, isTRUE(k$negrita))) + 0.2
      we <- if (nzchar(k$titulo)) max(1.1, max(.lam_ancho_tinta(strsplit(k$titulo, "\\s+")[[1]], 11, TRUE)) + 0.1) else 0
      wk <- min(max(wt, we), 0.22 * w); list(w = wk, txt = if (nzchar(k$titulo)) .gn_partir(k$titulo, wk - 0.08, 11, TRUE) else "")
    })
    w_der <- sum(vapply(enc_der, `[[`, 0, "w")) + 0.15
  }
  entre <- 0.22; max_x <- max(0.24 * w, w - w_der - (P - 1) * entre - P * (if (P > 1L) 1.35 else 2))
  # Con grupos hay dos columnas a la izquierda.
  ws <- 0; sec_txt <- NULL
  if (con_sec) {
    # Sin rótulos de fila, el nombre del grupo ocupa toda la columna; con ellos, las dos suman la del inicio común.
    # La del grupo mide lo que pide su nombre: así, con rótulos cortos, el gráfico puede empezar más a la izquierda.
    propio <- max(.lam_ancho_tinta(sec$titulo, 13, TRUE), if (any(nzchar(sec$detalle))) .lam_ancho_tinta(sec$detalle, 11, FALSE)) + 0.17
    sm <- .gn_inicio(sec$titulo, w, reserva = if (vacias) 0.15 else 0, negrita = TRUE, fijo = if (vacias) min(3, 0.3 * w) else min(0.17 * w, propio),
                     tope = 0.24 * w, lineas = 3L, comun = vacias && .gn_a_lo_ancho(w), max_x = if (vacias) max_x else Inf)
    ws <- sm$w + 0.15; sec_txt <- sm
  }
  ini <- .gn_inicio(espec$filas$rotulo, w, reserva = ws, negrita = con_n, fijo = if (con_sec) ws + 0.19 * w else min(3, 0.3 * w),
                    tope = if (con_sec) ws + 0.3 * w else 0.42 * w, max_x = max_x)
  if (con_sec && vacias) ini$w <- 0
  x0 <- ws + ini$w + 0.15
  wp <- (w - x0 - w_der - (P - 1) * entre) / P
  w_cif <- if (identical(espec$cifra, "derecha")) 0.56 else 0
  h_enc <- 0; enc <- NULL; pt_enc <- 13
  if (P > 1L) {
    for (pt_enc in c(13, 12, 11, 10, 9)) {
      enc <- .gn_partir(espec$paneles$rotulo, wp, pt_enc, TRUE)
      if (max(.gn_nlin(enc)) <= 3L && max(.lam_ancho_tinta(unlist(strsplit(enc, "\n", fixed = TRUE)), pt_enc, TRUE)) <= wp + 0.02) break
    }
    h_enc <- .gn_alto_lin(max(.gn_nlin(enc)), pt_enc) + .gn_alto_lin(1, .lam_secundario()$pt) + 0.2
  } else if (length(der) && any(nzchar(vapply(enc_der, `[[`, "", "txt")))) {
    h_enc <- .gn_alto_lin(max(.gn_nlin(vapply(enc_der, `[[`, "", "txt"))), 11) + 0.08
  }
  ley <- .gn_leyenda_geo(espec$leyenda, w); h_ley <- if (ley$h > 0) ley$h + 0.25 else 0
  saltos <- if (con_sec) max(espec$filas$seccion) - 1L else sum(espec$filas$separada); hueco <- 0.18
  # Una sección de una fila con el nombre en dos líneas o con subtotal necesita alto para su texto.
  fila_max <- if (con_n) 0.82 else if (P > 1L) 0.7 else 0.66
  fila <- min(fila_max, (h - h_enc - h_ley - saltos * hueco) / nf)
  minima <- max(max(.gn_nlin(ini$txt)) * min(11, ini$pt) * 1.2 / 72 + (if (con_n) .gn_alto_lin(1, .lam_secundario()$pt) else 0) + 0.04, 0.24)
  list(ini = ini, ws = ws, sec = sec_txt, x0 = x0, der = enc_der, w_der = w_der, wp = wp, entre = entre, w_cif = w_cif, enc = enc, pt_enc = pt_enc,
       h_enc = h_enc, h_ley = h_ley, hueco = hueco, fila = fila, con_n = con_n, con_sec = con_sec, minima = minima,
       alto = h_enc + nf * fila + saltos * hueco + h_ley)
}

.GN_PT_CHICA <- 9

#' Los tamaños, de `pt` hacia abajo, con que una cifra cabe en un tramo de `a` pulgadas
#' @keywords internal
.gn_cabe_en_tramo <- function(t, a, pt) which(.lam_ancho_tinta(rep(t, 4), pt - 0:3, TRUE) <= a - 0.05)

#' ¿Alguna cifra de las barras por tramos no cabe en el suyo?
#' @keywords internal
.gn_hay_chicas <- function(espec, largo, pt) any(vapply(espec$tramos, function(M) {
  if (NCOL(M) < 2L) return(FALSE)
  v <- as.numeric(M); v <- v[is.finite(v)]; v <- v[.gn_ent(v) > 0]
  any(vapply(v, function(p) !length(.gn_cabe_en_tramo(.gn_pct(p), largo * min(1, p), pt)), TRUE))
}, TRUE))

.GN_BARRA_CON_CIFRA_ENCIMA <- 0.24
.GN_AIRE_CIFRA_ENCIMA <- 0.1
.GN_FILA_CON_CIFRA_ENCIMA <- 0.54   # barra, aire y la línea de la cifra

#' El grosor de la barra, y si la fila tiene lugar para las cifras que no caben en su tramo
#'
#' Suben con una guía solo si la barra conserva su grosor de lectura y queda aire con la fila de arriba. En una lámina con
#' muchas filas no se escriben: flotarían entre dos barras (Gonzalo, 2026-12-29). Las cifras de las columnas de la derecha
#' se miden con la fila, no con la barra que cedió su alto.
#' @return `list(b, pt, sube, pt_columna, omite)`.
#' @keywords internal
.gn_grosor <- function(espec, fila, largo) {
  b <- min(0.4, 0.68 * fila); pt_de <- function(b) max(7, min(13, floor(b * 72 / 1.05)))
  out <- list(b = b, pt = pt_de(b), sube = 0, pt_columna = pt_de(b), omite = FALSE)
  if (!.gn_hay_chicas(espec, largo, out$pt)) return(out)
  alto <- .gn_alto_lin(1, .GN_PT_CHICA) + 0.03; b2 <- min(b, fila - alto - .GN_AIRE_CIFRA_ENCIMA)
  if (b2 < .GN_BARRA_CON_CIFRA_ENCIMA) { out$omite <- TRUE; return(out) }
  out$b <- b2; out$pt <- pt_de(b2); out$sube <- alto
  out
}

#' Las cifras que no caben en su tramo, sobre la barra y con su guía; `fuera`: centro de cada tramo, con la cifra de nombre
#' @keywords internal
.gn_cifras_chicas <- function(d, fuera, x0, x1, yb, alto) {
  n <- length(fuera); if (!n) return(invisible(NULL))
  t <- names(fuera); w <- .lam_ancho_tinta(t, .GN_PT_CHICA, TRUE); paso <- 0.06; x <- fuera - w / 2
  for (i in seq_len(n)[-1]) x[i] <- max(x[i], x[i - 1L] + w[i - 1L] + paso)
  tope <- x1; for (i in rev(seq_len(n))) { x[i] <- min(x[i], tope - w[i]); tope <- x[i] - paso }
  h <- .gn_alto_lin(1, .GN_PT_CHICA)
  for (i in seq_len(n)) {
    d$linea(fuera[i], yb, x[i] + w[i] / 2, yb - (alto - h) - 0.02, .std_color("tenue"), 0.5, "guia")
    d$texto(t[i], x[i], yb - alto, w[i], h, .GN_PT_CHICA, .std_color("azul"), TRUE, "center", "cifra")
  }
}

#' @keywords internal
.gn_barras_dibujar <- function(d, espec, caja, forzar = FALSE) {
  x <- caja[1]; w <- caja[3]; G <- .gn_barras_geo(espec, w, caja[4]); F <- espec$filas; nf <- nrow(F); P <- length(espec$tramos)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); filete <- .std_color("filete"); pista <- .gn_color_pista()
  y <- caja[2] + max(0, caja[4] - G$alto) / 2
  xp <- x + G$x0 + (seq_len(P) - 1) * (G$wp + G$entre); largo <- G$wp - G$w_cif; xd <- x + w - G$w_der + 0.15
  if (P > 1L) {
    n_txt <- .lam_n_texto(espec$paneles$n)
    for (j in seq_len(P)) {
      ht <- .gn_alto_lin(.gn_nlin(G$enc[j]), G$pt_enc) + .gn_alto_lin(1, .lam_secundario()$pt)
      d$texto(G$enc[j], xp[j], y + G$h_enc - 0.2 - ht, G$wp, ht, G$pt_enc, azul, TRUE, "left", "panel", cola = n_txt[j], cola_pt = .lam_secundario()$pt, cola_col = suave,
              cola_italica = TRUE, debajo = TRUE)
      d$caja(xp[j], y + G$h_enc - 0.15, G$wp, 0.05, espec$paneles$color[j], "franja")
    }
  } else if (G$h_enc > 0) {
    xx <- xd
    for (k in seq_along(G$der)) {
      e <- G$der[[k]]; ht <- .gn_alto_lin(.gn_nlin(e$txt), 11)
      if (nzchar(e$txt)) d$texto(e$txt, xx, y + G$h_enc - 0.08 - ht, e$w, ht, 11, suave, TRUE, "center", "encabezado_columna")
      xx <- xx + e$w
    }
  }
  y <- y + G$h_enc
  pt_rot <- min(G$ini$pt, max(7, floor((G$fila - 0.02) * 72 / 1.2 / (max(.gn_nlin(G$ini$txt)) + if (G$con_n) 0.8 else 0))))
  B <- .gn_grosor(espec, G$fila, largo); b <- B$b; sube <- B$sube; pt_c <- B$pt; y <- y + sube / 2
  n_fila <- .lam_n_texto(F$n)
  for (i in seq_len(nf)) {
    nueva <- i > 1L && G$con_sec && F$seccion[i] != F$seccion[i - 1L]
    if (nueva || F$separada[i]) { d$linea(x, y + G$hueco / 2, x + w, y + G$hueco / 2, filete); y <- y + G$hueco }
    if (G$con_sec && (i == 1L || nueva)) {
      s <- F$seccion[i]; t <- G$sec$txt[s]; det <- espec$secciones$detalle[s]; k <- sum(F$seccion == s)
      if (nzchar(t)) {
        ht <- .gn_alto_lin(.gn_nlin(t), G$sec$pt) + if (nzchar(det)) .gn_alto_lin(1, 11) else 0
        # Alineado con la primera barra del grupo, o centrado en el grupo si es de una fila.
        yy <- if (k == 1L) y + (G$fila - ht) / 2 else y + (G$fila - .gn_alto_lin(1, G$sec$pt)) / 2
        d$texto(t, x, yy, G$sec$w, ht, G$sec$pt, azul, TRUE, nombre = "grupo", cola = det, cola_pt = 11, cola_col = suave, debajo = TRUE)
      }
    }
    yb <- y + (G$fila - b) / 2
    if (nzchar(F$rotulo[i])) d$texto(G$ini$txt[i], x + G$ws, y, G$ini$w, G$fila, pt_rot, azul, G$con_n, "right", "rotulo", cola = n_fila[i], cola_pt = min(.lam_secundario()$pt, pt_rot),
                                     cola_col = suave, cola_italica = TRUE, debajo = TRUE)
    for (j in seq_len(P)) {
      v <- espec$tramos[[j]][i, ]; col <- espec$colores[[j]][i, ]
      if (all(!is.finite(v))) { d$texto("Sin la opción", xp[j], y, G$wp, G$fila, 10, suave, nombre = "sin_opcion"); next }
      v[!is.finite(v)] <- 0; fuera <- numeric(0)
      d$caja(xp[j], yb, largo, b, pista, "pista"); xx <- xp[j]
      for (k in seq_along(v)) {
        a <- largo * min(1, v[k]); if (a <= 0) next
        hueco <- if (length(v) > 1L && a > 0.04) 0.015 else 0
        d$caja(xx, yb, a - hueco, b, col[k], "barra")
        if (length(v) > 1L && .gn_ent(v[k]) > 0) {
          t <- .gn_pct(v[k]); ok <- .gn_cabe_en_tramo(t, a, pt_c)
          if (!length(ok)) fuera <- c(fuera, stats::setNames(xx + a / 2, t)) else d$texto(t, xx, yb, a, b, pt_c - ok[1] + 1, .lam_texto_sobre(col[k]), TRUE, "center", "cifra")
        }
        xx <- xx + a
      }
      if (sube > 0) .gn_cifras_chicas(d, fuera, xp[j], xp[j] + largo, yb, sube)
      if (length(v) == 1L && !identical(espec$cifra, "ninguna")) {
        t <- .gn_pct(v); wt <- .lam_ancho_tinta(t, pt_c, TRUE); a <- largo * min(1, v)
        if (identical(espec$cifra, "derecha")) d$texto(t, xp[j] + largo, y, G$w_cif, G$fila, pt_c, azul, FALSE, "right", "cifra")
        else if (.lam_cifra_entra(a, t, pt_c) && (.lam_cifra_va_dentro() || a + 0.08 + wt > largo))   # la regla de toda barra (lamina_inicio.R)
          d$texto(t, xp[j], yb, a - 0.07, b, pt_c, .lam_cifra_dentro_color(col), TRUE, "right", "cifra")
        else d$texto(t, xp[j] + a + 0.08, yb, wt, b, pt_c, azul, TRUE, "left", "cifra")
      }
    }
    if (length(espec$derecha)) {
      xx <- xd
      for (k in seq_along(espec$derecha)) {
        D <- espec$derecha[[k]]
        d$texto(D$textos[i], xx, y, G$der[[k]]$w, G$fila, B$pt_columna, if (isTRUE(D$suave)) suave else azul, isTRUE(D$negrita), D$alinear %||% "center", "columna_cifra")
        xx <- xx + G$der[[k]]$w
      }
    }
    y <- y + G$fila
  }
  y <- y - sube / 2   # la leyenda queda en su lugar
  if (G$h_ley > 0) .gn_leyenda(d, espec$leyenda, x, y + 0.25, w)
  invisible(y + G$h_ley)
}

# --- Láminas ---------------------------------------------------------------------------------------------------------

#' ¿Es una especificación de estos gráficos?
#' @keywords internal
.gn_es <- function(espec) isTRUE(espec$tipo %in% c("gn_tabla", "gn_barras"))

#' @keywords internal
.gn_geo <- function(espec, w, h) if (identical(espec$tipo, "gn_tabla")) .gn_tabla_geo(espec, w, h) else .gn_barras_geo(espec, w, h)
#' ¿Cabe con sus tamaños mínimos? `apretado`: en una lámina que va en una sola (lamina_partir_composicion.R), sus filas bajan
#' hasta la letra de 8 puntos antes que achicar el gráfico entero.
#' @keywords internal
.gn_cabe <- function(espec, w, h, apretado = FALSE) {
  G <- .gn_geo(espec, w, h); ancho <- if (identical(espec$tipo, "gn_tabla")) G$wc >= 0.72 && G$pt_enc >= 10 else G$wp >= (if (length(espec$tramos) > 1L) 1.2 else 2)
  if (apretado) return(isTRUE(ancho) && G$fila >= max(.gn_nlin(G$ini$txt)) * 8 * 1.2 / 72 + 0.03 - 1e-6)
  isTRUE(ancho) && G$fila >= G$minima - 1e-6
}

#' La especificación con solo unas filas o unas columnas
#' @keywords internal
.gn_filas <- function(espec, i) {
  espec$filas <- espec$filas[i, , drop = FALSE]
  if (identical(espec$tipo, "gn_tabla")) {
    for (k in c("texto", "cola", "fondo", "negrita")) if (!is.null(espec[[k]])) espec[[k]] <- espec[[k]][i, , drop = FALSE]
  } else {
    espec$tramos <- lapply(espec$tramos, function(m) m[i, , drop = FALSE]); espec$colores <- lapply(espec$colores, function(m) m[i, , drop = FALSE])
    if (length(espec$derecha)) espec$derecha <- lapply(espec$derecha, function(k) { k$textos <- k$textos[i]; k })
    if (!is.null(espec$secciones)) { u <- unique(espec$filas$seccion); espec$secciones <- espec$secciones[u, , drop = FALSE]; espec$filas$seccion <- match(espec$filas$seccion, u) }
  }
  espec
}
#' @keywords internal
.gn_columnas <- function(espec, j) {
  if (identical(espec$tipo, "gn_tabla")) {
    espec$columnas <- lapply(espec$columnas, `[`, j)
    for (k in c("texto", "cola", "fondo", "negrita")) if (!is.null(espec[[k]])) espec[[k]] <- espec[[k]][, j, drop = FALSE]
  } else { espec$paneles <- lapply(espec$paneles, `[`, j); espec$tramos <- espec$tramos[j]; espec$colores <- espec$colores[j] }
  espec
}

#' Las láminas que ocupa: una si cabe; si no, se reparten las columnas y luego las filas, sin achicar la letra
#' @keywords internal
.gn_paginas <- function(espec, w, h) {
  if (.gn_cabe(espec, w, h)) return(list(espec))
  reparte <- function(n, k) unname(split(seq_len(n), ceiling(seq_len(n) / ceiling(n / k))))
  nc <- if (identical(espec$tipo, "gn_tabla")) length(espec$columnas$rotulo) else length(espec$tramos)
  fijas <- which(espec$filas$total %||% rep(FALSE, nrow(espec$filas))); otras <- setdiff(seq_len(nrow(espec$filas)), fijas)
  for (kf in seq_along(otras)) for (kc in seq_len(min(nc, 4L))) {
    if (nc > 1L && kc > 1L && nc / kc < 2) next
    pag <- unlist(lapply(reparte(length(otras), kf), function(i) lapply(reparte(nc, kc), function(j) .gn_columnas(.gn_filas(espec, c(fijas, otras[i])), j))),
                  recursive = FALSE)
    if (all(vapply(pag, .gn_cabe, TRUE, w = w, h = h))) return(pag)
  }
  list(espec)
}

#' Láminas nativas de un gráfico
#' @keywords internal
.lam_laminas_gn <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, layout = "Graficos2",
                            master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  x <- .std_geom("margen_izq") + 0.1; w <- .std_geom("ancho") - x - .std_geom("margen_der")   # el rótulo empieza donde empieza el título
  y <- max(.std_geom("zona_datos_y0") - 0.1, .lam_titulo_fin(titulo, sub) + 0.2); h <- .std_geom("contenido_y1") - y
  pag <- .gn_paginas(espec, w, h)
  omite <- vapply(pag, function(e) {
    if (!identical(e$tipo, "gn_barras")) return(FALSE)
    G <- .gn_barras_geo(e, w, h); .gn_grosor(e, G$fila, G$wp - G$w_cif)$omite
  }, TRUE)
  if (any(omite)) .pulso_aviso(.aviso_en_lamina(
    "los porcentajes de los tramos más chicos no se escriben, porque no caben en la barra ni entre dos filas. Con menos opciones en la lámina, sí."))
  for (i in seq_along(pag)) {
    doc <- officer::add_slide(doc, layout = layout, master = master)
    doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
    lz <- .lam_lienzo()
    .gn_dibujar(.gn_lienzo_nativo(lz), pag[[i]], c(x, y, w, h), forzar = TRUE)
    doc <- .lam_agrupar(doc, lz, nombre = paste0("prosecnur:grafico:", espec$variante))
    doc <- por_lamina(.lam_pie(doc, .lam_unir_base(base), if (is.null(folio)) NULL else folio + i - 1L))
  }
  list(doc = doc, partes = length(pag))
}

#' Su sitio en un panel de una lámina de varios gráficos: bajo la pregunta
#' @keywords internal
.gn_panel_geo <- function(espec, x, y, w, fin, pregunta, dy, con_pub) {
  y0 <- if (!is.null(pregunta) && nzchar(pregunta)) y + 0.38 + dy + (if (con_pub) 0.26 else 0) else y + (if (con_pub) 0.3 else 0)
  x <- x + 0.1; w <- w - 0.1   # el rótulo empieza donde empieza la pregunta
  # Primero sus tamaños mínimos, con el alto que le ceda la otra fila; apretado solo en la segunda pasada de `.lam_perfil_plan`.
  apretado <- isTRUE(getOption("prosecnur.lam_una_lamina")) && isTRUE(getOption("prosecnur.lam_panel_ajustar"))
  list(tipo = "gn", espec = espec, caja = c(x, y0, w, fin - y0), cabe = .gn_cabe(espec, w, fin - y0, apretado = apretado))
}

#' El elemento con su pregunta donde la busca el título de un panel; sirve solo para leer su enunciado
#' @keywords internal
.gn_con_pregunta <- function(el) {
  if (is.list(el) && is.null(el$var) && !is.null(el$pregunta %||% el$preguntas)) el$var <- as.character(unlist(el$pregunta %||% el$preguntas))[1]
  el
}

#' Una fila por pregunta ("Premisas ordenadas") en un panel: las mismas barras de los gráficos por opción. Con varios
#' públicos, o si no es esa síntesis, `NULL`.
#' @keywords internal
.gn_de_premisas <- function(espec) {
  if (!identical(espec$tipo, "sintesis_premisas") || length(espec$publicos) != 1L) return(NULL)
  v <- vapply(espec$items, function(it) as.numeric(.lam_sint_celda(espec, espec$publicos[1], it)), 0) / 100; nf <- length(v)
  list(tipo = "gn_barras", variante = "premisas",
       filas = data.frame(rotulo = unname(espec$rotulos), n = NA_real_, seccion = 1L, separada = FALSE, stringsAsFactors = FALSE),
       secciones = NULL, paneles = data.frame(rotulo = espec$publicos[1], n = NA_real_, color = .std_color("azul"), stringsAsFactors = FALSE),
       tramos = list(matrix(v, ncol = 1L)), colores = list(matrix(.std_color("azul"), nf, 1L)), cifra = "dentro", derecha = NULL, leyenda = NULL)
}
