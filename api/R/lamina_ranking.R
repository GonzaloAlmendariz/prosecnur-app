# =============================================================================
# lamina_ranking.R — lámina nativa de una pregunta de ordenamiento (p_ranking: distribución, eje, mapa y pares)
# =============================================================================
#
# La geometría es la de la escala (estándar `geometria.likert`): rótulo a la izquierda, barra de 5.2 a 11.4 in y una
# columna de cifra a la derecha, como el Top Two Box de los informes finales. Cada fila empieza con su puesto en un
# círculo; las opciones que el analista resalta llevan el círculo en coral y el rótulo en negrita.
#   - Distribución: barra al 100 % con la parte de cada lugar (azul oscuro el primero, celeste el último, gris claro
#     quien no la ubicó), la cifra dentro del tramo si cabe, y la leyenda de lugares al pie.
#   - Eje (`promedio`): un eje de lugares (1.er lugar a la izquierda) con una pista por opción y un punto en su lugar
#     mediano sobre la banda del primer al tercer cuartil (o en su posición promedio), con la cifra encima.
#   - Mapa: una celda por lugar, teñida según su % (más oscura, más gente), con la cifra dentro.
#   - Pares: una celda por cada otra opción (columnas numeradas con el puesto) con el % que puso la fila antes; las
#     de más del 50 % en el tono de la casa. La columna derecha dice a cuántas les gana.
#   - Primeros: una barra por opción con su % en primer lugar (o entre los primeros) sobre una pista clara que es el
#     100 % de la base; la cifra va en la columna.

#' Geometría común de las dos láminas de ranking
#'
#' La barra empieza en el inicio común de los gráficos del informe, el de la escala (lamina_inicio.R), y termina donde ella.
#' @keywords internal
.lam_ranking_geo <- function(rotulos, caja = NULL) {
  if (!is.null(caja)) return(.lam_ranking_geo_caja(rotulos, caja))   # un panel de la lámina de dos gráficos (lamina_ranking_panel.R)
  g_ <- .std_geom; lk <- .std_geom("likert")
  ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der"); k <- length(rotulos)
  x_rot <- ml + 0.46; fin_barra <- lk$x_barra + lk$ancho_barra
  x_barra <- if (.lam_inicio_es_corto(rotulos, 12, TRUE, x_rot, 0.45)) .lam_inicio_corto() else lk$x_barra
  w_rot <- x_barra - 0.25 - x_rot
  y0 <- g_("zona_datos_y0") + 0.38; y1 <- g_("leyenda_y") - 0.18
  fl <- min(0.74, (y1 - y0) / max(1L, k))
  baja <- max(0, y1 - y0 - k * fl) / 2   # con pocas opciones el bloque se centra y la leyenda va junto a sus barras, como en los demás gráficos
  y0 <- y0 + baja; y1 <- y0 + k * fl
  list(ml = ml, x_badge = ml, w_badge = min(0.34, round(fl - 0.04, 2)), x_rot = x_rot, w_rot = w_rot,
       x_barra = x_barra, w_barra = fin_barra - x_barra, x_col = fin_barra + 0.12,
       w_col = W - mr - (fin_barra + 0.12), y_cab = g_("zona_datos_y0") + baja, y0 = y0, fl = fl,
       h_barra = min(0.46, fl * 0.62), ley_y = y1 + 0.18, panel = NULL)
}

#' La geometría con las columnas de los dos tonos: la barra cede el lugar de la segunda
#' @keywords internal
.lam_ranking_geo_dos <- function(geo, con_total) {
  fin <- geo$x_col + geo$w_col; w <- if (is.null(geo$panel)) 0.95 else 0.85; n <- if (con_total) 2 else 1
  geo$w_col <- w; geo$x_col <- fin - n * w
  if (con_total) geo$x_col2 <- fin - w
  geo$w_barra <- geo$x_col - 0.12 - geo$x_barra
  geo
}

#' Tamaño de los rótulos: 12 pt o, si alguno no cabe en dos líneas en su fila, el mayor hasta 10 pt en que caben; `NA` si no
#' @keywords internal
.lam_ranking_pt <- function(rotulos, caja = NULL) {
  geo <- .lam_ranking_geo(rotulos, caja)
  for (pt in c(12, 11.5, 11, 10.5, 10)) {
    if (all(vapply(rotulos, function(r) .lam_lineas(r, geo$w_rot, pt) <= 2L && .lam_alto_txt(r, geo$w_rot, pt) <= max(geo$fl, 0.42) + 0.04, TRUE))) return(pt)
  }
  NA_real_
}

#' ¿La lámina de ranking cabe? Filas de al menos 0.3 in (en la lámina entera, unas 15 opciones) con rótulos de dos líneas como máximo
#'
#' El tope era 12 opciones fijas y una pregunta de 13 medios caía al gráfico de respaldo en imagen; el alto de fila es la
#' misma regla que la del panel (`.lam_panel_ranking_geo`).
#' @keywords internal
.lam_ranking_cabe <- function(espec, caja = NULL) {
  k <- length(espec$rotulos)
  k >= 1L && .lam_ranking_geo(espec$rotulos, caja)$fl >= 0.3 && is.finite(.lam_ranking_pt(espec$rotulos, caja))
}

#' Realce de las primeras opciones del ranking (`realce`, `realce_n` de `graficar_ranking`)
#'
#' `ninguno` o `NULL` = sin realce. Las filas van en el orden del ranking, así que las realzadas son las primeras. Todo
#' realce suma algo a las primeras y deja las demás como están (Gonzalo, 2026-12-18: nada en gris).
#' @keywords internal
.lam_ranking_realce <- function(espec) {
  r <- espec$realce %||% "ninguno"
  n <- suppressWarnings(as.integer(espec$realce_n %||% 3L)[1])
  k <- length(espec$rotulos)
  if (!r %in% setdiff(.RANKING_REALCES, "ninguno") || !is.finite(n) || n < 1L || n >= k) return(list(tipo = "ninguno", n = 0L))
  list(tipo = r, n = n)
}

#' Alto de la barra de cada forma del ranking: el contorno del realce la rodea
#' @keywords internal
.lam_ranking_alto_barra <- function(espec, geo) {
  if (identical(espec$forma, "primeros")) return(min(geo$h_barra, 0.34))
  if (espec$forma %in% c("mapa", "pares")) return(min(geo$fl - 0.08, 0.56))
  if (identical(espec$forma, "promedio")) return(0.3)
  max(0.2, min(geo$h_barra, geo$fl - 0.3))
}

#' Lo que el realce dibuja detrás de las filas (la banda) o encima (filete, llave y contorno)
#' @keywords internal
.lam_ranking_realce_dibujo <- function(lz, espec, geo, ys, capa = c("fondo", "encima")) {
  capa <- match.arg(capa)
  re <- .lam_ranking_realce(espec)
  if (identical(re$tipo, "ninguno")) return(invisible(lz))
  azul <- .std_color("azul")
  x0 <- geo$x_badge - 0.12; x1 <- geo$x_col + geo$w_col
  corte <- ys[re$n] + geo$fl / 2
  if (capa == "fondo" && identical(re$tipo, "banda")) {
    .lam_forma_borde(lz, x0, ys[1] - geo$fl / 2, x1 - x0, corte - (ys[1] - geo$fl / 2), fill = .std_color("tarjeta_fondo"),
                     geom = "roundRect", radio = 0.1, nombre = "ranking:realce_banda")
  }
  if (capa != "encima") return(invisible(lz))
  if (identical(re$tipo, "filete")) {
    .lam_linea(lz, x0, corte, x1, corte, azul, pt = 1, nombre = "ranking:realce_filete", dash = "dash")
  }
  if (identical(re$tipo, "llave")) {
    # Una llave fina a la izquierda de los puestos, del primero al último realzado, con su rótulo arriba.
    xl <- geo$x_badge - 0.16; ya <- ys[1] - geo$w_badge / 2; yb <- ys[re$n] + geo$w_badge / 2
    .lam_linea(lz, xl, ya, xl, yb, azul, pt = 1.5, nombre = "ranking:realce_llave")
    .lam_linea(lz, xl, ya, xl + 0.07, ya, azul, pt = 1.5, nombre = "ranking:realce_llave")
    .lam_linea(lz, xl, yb, xl + 0.07, yb, azul, pt = 1.5, nombre = "ranking:realce_llave")
    .lam_txt(lz, sprintf("Los %s primeros", .ranking_numero_en_letras(re$n)), xl, geo$y_cab, 2.4, 0.3, 10, azul, bold = TRUE,
             nombre = "ranking:realce_rotulo")
  }
  if (identical(re$tipo, "contorno")) {
    hb <- .lam_ranking_alto_barra(espec, geo) + 0.08
    for (i in seq_len(re$n)) {
      .lam_forma_borde(lz, geo$x_barra - 0.04, ys[i] - hb / 2, geo$w_barra + 0.08, hb, borde = azul, borde_pt = 1.5,
                       geom = "roundRect", radio = 0.06, nombre = "ranking:realce_contorno")
    }
  }
  invisible(lz)
}

#' Puesto, rótulo y cifra de la columna derecha de una fila
#' @keywords internal
.lam_ranking_fila <- function(lz, espec, geo, i, yc, pt) {
  azul <- .std_color("azul")
  dest <- isTRUE(espec$destacadas[i])
  re <- .lam_ranking_realce(espec)
  top <- !identical(re$tipo, "ninguno") && i <= re$n
  lleno <- top && re$tipo %in% c("insignias", "coral")
  fondo <- if (dest || (top && identical(re$tipo, "coral"))) .std_color("coral") else if (lleno) azul else .std_color("numero_fondo")
  .lam_caja(lz, geo$x_badge, yc - geo$w_badge / 2, geo$w_badge, geo$w_badge, fondo, nombre = "ranking:puesto", geom = "ellipse")
  .lam_txt(lz, as.character(espec$puestos[i]), geo$x_badge - 0.1, yc - 0.15, geo$w_badge + 0.2, 0.3, if (geo$w_badge < 0.32) 10 else 11,
           if (dest || lleno) "#FFFFFF" else azul, bold = TRUE, align = "center", nombre = "ranking:puesto_numero")
  negrita <- dest || top
  hl <- .lam_alto_txt(espec$rotulos[i], geo$w_rot, pt, negrita)
  .lam_txt(lz, espec$rotulos[i], geo$x_rot, yc - hl / 2, geo$w_rot, hl, pt, azul, bold = negrita, nombre = "ranking:rotulo")
  cif <- espec$columna$cifras[i]
  if (!is.na(cif) && nzchar(cif)) {
    .lam_txt(lz, cif, geo$x_col, yc - 0.18, geo$w_col, 0.36, 16, azul, bold = TRUE, align = "center", nombre = "ranking:columna_cifra")
  }
}

#' Lámina de ranking (estilos `distribucion` y `promedio`)
#' @keywords internal
.lam_laminas_ranking <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                 layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  geo <- .lam_ranking_geo(espec$rotulos)
  pt <- .lam_ranking_pt(espec$rotulos); if (!is.finite(pt)) pt <- 10
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  .lam_ranking_dibujo(lz, espec, geo, pt)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:ranking")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' El ranking dibujado en su geometría (la lámina entera o un panel): encabezado de la columna, filas y leyenda
#' @return El `y` donde terminó lo dibujado.
#' @keywords internal
.lam_ranking_dibujo <- function(lz, espec, geo, pt) {
  k <- length(espec$rotulos)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  dos <- identical(espec$forma, "dos_tonos")
  if (dos) geo <- .lam_ranking_geo_dos(geo, !is.null(espec$columna2))
  # En un panel el encabezado puede ir en dos líneas ("Posición / promedio"): su caja crece hacia arriba.
  # Su última línea queda a la altura de los rótulos del eje y de las cabeceras.
  enc <- espec$columna$encabezado
  h_cab <- if (is.null(geo$panel) && !dos) 0.3 else 0.3 + 0.16 * (max(1L, .lam_lineas(enc, geo$w_col + 0.2, 10, TRUE)) - 1L)
  .lam_txt(lz, enc, geo$x_col - 0.1, geo$y_cab + 0.3 - h_cab, geo$w_col + 0.2, h_cab, 10, suave, bold = TRUE,
           align = "center", nombre = "ranking:columna_encabezado")
  if (!is.null(geo$x_col2)) {
    h2 <- 0.3 + 0.16 * (max(1L, .lam_lineas(espec$columna2$encabezado, geo$w_col + 0.2, 10, TRUE)) - 1L)
    .lam_txt(lz, espec$columna2$encabezado, geo$x_col2 - 0.1, geo$y_cab + 0.3 - h2, geo$w_col + 0.2, h2, 10, suave, bold = TRUE, align = "center",
             nombre = "ranking:columna_encabezado")
  }
  ys <- geo$y0 + (seq_len(k) - 0.5) * geo$fl
  .lam_ranking_realce_dibujo(lz, espec, geo, ys, "fondo")

  if (identical(espec$forma, "promedio")) {
    L <- espec$lugares
    xs <- geo$x_barra + 0.2; xe <- geo$x_barra + geo$w_barra - 0.35
    xp <- function(v) if (L <= 1L) xs else xs + (xe - xs) * (v - 1) / (L - 1)
    # Los rótulos del eje van completos ("3.er lugar") si caben entre dos guías; si no, cortos ("3.er").
    paso <- if (L > 1L) (xe - xs) / (L - 1) else xe - xs
    eje <- .ranking_rotulo_posicion(seq_len(L))
    if (max(.lam_ancho_tinta(eje, 10)) + 0.12 > paso) eje <- .ranking_rotulo_posicion(seq_len(L), corto = TRUE)
    # Con muchos lugares en poco ancho ("1.er2.º3.er" se pisaban en el panel de 13): solo el número y, si ni así, los
    # impares con el último (como el encabezado del tablero).
    if (max(.lam_ancho_tinta(eje, 10)) + 0.08 > paso) eje <- as.character(seq_len(L))
    if (max(.lam_ancho_tinta(eje, 10)) + 0.08 > paso) eje[seq_len(L) %% 2L == 0L & seq_len(L) != L] <- ""
    for (p in seq_len(L)) {
      .lam_caja(lz, xp(p) - 0.003, geo$y0 - 0.04, 0.006, k * geo$fl + 0.04, .std_color("filete"), nombre = "ranking:guia")
      .lam_txt(lz, eje[p], xp(p) - 0.55, geo$y_cab, 1.1, 0.28, 10, tenue, align = "center", nombre = "ranking:eje")
    }
    # La cifra va sobre el punto si la fila tiene aire; en filas apretadas, a su derecha (encima pisaría la fila de arriba).
    cifra_arriba <- geo$fl >= 0.62
    # El punto mide 0.24 in; en filas de menos de 0.36 in baja a dos tercios de la fila para no tocar la vecina.
    rp <- min(0.12, round(geo$fl / 3, 3))
    for (i in seq_len(k)) {
      yc <- ys[i]
      .lam_ranking_fila(lz, espec, geo, i, yc, pt)
      .lam_linea(lz, xs, yc, xe, yc, .std_color("banda_clara"), pt = 7, nombre = "ranking:pista")
      v <- espec$promedios[i]
      if (!is.finite(v)) next
      col <- if (isTRUE(espec$destacadas[i])) .std_color("coral") else azul
      d <- espec$rango$desde[i] %||% NA_real_; h <- espec$rango$hasta[i] %||% NA_real_
      if (is.finite(d) && is.finite(h)) {
        x0 <- xp(d) - rp - 0.01; x1 <- xp(h) + rp + 0.01
        .lam_forma_borde(lz, x0, yc - rp - 0.01, x1 - x0, 2 * rp + 0.02, fill = unname(.std_paleta("ranking"))[2], geom = "roundRect",
                         radio = rp + 0.01, nombre = "ranking:banda")
      }
      .lam_caja(lz, xp(v) - rp, yc - rp, 2 * rp, 2 * rp, col, nombre = "ranking:punto", geom = "ellipse")
      if (cifra_arriba) {
        .lam_txt(lz, espec$cifras_promedio[i], xp(v) - 0.4, yc - 0.46, 0.8, 0.3, 12, col, bold = TRUE, align = "center",
                 nombre = "ranking:cifra")
      } else {
        .lam_txt(lz, espec$cifras_promedio[i], xp(v) + 0.1, yc - 0.15, 0.7, 0.3, 12, col, bold = TRUE, nombre = "ranking:cifra")
      }
    }
    .lam_ranking_realce_dibujo(lz, espec, geo, ys, "encima")
    return(invisible(geo$y0 + k * geo$fl))
  }

  if (dos) {   # el primer lugar y los demás, en dos tonos sobre el fondo gris; las cifras van en sus columnas
    hb <- min(geo$h_barra, 0.36)
    for (i in seq_len(k)) {
      yc <- ys[i]; a <- pmax(0, espec$anchos[i, seq_len(espec$lugares)]); fin <- cumsum(a)
      .lam_ranking_fila(lz, espec, geo, i, yc, pt)
      .lam_barras_pista(lz, geo$x_barra, yc - hb / 2, geo$w_barra, hb)
      for (j in seq_along(a)) if (a[j] * geo$w_barra > 0.004) {
        .lam_caja(lz, geo$x_barra + (fin[j] - a[j]) * geo$w_barra, yc - hb / 2, a[j] * geo$w_barra, hb, espec$categorias$color[j], nombre = "ranking:tramo")
      }
      if (!is.null(geo$x_col2)) .lam_txt(lz, espec$columna2$cifras[i], geo$x_col2, yc - 0.18, geo$w_col, 0.36, 16, suave, align = "center", nombre = "ranking:columna_cifra")
    }
    .lam_ranking_realce_dibujo(lz, espec, geo, ys, "encima")
  } else if (identical(espec$forma, "primeros")) {
    # Una barra por opción, larga según su %, sobre una pista clara que es el 100 % de la base; la cifra en la columna.
    for (i in seq_len(k)) {
      yc <- ys[i]
      .lam_ranking_fila(lz, espec, geo, i, yc, pt)
      hb <- min(geo$h_barra, 0.34)
      .lam_caja(lz, geo$x_barra, yc - hb / 2, geo$w_barra, hb, .std_color("banda_clara"), nombre = "ranking:pista")
      wb <- geo$w_barra * max(0, min(1, espec$anchos_rel[i]))
      if (wb > 0.004) {
        .lam_caja(lz, geo$x_barra, yc - hb / 2, wb, hb, if (isTRUE(espec$destacadas[i])) .std_color("coral") else azul,
                  nombre = "ranking:barra")
      }
    }
    .lam_ranking_realce_dibujo(lz, espec, geo, ys, "encima")
    return(invisible(geo$y0 + k * geo$fl))
  }

  if (espec$forma %in% c("mapa", "pares")) {
    m <- ncol(espec$anchos); gap <- 0.06
    wc <- (geo$w_barra - gap * (m - 1)) / m; hc <- min(geo$fl - 0.08, 0.56)
    cab <- espec$cabeceras
    if (identical(espec$forma, "mapa") && max(.lam_ancho_tinta(cab, 10)) + 0.06 > wc) {
      cab <- c(.ranking_rotulo_posicion(seq_len(espec$lugares), corto = TRUE), utils::tail(cab, m - espec$lugares))
    }
    for (j in seq_len(m)) {
      xc <- geo$x_barra + (j - 1) * (wc + gap)
      if (identical(espec$forma, "pares")) {
        dj <- isTRUE(espec$destacadas[j]); dw <- min(0.3, wc)
        .lam_caja(lz, xc + wc / 2 - dw / 2, geo$y_cab, dw, dw, if (dj) .std_color("coral") else .std_color("numero_fondo"),
                  nombre = "ranking:cabecera_puesto", geom = "ellipse")
        .lam_txt(lz, cab[j], xc, geo$y_cab + dw / 2 - 0.14, wc, 0.28, 10, if (dj) "#FFFFFF" else azul, bold = TRUE,
                 align = "center", nombre = "ranking:cabecera")
      } else {
        .lam_txt(lz, cab[j], xc - 0.1, geo$y_cab, wc + 0.2, 0.28, 10, tenue, align = "center", nombre = "ranking:cabecera")
      }
    }
    # Las cifras de las celdas van a un solo tamaño: el mayor (desde el de las cifras hasta 9 pt) en que todas caben en
    # una línea con su margen y que no es más alto que la celda (con 13 opciones la celda baja a 0.24 in y la cifra a 14 pt
    # la llenaba entera); si ni a 9 pt caben, las celdas van sin cifra.
    cifs <- espec$cifras[nzchar(espec$cifras)]
    pt_c <- NA_real_
    tope_alto <- max(9, floor(hc * 48 * 2) / 2)
    tamanos <- c(.std_pt("cifra"), 11, 10, 9)
    for (pc in tamanos[tamanos <= tope_alto | tamanos == 9]) {
      if (!length(cifs) || max(.lam_ancho_tinta(cifs, pc, TRUE)) + 0.12 <= wc) { pt_c <- pc; break }
    }
    for (i in seq_len(k)) {
      yc <- ys[i]
      .lam_ranking_fila(lz, espec, geo, i, yc, pt)
      for (j in seq_len(m)) {
        tono <- espec$tonos[i, j]
        if (is.na(tono)) next
        xc <- geo$x_barra + (j - 1) * (wc + gap)
        .lam_caja(lz, xc, yc - hc / 2, wc, hc, tono, nombre = "ranking:celda")
        cif <- espec$cifras[i, j]
        if (nzchar(cif) && is.finite(pt_c)) {
          .lam_txt(lz, cif, xc - 0.05, yc - 0.15, wc + 0.1, 0.3, pt_c, .lam_texto_sobre(tono), bold = TRUE, align = "center",
                   nombre = "ranking:cifra")
        }
      }
    }
    .lam_ranking_realce_dibujo(lz, espec, geo, ys, "encima")
    return(invisible(geo$y0 + k * geo$fl))
  }

  cols <- espec$categorias$color
  if (!dos) {
  # Las cifras que no caben suben 0.28 in sobre su barra: la barra deja ese aire bajo la fila de arriba.
  hb <- max(min(0.2, geo$h_barra), min(geo$h_barra, geo$fl - 0.3))   # en filas de menos de 0.32 in la barra no llega a 0.2: deja aire entre filas
  # En un panel de media lámina las barras son cortas y casi todo saldría fuera: sólo van las cifras que caben dentro.
  con_aire <- is.null(geo$panel) && geo$fl - hb >= 0.3 - 1e-9
  # La cifra del tramo no es más alta que su barra: con muchas opciones la barra adelgaza y la cifra baja con ella (de 14
  # hasta 9 pt); en la lámina de seis opciones sigue a 14.
  pt_seg <- max(9, min(.std_pt("cifra"), floor(hb * 60 * 2) / 2))
  for (i in seq_len(k)) {
    yc <- ys[i]
    .lam_ranking_fila(lz, espec, geo, i, yc, pt)
    # La barra apilada de la escala (lamina_escala.R): la cifra dentro si cabe y, si no, encima con su guía por el
    # carril común, como las cifras chicas de las barras Likert (Gonzalo, 2026-12-18).
    seg <- data.frame(ancho = as.numeric(espec$anchos[i, ]), cifra = as.character(espec$cifras[i, ]), color = cols,
                      dibujar = as.numeric(espec$anchos[i, ]) >= 0.005, blanca = FALSE, stringsAsFactors = FALSE)
    # Con muchas opciones la fila no deja 0.3 in sobre la barra: una cifra que no cabe en su tramo no sale con guía
    # (pisaría la barra de arriba y a sus vecinas); el tramo queda sin cifra, como en el tablero apretado.
    if (!con_aire) seg$cifra[geo$w_barra * seg$ancho < .lam_ancho_txt(seg$cifra, pt_seg, TRUE) + 0.12] <- ""
    .lam_barra_apilada(lz, geo$x_barra, yc - hb / 2, geo$w_barra, seg, hb, size = pt_seg)
  }
  .lam_ranking_realce_dibujo(lz, espec, geo, ys, "encima")
  }
  if (is.null(geo$panel)) {
    .lam_leyenda(lz, geo$ley_y, espec$categorias$rotulo, cols, geo$x_barra + geo$w_barra / 2)
    return(invisible(geo$ley_y + 0.3))
  }
  # En un panel la leyenda va bajo sus barras, partida en filas si no cabe en una (`.lam_leyenda_panel`).
  invisible(.lam_leyenda_panel(lz, geo$ley_y, espec$categorias$rotulo, cols, centro = geo$x_barra + geo$w_barra / 2,
                               x0 = geo$panel$x0, x1 = geo$panel$x1))
}
