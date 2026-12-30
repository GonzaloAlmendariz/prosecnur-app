# =============================================================================
# lamina_sintesis.R — las cuatro síntesis (D3) con piezas nativas
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. Las cuatro formas de "Síntesis"
# (graficador_sintesis.R) llegaron dibujadas con ggplot dentro del marco de la lámina. Su espec (`sintesis_<forma>/1`:
# públicos, preguntas ordenadas, rótulos y una celda por público y pregunta con su cifra ya redondeada) alcanza para
# dibujarlas con barras, celdas, puntos, líneas y textos de PowerPoint:
#
#   premisas   una barra por pregunta; con varios públicos, un panel por público con las preguntas en las mismas filas
#   calor      preguntas en filas, públicos en columnas, cada celda con su tono de la escala de calor y su cifra
#   puntos     una fila por pregunta sobre un eje de 0 a 100 %, un punto por público, la leyenda abajo
#   pendiente  dos columnas (medición anterior y actual), una línea por pregunta, las cifras a los lados y el rótulo a
#              la derecha, separado para que ninguno pise al vecino
#
# La frase que dice qué son las cifras (y por qué falta alguna) va en el pie, tras la base, como en el resto de las
# láminas de resumen.

.LAM_SINT_PT <- c(12, 11, 10, 9)

#' Zona de datos de la lámina de síntesis
#' @keywords internal
.lam_sint_zona <- function() {
  g_ <- .std_geom
  list(x0 = g_("margen_izq"), x1 = g_("ancho") - g_("margen_der"),
       y0 = g_("zona_datos_y0"), y1 = g_("contenido_y1") - 0.1)
}

#' Cuerpo y líneas de los rótulos de las preguntas para que cada uno quepa en su fila
#' @return `list(size, lineas)` o `NULL` si ni a 9 pt caben.
#' @keywords internal
.lam_sint_rotulos <- function(rot, w, h_fila, cuerpos = .LAM_SINT_PT) {
  for (s in cuerpos) {
    nl <- .lam_lineas_tinta(rot, w, s, FALSE)
    if (all(nl * s * 1.2 / 72 + 0.04 <= h_fila)) return(list(size = s, lineas = nl))
  }
  NULL
}

#' Cifra de cada (público, pregunta) de la espec, o `NA`
#' @keywords internal
.lam_sint_celda <- function(espec, publico, item, campo = "valor") {
  c_ <- espec$celdas
  i <- which(as.character(c_$publico) == publico & as.character(c_$item) == item)
  if (!length(i)) return(if (identical(campo, "valor")) NA_real_ else NA_character_)
  v <- c_[[campo]][i[1]]
  if (identical(campo, "valor") && !is.finite(v)) NA_real_ else v
}

#' Geometría de filas común (premisas, calor y puntos)
#'
#' @param enc Alto del encabezado (nombres de público) sobre las filas.
#' @param pie Alto reservado bajo las filas (eje y leyenda de los puntos).
#' @param w_resto Ancho mínimo (in) de lo que va a la derecha: la columna de rótulos crece hasta dejar ese ancho antes de
#'   que baje la letra (regla de las láminas que no son de escala).
#' @param aire Separación (in) entre los rótulos y el gráfico. Con ella el gráfico empieza donde los demás (lamina_inicio.R) y los
#'   rótulos parten de la letra de las barras; sin ella, la columna mide lo que pide su texto.
#' @keywords internal
.lam_sint_filas <- function(espec, frac_rotulo, enc = 0, pie = 0, h_max = 0.6, w_resto = Inf, aire = NULL) {
  z <- .lam_sint_zona(); n <- length(espec$items)
  if (n < 1L) return(NULL)
  wr <- min(3.8, (z$x1 - z$x0) * frac_rotulo)
  h <- min(h_max, (z$y1 - z$y0 - enc - pie) / n)
  if (h < 0.24) return(NULL)
  r <- NULL; w0 <- wr; tope <- max(w0, min(if (is.null(aire)) 5.6 else 5.8, z$x1 - z$x0 - 0.2 - w_resto))
  anchos <- unique(c(seq(w0, tope, by = 0.2), tope)); cuerpos <- .LAM_SINT_PT
  if (!is.null(aire)) {
    pt <- .std_pt("rotulo_barra"); cuerpos <- unique(c(seq(pt, 12, by = -1), cuerpos))
    anchos <- .lam_inicio_pasos(espec$rotulos, pt) - aire - z$x0; anchos <- if (any(anchos <= tope)) anchos[anchos <= tope] else tope
  }
  for (s in cuerpos) {
    for (wr in anchos) { r <- .lam_sint_rotulos(espec$rotulos, wr, h, s); if (!is.null(r)) break }
    if (!is.null(r)) break
  }
  if (is.null(r)) return(NULL)
  # Con pocas preguntas el bloque se centra en la zona de datos.
  y0 <- z$y0 + max(0, (z$y1 - z$y0) - enc - pie - h * n) / 2
  list(z = z, n = n, wr = wr, h = h, size = r$size, y0 = y0, yf = y0 + enc)
}

#' Ancho máximo (in) de una celda del mapa de calor: con dos o tres públicos la tabla llena la lámina sin volverse una franja
#' @keywords internal
.LAM_SINT_CELDA_MAX <- 2.4

#' Geometría de cada forma, o `NULL` si no cabe
#' @keywords internal
.lam_sint_geom <- function(espec) {
  k <- length(espec$publicos)
  switch(sub("^sintesis_", "", espec$tipo %||% ""),
    premisas = {
      g <- .lam_sint_filas(espec, if (k > 2L) 0.3 else 0.38, enc = if (k > 1L) 0.45 else 0, h_max = 0.95, w_resto = 1.7 * k + 0.3 * (k - 1), aire = 0.2)
      # Cada público lleva su panel con pista y cifra: con muchos públicos la barra no tendría ancho para comparar.
      if (!is.null(g)) {
        g$wp <- (g$z$x1 - (g$z$x0 + g$wr + 0.2) - 0.3 * (k - 1)) / max(1L, k)
        if (g$wp - 0.7 < 1.0) g <- NULL
        else g$wb <- g$wp - if (.lam_cifra_va_dentro()) 0 else 0.7   # la cifra va dentro: la barra llega al borde
      }
      g
    },
    calor = {
      g <- .lam_sint_filas(espec, 0.42, enc = 0.55, h_max = 0.5, w_resto = 1.1 * k)
      if (!is.null(g)) {
        # La columna de rótulos mide lo que su texto: el ancho que sobra va a las celdas y la tabla queda centrada de verdad.
        g$wr <- min(g$wr, max(.lam_ancho_tinta(espec$rotulos, g$size, FALSE)) + 0.25)
        g$wc <- min(.LAM_SINT_CELDA_MAX, (g$z$x1 - g$z$x0 - g$wr - 0.15) / max(1L, k))
        if (g$wc < 0.6) g <- NULL
        else { libre <- g$z$x1 - g$z$x0 - g$wr - 0.15 - g$wc * k; g$z$x0 <- g$z$x0 + max(0, libre) / 2 }
      }
      g
    },
    puntos = .lam_sint_filas(espec, 0.38, pie = 0.75, h_max = 0.8, w_resto = 6, aire = 0.3),
    pendiente = .lam_sint_pendiente_geom(espec),
    NULL)
}

#' ¿La síntesis cabe con piezas nativas?
#' @keywords internal
.lam_sintesis_cabe <- function(espec) is.list(espec) && grepl("^sintesis_", espec$tipo %||% "") && !is.null(.lam_sint_geom(espec))

#' Lámina de una síntesis
#' @keywords internal
.lam_laminas_sintesis <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                  layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  forma <- sub("^sintesis_", "", espec$tipo)
  ge <- .lam_sint_geom(espec)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  switch(forma, premisas = .lam_sint_premisas(lz, espec, ge), calor = .lam_sint_calor(lz, espec, ge),
         puntos = .lam_sint_puntos(lz, espec, ge), pendiente = .lam_sint_pendiente(lz, espec, ge))
  doc <- .lam_agrupar(doc, lz, nombre = paste0("prosecnur:grafico:sintesis_", forma))
  nota <- .sintesis_nota(espec$indicador, espec$vacios %||% data.frame(), NULL, tipo = if (identical(forma, "puntos")) "puntos_grupo" else "cifras")
  doc <- .lam_pie(doc, .lam_unir_base(base, nota), folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Rótulo de la pregunta de la fila `i`, entero, centrado en su alto
#' @keywords internal
.lam_sint_rotulo <- function(lz, espec, ge, i) {
  .lam_txt(lz, espec$rotulos[i], ge$z$x0 - 0.1, ge$yf + (i - 1) * ge$h, ge$wr + 0.1, ge$h, ge$size, .std_color("azul"),
           align = "right", nombre = "sintesis:rotulo", anclaje = "ctr")
}

# --- premisas ---------------------------------------------------------------------------------------------------------

#' @keywords internal
.lam_sint_premisas <- function(lz, espec, ge) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); pista <- .std_color("banda_clara")
  k <- length(espec$publicos); x0 <- ge$z$x0 + ge$wr + 0.2; gap <- 0.3
  wp <- ge$wp; wb <- ge$wb; g <- min(0.5, ge$h * 0.6); pt <- min(14, max(12, ge$size))
  for (j in seq_len(k)) {
    xp <- x0 + (j - 1) * (wp + gap)
    if (k > 1L) .lam_txt(lz, espec$publicos[j], xp - 0.1, ge$y0, wp, 0.4, 12, azul, bold = TRUE, nombre = "sintesis:publico")
    for (i in seq_along(espec$items)) {
      yc <- ge$yf + (i - 0.5) * ge$h
      if (j == 1L) .lam_sint_rotulo(lz, espec, ge, i)
      v <- .lam_sint_celda(espec, espec$publicos[j], espec$items[i])
      if (!is.finite(v)) {
        .lam_txt(lz, "Sin cifra", xp - 0.1, .lam_y_centrada(yc, 10), 1.2, 0.3, 10, suave, nombre = "sintesis:sin_cifra")
        next
      }
      .lam_caja(lz, xp, yc - g / 2, wb, g, pista, nombre = "sintesis:pista", borde = NA)
      lb <- max(0.01, wb * max(0, min(100, v)) / 100)
      .lam_caja(lz, xp, yc - g / 2, lb, g, azul, nombre = "sintesis:barra", borde = NA)
      .lam_cifra_barra(lz, .lam_sint_celda(espec, espec$publicos[j], espec$items[i], "texto"), xp, lb, .lam_y_centrada(yc, pt), 0.3, pt,
                       azul, azul, x_tope = xp + wp, w_fuera = 0.68, bold = TRUE, nombre = "sintesis:cifra", g = g)
    }
  }
  invisible(lz)
}

# --- calor ------------------------------------------------------------------------------------------------------------

#' @keywords internal
.lam_sint_calor <- function(lz, espec, ge) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  k <- length(espec$publicos); x0 <- ge$z$x0 + ge$wr + 0.15
  enc_pt <- if (all(.lam_lineas_tinta(espec$publicos, ge$wc - 0.05, 11, TRUE) <= 2L)) 11 else 10
  for (j in seq_len(k)) {
    xc <- x0 + (j - 1) * ge$wc
    .lam_txt(lz, espec$publicos[j], xc, ge$y0, ge$wc, 0.5, enc_pt, azul, bold = TRUE, align = "center", nombre = "sintesis:publico",
             anclaje = "ctr")
    for (i in seq_along(espec$items)) {
      yt <- ge$yf + (i - 1) * ge$h
      if (j == 1L) .lam_sint_rotulo(lz, espec, ge, i)
      v <- .lam_sint_celda(espec, espec$publicos[j], espec$items[i])
      if (!is.finite(v)) {
        .lam_caja(lz, xc + 0.03, yt + 0.03, ge$wc - 0.06, ge$h - 0.06, .std_color("banda_clara"), nombre = "sintesis:celda", borde = NA)
        .lam_txt(lz, "Sin cifra", xc, yt, ge$wc, ge$h, 9, suave, align = "center", nombre = "sintesis:sin_cifra", anclaje = "ctr")
        next
      }
      tono <- .sintesis_tonos(v)
      .lam_caja(lz, xc + 0.03, yt + 0.03, ge$wc - 0.06, ge$h - 0.06, tono$fill, nombre = "sintesis:celda", borde = NA)
      .lam_txt(lz, .lam_sint_celda(espec, espec$publicos[j], espec$items[i], "texto"), xc, yt, ge$wc, ge$h, 12, tono$texto,
               bold = TRUE, align = "center", nombre = "sintesis:cifra", anclaje = "ctr")
    }
  }
  invisible(lz)
}

# --- puntos -----------------------------------------------------------------------------------------------------------

#' @keywords internal
.lam_sint_puntos <- function(lz, espec, ge) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); guia <- .std_color("banda_clara")
  cols <- unname(espec$colores %||% .sintesis_colores(espec$publicos))
  xp0 <- ge$z$x0 + ge$wr + 0.3; xp1 <- ge$z$x1 - 0.3
  x_de <- function(v) xp0 + (xp1 - xp0) * max(0, min(100, v)) / 100
  yfin <- ge$yf + ge$n * ge$h
  for (t in seq(0, 100, by = 25)) {
    .lam_linea(lz, x_de(t), ge$yf, x_de(t), yfin, guia, pt = 0.75, nombre = "sintesis:guia")
    .lam_txt(lz, paste0(t, "%"), x_de(t) - 0.4, yfin + 0.02, 0.8, 0.28, 10, suave, align = "center", nombre = "sintesis:eje")
  }
  d <- min(0.2, ge$h * 0.55)
  for (i in seq_along(espec$items)) {
    yc <- ge$yf + (i - 0.5) * ge$h
    .lam_sint_rotulo(lz, espec, ge, i)
    .lam_linea(lz, xp0, yc, xp1, yc, guia, pt = 0.75, nombre = "sintesis:fila")
    for (j in seq_along(espec$publicos)) {
      v <- .lam_sint_celda(espec, espec$publicos[j], espec$items[i])
      if (is.finite(v)) .lam_caja(lz, x_de(v) - d / 2, yc - d / 2, d, d, cols[j], nombre = "sintesis:punto", geom = "ellipse", borde = "#FFFFFF")
    }
  }
  .lam_leyenda(lz, yfin + 0.38, espec$publicos, cols, centrar_en = (xp0 + xp1) / 2)
  invisible(lz)
}

# --- pendiente --------------------------------------------------------------------------------------------------------

#' Geometría de la pendiente: las dos columnas, la escala vertical y la posición de cada rótulo, separada
#' @keywords internal
.lam_sint_pendiente_geom <- function(espec) {
  z <- .lam_sint_zona(); med <- espec$mediciones %||% espec$publicos
  if (length(med) != 2L || !length(espec$items)) return(NULL)
  xa <- z$x0 + 1.4; xb <- xa + min(3.6, (z$x1 - z$x0) * 0.32)
  xr <- xb + 1.4; wr <- z$x1 - xr   # entre la columna actual y el rótulo: la guía y la cifra
  v1 <- vapply(espec$items, function(it) .lam_sint_celda(espec, med[1], it), 0)
  v2 <- vapply(espec$items, function(it) .lam_sint_celda(espec, med[2], it), 0)
  vals <- c(v1, v2); vals <- vals[is.finite(vals)]
  if (!length(vals)) return(NULL)
  lo <- min(vals); hi <- max(vals); if (hi - lo < 10) { m <- (hi + lo) / 2; lo <- m - 5; hi <- m + 5 }
  yt <- z$y0 + 0.55; yb <- z$y1 - 0.15
  y_de <- function(v) yb - (yb - yt) * (v - lo) / (hi - lo)
  for (s in .LAM_SINT_PT) {
    nl <- .lam_lineas_tinta(espec$rotulos, wr, s, FALSE)
    alto <- nl * s * 1.2 / 72 + 0.06
    if (sum(alto) > yb - yt + 0.3) next
    ys <- ifelse(is.finite(v2), y_de(v2), ifelse(is.finite(v1), y_de(v1), (yt + yb) / 2))
    yr <- .sintesis_separar(ys, alto)
    # Si la pila se sale de la zona, se corre entera hacia adentro.
    yr <- yr + max(0, (yt - 0.2) - min(yr - alto / 2)) - max(0, max(yr + alto / 2) - (yb + 0.15))
    if (min(yr - alto / 2) < yt - 0.25) next
    # Cifras de la medición anterior: una por cifra distinta (las preguntas que la comparten la usan juntas), separadas
    # y dentro de la columna; si no caben, la pendiente no va en piezas nativas.
    t1 <- vapply(espec$items, function(it) as.character(.lam_sint_celda(espec, med[1], it, "texto")), "")
    clave <- ifelse(is.finite(v1), t1, NA_character_); unicas <- unique(clave[!is.na(clave)])
    yl <- rep(NA_real_, length(v1)); primera <- rep(FALSE, length(v1))
    if (length(unicas)) {
      yu <- .sintesis_separar(vapply(unicas, function(u) y_de(v1[which(clave == u)[1]]), 0), rep(0.24, length(unicas)))
      yu <- yu + max(0, (yt - 0.1) - min(yu - 0.12)) - max(0, max(yu + 0.12) - (yb + 0.15))
      if (min(yu - 0.12) < yt - 0.15) next
      yl <- yu[match(clave, unicas)]; primera <- !is.na(clave) & !duplicated(clave)
    }
    return(list(z = z, med = med, xa = xa, xb = xb, xr = xr, wr = wr, v1 = v1, v2 = v2, y_de = y_de, size = s,
                alto = alto, yr = yr, yl = yl, primera = primera, yt = yt))
  }
  NULL
}

#' @keywords internal
.lam_sint_pendiente <- function(lz, espec, ge) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); guia <- .std_color("banda_clara")
  # Encabezados de las dos mediciones y sus ejes.
  for (m in 1:2) {
    x <- c(ge$xa, ge$xb)[m]
    .lam_txt(lz, ge$med[m], x - 1.2, ge$z$y0 - 0.05, 2.4, 0.4, 12, azul, bold = TRUE, align = "center", nombre = "sintesis:medicion")
    .lam_linea(lz, x, ge$yt - 0.1, x, ge$z$y1 - 0.05, guia, pt = 1, nombre = "sintesis:eje")
  }
  d <- 0.12
  for (i in seq_along(espec$items)) {
    a <- ge$v1[i]; b <- ge$v2[i]
    if (is.finite(a) && is.finite(b)) .lam_linea(lz, ge$xa, ge$y_de(a), ge$xb, ge$y_de(b), azul, pt = 2, nombre = "sintesis:linea")
    if (is.finite(a)) {
      .lam_caja(lz, ge$xa - d / 2, ge$y_de(a) - d / 2, d, d, azul, nombre = "sintesis:punto", geom = "ellipse")
      if (isTRUE(ge$primera[i])) .lam_txt(lz, .lam_sint_celda(espec, ge$med[1], espec$items[i], "texto"), ge$xa - 0.95,
                                          .lam_y_centrada(ge$yl[i], 11), 0.8, 0.26, 11, azul, bold = TRUE, align = "right", nombre = "sintesis:cifra")
    }
    if (is.finite(b)) {
      .lam_caja(lz, ge$xb - d / 2, ge$y_de(b) - d / 2, d, d, azul, nombre = "sintesis:punto", geom = "ellipse")
      # La cifra va junto a su rótulo, que se separó de los vecinos; una guía fina la une con su punto.
      .lam_linea(lz, ge$xb + 0.1, ge$y_de(b), ge$xr - 0.72, ge$yr[i], .std_color("texto_suave"), pt = 0.75, nombre = "sintesis:guia")
      .lam_txt(lz, .lam_sint_celda(espec, ge$med[2], espec$items[i], "texto"), ge$xr - 0.7, .lam_y_centrada(ge$yr[i], 11), 0.7, 0.26, 11,
               azul, bold = TRUE, nombre = "sintesis:cifra")
    }
    .lam_txt(lz, espec$rotulos[i], ge$xr - 0.05, ge$yr[i] - ge$alto[i] / 2, ge$wr + 0.05, ge$alto[i], ge$size, azul,
             nombre = "sintesis:rotulo", anclaje = "ctr")
  }
  invisible(lz)
}
