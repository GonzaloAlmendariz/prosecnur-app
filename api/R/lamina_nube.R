# =============================================================================
# lamina_nube.R — nube de palabras en piezas nativas (láminas 101 y 102 del recetario)
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. La nube salía como el ggplot de
# ggwordcloud convertido por rvg: sus palabras se acomodan con la medida del dispositivo de R y en PowerPoint o
# LibreOffice, con otra medida, se montaban unas sobre otras (K en docs/qa/catalogo-desbordes-graficos-2026-12-19.md).
#
# Aquí cada palabra es un cuadro de texto de una línea. Se ubican de la más mencionada a la menos, en espiral desde el
# centro de la zona, en el primer lugar donde su tinta (medida con `.lam_ancho_tinta`, como la mide el verificador de
# geometría) no toca a ninguna otra ni sale de la zona. El cuerpo va de 11 a 46 pt según las menciones, por área, como
# la escala de ggwordcloud; si alguna palabra no entra, todas se achican un 5 % y se vuelve a empezar, hasta un piso.
# El color es el que decidió el graficador (degradado por cuartil de menciones o el que declare el analista). El
# ranking de la derecha ya era nativo (`.lam_ranking_palabras`, lamina_marco.R).

#' Especificación de la nube para su lámina nativa
#' @param palabras,n Palabras y menciones, de la más dicha a la menos.
#' @param colores Color de cada palabra.
#' @param ranking Ranking de la derecha (`.lam_ranking_palabras`), o `NULL`.
#' @keywords internal
.espec_nube <- function(palabras, n, colores, nota = NULL, lectura = NULL, ranking = NULL) {
  n <- as.numeric(n); rng <- range(n, na.rm = TRUE)
  pt <- if (!all(is.finite(rng)) || diff(rng) <= 0) rep(24, length(n)) else 11 + sqrt((n - rng[1]) / diff(rng)) * (46 - 11)
  list(version = "nube/1", tipo = "nube", palabras = as.character(palabras), n = n, colores = as.character(colores), pt = pt,
       nota = nota, lectura = lectura, ranking = ranking)
}

#' Acomoda las palabras en la caja sin que su tinta se toque
#'
#' @param caja `c(l, t, r, b)` en pulgadas.
#' @return data.frame `palabra`, `pt`, `color`, `xc`, `yc`, `w` de las palabras ubicadas (la más mencionada primero).
#' @keywords internal
.lam_nube_acomodar <- function(espec, caja, piso = 0.55) {
  orden <- order(-espec$n, seq_along(espec$n))
  pal <- espec$palabras[orden]; pt0 <- espec$pt[orden]; col <- espec$colores[orden]
  cx <- (caja[1] + caja[3]) / 2; cy <- (caja[2] + caja[4]) / 2
  ex <- (caja[3] - caja[1]) / max(0.5, caja[4] - caja[2])   # la espiral se estira con la forma de la zona
  t <- seq(0, 200, by = 0.02); r <- 0.018 * t
  gx <- cx + r * cos(t) * ex; gy <- cy + r * sin(t)
  aire <- 0.035   # entre tintas; el verificador de geometría tolera 0.04 in
  intento <- function(f) {
    pt <- pmax(8, pt0 * f); w <- .lam_ancho_tinta(pal, pt, TRUE); h <- pt * .LAM_GEOM_INTERLINEA / 72   # la tinta, como la mide el verificador
    L <- T <- R <- B <- numeric(0); out <- vector("list", length(pal)); fuera <- 0L
    for (i in seq_along(pal)) {
      l <- gx - w[i] / 2; tt <- gy - h[i] / 2; rr <- gx + w[i] / 2; bb <- gy + h[i] / 2
      ok <- l >= caja[1] & rr <= caja[3] & tt >= caja[2] & bb <= caja[4]
      if (length(L)) for (q in seq_along(L)) ok <- ok & !(l < R[q] + aire & L[q] < rr + aire & tt < B[q] + aire & T[q] < bb + aire)
      j <- which(ok)[1]
      if (is.na(j)) { fuera <- fuera + 1L; next }
      L <- c(L, l[j]); T <- c(T, tt[j]); R <- c(R, rr[j]); B <- c(B, bb[j])
      out[[i]] <- data.frame(palabra = pal[i], pt = pt[i], color = col[i], xc = gx[j], yc = gy[j], w = w[i], stringsAsFactors = FALSE)
    }
    list(fuera = fuera, ubicadas = do.call(rbind, out))
  }
  f <- 1; res <- intento(f)
  while (res$fuera > 0L && f * 0.95 >= piso) { f <- f * 0.95; res <- intento(f) }
  if (res$fuera > 0L) .pulso_aviso(if (res$fuera == 1L) "En la nube de palabras no hay lugar para la palabra menos mencionada: queda fuera." else
    sprintf("En la nube de palabras no hay lugar para las %d palabras menos mencionadas: quedan fuera.", res$fuera))
  res$ubicadas
}

#' Lámina de la nube de palabras, con el ranking a la derecha si lo trae (láminas 101 y 102 del recetario)
#' @keywords internal
.lam_laminas_nube <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                              layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  rk <- espec$ranking; con_ranking <- !is.null(rk) && length(rk$palabras) > 0L
  # Con ranking, la nube se queda con 7.4 in (lámina 101 del diseño) y el ranking va a la derecha, como en el marco.
  x1 <- if (con_ranking) ml + 7.4 else W - mr
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  ub <- .lam_nube_acomodar(espec, c(ml + 0.1, yt + 0.1, x1 - 0.1, yf - 0.05))
  for (q in seq_len(NROW(ub))) {
    lh <- ub$pt[q] * 1.2 / 72
    .lam_txt(lz, ub$palabra[q], ub$xc[q] - ub$w[q] / 2 - 0.15, ub$yc[q] - lh / 2 - 0.05, ub$w[q] + 0.3, lh + 0.1, ub$pt[q], ub$color[q],
             bold = TRUE, align = "center", nombre = "nube:palabra", una_linea = TRUE)
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:nube")
  if (con_ranking) doc <- .lam_ranking_palabras(doc, rk, x0 = ml + 7.71, ancho = W - mr - (ml + 7.71), y0 = yt - 0.1)
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}
