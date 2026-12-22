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

.LAM_RADAR_NAT <- list(pt = c(12, 11.5, 11, 10.5, 10, 9.5, 9), anchos = c(3.4, 3.0, 2.6, 2.3, 2.0, 1.7, 1.45),
                       gap = 0.15, r_legible = 1.45, r_min = 0.8, aire = c(0.12, 0.04), punto = 0.042)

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

#' Geometría nativa del radar en una caja: cuerpo de letra, rótulos partidos, radio y centro
#'
#' @param caja `c(x, y, w, h)` en pulgadas: donde caben el radar y sus rótulos.
#' @return Lista con `pt`, `rot` (rótulos con "\n"), `w_ink`, `h_ink`, `r`, `cx`, `cy`, `ang`, `legible` (radio de al
#'   menos `r_legible`) y `cabe` (radio de al menos `r_min`).
#' @keywords internal
.lam_radar_nat_geom <- function(espec, caja, N = .LAM_RADAR_NAT) {
  K <- length(espec$ejes)
  ang <- pi / 2 - 2 * pi * (seq_len(K) - 1) / K
  rot0 <- .lam_radar_nat_rotulos(espec)
  cx <- caja[1] + caja[3] / 2; cy <- caja[2] + caja[4] / 2
  arriba_abajo <- abs(cos(ang)) < 0.1
  mejor <- NULL
  for (pt in N$pt) {
    mejor_pt <- NULL
    for (wl in N$anchos) for (f_ab in c(0.85, 0.6)) {
      # Los rótulos de arriba y abajo pueden ser algo más anchos que los de los lados (`wl`), pero no pasan del punto
      # donde empiezan sus vecinos: a `sin(2 pi / K)` del radio a cada lado (con muchos ejes, también se parten).
      w_ab <- if (K >= 6L) max(1.1, 2 * (min(caja[3], caja[4]) / 2 * f_ab) * sin(2 * pi / K)) else Inf
      w_caja <- ifelse(arriba_abajo, min(4.5, caja[3], wl * 1.3, w_ab), wl)
      rot <- vapply(seq_len(K), function(k) .lam_partir_tinta(rot0[k], w_caja[k] + 0.2, pt, TRUE), "")
      lin <- strsplit(rot, "\n", fixed = TRUE)
      w_ink <- vapply(lin, function(l) max(.lam_ancho_tinta(l, pt, TRUE), 0), 0)
      h_ink <- lengths(lin) * pt * 1.2 / 72
      if (any(lengths(lin) > 4L)) next
      # El radio más grande con el que todo cabe en la caja y nada se pisa, de 0.02 en 0.02 in.
      r_max <- min(caja[3], caja[4]) / 2
      sirve <- function(r) {
        cj <- .lam_radar_nat_cajas(r, cx, cy, ang, w_ink, h_ink, N$gap)
        all(cj$x0 >= caja[1] + 0.02) && all(cj$x1 <= caja[1] + caja[3] - 0.02) &&
          all(cj$y0 >= caja[2]) && all(cj$y1 <= caja[2] + caja[4]) && !.lam_radar_nat_pisan(cj, N$aire)
      }
      # De 0.1 en 0.1 in hacia abajo y, desde el primero que sirve, de 0.02 en 0.02 hacia arriba.
      r_ok <- NA_real_
      for (r in seq(r_max, min(N$r_min, 0.8) * 0.5, by = -0.1)) if (sirve(r)) { r_ok <- r; break }
      if (!is.finite(r_ok)) next
      for (r in seq(r_ok + 0.02, min(r_max, r_ok + 0.08), by = 0.02)) if (sirve(r)) r_ok <- r else break
      if (!is.finite(r_ok)) next
      cand <- list(pt = pt, rot = rot, w_ink = w_ink, h_ink = h_ink, r = r_ok, cx = cx, cy = cy, ang = ang)
      if (is.null(mejor_pt) || cand$r > mejor_pt$r + 1e-9) mejor_pt <- cand
    }
    if (is.null(mejor_pt)) next
    if (is.null(mejor) || mejor_pt$r > mejor$r + 1e-9) mejor <- mejor_pt
    if (mejor_pt$r >= N$r_legible) { mejor <- mejor_pt; break }   # el cuerpo más grande con un radio legible
  }
  if (is.null(mejor)) {
    # Último escalón: letra de 8 pt y menos aire entre rótulos, antes que dejar la lámina sin radar. No cuenta como
    # "cabe" (`r_min` sube por encima de lo que se aceptaría): sólo evita la lámina vacía si la caja de la lámina
    # resultó más baja que la que se midió al decidir la ruta.
    if (!identical(N$pt, c(8.5, 8))) {
      M <- utils::modifyList(N, list(pt = c(8.5, 8), aire = c(0.08, 0.02), r_min = Inf))
      return(.lam_radar_nat_geom(espec, caja, M))
    }
    return(list(cabe = FALSE, legible = FALSE))
  }
  mejor$legible <- mejor$r >= N$r_legible; mejor$cabe <- mejor$r >= N$r_min
  mejor
}

#' Trazo cerrado (anillo o serie): `custGeom` con línea y sin relleno
#' @keywords internal
.lam_radar_nat_trazo <- function(lz, xs, ys, col, pt = 1, nombre = "radar:trazo", cerrar = TRUE) {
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
    '"/></a:solidFill><a:round/></a:ln></p:spPr>',
    '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr/></a:p></p:txBody></p:sp>')
  .lam_registrar(lz, xml, l, t, w, h)
}

#' Cifras de los anillos que se rotulan: entre los dos primeros ejes, sin montarse entre sí ni pasar por encima de las series
#' @keywords internal
.lam_radar_nat_niveles <- function(espec, G, rr, pt) {
  K <- length(espec$ejes); ang <- G$ang
  mid <- (ang[1] + ang[2]) / 2; half <- (ang[1] - ang[2]) / 2
  niv <- data.frame(v = espec$anillos, stringsAsFactors = FALSE)
  if (!nrow(niv)) return(niv)
  niv$rho <- rr(niv$v) * G$r * cos(half)
  niv$x <- G$cx + niv$rho * cos(mid) + 0.03; niv$y <- G$cy - niv$rho * sin(mid)
  niv$t <- paste0(format(niv$v, trim = TRUE), "%")
  niv <- niv[niv$rho > 0.05, , drop = FALSE]
  # Con 3 a 5 ejes el lado entre los dos primeros es corto y las series corren pegadas a él: sólo las cifras que quedan
  # por dentro de la serie más baja (como el radar anterior).
  if (K <= 5L && nrow(niv)) {
    d_lado <- vapply(espec$grupos, function(a) {
      v <- pmax(espec$lo, 100 * .radar_valores(espec)[, a])
      ((rr(v[1]) + rr(v[2])) / 2) * G$r * cos(half)
    }, numeric(1))
    niv <- niv[niv$rho + 0.12 < min(d_lado, Inf, na.rm = TRUE), , drop = FALSE]
  }
  # Una de cada dos (desde la más externa) si la distancia vertical no deja la altura de la cifra.
  h <- pt * 1.2 / 72 + 0.02
  while (nrow(niv) >= 2L && min(abs(diff(niv$y))) < h) niv <- niv[rev(seq(nrow(niv), 1L, by = -2L)), , drop = FALSE]
  niv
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
  for (a in espec$grupos) {
    v <- 100 * as.numeric(espec$valores[, a]); v[!is.finite(v)] <- lo
    f <- rr(pmax(lo, v)); col <- unname(espec$colores[[a]] %||% .std_color("azul"))
    xs <- px(f, seq_len(K)); ys <- py(f, seq_len(K))
    ok <- .radar_con_dato(espec, a); con_area <- diff(range(xs)) > 1e-4 || diff(range(ys)) > 1e-4
    if (con_area) {
      if (sintetica && all(ok)) .lam_ln_poligono(lz, xs, ys, col, alfa = 0.14, nombre = "radar:area")
      if (all(ok)) .lam_radar_nat_trazo(lz, xs, ys, col, pt = pt_serie, nombre = "radar:serie")
      else for (i in .radar_tramos(ok)) if (length(i) > 1L) .lam_radar_nat_trazo(lz, xs[i], ys[i], col, pt = pt_serie, nombre = "radar:serie", cerrar = FALSE)
    }
    for (k in which(ok)) .lam_ln_circulo(lz, xs[k], ys[k], N$punto * if (K > 10L) 0.85 else 1, col, nombre = "radar:punto")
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
  x1 <- if (isTRUE(espec$con_tabla)) .lam_radar_tabla_lugar(espec)$x - 0.25 else g_("ancho") - g_("margen_der") - .std_reserva_derecha()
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
