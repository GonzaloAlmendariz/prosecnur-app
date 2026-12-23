# Dónde va el nombre de cada tema en la matriz de cuadrantes (lámina 91 del recetario).
#
# La búsqueda anterior ponía los rótulos uno por uno y, cuando varios puntos quedaban juntos, los iba alejando sin decir
# de quién eran: "Comunicación" terminaba 0.4 in debajo de su punto y más cerca de otro. Ahora se ubican todos a la vez:
# cada rótulo prueba los lugares pegados a su punto y, si ninguno está libre o se confunde con otro punto, uno más lejos
# con una línea guía hasta el suyo.

#' Lugares posibles del rótulo de un punto: pegados a él y, más lejos, con línea guía
#'
#' @param xp,yp Centro del punto (in). @param tw,th Ancho y alto de la tinta del rótulo. @param r Radio del punto.
#' @return `data.frame` con la tinta de cada lugar (`x0`, `y0`, `x1`, `y1`), la alineación, su costo y si lleva guía.
#' @keywords internal
.lam_cuadrantes_lugares <- function(xp, yp, tw, th, r = 0.1) {
  d <- r + 0.06; en <- function(cx, cy, al, costo, guia = FALSE) data.frame(x0 = cx - tw / 2, y0 = cy - th / 2, x1 = cx + tw / 2, y1 = cy + th / 2, align = al, costo = costo, guia = guia, stringsAsFactors = FALSE)
  junto <- rbind(en(xp + d + tw / 2, yp, "left", 0), en(xp - d - tw / 2, yp, "right", 1),
                 en(xp, yp - d - th / 2, "center", 2), en(xp, yp + d + th / 2, "center", 2.5),
                 en(xp + r * 0.7 + 0.04 + tw / 2, yp - r - th / 2, "left", 3), en(xp + r * 0.7 + 0.04 + tw / 2, yp + r + th / 2, "left", 3.2),
                 en(xp - r * 0.7 - 0.04 - tw / 2, yp - r - th / 2, "right", 3.4), en(xp - r * 0.7 - 0.04 - tw / 2, yp + r + th / 2, "right", 3.6))
  # Con guía: el borde del rótulo más cercano al punto queda a `s` pulgadas, en dieciséis direcciones.
  lejos <- do.call(rbind, lapply(c(0.28, 0.45, 0.65, 0.9, 1.2, 1.6), function(s) do.call(rbind, lapply(seq(0, 337.5, by = 22.5) * pi / 180, function(a) {
    ux <- cos(a); uy <- sin(a); en(xp + ux * s + sign(round(ux, 6)) * tw / 2, yp + uy * s + sign(round(uy, 6)) * th / 2, if (ux > 0.05) "left" else if (ux < -0.05) "right" else "center", 8 + 6 * s, TRUE)
  }))))
  rbind(junto, lejos)
}

#' El punto del borde de un rótulo más cercano a (x, y)
#' @keywords internal
.lam_cuadrantes_borde <- function(x, y, L) c(min(max(x, L$x0 - 0.03), L$x1 + 0.03), min(max(y, L$y0), L$y1))

#' Dónde va el rótulo de cada punto sin pisar a otro ni a los puntos
#'
#' Hasta dos líneas en `wmax` in (2.4 con la lista, 3.2 sin ella). Pesan, en este orden: no pisar otro rótulo, un punto ni
#' el rótulo de una línea de corte; quedar dentro del área; no ir tachado por una línea ni al otro lado de ella; que el punto más cercano sea el
#' propio (o llevar guía); y la cercanía, con preferencia por la derecha.
#' @return Lista por tema: caja (`l`, `t`, `w`, `h`), `align`, `choques` y, si va lejos, `guia` = c(x1, y1, x2, y2).
#' @keywords internal
.lam_cuadrantes_rotulos <- function(espec, px, py, xl, wl, yt, hy, size = 11, obstaculos = NULL, wmax = 2.4) {
  n <- length(espec$temas); X <- vapply(espec$x, px, 0); Y <- vapply(espec$y, py, 0); r <- 0.1; m <- 0.025
  cortes <- obstaculos %||% list(c(xl + wl - 1.6, py(espec$cy) + 0.04, 1.6, 0.24))   # los rótulos de las líneas ("Promedio 76%")
  cortes <- do.call(rbind, lapply(unname(cortes), function(o) c(o[1] + 0.1, o[2] + 0.04, o[1] + o[3] - 0.1, o[2] + o[4] - 0.04)))
  lx <- px(espec$cx); ly <- py(espec$cy)
  toca <- function(L, x0, y0, x1, y1) L$x0 - m < x1 & x0 < L$x1 + m & L$y0 - m < y1 & y0 < L$y1 + m
  med <- lapply(seq_len(n), function(i) {
    neg <- identical(espec$cuadrante[i], espec$destacado)   # los del destacado van en negrita y son más anchos
    # El cuadro deja 0.1 in de margen por lado y algo de holgura; el alto se mide en el ancho real del cuadro.
    w <- min(wmax, .lam_ancho_tinta(espec$temas[i], size, neg) + 0.4); lin <- .lam_lineas_tinta(espec$temas[i], w, size, neg)
    list(w = w, h = lin * size * 1.2 / 72 + 0.08, tw = if (lin > 1L) w - 0.2 else w - 0.4, th = lin * size * 1.2 / 72)
  })
  L <- lapply(seq_len(n), function(i) {
    C <- .lam_cuadrantes_lugares(X[i], Y[i], med[[i]]$tw, med[[i]]$th, r); duro <- numeric(nrow(C)); ajeno <- rep(FALSE, nrow(C))
    propio <- sqrt(pmax(C$x0 - X[i], 0, X[i] - C$x1)^2 + pmax(C$y0 - Y[i], 0, Y[i] - C$y1)^2)
    for (j in seq_len(n)[-i]) {
      duro <- duro + toca(C, X[j] - r, Y[j] - r, X[j] + r, Y[j] + r)
      dj <- sqrt(pmax(C$x0 - X[j], 0, X[j] - C$x1)^2 + pmax(C$y0 - Y[j], 0, Y[j] - C$y1)^2)
      ajeno <- ajeno | dj < propio + 0.06
    }
    for (j in seq_len(NROW(cortes))) duro <- duro + toca(C, cortes[j, 1], cortes[j, 2], cortes[j, 3], cortes[j, 4])
    fuera <- C$x0 < xl - 0.02 | C$x1 > xl + wl + 0.02 | C$y0 < yt - 0.02 | C$y1 > yt + hy + 0.02
    cruza <- (C$x0 < lx & lx < C$x1) + (C$y0 < ly & ly < C$y1)
    # Al otro lado de una línea de corte, el nombre se lee en otro cuadrante que su punto.
    otro <- (sign((C$x0 + C$x1) / 2 - lx) * sign(X[i] - lx) < 0) + (sign((C$y0 + C$y1) / 2 - ly) * sign(Y[i] - ly) < 0)
    C$gx <- pmin(pmax(X[i], C$x0 - 0.03), C$x1 + 0.03); C$gy <- pmin(pmax(Y[i], C$y0), C$y1)   # donde termina la guía
    C$duro <- duro; C$fijo <- 100 * duro + 60 * fuera + 30 * cruza + 45 * otro + ifelse(ajeno & !C$guia, 12, 0) + C$costo
    if (any(C$guia)) {   # la guía no pasa sobre otro punto
      for (q in which(C$guia)) { b <- .lam_cuadrantes_borde(X[i], Y[i], C[q, ]); tt <- seq(0, 1, length.out = 12); gx <- X[i] + tt * (b[1] - X[i]); gy <- Y[i] + tt * (b[2] - Y[i])
        if (n > 1L && any(outer(gx, X[-i], "-")^2 + outer(gy, Y[-i], "-")^2 < (r + 0.03)^2)) C$fijo[q] <- C$fijo[q] + 40 }
    }
    C
  })
  guia_de <- function(i, q) { b <- .lam_cuadrantes_borde(X[i], Y[i], q); c(X[i], Y[i], b[1], b[2]) }
  corta <- function(g, L) { tt <- seq(0.1, 1, length.out = 12); gx <- g[1] + tt * (g[3] - g[1]); gy <- g[2] + tt * (g[4] - g[2]); Reduce(`|`, Map(function(a, b) a > L$x0 & a < L$x1 & b > L$y0 & b < L$y1, gx, gy)) }
  # ¿Se cruza cada guía (x, y)-(gx, gy) con la de otro tema? Las dos se alargan un cuarto: casi tocarse también confunde.
  cruzan <- function(x, y, gx, gy, x2, y2, gx2, gy2) {
    ax <- 1.25 * (gx - x); ay <- 1.25 * (gy - y); bx <- 1.25 * (gx2 - x2); by <- 1.25 * (gy2 - y2); d <- ax * by - ay * bx
    t <- ((x2 - x) * by - (y2 - y) * bx) / d; u <- ((x2 - x) * ay - (y2 - y) * ax) / d
    abs(d) > 1e-9 & t >= 0 & t <= 1 & u >= 0 & u <= 1
  }
  # Cada lugar como lista de vectores: indexar un data.frame en cada vuelta tomaba casi todo el tiempo.
  P <- lapply(L, as.list)
  costo <- function(i, el) {   # costo de cada lugar de `i` con los demás ya puestos
    C <- P[[i]]; tot <- C$fijo; ch <- C$duro
    for (j in seq_len(n)[-i]) if (!is.na(k <- el[j])) {
      o <- P[[j]]; t <- toca(C, o$x0[k], o$y0[k], o$x1[k], o$y1[k]); tot <- tot + 100 * t; ch <- ch + t
      if (o$guia[k]) tot <- tot + 50 * corta(c(X[j], Y[j], o$gx[k], o$gy[k]), C) + 40 * (C$guia & cruzan(X[i], Y[i], C$gx, C$gy, X[j], Y[j], o$gx[k], o$gy[k]))   # dos líneas guía que se cruzan
    }
    list(tot = tot, ch = ch)
  }
  # Se ubican uno por uno y después se repasa cada rótulo con los demás en su sitio hasta que ninguno mejora. El primero
  # condiciona a los demás: se prueban cuatro órdenes (los más rodeados primero, y por posición) y queda el de menor costo.
  cerca <- vapply(seq_len(n), function(i) sum(sqrt((X - X[i])^2 + (Y - Y[i])^2) < 0.7), 0)
  pruebas <- lapply(list(order(-cerca, Y), order(X), order(-X), order(Y)), function(orden) {
    el <- rep(NA_integer_, n)
    for (i in orden) el[i] <- which.min(costo(i, el)$tot)
    for (v in seq_len(8L)) { antes <- el; for (i in orden) el[i] <- which.min(costo(i, el)$tot); if (identical(antes, el)) break }
    list(el = el, total = sum(vapply(seq_len(n), function(i) costo(i, el)$tot[el[i]], 0)))
  })
  el <- pruebas[[which.min(vapply(pruebas, `[[`, 0, "total"))]]$el
  lapply(seq_len(n), function(i) {
    q <- L[[i]][el[i], ]; w <- med[[i]]$w; h <- med[[i]]$h
    l <- switch(q$align, left = q$x0 - 0.1, right = q$x1 + 0.1 - w, (q$x0 + q$x1) / 2 - w / 2)
    list(l = l, t = q$y0 - 0.04, w = w, h = h, align = q$align, choques = costo(i, el)$ch[el[i]], guia = if (q$guia) guia_de(i, q))
  })
}
