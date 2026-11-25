# =============================================================================
# graficos_tarjetas_lectura_figura.R — la figura que explica las tarjetas de diferencias, igual en el PPT y en el Word
# =============================================================================
#
# Pedido del coordinador sobre CCSS Perfil 2026-II (25-11-2026): una sola figura que explique el recuadro, la flecha
# hacia arriba y hacia abajo, y la flecha llena (99% de confianza) frente a la de solo borde (95%), en la lámina "Cómo
# leer las diferencias entre grupos" y en las pautas de lectura del Word. Antes la lámina mostraba una tarjeta de 99% con
# la diferencia en puntos y una fila de leyenda con muestras pequeñas; el 95% no se veía en una tarjeta real.
#
# Dos tarjetas REALES del informe (la principal de 99% y, si la hay, la principal de 95%, `.tarjetas_plan_lectura`),
# cada una con su encabezado, y a la izquierda de la primera lo que dice cada fila: el total y la flecha hacia arriba y
# hacia abajo. Se dibuja una sola vez con las primitivas de la tarjeta (`rect`, `txt`, `tri`) más `lin`, contra el
# backend nativo del PPT o el de `grid` del Word: lo que se ve en uno es lo que se ve en el otro.
#
#   - forma "horizontal" (lámina): las dos tarjetas lado a lado;
#   - forma "vertical" (Word, ancho de texto): una debajo de la otra, cada una con sus anotaciones.

.LECTURA_FIG <- list(cw = 3.4, anot = 2.25, sep = 0.18, entre = 0.55, cab = 0.55, entre_filas = 0.3)

#' Encabezado de cada nivel de confianza en la figura
#' @keywords internal
.tarjetas_lectura_cabeceras <- function(lectura) {
  conf <- .tarjetas_confianza(lectura$regla %||% list())
  list(firme = c("Flecha llena y borde continuo", "99% de confianza"),
       fragil = c("Flecha solo con borde y borde punteado", paste(conf, "de confianza")))
}

#' Centros verticales (in de diseño, desde el borde de la tarjeta) de la fila Total y de cada grupo
#' @keywords internal
.tarjetas_lectura_filas_y <- function(t, cw, tipo) {
  nombres <- .tarjetas_rotulo_grupo(t$grupos$etiqueta, character(0))
  m <- .lam_tarjeta_medidas(cw, nombres)
  y_g <- .lam_tarjeta_y_grupos(t, cw, tipo)
  centro <- function(nombre, top) {
    alto <- .lam_tarjeta_alto_renglon(nombre, m)
    lin <- if (isTRUE(m$apilada)) .lam_tarjeta_lineas_nombre(nombre, m) * m$alto_nombre else 0
    top + lin + (alto - lin) / 2
  }
  alto_total <- .lam_tarjeta_alto_renglon("Total", m)
  top_total <- y_g[1] - m$aire_total - alto_total
  altos <- vapply(nombres, .lam_tarjeta_alto_renglon, numeric(1), m = m)
  tops <- y_g[1] + c(0, cumsum(altos)[-length(altos)])
  list(total = centro("Total", top_total), grupos = mapply(centro, nombres, tops, USE.NAMES = FALSE))
}

#' Medidas de la figura en pulgadas de diseño (a escala 1)
#' @return `list(w, h, tarjetas)`; `tarjetas` trae, por tarjeta, su caja y su encabezado.
#' @keywords internal
.tarjetas_lectura_figura_medidas <- function(lectura, forma = c("horizontal", "vertical")) {
  forma <- match.arg(forma); F <- .LECTURA_FIG
  ts <- Filter(Negate(is.null), list(lectura$tarjeta, lectura$tarjeta_95))
  # Cada tarjeta con el rótulo de su cruce: la de 95% puede comparar otro cruce que la de 99%.
  rotulos <- c(lectura$rotulo_cruce, if (!is.null(lectura$tarjeta_95)) lectura$rotulo_cruce_95 %||% lectura$rotulo_cruce)
  cab <- .tarjetas_lectura_cabeceras(lectura)
  hs <- vapply(ts, .lam_tarjeta_alto, numeric(1), w = F$cw, cortos = character(0), tipo = lectura$tipo)
  x_t <- F$anot + F$sep
  cajas <- list()
  if (identical(forma, "horizontal")) {
    for (k in seq_along(ts)) cajas[[k]] <- list(l = x_t + (k - 1L) * (F$cw + F$entre), t = F$cab, w = F$cw, h = hs[k])
    w <- x_t + length(ts) * F$cw + (length(ts) - 1L) * F$entre
    h <- F$cab + max(hs)
  } else {
    y <- 0
    for (k in seq_along(ts)) { cajas[[k]] <- list(l = x_t, t = y + F$cab, w = F$cw, h = hs[k]); y <- y + F$cab + hs[k] + F$entre_filas }
    w <- x_t + F$cw
    h <- y - F$entre_filas
  }
  list(w = w, h = h, tarjetas = lapply(seq_along(ts), function(k) list(t = ts[[k]], caja = cajas[[k]], rotulo_cruce = rotulos[k],
                                                                        cabecera = if (isTRUE(ts[[k]]$fragil)) cab$fragil else cab$firme)))
}

#' Dibuja la figura con un fabricante de backends
#'
#' @param mk `function(z, ox, oy)` que devuelve un backend con `rect`, `txt`, `tri` (con `alto` opcional) y `lin`, en el
#'   que las coordenadas de diseño se multiplican por `z` y se desplazan a (`ox`, `oy`).
#' @param Z Escala de la figura; (`X0`, `Y0`) su esquina superior izquierda en las unidades del backend.
#' @return Invisible: las medidas a escala 1.
#' @keywords internal
.tarjetas_lectura_figura <- function(mk, lectura, forma = "horizontal", Z = 1, X0 = 0, Y0 = 0) {
  M <- .tarjetas_lectura_figura_medidas(lectura, forma); F <- .LECTURA_FIG
  b <- mk(Z, X0, Y0)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  tx <- .tarjetas_textos_lectura(lectura)
  for (k in seq_along(M$tarjetas)) {
    it <- M$tarjetas[[k]]; cj <- it$caja; t <- it$t
    # Encabezado: qué nivel muestra la tarjeta, en el color de su borde.
    col <- if (isTRUE(t$fragil)) .std_color("tarjeta_borde_95") else azul
    b$txt(it$cabecera[1], cj$l, cj$t - F$cab, cj$w, 0.24, 11, col, bold = TRUE, nombre = "lectura:cabecera")
    b$txt(it$cabecera[2], cj$l, cj$t - F$cab + 0.25, cj$w, 0.22, 10, suave, nombre = "lectura:cabecera:nivel")
    .lam_tarjeta_dibujar(mk(Z, X0 + cj$l * Z, Y0 + cj$t * Z), t, list(l = 0, t = 0, w = cj$w, h = cj$h), it$rotulo_cruce,
                         cortos = character(0), tipo = lectura$tipo)
    # A la izquierda de la tarjeta, lo que dice cada fila; en la horizontal, solo junto a la primera.
    if (identical(forma, "horizontal") && k > 1L) next
    fy <- .tarjetas_lectura_filas_y(t, cj$w, lectura$tipo)
    x_borde <- cj$l; x_fin <- F$anot - 0.1   # el texto termina junto a su guía
    nota <- function(y, texto, color, negrita, tri = NULL) {
      b$lin(F$anot - 0.04, cj$t + y, x_borde - 0.02, cj$t + y, tenue, 0.75)
      w_t <- .lam_ancho_tinta(texto, 10, negrita) + 0.04
      b$txt(texto, x_fin - w_t, cj$t + y - 0.09, w_t, 0.2, 10, color, bold = negrita, align = "right", nombre = "lectura:anotacion")
      if (!is.null(tri)) b$tri(x_fin - w_t - 0.2, cj$t + y, tri, isTRUE(t$fragil), alto = 0.1)
    }
    # El total se anota una vez: en la forma vertical, la segunda tarjeta solo explica sus flechas.
    if (k == 1L) nota(fy$total, tx$rotulo_total, suave, FALSE)
    g <- t$grupos
    for (i in seq_len(nrow(g))) {
      d <- g$dir[i]
      if (is.null(d) || is.na(d)) next
      nota(fy$grupos[i], if (identical(d, "up")) tx$mayor else tx$menor, azul, TRUE, tri = d)
    }
  }
  invisible(M)
}

#' Backend nativo del PPT para la figura: el de la tarjeta ampliada más `lin` y el alto de la flecha
#' @keywords internal
.tarjetas_lectura_mk_ppt <- function(lz) {
  function(z, ox, oy) {
    b <- .lam_tarjeta_backend_zoom(lz, z, ox, oy)
    b$tri <- function(x, yc, dir, fragil, alto = 0.075) .lam_tarjeta_triangulo(lz, ox + x * z, oy + yc * z, dir, fragil, alto = alto * z)
    b$lin <- function(x1, y1, x2, y2, color, pt = 0.75) .lam_linea(lz, ox + x1 * z, oy + y1 * z, ox + x2 * z, oy + y2 * z, color, pt = pt, nombre = "lectura:guia")
    b
  }
}

#' Backend `grid` del Word para la figura: el de la tarjeta más `lin` y el alto de la flecha
#' @keywords internal
.tarjetas_lectura_mk_grid <- function(alto_pag) {
  function(z, ox, oy) {
    b <- .word_tarjeta_backend_grid(alto_pag, z = z, ox = ox, oy = oy)
    X <- function(x) grid::unit(ox + x * z, "in"); Y <- function(y) grid::unit(alto_pag - (oy + y * z), "in")
    b$tri <- function(x, yc, dir, fragil, alto = 0.075) {
      a <- alto; w <- a * 1.15
      col <- if (isTRUE(fragil)) .std_color("tarjeta_borde_95") else .std_color("azul")
      ys <- if (identical(dir, "down")) c(yc - a / 2, yc - a / 2, yc + a / 2) else c(yc + a / 2, yc + a / 2, yc - a / 2)
      grid::grid.polygon(X(c(x, x + w, x + w / 2)), Y(ys), gp = grid::gpar(fill = if (isTRUE(fragil)) NA else col, col = col,
                                                                          lwd = z * 96 / 72, linejoin = "round"))
    }
    b$lin <- function(x1, y1, x2, y2, color, pt = 0.75) grid::grid.lines(X(c(x1, x2)), Y(c(y1, y2)), gp = grid::gpar(col = color, lwd = pt * 96 / 72))
    b
  }
}

#' Imagen de la figura para el Word (forma vertical, al ancho del texto)
#' @return Ruta del PNG con atributos `ancho` y `alto` (in de página).
#' @keywords internal
.word_tarjetas_lectura_png <- function(lectura, archivo = tempfile(fileext = ".png"), ancho = .std_word("pagina", "ancho_util")) {
  M <- .tarjetas_lectura_figura_medidas(lectura, "vertical")
  Z <- min(0.95, (ancho - 0.1) / M$w)
  alto <- M$h * Z + 0.08
  .word_tarjetas_dispositivo(archivo, ancho, alto, .std_word("figura", "dpi"))
  on.exit(grDevices::dev.off(), add = TRUE)
  grid::grid.newpage()
  .tarjetas_lectura_figura(.tarjetas_lectura_mk_grid(alto), lectura, "vertical", Z = Z, X0 = (ancho - M$w * Z) / 2, Y0 = 0.04)
  structure(archivo, ancho = ancho, alto = alto)
}
