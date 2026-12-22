# =============================================================================
# lamina_radar.R — el radar con tabla de la lámina 90 (ADR 0093, N6)
# =============================================================================
#
# El recetario dibuja el radar con ggplot (recetario_m3c.R:75-93); aquí el radar
# también es nativo (lamina_radar_nativo.R), como todo lo demás: antetítulo y título, la leyenda centrada bajo el radar y la tabla de
# PowerPoint al lado, con la cebra y los filetes de `tabla_ttb()`
# (recetario.R:719-730). El radar sólo va en la lámina de un gráfico.
#
# Medidas del recetario: radar en (margen, zona + 0.2) de 6.6 × 4.5 in; leyenda a
# 0.3 in del fin del contenido, centrada en margen + 3.3; tabla en x = 7.25,
# y = zona + 0.6, filas de 0.5 in, primera columna de 2.2 in.

.LAM_RADAR <- list(ancho = 6.6, alto = 4.5, dy = 0.2, x_tabla = 7.25, dy_tabla = 0.6, fila = 0.5, fila_min = 0.4,
                   col1 = 2.2, col = 1.15, rot_max = 1.8)

#' Alto de la caja del radar: el del recetario, o el que deja la tabla debajo (G11, `alto_radar`)
#' @keywords internal
.lam_radar_alto <- function(espec) {
  a <- suppressWarnings(as.numeric(espec$alto_radar %||% NA))[1]
  if (is.finite(a) && a > 0) a else .LAM_RADAR$alto
}

#' Rótulos de los ejes envueltos por palabras en `w` pulgadas (12 pt, negrita), separados por «\n»
#' @keywords internal
.lam_radar_envolver <- function(txt, w) {
  vapply(as.character(txt), function(x) {
    pal <- strsplit(trimws(x), "\\s+")[[1]]; pal <- pal[nzchar(pal)]
    if (length(pal) < 2L || .lam_ancho_tinta(x, 12, TRUE) <= w) return(x)
    lin <- character(0); cur <- pal[1]
    for (q in pal[-1]) {
      if (.lam_ancho_tinta(paste(cur, q), 12, TRUE) <= w) cur <- paste(cur, q) else { lin <- c(lin, cur); cur <- q }
    }
    paste(c(lin, cur), collapse = "\n")
  }, "", USE.NAMES = FALSE)
}

#' Geometría del radar en su zona: rótulos, unidad (pulgadas por unidad de ggplot), límites y centro
#'
#' Sin tabla, la del recetario (±2.15 × ±1.25, rótulos de una línea). Con tabla, el radar toma toda su zona: los rótulos
#' de los lados que pasan de `rot_max` se envuelven (hasta tres líneas), la unidad crece hasta que radar y rótulos llenan
#' el ancho de la zona (o su alto) y el conjunto queda centrado en ella; nunca baja de la unidad del recetario.
#' @keywords internal
.lam_radar_geom <- function(espec) {
  R <- .LAM_RADAR; K <- length(espec$ejes)
  ang <- pi / 2 - 2 * pi * (seq_len(K) - 1) / K; de_lado <- abs(cos(ang)) >= 0.1
  u0 <- min(R$ancho / 4.3, .lam_radar_alto(espec) / 2.5)
  if (!isTRUE(espec$con_tabla) && !isTRUE(espec$grande)) {
    return(list(rot = espec$ejes, unidad = u0, xlim = c(-2.15, 2.15), ylim = c(-1.25, 1.25), ang = ang, de_lado = de_lado,
                lineas = rep(1L, K), ancho_rot = .lam_ancho_tinta(espec$ejes, 12, TRUE)))
  }
  # Con la tabla angosta (5 o 6 públicos, lamina_radar_costado.R) la zona es más angosta y los ejes llevan el nombre
  # entero partido por palabras, no el recortado: "Responsabilidad social / universitaria" (Gonzalo, 2026-12-20).
  # Lo mismo con el radar solo grande, cuando la tabla va debajo o en la lámina siguiente.
  zona <- .lam_radar_zona(espec); zw <- zona$w
  rot <- espec$ejes; rot_max <- zona$rot_max
  if (isTRUE(zona$enteros)) {
    rot <- .lam_radar_ejes_tabla(espec)
    rot[!de_lado] <- .lam_radar_envolver(rot[!de_lado], zw - 1)
  }
  rot[de_lado] <- .lam_radar_envolver(rot[de_lado], rot_max)
  lineas <- lengths(strsplit(rot, "\n", fixed = TRUE))
  ancho_rot <- vapply(strsplit(rot, "\n", fixed = TRUE), function(l) max(.lam_ancho_tinta(l, 12, TRUE)), 0)
  lado <- function(signo) { i <- which(de_lado & sign(cos(ang)) == signo); list(c = if (length(i)) max(1.2 * abs(cos(ang[i]))) else 0,
                                                                              w = if (length(i)) max(ancho_rot[i]) else 0) }
  L <- lado(-1); Rr <- lado(1)
  u_w <- (zw - L$w - Rr$w - 0.1) / max(L$c + Rr$c, 1e-6)
  ylim <- NULL
  if (isTRUE(zona$ajustada)) {
    # El alto se mide con los rótulos de arriba y de abajo, no con un ±1.3 fijo: en un pentágono la base queda en -0.81 y
    # el radar puede bajar su centro y crecer (Gonzalo, "el radar sigue diminuto", 2026-12-20).
    alto <- .lam_radar_alto(espec); y <- 1.12 * sin(ang); h <- lineas * 12 * 1.2 / 72 / 2 + 0.05
    arriba <- max(c(y + h / 1e9, 1)); abajo <- min(c(y, -1 * max(0, -min(sin(ang)))))
    h_arr <- max(h[abs(y - max(y)) < 1e-6]); h_aba <- max(h[abs(y - min(y)) < 1e-6])
    u_h <- (alto - h_arr - h_aba) / max(arriba - abajo, 1e-6)
    u <- min(u_h, u_w)
    centro <- ((arriba + h_arr / u) + (abajo - h_aba / u)) / 2
    ylim <- centro + c(-1, 1) * alto / 2 / u
  } else {
    u <- max(u0, min(R$alto / 2.5, u_w))
  }
  cx <- ((Rr$c * u + Rr$w) - (L$c * u + L$w)) / 2 / u
  list(rot = rot, unidad = u, xlim = cx + c(-1, 1) * zw / 2 / u, ylim = ylim %||% (c(-1, 1) * R$alto / 2 / u), ang = ang,
       de_lado = de_lado, lineas = lineas, ancho_rot = ancho_rot)
}

#' Cajas (pulgadas, relativas a la esquina de la zona del radar) de los rótulos de ejes y de las cifras de los anillos
#'
#' Para comprobar que ninguna cifra de anillo cae sobre un rótulo de eje. Rótulo: 12 pt, interlineado de 1.2; cifra: 10 pt.
#' @keywords internal
.lam_radar_cajas <- function(espec) {
  R <- .LAM_RADAR; g <- .lam_radar_geom(espec); K <- length(espec$ejes); u <- g$unidad
  px <- function(x) (x - g$xlim[1]) * u; py <- function(y) (g$ylim[2] - y) * u     # y hacia abajo, como la lámina
  hj <- ifelse(abs(cos(g$ang)) < 0.1, 0.5, ifelse(cos(g$ang) > 0, 0, 1))
  alto <- g$lineas * 12 * 1.2 / 72
  ejes <- data.frame(eje = espec$ejes, x0 = px(1.2 * cos(g$ang)) - hj * g$ancho_rot, x1 = px(1.2 * cos(g$ang)) + (1 - hj) * g$ancho_rot,
                     y0 = py(1.12 * sin(g$ang)) - alto / 2, y1 = py(1.12 * sin(g$ang)) + alto / 2, stringsAsFactors = FALSE)
  gg <- ggplot2::ggplot_build(.lam_radar_gg(espec))
  lab <- Filter(function(d) "label" %in% names(d) && any(grepl("%$", d$label)), gg$data)
  niv <- if (length(lab)) lab[[1]] else NULL
  cifras <- NULL
  if (!is.null(niv) && nrow(niv)) {
    w <- .lam_ancho_tinta(niv$label, 10); h <- 10 * 1.2 / 72; hjn <- niv$hjust
    cifras <- data.frame(t = niv$label, x0 = px(niv$x) - hjn * w, x1 = px(niv$x) + (1 - hjn) * w,
                         y0 = py(niv$y) - h / 2, y1 = py(niv$y) + h / 2, stringsAsFactors = FALSE)
  }
  list(ejes = ejes, cifras = cifras, geom = g)
}

#' El ggplot del radar del recetario, desde la espec
#' @keywords internal
.lam_radar_gg <- function(espec) {
  K <- length(espec$ejes); lo <- espec$lo
  ang <- pi / 2 - 2 * pi * (seq_len(K) - 1) / K                  # desde arriba, en el sentido del reloj
  hi <- espec$hi %||% 100; rr <- function(v) (v - lo) / (hi - lo)   # el techo sigue a los datos (graficos_radar_rango.R)
  fuente <- .std_pt("fuente"); geo <- .lam_radar_geom(espec)
  ring <- do.call(rbind, lapply(espec$anillos, function(v) data.frame(r = v, x = rr(v) * cos(c(ang, ang[1])), y = rr(v) * sin(c(ang, ang[1])))))
  serie <- do.call(rbind, lapply(espec$grupos, function(a) {
    v <- pmin(hi, pmax(lo, 100 * espec$valores[, a]))
    data.frame(a = a, x = rr(v) * cos(ang), y = rr(v) * sin(ang), ok = .radar_con_dato(espec, a))
  }))
  serie$a <- factor(serie$a, levels = espec$grupos)
  # La línea de cada serie es un trazo cerrado, no un polígono: una serie entera en el piso colapsa en el centro y
  # `rvg` revienta en C_polygon con un polígono degenerado (segfault medido por el verificador de N6). La serie que no
  # tiene extensión se queda sólo con sus puntos.
  con_area <- vapply(split(serie, serie$a), function(s0) diff(range(s0$x)) > 1e-6 || diff(range(s0$y)) > 1e-6, TRUE)
  trazo <- do.call(rbind, lapply(split(serie, serie$a)[con_area], function(s0) {
    tramos <- .radar_tramos(s0$ok)
    do.call(rbind, lapply(seq_along(tramos), function(i) cbind(s0[tramos[[i]], ], tramo = paste(s0$a[1], i))))
  }))
  serie <- serie[serie$ok, , drop = FALSE]
  labr <- data.frame(t = geo$rot, x = 1.2 * cos(ang), y = 1.12 * sin(ang), h = ifelse(abs(cos(ang)) < 0.1, 0.5, ifelse(cos(ang) > 0, 0, 1)))
  # Las cifras de los anillos, entre los dos primeros ejes y con fondo: no pisan el rótulo del eje de arriba.
  mid <- (ang[1] + ang[2]) / 2; half <- (ang[1] - ang[2]) / 2
  niv <- data.frame(v = espec$anillos)
  niv$x <- rr(niv$v) * cos(mid) * cos(half) + 0.02; niv$y <- rr(niv$v) * sin(mid) * cos(half); niv$t <- paste0(niv$v, "%")
  # Con 3 a 5 ejes el lado entre los dos primeros es corto y las series (90-96 %) corren pegadas a él: la cifra hacia
  # afuera cruzaba la línea y el punto (lámina 33 de Arte). Ahí la cifra va hacia adentro del lado y sólo las que
  # quedan por debajo de la serie más baja; las de arriba se omiten antes que pisarla.
  h_niv <- 0
  if (K <= 5L) {
    h_niv <- 1
    d_lado <- vapply(espec$grupos, function(a) {
      v <- pmax(lo, 100 * .radar_valores(espec)[, a])
      p <- (rr(v[1]) * c(cos(ang[1]), sin(ang[1])) + rr(v[2]) * c(cos(ang[2]), sin(ang[2]))) / 2
      sum(p * c(cos(mid), sin(mid)))
    }, numeric(1))
    rho <- rr(niv$v) * cos(half)
    niv <- niv[rho + 0.07 < min(d_lado, Inf, na.rm = TRUE), , drop = FALSE]
    niv$x <- niv$x - 0.04
    # En la diagonal de un rombo los anillos quedan a 0.1 u y el texto de 10 pt mide casi lo mismo: se leían montados.
    # Una de cada dos, empezando por la más externa que cabe.
    if (nrow(niv) >= 3L && min(diff(niv$y)) < 0.12) niv <- niv[rev(seq(nrow(niv), 1L, by = -2L)), , drop = FALSE]
  }
  ggplot2::ggplot() +
    ggplot2::geom_path(data = ring, ggplot2::aes(.data$x, .data$y, group = .data$r), colour = .std_color("anillo_radar"), linewidth = 0.4) +
    (if (!is.null(trazo) && nrow(trazo)) ggplot2::geom_path(data = trazo, ggplot2::aes(.data$x, .data$y, group = .data$tramo, colour = .data$a),
                                                             linewidth = 1.1, linejoin = "round")) +
    ggplot2::geom_point(data = serie, ggplot2::aes(.data$x, .data$y, colour = .data$a), size = 2.4) +
    ggplot2::geom_text(data = labr, ggplot2::aes(.data$x, .data$y, label = .data$t, hjust = .data$h), size = 12 / ggplot2::.pt,
                       colour = .std_color("azul"), family = fuente, fontface = "bold") +
    ggplot2::geom_label(data = niv, ggplot2::aes(.data$x, .data$y, label = .data$t), hjust = h_niv, vjust = 0.5, size = 10 / ggplot2::.pt,
                        colour = .std_color("texto_suave"), family = fuente, fill = .std_color("fondo"), label.size = 0,
                        label.padding = grid::unit(0.06, "lines")) +
    ggplot2::scale_colour_manual(values = espec$colores) +
    ggplot2::coord_equal(xlim = geo$xlim, ylim = geo$ylim, clip = "off") +
    ggplot2::theme_void() + ggplot2::theme(legend.position = "none")
}

#' Rótulos de la primera columna de la tabla: el nombre entero del criterio (R12-1); el dibujo lleva el recortado
#' @keywords internal
.lam_radar_ejes_tabla <- function(espec) {
  et <- espec$ejes_tabla
  if (is.character(et) && length(et) == length(espec$ejes)) et else espec$ejes
}

#' Anchos de la tabla: 2.2 in la primera columna y cada grupo lo que pida su encabezado (mínimo 1.15 in)
#' @keywords internal
.lam_radar_anchos <- function(espec) {
  R <- .LAM_RADAR
  c(.lam_radar_col1(espec), .lam_radar_cols_grupo(espec))
}

#' Columnas de los públicos: 1.15 in o lo que pida su encabezado con la letra del estándar (R3, ola 4)
#' @keywords internal
.lam_radar_cols_grupo <- function(espec) pmax(.LAM_RADAR$col, .lam_ancho_tinta(espec$grupos, .lam_tabla_m()$enc_pt, TRUE) + 0.25)

#' Primera columna: 2.2 in, ensanchada de 0.1 en 0.1 hasta donde llega la lámina si un criterio pide más de dos líneas
#'
#' R12-1: la tabla lleva el nombre entero del criterio («Comunicación eficaz: oral, escrita y no verbal»), que a 2.2 in
#' pide tres líneas y sacaba al radar de la lámina 90. Como en las líneas y puntos (G18), se ensancha lo justo sin bajar
#' la letra.
#' @keywords internal
.lam_radar_col1 <- function(espec) {
  R <- .LAM_RADAR; ejes <- .lam_radar_ejes_tabla(espec); c1 <- R$col1
  if (!length(ejes)) return(c1)
  tope <- .std_geom("ancho") - .std_geom("margen_der") - R$x_tabla - sum(.lam_radar_cols_grupo(espec))
  while (max(.lam_lineas_tinta(ejes, c1, 13, TRUE)) > 2L && c1 + 0.1 <= tope + 1e-9) c1 <- c1 + 0.1
  c1
}

#' Alto de fila de la tabla: 0.5 in, o menos (hasta 0.4) si no caben todas
#' @keywords internal
.lam_radar_fila <- function(espec) {
  R <- .LAM_RADAR; disp <- .std_geom("contenido_y1") - (.std_geom("zona_datos_y0") + R$dy_tabla)
  min(R$fila, disp / (length(.lam_radar_ejes_tabla(espec)) + 1))
}

#' Líneas que pide el eje más largo en la primera columna de la tabla (13 pt en negrita)
#'
#' Una, si todos caben en el ancho útil de la columna (como en la tabla del recetario); si no, las del corte por palabras.
#' @keywords internal
.lam_radar_lineas <- function(espec) {
  R <- .LAM_RADAR
  ejes <- .lam_radar_ejes_tabla(espec); c1 <- .lam_radar_col1(espec)
  if (all(.lam_ancho_tinta(ejes, 13, TRUE) <= c1 - 0.2)) return(1L)
  max(.lam_lineas_tinta(ejes, c1, 13, TRUE))
}

#' Altos de la tabla: encabezado y filas del cuerpo
#'
#' Con ejes de una línea, las filas del recetario (`.lam_radar_fila`). Si un eje pide dos líneas en la primera columna, el
#' encabezado queda en 0.5 in y cada fila del cuerpo toma el alto de dos líneas de 13 pt con el relleno de 6 pt de la
#' celda (lámina 69 de acrconta_mazo, «Aprendizaje autónomo e investigación»): la tabla conserva su posición, columnas y
#' cuerpos de letra.
#' @keywords internal
.lam_radar_filas <- function(espec) {
  R <- .LAM_RADAR; n <- .lam_radar_lineas(espec)
  if (n <= 1L) { f <- .lam_radar_fila(espec); return(list(cabecera = f, cuerpo = f, lineas = n)) }
  list(cabecera = R$fila, cuerpo = max(R$fila, round(n * 13 * 1.2 / 72 + 2 * 6 / 72, 2)), lineas = n)
}

#' La tabla del recetario (`tabla_ttb`) en su sitio; el estilo vive en `.lam_tabla_ttb_ft` (lamina_tabla_familia.R)
#' @keywords internal
.lam_tabla_ttb <- function(doc, d, x, y, ws, rowh, rowh_cuerpo = rowh, nombre = NULL, pt = NULL) {
  # `pt`: list(enc, cuerpo, lr) de la tabla al costado del radar (lamina_radar_costado.R); sin él, la letra de la casa.
  ft <- if (is.null(pt)) .lam_tabla_ttb_ft(d, ws, rowh, rowh_cuerpo) else
    .lam_tabla_ttb_ft(d, ws, rowh, rowh_cuerpo, cuerpo_pt = pt$cuerpo, enc_pt = pt$enc, relleno_lr = pt$lr %||% 6)
  loc <- officer::ph_location(left = x, top = y, width = sum(ws),
                              height = if (identical(rowh_cuerpo, rowh)) rowh * (nrow(d) + 1) else rowh + rowh_cuerpo * nrow(d))
  if (!is.null(nombre)) loc$ph_label <- nombre   # la tabla sola (lámina 197/225) se nombra como pieza del motor
  officer::ph_with(doc, ft, location = loc)
}

#' Borde izquierdo del radar: el margen con tabla; sin ella, centrado en la lámina o, con un panel lateral (las tarjetas
#' entre públicos, ADR 0138), centrado en el ancho que el panel deja
#' @keywords internal
.lam_radar_x0 <- function(espec) {
  R <- .LAM_RADAR; g_ <- .std_geom
  if (isTRUE(espec$con_tabla)) return(g_("margen_izq"))
  if (isTRUE(espec$grande)) {   # el radar solo grande, centrado en su zona (lamina_radar_costado.R)
    w <- .lam_radar_zona(espec)$w
    return(g_("margen_izq") + (g_("ancho") - g_("margen_izq") - g_("margen_der") - .std_reserva_derecha() - w) / 2)
  }
  if (.std_reserva_derecha() > 0) return(max(g_("margen_izq"), (g_("margen_izq") + g_("ancho") - g_("margen_der") - R$ancho) / 2))
  g_("ancho") / 2 - R$ancho / 2
}

#' Lámina del radar con tabla (90)
#' @keywords internal
.lam_laminas_radar <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                               layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  espec$ante_leyenda <- ante   # para saber si la leyenda cabe en el antetítulo (lamina_antetitulo_leyenda.R)
  # G11: con 6 públicos o más (o si no cabe al costado) la tabla va debajo del radar o en la lámina siguiente.
  disp <- .lam_radar_disposicion(espec)
  if (disp %in% c("debajo", "siguiente")) {
    return(.lam_laminas_radar_tabla_aparte(doc, espec, disp, titulo = titulo, ante = ante, base = base, folio = folio, sub = sub,
                                           layout = layout, master = master, por_lamina = por_lamina))
  }
  R <- .LAM_RADAR; g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  doc <- officer::add_slide(doc, layout = layout, master = master)
  arriba <- .lam_leyenda_va_arriba(espec$grupos, ante)   # G4: la leyenda sube al antetítulo
  if (is.null(sub) || !nzchar(trimws(sub))) sub <- espec$subtitulo %||% sub   # el indicador del radar, si la lámina no trae subtítulo
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub, leyenda = if (arriba) espec$colores)
  # El radar con piezas nativas (lamina_radar_nativo.R), en la caja que deja la tabla o, sin ella, a todo el ancho; la
  # leyenda de abajo, si la hay, reserva su franja.
  sintetica <- length(espec$grupos) == 1L && trimws(tolower(espec$grupos[1])) %in% c("total", "")   # «Total» sin leyenda
  abajo <- !sintetica && !arriba
  y0 <- .lam_radar_nat_y0(titulo, sub)
  lugar <- if (isTRUE(espec$con_tabla)) .lam_radar_tabla_lugar(espec)   # la tabla al costado (lamina_radar_costado.R)
  caja <- .lam_radar_nat_caja(espec, y0, (yf - (if (abajo) 0.45 else 0.05)) - y0)
  lz <- .lam_lienzo(); G <- .lam_radar_nat_dibujar(lz, espec, caja)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:radar")
  lz <- .lam_lienzo()
  if (abajo) .lam_leyenda(lz, yf - 0.3, espec$grupos, unname(espec$colores), centrar_en = G$cx %||% (caja[1] + caja[3] / 2))
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:radar:leyenda")
  if (isTRUE(espec$con_tabla)) {
    d <- data.frame(.lam_radar_ejes_tabla(espec), espec$cifras, check.names = FALSE, stringsAsFactors = FALSE)
    names(d) <- c(espec$encabezado, espec$grupos)
    doc <- .lam_tabla_ttb(doc, d, lugar$x, yt + R$dy_tabla, lugar$ws, lugar$cabecera, lugar$cuerpo, pt = lugar$pt)
  }
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' ¿El radar cabe en la lámina del recetario?
#'
#' De 3 a 24 ejes y hasta ocho series. El radar nativo (lamina_radar_nativo.R) busca el cuerpo de letra y el radio con
#' los que él y sus rótulos enteros caben sin pisarse; cabe si ese radio no baja de `r_min`. Con tabla al costado, sus
#' columnas caben a la derecha y las filas no bajan de 0.4 in (o, si un eje pide dos líneas en la tabla, la tabla con
#' filas de dos líneas termina sobre el pie del contenido). Lo que no cabe sigue por la ruta anterior.
#' @keywords internal
.lam_radar_cabe <- function(espec, titulo = NULL, sub = NULL) {
  R <- .LAM_RADAR; K <- length(espec$ejes); k <- length(espec$grupos)
  if (K < 3L || K > 24L || k < 1L || k > 8L) return(FALSE)
  # G11: con más de 4 públicos el radar va solo (o sobre la tabla) y la tabla, debajo o en la lámina siguiente.
  disp <- .lam_radar_disposicion(espec)
  if (identical(disp, "debajo")) return(.lam_radar_cabe(.lam_radar_espec_solo(espec, disp), titulo, sub))
  if (identical(disp, "siguiente")) return(.lam_radar_cabe(.lam_radar_espec_solo(espec, disp), titulo, sub) && isTRUE(.lam_tabla_cabe(.lam_radar_espec_tabla(espec))))
  g_ <- .std_geom; yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  alto <- suppressWarnings(as.numeric(espec$alto_radar %||% NA))[1]
  sintetica <- k == 1L && trimws(tolower(espec$grupos[1])) %in% c("total", "")
  abajo <- !sintetica && !.lam_leyenda_va_arriba(espec$grupos)   # la leyenda de abajo reserva su franja, como la lámina
  # Sin el título de la lámina se mide con uno de tres líneas y subtítulo de una (el peor caso del catálogo).
  y0 <- if (is.null(titulo)) .lam_radar_nat_y0(strrep("Titulo de prueba largo ", 6), "Subtitulo") else
    .lam_radar_nat_y0(titulo, if (is.null(sub) || !nzchar(trimws(as.character(sub)[1]))) espec$subtitulo else sub)
  if (!is.finite(alto)) alto <- (yf - (if (abajo) 0.45 else 0.05)) - y0 else y0 <- yt + 0.1
  if (!isTRUE(.lam_radar_nat_geom(espec, .lam_radar_nat_caja(espec, y0, alto))$cabe)) return(FALSE)
  if (!isTRUE(espec$con_tabla)) return(TRUE)
  .lam_radar_angosta_cabe(espec)   # hasta 5 públicos, la tabla a 11 pt al costado (lamina_radar_costado.R)
}
