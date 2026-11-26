# =============================================================================
# graficos_tarjetas_lectura_figura.R: la figura que explica los recuadros de diferencias, igual en el PPT y en el Word
# =============================================================================
#
# Coordinación de CCSS Perfil 2026-II (26-11-2026): la figura no describe la forma del recuadro ("flecha llena", "borde
# punteado"). Muestra un gráfico de barras como los del informe (graficos_figura_ejemplo.R) y, a su lado, los recuadros de
# diferencias uno al lado del otro, cada uno rotulado con su nivel de confianza: quien lee ve cuál es la diferencia al
# 99% y cuál al 95%. Debajo de los recuadros, lo que indican las flechas (mayor o menor que el resto).
#
# El gráfico y los recuadros son REALES: los de una pregunta del informe (`.tarjetas_plan_lectura`). Se dibuja una sola
# vez con las primitivas de la tarjeta (`rect`, `txt`, `tri`) contra el backend nativo del PPT o el de `grid` del Word:
#
#   - forma "horizontal" (lámina): el gráfico a la izquierda y los recuadros a su derecha, lado a lado;
#   - forma "vertical" (Word, ancho de texto): el gráfico arriba y los recuadros debajo, lado a lado, como en las figuras
#     del informe.

.LECTURA_FIG <- list(gw = 6.4, cw = 3.0, cw_vertical = 3.75, sep = 0.5, entre = 0.28, cab = 0.34, bajo_grafico = 0.3, leyenda_aire = 0.16, leyenda = 0.2)

#' Rótulo de cada recuadro de la figura: su nivel de confianza
#' @keywords internal
.tarjetas_lectura_cabeceras <- function(lectura) {
  conf <- .tarjetas_confianza(lectura$regla %||% list())
  list(firme = "Diferencia con 99% de confianza", fragil = paste("Diferencia con", conf, "de confianza"))
}

#' Medidas de la figura en pulgadas de diseño (a escala 1)
#' @return `list(w, h, tarjetas, grafico, leyenda)`; `tarjetas` trae, por recuadro, su caja y su rótulo; `grafico`, la
#'   caja del gráfico de ejemplo (o `NULL` si la lectura no lo trae); `leyenda`, dónde va la fila de las flechas.
#' @keywords internal
.tarjetas_lectura_figura_medidas <- function(lectura, forma = c("horizontal", "vertical")) {
  forma <- match.arg(forma); F <- .LECTURA_FIG
  ts <- Filter(Negate(is.null), list(lectura$tarjeta, lectura$tarjeta_95))
  # Cada tarjeta con el rótulo de su cruce: la de 95% puede comparar otro cruce que la de 99%.
  rotulos <- c(lectura$rotulo_cruce, if (!is.null(lectura$tarjeta_95)) lectura$rotulo_cruce_95 %||% lectura$rotulo_cruce)
  cab <- .tarjetas_lectura_cabeceras(lectura)
  # En el Word los recuadros van de a dos al ancho del texto, como bajo cualquier figura (reporte_word_tarjetas.R).
  cw <- if (identical(forma, "vertical")) F$cw_vertical else F$cw
  hs <- vapply(ts, .lam_tarjeta_alto, numeric(1), w = cw, cortos = character(0), tipo = lectura$tipo)
  w_tarjetas <- length(ts) * cw + (length(ts) - 1L) * F$entre
  g <- lectura$grafico; grafico <- NULL
  if (identical(forma, "horizontal")) {
    x_t <- 0; y_t <- 0
    if (!is.null(g)) { grafico <- list(l = 0, t = 0, w = F$gw); x_t <- F$gw + F$sep }
    w <- x_t + w_tarjetas
  } else {
    x_t <- 0; y_t <- 0; w <- max(w_tarjetas, if (!is.null(g)) 2 * cw + F$entre else 0)
    if (!is.null(g)) grafico <- list(l = 0, t = 0, w = w)
  }
  if (!is.null(grafico)) {
    grafico$h <- .fig_ejemplo_medidas(g, grafico$w)$h
    alto_bloque <- F$cab + max(hs) + F$leyenda_aire + F$leyenda
    # En la lámina los recuadros van centrados en el alto del gráfico, como en una lámina con recuadros a la derecha.
    y_t <- if (identical(forma, "vertical")) grafico$h + F$bajo_grafico else max(0, (grafico$h - alto_bloque) / 2)
  }
  cajas <- lapply(seq_along(ts), function(k) list(l = x_t + (k - 1L) * (cw + F$entre), t = y_t + F$cab, w = cw, h = hs[k]))
  y_ley <- y_t + F$cab + max(hs) + F$leyenda_aire
  h <- max(y_ley + F$leyenda, if (!is.null(grafico)) grafico$t + grafico$h else 0)
  list(w = w, h = h, grafico = grafico, leyenda = list(l = x_t, t = y_ley),
       tarjetas = lapply(seq_along(ts), function(k) list(t = ts[[k]], caja = cajas[[k]], rotulo_cruce = rotulos[k],
                                                         cabecera = if (isTRUE(ts[[k]]$fragil)) cab$fragil else cab$firme)))
}

#' Dibuja la figura con un fabricante de backends
#'
#' @param mk `function(z, ox, oy)` que devuelve un backend con `rect`, `txt` y `tri` (con `alto` opcional), en el que las
#'   coordenadas de diseño se multiplican por `z` y se desplazan a (`ox`, `oy`).
#' @param Z Escala de la figura; (`X0`, `Y0`) su esquina superior izquierda en las unidades del backend.
#' @return Invisible: las medidas a escala 1.
#' @keywords internal
.tarjetas_lectura_figura <- function(mk, lectura, forma = "horizontal", Z = 1, X0 = 0, Y0 = 0) {
  M <- .tarjetas_lectura_figura_medidas(lectura, forma); F <- .LECTURA_FIG
  b <- mk(Z, X0, Y0)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  tx <- .tarjetas_textos_lectura(lectura)
  if (!is.null(M$grafico)) .fig_ejemplo_dibujar(b, lectura$grafico, M$grafico)
  dirs <- character(0)
  for (k in seq_along(M$tarjetas)) {
    it <- M$tarjetas[[k]]; cj <- it$caja; t <- it$t
    # El rótulo dice el nivel de confianza; la forma del recuadro no se describe.
    b$txt(it$cabecera, cj$l, cj$t - F$cab, cj$w, 0.22, 10.5, azul, bold = TRUE, nombre = "lectura:cabecera", una_linea = TRUE)
    .lam_tarjeta_dibujar(mk(Z, X0 + cj$l * Z, Y0 + cj$t * Z), t, list(l = 0, t = 0, w = cj$w, h = cj$h), it$rotulo_cruce,
                         cortos = character(0), tipo = lectura$tipo)
    dirs <- c(dirs, as.character(t$grupos$dir))
  }
  # Bajo los recuadros, lo que indica cada flecha (solo las que la figura muestra).
  x <- M$leyenda$l; yc <- M$leyenda$t + F$leyenda / 2
  for (d in intersect(c("up", "down"), dirs)) {
    texto <- if (identical(d, "up")) tx$mayor else tx$menor
    b$tri(x, yc, d, FALSE, alto = 0.09)
    w_t <- .lam_ancho_tinta(texto, 9) + 0.06
    b$txt(texto, x + 0.17, yc - 0.075, w_t, 0.15, 9, suave, nombre = "lectura:leyenda", una_linea = TRUE)
    x <- x + 0.17 + w_t + 0.25
  }
  invisible(M)
}

#' Backend nativo del PPT para la figura: el de la tarjeta con zoom y el alto de la flecha
#' @keywords internal
.tarjetas_lectura_mk_ppt <- function(lz) {
  function(z, ox, oy) {
    b <- .lam_tarjeta_backend_zoom(lz, z, ox, oy)
    b$tri <- function(x, yc, dir, fragil, alto = 0.075) .lam_tarjeta_triangulo(lz, ox + x * z, oy + yc * z, dir, fragil, alto = alto * z)
    b
  }
}

#' Backend `grid` del Word para la figura: el de la tarjeta y el alto de la flecha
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
    b
  }
}

#' Imagen de la figura para el Word (forma vertical, al ancho del texto)
#' @param dpi Resolución; por defecto, la de las figuras del Word.
#' @return Ruta del PNG con atributos `ancho` y `alto` (in de página).
#' @keywords internal
.word_tarjetas_lectura_png <- function(lectura, archivo = tempfile(fileext = ".png"), ancho = .std_word("pagina", "ancho_util"),
                                       dpi = .std_word("figura", "dpi")) {
  M <- .tarjetas_lectura_figura_medidas(lectura, "vertical")
  Z <- min(.WORD_TARJETAS_ZOOM, (ancho - 0.1) / M$w)   # la escala de las tarjetas bajo una figura del Word
  alto <- M$h * Z + 0.08
  .word_tarjetas_dispositivo(archivo, ancho, alto, dpi)
  on.exit(grDevices::dev.off(), add = TRUE)
  grid::grid.newpage()
  .tarjetas_lectura_figura(.tarjetas_lectura_mk_grid(alto), lectura, "vertical", Z = Z, X0 = (ancho - M$w * Z) / 2, Y0 = 0.04)
  structure(archivo, ancho = ancho, alto = alto)
}
