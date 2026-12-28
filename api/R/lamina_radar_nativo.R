# =============================================================================
# lamina_radar_nativo.R — el radar dibujado con piezas nativas de PowerPoint
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT salen con piezas nativas. El radar de la lámina 90 ya
# tenía lámina, leyenda y tabla nativas, pero su cuerpo era el ggplot convertido por `rvg::dml` (formas sueltas tx1,
# pl2...). Aquí el cuerpo entero es del motor: cada anillo y cada serie es un trazo cerrado (`custGeom` con línea y sin
# relleno), los vértices son círculos (`.lam_ln_circulo`), los radios son líneas y los rótulos de los ejes y las cifras
# de los anillos son cuadros de texto.
#
# Los rótulos de los ejes van enteros (el nombre completo del criterio, nunca recortado con puntos suspensivos) y se
# parten por palabras. La geometría se busca, no se fija: para cada cuerpo de letra (de 12 pt a un piso de 9 pt) y cada
# ancho de rótulo se calcula el radio más grande con el que el radar y todos sus rótulos caben en la caja sin pisarse
# entre sí. Se queda el cuerpo más grande que deja un radio legible; si ninguno lo deja, el que da el radio mayor. Así
# un radar de 16 ejes con rótulos largos (las propuestas de mejora) se adapta en vez de volver al gráfico de respaldo.

.LAM_RADAR_NAT <- list(pt = c(12, 11.5, 11, 10.5, 10, 9.5, 9), rot_max = 3.4, rot_min = 0.9, anchos_ab = c(4.5, 3.6, 2.8, 2.2, 1.7, 1.4, 1.15),
                       gap = 0.15, gana_linea = 1.08, r_parejo = 2.1, pt_parejo = 11, r_legible = 1.45, r_min = 0.8, aire = c(0.12, 0.04), punto = 0.042)

#' Rótulos de los ejes del radar: el nombre entero del criterio cuando la espec lo trae
#' @keywords internal
.lam_radar_nat_rotulos <- function(espec) {
  et <- espec$ejes_tabla
  r <- if (is.character(et) && length(et) == length(espec$ejes)) et else espec$ejes
  r <- as.character(r); r[is.na(r)] <- ""
  trimws(gsub("\\s+", " ", r))
}

#' Cajas de tinta de los rótulos de los ejes para un radio `r` con centro (`cx`, `cy`)
#' @return data.frame `x0`, `x1`, `y0`, `y1` (tinta) y `bx`, `bw` (cuadro), `align`.
#' @keywords internal
.lam_radar_nat_cajas <- function(r, cx, cy, ang, w_ink, h_ink, gap) {
  arriba_abajo <- abs(cos(ang)) < 0.1
  # Los rótulos de los lados se apartan un poco más en horizontal: el punto de una serie al 100 % queda en la punta.
  px <- cx + (r + gap) * cos(ang) + ifelse(arriba_abajo, 0, sign(cos(ang)) * 0.05); py <- cy - (r + gap) * sin(ang)
  x0 <- ifelse(arriba_abajo, px - w_ink / 2, ifelse(cos(ang) > 0, px, px - w_ink))
  yc <- py - sin(ang) * h_ink / 2
  data.frame(x0 = x0, x1 = x0 + w_ink, y0 = yc - h_ink / 2, y1 = yc + h_ink / 2,
             align = ifelse(arriba_abajo, "center", ifelse(cos(ang) > 0, "left", "right")), stringsAsFactors = FALSE)
}

#' ¿Dos cajas de tinta se pisan (con un aire `a`)?
#' @keywords internal
.lam_radar_nat_pisan <- function(cj, a) {
  n <- nrow(cj); if (n < 2L) return(FALSE)
  ax <- a[1]; ay <- a[length(a)]   # aire horizontal y vertical: dos rótulos en la misma línea no se leen como uno
  m <- outer(cj$x0, cj$x1 + ax, `<`) & t(outer(cj$x0, cj$x1 + ax, `<`)) &
    outer(cj$y0, cj$y1 + ay, `<`) & t(outer(cj$y0, cj$y1 + ay, `<`))
  any(m[upper.tri(m)])
}

#' Rótulos de los ejes partidos para un radio `r`: cada uno toma el ancho que le queda hasta el borde de su caja
#'
#' El de un lado llega del punto de su eje al borde; el de arriba y el de abajo, hasta `w_ab`. Así los nombres largos no
#' achican el radar: ocupan el blanco que hay junto a él (Gonzalo, 2026-12-23, radar de cinco públicos muy chico).
#' @return `list(rot, w_ink, h_ink, lineas)`, o `NULL` si una palabra no cabe entera o un rótulo pasa de `max_lineas`.
#' @keywords internal
.lam_radar_nat_partir <- function(rot0, ang, r, w_caja, w_ab, pt, max_lineas, N = .LAM_RADAR_NAT) {
  lado <- w_caja / 2 - 0.07 - (r + N$gap) * abs(cos(ang))
  w <- ifelse(abs(cos(ang)) < 0.1, min(w_ab, w_caja), pmin(N$rot_max, lado))
  if (any(w < N$rot_min)) return(NULL)
  rot <- vapply(seq_along(rot0), function(k) .lam_partir_tinta(rot0[k], w[k] + 0.22, pt, TRUE), "")
  lin <- strsplit(rot, "\n", fixed = TRUE); w_ink <- vapply(lin, function(l) max(.lam_ancho_tinta(l, pt, TRUE), 0), 0)
  if (any(lengths(lin) > max_lineas) || any(w_ink > w + 0.02)) return(NULL)
  list(rot = rot, w_ink = w_ink, h_ink = pmax(1, lengths(lin)) * pt * 1.2 / 72, lineas = lengths(lin))
}

#' Geometría nativa del radar en una caja: cuerpo de letra, rótulos partidos, radio y centro
#'
#' Busca el radio más grande con el que el radar y sus rótulos enteros caben en la caja sin pisarse, y centra el conjunto
#' por lo que ocupa: con un número impar de ejes el radar no queda pegado arriba.
#' @param caja `c(x, y, w, h)` en pulgadas: donde caben el radar y sus rótulos.
#' @return Lista con `pt`, `rot` (rótulos con "\n"), `w_ink`, `h_ink`, `r`, `cx`, `cy`, `ang`, `legible` (radio de al
#'   menos `r_legible`) y `cabe` (radio de al menos `r_min`).
#' @keywords internal
.lam_radar_nat_geom <- function(espec, caja, N = .LAM_RADAR_NAT) {
  K <- length(espec$ejes)
  ang <- pi / 2 - 2 * pi * (seq_len(K) - 1) / K
  rot0 <- .lam_radar_nat_rotulos(espec)
  sirve <- function(r, pt, max_lineas) {
    for (w_ab in N$anchos_ab) {
      p <- .lam_radar_nat_partir(rot0, ang, r, caja[3], w_ab, pt, max_lineas, N)
      if (is.null(p)) next
      cj <- .lam_radar_nat_cajas(r, 0, 0, ang, p$w_ink, p$h_ink, N$gap)
      x <- range(cj$x0, cj$x1, r * cos(ang)); y <- range(cj$y0, cj$y1, -r * sin(ang))
      if (diff(x) > caja[3] - 0.04 || diff(y) > caja[4] || .lam_radar_nat_pisan(cj, N$aire)) next
      return(list(pt = pt, rot = p$rot, w_ink = p$w_ink, h_ink = p$h_ink, r = r, cx = caja[1] + caja[3] / 2 - mean(x),
                  cy = caja[2] + caja[4] / 2 - mean(y), ang = ang))
    }
    NULL
  }
  mayor <- function(pt, max_lineas) {
    # De 0.1 en 0.1 in hacia abajo y, desde el primero que sirve, de 0.02 en 0.02 hacia arriba.
    ok <- NULL
    for (r in seq(min(caja[3], caja[4]) / 1.8, min(N$r_min, 0.8) * 0.5, by = -0.1)) if (!is.null(ok <- sirve(r, pt, max_lineas))) break
    if (is.null(ok)) return(NULL)
    for (r in ok$r + 0.02 * 1:4) { m <- sirve(r, pt, max_lineas); if (is.null(m)) break; ok <- m }
    ok
  }
  # Con la tabla al costado, los radares de un informe miden lo mismo: el radio común con la letra más grande que lo deja
  # (hasta 11 pt). Cada uno tomaba el mayor que cabía y tres láminas seguidas salían de tres tamaños según el largo de
  # sus criterios (Acreditación, 2026-12-28).
  if (isTRUE(espec$con_tabla)) for (pt in N$pt[N$pt >= N$pt_parejo]) {
    m <- sirve(N$r_parejo, pt, 3L) %||% sirve(N$r_parejo, pt, 4L)
    if (!is.null(m)) { m$legible <- m$cabe <- TRUE; return(m) }
  }
  mejor <- NULL
  for (pt in N$pt) {
    m <- mayor(pt, 3L)
    m4 <- mayor(pt, 4L)   # una línea más solo si con ella el radar crece de verdad
    if (is.null(m) || (!is.null(m4) && m4$r > N$gana_linea * m$r)) m <- m4
    if (is.null(m)) next
    if (is.null(mejor) || m$r > mejor$r + 1e-9) mejor <- m
    if (m$r >= N$r_legible) { mejor <- m; break }   # el cuerpo más grande con un radio legible
  }
  if (is.null(mejor)) {
    # Último escalón: letra de 8 pt y menos aire entre rótulos, antes que dejar la lámina sin radar. No cuenta como
    # "cabe" (`r_min` sube por encima de lo que se aceptaría): sólo evita la lámina vacía si la caja de la lámina
    # resultó más baja que la que se midió al decidir la ruta.
    if (!identical(N$pt, c(8.5, 8))) {
      M <- utils::modifyList(N, list(pt = c(8.5, 8), aire = c(0.08, 0.02), rot_min = 0.6, r_min = Inf))
      return(.lam_radar_nat_geom(espec, caja, M))
    }
    return(list(cabe = FALSE, legible = FALSE))
  }
  mejor$legible <- mejor$r >= N$r_legible; mejor$cabe <- mejor$r >= N$r_min
  mejor
}

#' Trazo cerrado (anillo o serie): `custGeom` con línea y sin relleno
#' @keywords internal
.lam_radar_nat_trazo <- function(lz, xs, ys, col, pt = 1, nombre = "radar:trazo", cerrar = TRUE, discontinuo = FALSE) {
  l <- min(xs); t <- min(ys); w <- max(max(xs) - l, 0.001); h <- max(max(ys) - t, 0.001)
  W <- round(w * .EMU); H <- round(h * .EMU)
  pts <- sprintf('<a:pt x="%.0f" y="%.0f"/>', round((xs - l) * .EMU), round((ys - t) * .EMU))
  camino <- paste0('<a:moveTo>', pts[1], '</a:moveTo>', paste0('<a:lnTo>', pts[-1], '</a:lnTo>', collapse = ""),
                   if (cerrar) '<a:close/>' else '')
  xml <- paste0(
    '<p:sp><p:nvSpPr><p:cNvPr id="0" name="', .lam_xml_esc(nombre), '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>',
    '<p:spPr>', .lam_xfrm(l, t, w, h),
    '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/>',
    sprintf('<a:pathLst><a:path w="%.0f" h="%.0f">', W, H), camino, '</a:path></a:pathLst></a:custGeom>',
    '<a:noFill/><a:ln w="', as.integer(round(pt * 12700)), '" cap="rnd"><a:solidFill><a:srgbClr val="', .lam_hex(col),
    '"/></a:solidFill>', if (discontinuo) '<a:prstDash val="sysDash"/>' else '', '<a:round/></a:ln></p:spPr>',
    '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr/></a:p></p:txBody></p:sp>')
  .lam_registrar(lz, xml, l, t, w, h)
}

#' Cifras de los anillos que se rotulan, en el espacio entre dos ejes donde ninguna serie las cruza
#'
#' Siempre entre los dos primeros ejes, con cinco públicos quedaban sobre las líneas y con cinco criterios solo se leía el
#' primer anillo. Cada cifra se corre a lo largo de su anillo si con eso queda libre; la que no encuentra sitio se omite,
#' y las demás guardan aire entre sí: "90%" y "100%" juntas en un mismo renglón se leían como una sola. Si en ningún lado
#' quedan dos libres, van en el de siempre aunque una serie las cruce.
#' @keywords internal
.lam_radar_nat_niveles <- function(espec, G, rr, pt) {
  K <- length(espec$ejes); half <- pi / K; h <- pt * 1.2 / 72
  niv <- data.frame(v = espec$anillos, stringsAsFactors = FALSE)
  if (!nrow(niv)) return(niv)
  niv$t <- paste0(format(niv$v, trim = TRUE), "%"); niv$w <- .lam_ancho_tinta(niv$t, pt, FALSE)
  niv$f <- rr(niv$v) * G$r; niv <- niv[niv$f * cos(half) > 0.05, , drop = FALSE]
  if (!nrow(niv)) return(niv)
  lo <- espec$lo %||% 0; tt <- seq(0, 1, length.out = 40)
  trazos <- do.call(rbind, lapply(espec$grupos, function(a) {
    v <- 100 * as.numeric(.radar_valores(espec)[, a]); f <- rr(pmax(lo, v)) * G$r   # sin dato no hay trazo que esquivar
    x <- G$cx + f * cos(G$ang); y <- G$cy - f * sin(G$ang); s <- c(seq_len(K)[-1], 1L)
    cbind(as.numeric(outer(1 - tt, x) + outer(tt, x[s])), as.numeric(outer(1 - tt, y) + outer(tt, y[s])))
  }))
  trazos <- trazos[is.finite(trazos[, 1]) & is.finite(trazos[, 2]), , drop = FALSE]
  niv <- niv[order(-niv$v), , drop = FALSE]
  # El anillo i en el lado k, a la fracción `s` de su tramo entre los dos ejes y con `m` de margen frente a las series.
  en <- function(k, s, m) {
    a <- G$ang[k]; b <- G$ang[k] - 2 * half
    x <- G$cx + niv$f * ((1 - s) * cos(a) + s * cos(b)); y <- G$cy - niv$f * ((1 - s) * sin(a) + s * sin(b))
    x <- if (k == 1L) x + 0.03 else x - niv$w / 2
    toca <- vapply(seq_along(x), function(i) any(trazos[, 1] > x[i] - m & trazos[, 1] < x[i] + niv$w[i] + m & abs(trazos[, 2] - y[i]) < h / 2 + m), TRUE)
    data.frame(x = x, y = y, toca = toca, s = s, justo = m < 0.07)
  }
  lado <- function(k, libre = TRUE, margenes = c(0.07, 0.045)) {
    # Con margen holgado en cualquier punto del tramo y, si no lo hay, con el justo: antes de omitirla.
    sitios <- c(0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74); d <- NULL
    op <- unlist(lapply(margenes, function(m) lapply(sitios, en, k = k, m = m)), recursive = FALSE)
    for (i in seq_len(nrow(niv))) for (o in op) {
      if (libre && o$toca[i]) next
      if (!is.null(d) && any(o$x[i] < d$x + d$w + 0.12 & d$x < o$x[i] + niv$w[i] + 0.12 & abs(o$y[i] - d$y) < h + 0.03)) next
      d <- rbind(d, cbind(niv[i, c("v", "t", "w")], o[i, ])); break
    }
    d
  }
  # Gana el lado que conserva más cifras; a igualdad, el que deja menos con el margen justo y, después, el de siempre
  # (entre los dos primeros ejes).
  # El margen se mide desde el eje del trazo, que con su grosor y su punto ocupa hasta 0.04 in: con 0.02 la cifra quedaba
  # tocando dos series (Acreditación, 2026-12-28). Ese margen solo queda para no perder la escala entera.
  for (margenes in list(c(0.07, 0.045), 0.02)) {
    lados <- lapply(seq_len(K), lado, margenes = margenes); n <- vapply(lados, function(d) as.integer(NROW(d)), 0L)
    if (max(n) >= min(2L, nrow(niv))) break
  }
  if (max(n) < min(2L, nrow(niv))) return(lado(1L, FALSE))
  corre <- vapply(lados, function(d) if (is.null(d)) Inf else sum(abs(d$s - 0.5)), 0)
  justas <- vapply(lados, function(d) if (is.null(d)) Inf else sum(d$justo), 0)
  lados[[order(-n, justas, seq_len(K) != 1L, corre)[1]]]
}

#' Dibuja el radar nativo en una caja del lienzo
#' @param caja `c(x, y, w, h)` en pulgadas.
#' @return Invisible: la geometría usada.
#' @keywords internal
.lam_radar_nat_dibujar <- function(lz, espec, caja) {
  G <- .lam_radar_nat_geom(espec, caja)
  if (is.null(G$r)) return(invisible(G))
  N <- .LAM_RADAR_NAT; K <- length(espec$ejes); lo <- espec$lo %||% 0
  hi <- espec$hi %||% 100; rr <- function(v) pmin(1, pmax(0, (v - lo) / (hi - lo)))   # el techo sigue a los datos (graficos_radar_rango.R)
  px <- function(f, k) G$cx + f * G$r * cos(G$ang[k]); py <- function(f, k) G$cy - f * G$r * sin(G$ang[k])
  anillo <- .std_color("anillo_radar")
  # Radios, finos y del color de los anillos: con muchos ejes ayudan a seguir cada criterio hasta su rótulo.
  for (k in seq_len(K)) .lam_linea(lz, G$cx, G$cy, px(1, k), py(1, k), anillo, pt = 0.5, nombre = "radar:radio")
  for (v in espec$anillos) {
    f <- rr(v); if (f <= 0) next
    .lam_radar_nat_trazo(lz, px(f, seq_len(K)), py(f, seq_len(K)), anillo, pt = 0.75, nombre = "radar:anillo")
  }
  # Una serie única se rellena con un velo de su color: la forma del perfil se lee mejor.
  sintetica <- length(espec$grupos) == 1L
  pt_serie <- if (K > 10L) 1.75 else 2.25
  disc <- stats::setNames(.lam_radar_discontinuos(espec$colores[espec$grupos]), espec$grupos)   # lamina_radar_trazos.R
  for (a in espec$grupos) {
    v <- 100 * as.numeric(espec$valores[, a]); v[!is.finite(v)] <- lo
    f <- rr(pmax(lo, v)); col <- unname(espec$colores[[a]] %||% .std_color("azul"))
    xs <- px(f, seq_len(K)); ys <- py(f, seq_len(K))
    ok <- .radar_con_dato(espec, a); con_area <- diff(range(xs)) > 1e-4 || diff(range(ys)) > 1e-4
    if (con_area) {
      if (sintetica && all(ok)) .lam_ln_poligono(lz, xs, ys, col, alfa = 0.14, nombre = "radar:area")
      if (all(ok)) .lam_radar_nat_trazo(lz, xs, ys, col, pt = pt_serie, nombre = "radar:serie", discontinuo = disc[[a]])
      else for (i in .radar_tramos(ok)) if (length(i) > 1L) .lam_radar_nat_trazo(lz, xs[i], ys[i], col, pt = pt_serie, nombre = "radar:serie", cerrar = FALSE, discontinuo = disc[[a]])
    }
    for (k in which(ok)) .lam_ln_circulo(lz, xs[k], ys[k], N$punto * if (K > 10L) 0.85 else 1, if (disc[[a]]) .std_color("fondo") else col, borde = if (disc[[a]]) col, pt = 1.5, nombre = "radar:punto")
  }
  # Cifras de los anillos, en gris y con el fondo de la lámina detrás (no las cruza una línea).
  pt_niv <- max(8, min(10, G$pt - 2))
  niv <- .lam_radar_nat_niveles(espec, G, rr, pt_niv)
  for (i in seq_len(nrow(niv))) {
    w <- .lam_ancho_tinta(niv$t[i], pt_niv, FALSE)
    h <- pt_niv * 1.2 / 72
    .lam_caja(lz, niv$x[i] - 0.02, niv$y[i] - h / 2, w + 0.04, h, .std_color("fondo"), nombre = "radar:nivel:fondo", geom = "ellipse", borde = NA)
    .lam_txt(lz, niv$t[i], niv$x[i] - 0.1, niv$y[i] - h / 2 - 0.05, w + 0.25, h + 0.1, pt_niv, .std_color("texto_suave"),
             nombre = "radar:nivel", una_linea = TRUE)
  }
  # Rótulos de los ejes, enteros y partidos por palabras.
  cj <- .lam_radar_nat_cajas(G$r, G$cx, G$cy, G$ang, G$w_ink, G$h_ink, N$gap)
  for (k in seq_len(K)) {
    .lam_txt(lz, G$rot[k], cj$x0[k] - 0.1, cj$y0[k] - 0.05, G$w_ink[k] + 0.25, G$h_ink[k] + 0.1, G$pt, .std_color("azul"),
             bold = TRUE, align = cj$align[k], nombre = "radar:eje", una_linea = TRUE)
  }
  invisible(G)
}

#' Caja del radar en la lámina: con tabla al costado, de la izquierda hasta la tabla; sin ella, todo el ancho útil
#' @keywords internal
.lam_radar_nat_caja <- function(espec, y0, alto) {
  g_ <- .std_geom; R <- .LAM_RADAR
  x0 <- g_("margen_izq_borde")
  x1 <- if (isTRUE(espec$con_tabla)) .lam_radar_tabla_lugar(espec)$x - 0.25 else g_("ancho") - g_("margen_der")
  c(x0, y0, x1 - x0, alto)
}

#' Deja en la espec del radar el nombre entero de cada criterio (el dibujo anterior lo recortaba con puntos suspensivos)
#'
#' Por posición: el recorte de `.radar_mb_recortar_eje()` es una biyección sobre los niveles. Una espec que ya trae
#' `ejes_tabla` (la del radar con tabla) no se toca.
#' @keywords internal
.lam_radar_nat_ejes_enteros <- function(g, enteros) {
  e <- attr(g, "pulso_espec")
  if (!is.list(e) || !identical(e$tipo, "radar") || length(enteros) != length(e$ejes) || !is.null(e$ejes_tabla)) return(g)
  e$ejes_tabla <- as.character(enteros)
  attr(g, "pulso_espec") <- e
  g
}

#' Borde de arriba de la caja del radar: bajo el subtítulo medido (con su respiro), nunca sobre la zona de datos de la casa
#' @keywords internal
.lam_radar_nat_y0 <- function(titulo = NULL, sub = NULL) {
  base <- .std_geom("zona_datos_y0") - getOption("prosecnur.lam_desplazo_cabecera", 0)   # el respiro lo da el subtítulo medido
  t <- .lam_texto_plano(titulo); s <- .lam_texto_plano(sub)
  if (is.null(t) || is.na(t)) return(base + 0.05)
  max(base + 0.05, .lam_titulo_fondo(t, if (!is.null(s) && !is.na(s) && nzchar(trimws(s))) s else NULL) + 0.15)
}
