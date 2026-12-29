# =============================================================================
# lamina_diferencias.R — diferencias entre dos y seis públicos: puntos, extremos y barras
# =============================================================================
#
# Gonzalo, 2026-12-29: con tres o más públicos, todos van en UNA línea por tema (antes, una sub-fila por público). Aquí se
# dibuja la fila de la especificación `contraste/1` en sus tres formas, igual en la lámina entera (lamina_contraste.R) y en
# una ranura (lamina_resumen_ranura.R):
#   puntos    un punto por público sobre la línea que va del más bajo al más alto; las cifras de los extremos, afuera
#   extremos  con cinco o seis públicos: el más alto y el más bajo con su nombre y su color, los demás en gris
#   barras    dos públicos: una barra desde el cero hacia el público con la cifra mayor
# Marcar las diferencias grandes, la franja del umbral, las filas alternas y atenuar públicos con pocos casos van apagados de
# fábrica (graficos_comparacion_opciones.R). El motor no escribe títulos de sección: los escribe el analista.

.DIF_ALTO_FILA <- c(par = 0.17, puntos = 0.42, extremos = 0.42, barras = 0.2)

#' @keywords internal
.dif_op <- function(espec, nm) .cgr_valor(espec$opciones %||% list(), nm)

#' Forma con que se dibuja: la elegida, y con cinco o seis públicos los extremos
#' @keywords internal
.dif_dibujo <- function(espec) {
  if (!is.null(attr(espec, "forma_diferencia"))) return(attr(espec, "forma_diferencia"))
  k <- length(espec$grupos); d <- .dif_op(espec, "forma_diferencia")
  if (identical(d, "barras") && k == 2L) return("barras")
  if (k > 4L || (identical(d, "extremos") && k > 2L)) "extremos" else "puntos"
}

#' Alto mínimo (in) del contenido de una fila
#' @keywords internal
.dif_alto_fila <- function(espec, compacta = FALSE) {
  d <- .dif_dibujo(espec)
  a <- .DIF_ALTO_FILA[[if (identical(d, "puntos") && length(espec$grupos) == 2L) "par" else d]]
  if (compacta && a > 0.3) a - 0.04 else a
}

#' Celdas de públicos con pocos casos que el analista pidió atenuar
#' @keywords internal
.dif_pocos <- function(espec) {
  N <- espec$casos
  if (!is.matrix(N) || identical(.dif_op(espec, "pocos_casos"), "igual")) return(matrix(FALSE, length(espec$rotulos), length(espec$grupos)))
  is.finite(N) & N < .dif_op(espec, "casos_minimos")
}

#' ¿La diferencia de la fila llega al mínimo? Sin la opción encendida, todas se tratan igual
#' @keywords internal
.dif_grande <- function(espec, i) {
  if (!isTRUE(.dif_op(espec, "marcar_diferencias"))) return(TRUE)
  m <- espec$opciones$.marcas   # con prueba estadística en la regla del estudio, su resultado (graficos_diferencias_regla.R)
  if (is.null(m)) isTRUE(abs(espec$diferencia[i]) >= .dif_op(espec, "umbral_diferencia")) else isTRUE(unname(m[espec$rotulos[i]]))
}

#' Desplazamiento vertical de los puntos que se pisan, para que se vean todos
#' @keywords internal
.dif_separar <- function(x, d) {
  o <- order(x, seq_along(x)); g <- cumsum(c(TRUE, diff(x[o]) >= d * 0.75)); dy <- numeric(length(x))
  for (z in unique(g)) { i <- o[g == z]; m <- length(i); if (m > 1L) dy[i] <- (seq_len(m) - (m + 1) / 2) * d * if (m > 3L) 0.6 else 0.8 }
  dy
}

#' Posiciones ordenadas con una separación mínima, corridas lo menos posible y centradas en su grupo
#' @keywords internal
.dif_repartir <- function(x, w) {
  y <- x
  for (z in 1:20) { cerca <- which(diff(y) < w - 1e-6); if (!length(cerca)) break
    for (i in cerca) { m <- mean(y[i + 0:1]); y[i + 0:1] <- m + c(-w, w) / 2 } }
  y
}

#' Una fila de puntos o de extremos, centrada en `yc`
#' @param px Escala: del porcentaje a la posición en la lámina. @param lim Límites horizontales (in) para los textos.
#' @keywords internal
.dif_fila <- function(lz, espec, i, px, yc, lim, d = 0.19, pt = 12, pt_medio = 10.5) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  poco <- .dif_pocos(espec)[i, ]; grande <- .dif_grande(espec, i)
  if (identical(.dif_op(espec, "pocos_casos"), "ocultar") && any(poco)) {
    forma <- .dif_dibujo(espec); ver <- which(!poco); if (!length(ver)) return(invisible(lz))
    for (nm in c("grupos", "colores", "formas")) espec[[nm]] <- espec[[nm]][ver]
    for (nm in c("valores", "cifras", "casos")) espec[[nm]] <- espec[[nm]][, ver, drop = FALSE]
    poco <- poco[ver]; attr(espec, "forma_diferencia") <- forma
  }
  v <- espec$valores[i, ]; k <- length(v); x <- px(v)
  o <- order(v); lo <- o[1]; hi <- o[k]; ext <- identical(.dif_dibujo(espec), "extremos")
  if (ext && sum(!poco) >= 2L) { o2 <- o[!poco[o]]; lo <- o2[1]; hi <- o2[length(o2)] }
  col <- ifelse(poco, .std_color("no_sustantivo"), espec$colores)
  if (ext) {
    # Un empate en el extremo se nombra completo: ninguno de los dos queda como "los demás".
    e_lo <- which(espec$cifras[i, ] == espec$cifras[i, lo] & !poco); e_hi <- which(espec$cifras[i, ] == espec$cifras[i, hi] & !poco)
    if (!length(e_lo)) e_lo <- lo; if (!length(e_hi)) e_hi <- hi
    col[-c(e_lo, e_hi)] <- .std_color("no_sustantivo")
  }
  seg <- .lam_aclarar(.std_color("no_sustantivo"), if (grande) 0.4 else 0.7); g <- if (k == 2L) 0.05 else 0.08
  .lam_caja(lz, px(v[lo]), yc - g / 2, max(0.01, px(v[hi]) - px(v[lo])), g, seg, nombre = "puntos:segmento", borde = NA)
  dy <- if (ext) numeric(k) else .dif_separar(x, d)
  orden_dib <- if (ext) c(setdiff(o, c(e_lo, e_hi)), e_hi, e_lo) else rev(o)
  for (j in orden_dib) {
    chico <- ext && !j %in% c(e_lo, e_hi)
    .lam_marca(lz, espec$formas[j], x[j], yc + dy[j], if (chico) d * 0.72 else d, col[j], nombre = "puntos:marca")
  }
  cifra <- function(j, lado, y = yc) {
    c_ <- if (poco[j]) tenue else if (grande) azul else suave
    if (lado == "izq") .lam_txt(lz, espec$cifras[i, j], x[j] - d / 2 - 0.7, .lam_y_centrada(y, pt), 0.76, 0.28, pt, c_, bold = grande, align = "right", nombre = "puntos:cifra")
    else .lam_txt(lz, espec$cifras[i, j], x[j] + d / 2 - 0.06, .lam_y_centrada(y, pt), 0.76, 0.28, pt, c_, bold = grande, nombre = "puntos:cifra")
  }
  if (lo != hi) cifra(lo, "izq"); cifra(hi, "der")
  if (ext) {
    s <- 10; na <- .base_lista(espec$grupos[e_lo]); nb <- .base_lista(espec$grupos[e_hi])
    wa <- .lam_ancho_tinta(na, s, FALSE); wb <- .lam_ancho_tinta(nb, s, FALSE)
    xa <- max(lim[1], x[lo] + d / 2 - wa); xb <- min(lim[2] - wb, x[hi] - d / 2)
    if (identical(na, nb)) nb <- ""   # todos con la misma cifra
    if (nzchar(nb) && xa + wa + 0.1 > xb) xb <- min(lim[2] - wb, xa + wa + 0.15)
    yt <- yc + d / 2 - 0.02
    .lam_txt(lz, na, xa - 0.1, yt, wa + 0.25, 0.26, s, suave, nombre = "puntos:nombre")
    if (nzchar(nb)) .lam_txt(lz, nb, xb - 0.1, yt, wb + 0.25, 0.26, s, suave, nombre = "puntos:nombre")
    return(invisible(lz))
  }
  # Las cifras del medio van sobre su punto, de izquierda a derecha en el orden de los puntos. La cifra igual a la de un
  # extremo ya se lee ahí: sus puntos van uno sobre otro.
  medio <- setdiff(o, c(lo, hi)); medio <- medio[!espec$cifras[i, medio] %in% espec$cifras[i, c(lo, hi)]]
  if (length(medio)) {
    xt <- .dif_repartir(x[medio], max(vapply(espec$cifras[i, medio], .lam_ancho_tinta, 0, pt_medio, FALSE)) + 0.08)
    for (z in seq_along(medio)) { j <- medio[z]
      .lam_txt(lz, espec$cifras[i, j], xt[z] - 0.3, yc + min(0, dy[medio]) - d / 2 - 0.05 - pt_medio * 1.25 / 72, 0.6, 0.24, pt_medio, if (poco[j]) tenue else suave, align = "center", nombre = "puntos:cifra") }
  }
  invisible(lz)
}

#' La diferencia de una fila: su cifra o, si se marcan las grandes, un recuadro
#' @keywords internal
.dif_celda <- function(lz, espec, i, xc, w, yc, pt = 12) {
  azul <- .std_color("azul"); marca <- isTRUE(.dif_op(espec, "marcar_diferencias")); grande <- .dif_grande(espec, i)
  if (marca && grande) .lam_caja(lz, xc - 0.34, yc - 0.15, 0.68, 0.3, azul, nombre = "puntos:recuadro", borde = NA)
  gris <- (isTRUE(espec$filas_chicas[i]) && !identical(.dif_op(espec, "pocos_casos"), "igual")) || !grande
  .lam_txt(lz, espec$textos_diferencia[i], xc - w / 2, .lam_y_centrada(yc, pt), w, 0.3, pt, if (marca && grande) "#FFFFFF" else if (gris) .std_color("texto_suave") else azul,
           bold = TRUE, align = "center", nombre = "puntos:diferencia")
}

# --- Barras de diferencia ---------------------------------------------------------------------------------------------

#' Límite del eje de las barras: el del analista (nunca menos que la diferencia mayor) o el siguiente múltiplo de 5
#' @keywords internal
.dif_barras_limite <- function(espec) {
  m <- max(abs(espec$diferencia), 0, na.rm = TRUE); auto <- max(10, ceiling(m / 5) * 5); l <- (espec$opciones %||% list())$limite_diferencia
  if (is.null(l)) return(auto)
  if (l < m) { .pulso_aviso(.aviso_en_lamina(sprintf("El límite del eje es %s puntos y hay una diferencia de %s: el eje llega a %s.", format(l), format(m), format(auto)))); return(auto) }
  l
}

#' Textos de los dos lados: los del analista o "Mayor en" con el nombre del público
#' @return `c(izquierda, derecha)`; a la derecha, el primer público.
#' @keywords internal
.dif_barras_lados <- function(espec) {
  op <- espec$opciones %||% list()
  if (!isTRUE(.cgr_valor(op, "lados_diferencia"))) return(c("", ""))
  auto <- paste("Mayor en", vapply(espec$grupos[2:1], .base_rotulo, "", USE.NAMES = FALSE))
  c(op$texto_lado_izquierdo %||% auto[1], op$texto_lado_derecho %||% auto[2])
}

#' Medidas de las barras entre `x0` y `x1`
#' @keywords internal
.dif_barras_geom <- function(espec, x0, x1, compacta = FALSE) {
  cifras <- isTRUE(.dif_op(espec, "cifras_publicos")); wc <- if (!cifras) 0 else if (compacta) 0.85 else 1.3
  b0 <- x0 + 2 * wc + (if (cifras) 0.25 else 0); aire <- if (compacta) 0.42 else 0.55
  L <- .dif_barras_limite(espec); xc <- (b0 + x1) / 2; u <- ((x1 - b0) / 2 - aire) / L
  pt <- if (compacta) 10 else 11; lados <- .dif_barras_lados(espec)
  casos <- if (isTRUE(.dif_op(espec, "casos_publico")) && !isFALSE(espec$leyenda_con_n)) vapply(1:2, function(j) { b <- .base_n(espec$casos[, j]); if (is.na(b)) "" else paste0("N = ", b) }, "") else c("", "")
  nl <- max(if (cifras) .lam_lineas_tinta(espec$grupos, wc + 0.1, pt, TRUE), .lam_lineas_tinta(lados, (x1 - b0) / 2, pt, TRUE))
  cab <- nl * pt * 1.2 / 72 + (if (cifras && any(nzchar(casos))) 0.19 else 0) + 0.24
  list(cifras = cifras, wc = wc, b0 = b0, xc = xc, u = u, L = L, pt = pt, lados = lados, casos = casos, cab = cab, x0 = x0, x1 = x1, cabe = u * L >= 0.6)
}

#' Dibuja las barras de diferencia con sus encabezados; `y0` es el borde superior de la primera fila
#' @param reparto `list(filas, titulos, fin)` de `.cgr_repartir_filas`. @param xm Margen izquierdo, para las filas alternas.
#' @keywords internal
.dif_barras <- function(lz, espec, b, reparto, alturas, xm, y0, pt = 12) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue"); op <- espec$opciones %||% list()
  n <- length(alturas); fin <- reparto$fin; umbral <- .dif_op(espec, "umbral_diferencia"); poco <- .dif_pocos(espec)
  if (isTRUE(.dif_op(espec, "filas_alternas"))) for (i in seq(1, n, by = 2)) .lam_caja(lz, xm, reparto$filas[i], b$x1 - xm, alturas[i], .lam_aclarar(.std_color("banda_clara"), 0.35), nombre = "diferencia:fila", borde = NA)
  if (isTRUE(.dif_op(espec, "banda_diferencia"))) {
    w <- min(umbral, b$L) * b$u
    .lam_caja(lz, b$xc - w, y0, 2 * w, fin - y0, .std_color("banda_clara"), nombre = "diferencia:franja", borde = NA)
    .lam_txt(lz, sprintf("Franja: menos de %s puntos", format(umbral, trim = TRUE)), b$xc - 2, fin + 0.02, 4, 0.28, 10.5, suave, align = "center", nombre = "diferencia:franja_texto")
  }
  cols <- espec$colores; unico <- identical(.dif_op(espec, "color_diferencia"), "unico"); col_u <- op$color_barra_diferencia %||% azul
  frac <- c(fina = 0.32, media = 0.52, gruesa = 0.74)[[.dif_op(espec, "grosor_diferencia")]]
  h <- min(c(fina = 0.2, media = 0.32, gruesa = 0.46)[[.dif_op(espec, "grosor_diferencia")]], min(alturas) * frac)
  if (b$cifras) for (j in 1:2) {
    x <- b$x0 + (j - 1) * b$wc
    .lam_encabezado_casos(lz, espec$grupos[j], b$casos[j], x - 0.05, y0 - b$cab, b$wc + 0.1, b$cab - 0.1, b$pt, azul)
    .lam_caja(lz, x + 0.06, y0 - 0.1, b$wc - 0.12, 0.05, if (unico) .std_color("no_sustantivo") else cols[j], nombre = "diferencia:publico", borde = NA)
  }
  for (s in 1:2) if (nzchar(b$lados[s])) {
    l <- if (s == 1L) b$b0 else b$xc; w <- b$xc - b$b0
    .lam_txt(lz, b$lados[s], l, y0 - b$cab, w, b$cab - 0.1, b$pt, suave, bold = TRUE, align = if (s == 1L) "right" else "left", nombre = "diferencia:lado")
    z <- length(lz$formas); lz$formas[[z]] <- sub('anchor="t"', 'anchor="b"', lz$formas[[z]], fixed = TRUE)
  }
  for (i in seq_len(n)) {
    yc <- reparto$filas[i] + alturas[i] / 2; dif <- espec$diferencia[i]; grande <- .dif_grande(espec, i)
    if (b$cifras) for (j in 1:2) if (!(poco[i, j] && identical(op$pocos_casos, "ocultar"))) .lam_txt(lz, espec$cifras[i, j], b$x0 + (j - 1) * b$wc - 0.05, .lam_y_centrada(yc, pt), b$wc + 0.1, 0.28, pt, if (poco[i, j]) tenue else azul,
                                          bold = espec$cifras[i, j] != espec$cifras[i, 3L - j] && espec$valores[i, j] > espec$valores[i, 3L - j], align = "center", nombre = "puntos:cifra")
    if (!is.finite(dif)) next
    w <- min(abs(dif), b$L) * b$u; l <- if (dif >= 0) b$xc else b$xc - w
    col <- if (!grande) .lam_aclarar(.std_color("no_sustantivo"), 0.35) else if (unico) col_u else cols[if (dif >= 0) 1L else 2L]
    if (w > 0) .lam_caja(lz, l, yc - h / 2, w, h, col, nombre = "diferencia:barra", borde = NA)
    if (isTRUE(espec$mostrar_diferencia %||% TRUE)) {
      t <- if (isTRUE(.dif_op(espec, "signo_diferencia"))) espec$textos_diferencia[i] else sub("^[+-]", "", espec$textos_diferencia[i])
      if (dif >= 0) .lam_txt(lz, t, b$xc + w - 0.04, .lam_y_centrada(yc, pt), 0.7, 0.28, pt, if (grande) azul else suave, bold = grande, nombre = "puntos:diferencia")
      else .lam_txt(lz, t, b$xc - w - 0.66, .lam_y_centrada(yc, pt), 0.7, 0.28, pt, if (grande) azul else suave, bold = grande, align = "right", nombre = "puntos:diferencia")
    }
  }
  .lam_linea(lz, b$xc, y0, b$xc, fin, azul, pt = 1, nombre = "diferencia:cero")
  invisible(lz)
}

#' Lo que el pie del contraste dice de las opciones: la nota del analista reemplaza la frase de la cifra; la base se queda
#' @keywords internal
.dif_nota <- function(espec, automatica) {
  op <- espec$opciones %||% list()
  hay <- any(.dif_pocos(espec))
  # Con "Más alto y más bajo" los demás públicos ya van en gris: se dice qué cambia, no el color.
  pocos <- if (hay && identical(.dif_dibujo(espec), "extremos")) sprintf("Un %s con menos de %s casos no entra en la diferencia.", .cgr_quien(op), format(.dif_op(espec, "casos_minimos"), trim = TRUE)) else .cgr_nota_pocos(op, hay, isTRUE(espec$mostrar_diferencia %||% TRUE))
  marca <- if (isTRUE(.dif_op(espec, "marcar_diferencias")) && isTRUE(espec$mostrar_diferencia %||% TRUE)) {
    gris <- identical(.dif_dibujo(espec), "barras"); minimo <- format(.dif_op(espec, "umbral_diferencia"), trim = TRUE)   # las barras no llevan recuadro: las demás van en gris
    if (is.null(op$.marcas)) sprintf(if (gris) "En gris: diferencias de menos de %s puntos." else "En recuadro: diferencias de %s puntos o más.", minimo)
    else sprintf(if (gris) "En gris: diferencias no significativas al %s %% de confianza." else "En recuadro: diferencias significativas al %s %% de confianza.", format(100 * (1 - attr(op$.marcas, "alfa"))))
  }
  .lam_unir_base(.cgr_nota(op, .lam_unir_base(automatica, marca)), pocos)
}

#' ¿Caben, uno al lado del otro, los nombres del más alto y el más bajo de cada fila en `w` pulgadas?
#' @keywords internal
.dif_nombres_caben <- function(espec, w) {
  if (!identical(.dif_dibujo(espec), "extremos")) return(TRUE)
  t <- sort(.lam_ancho_tinta(espec$grupos, 10, FALSE), decreasing = TRUE)
  sum(t[1:2]) + 0.15 <= w
}

#' Con cinco o seis públicos, la leyenda explica los puntos grises; con menos, un punto por público
#' @return `list(textos, colores, formas, nombres)`; vacía con barras.
#' @keywords internal
.dif_leyenda <- function(espec, ley = espec$leyenda %||% espec$grupos) {
  switch(.dif_dibujo(espec), barras = list(textos = character(0), colores = character(0), formas = character(0), nombres = character(0)),
         extremos = { resto <- paste("Los demás", .cgr_quien(espec$opciones, TRUE)); list(textos = resto, colores = .std_color("no_sustantivo"), formas = "ellipse", nombres = resto) },
         list(textos = ley, colores = espec$colores, formas = espec$formas, nombres = espec$grupos))
}

#' Niveles del grupo con los nombres que escribió el analista
#' @keywords internal
.dif_renombrar <- function(g, op, claves = NULL) {
  if (!length((op %||% list())$nombres_publicos)) return(g)
  niv <- if (is.factor(g)) levels(g) else unique(as.character(g))
  nuevo <- .cgr_nombres(op, niv, if (length(claves) == length(niv)) claves)
  if (anyDuplicated(nuevo)) {
    .pulso_aviso(.aviso_en_lamina(sprintf("Dos %s quedaron con el mismo nombre: el gráfico conserva los del estudio.", .cgr_quien(op, TRUE))))
    return(g)
  }
  factor(nuevo[match(as.character(g), niv)], levels = nuevo)
}

#' Diferencia sin los públicos con pocos casos: con tres o más, entre los que quedan; con dos y "Sin cifra", no hay diferencia
#' @keywords internal
.dif_sin_pocos <- function(espec, op, orden) {
  espec$opciones <- op; poco <- .dif_pocos(espec); k <- length(espec$grupos); dec <- espec$decimales
  if (!any(poco)) return(espec)
  R <- matrix(.pulso_round_half_up(espec$valores, dec), nrow(espec$valores)); R[poco] <- NA
  d <- if (k == 2L) (if (identical(op$pocos_casos, "ocultar")) R[, 1] - R[, 2] else espec$diferencia) else
    apply(R, 1, function(v) if (sum(is.finite(v)) >= 2L) max(v, na.rm = TRUE) - min(v, na.rm = TRUE) else NA_real_)
  cambia <- !(d %in% espec$diferencia & d == espec$diferencia); espec$diferencia <- d
  t <- ifelse(is.finite(d), paste0(if (k == 2L) ifelse(d > 0, "+", "") else "", .pulso_fmt_half_up(ifelse(is.finite(d), d, 0), dec)), "")
  espec$textos_diferencia[which(cambia)] <- t[which(cambia)]
  if (any(cambia) && grepl("^brecha", orden) && !length(espec$separadores)) {
    espec <- .contraste_espec_filas(espec, order(-(if (identical(orden, "brecha_absoluta")) abs(d) else d), seq_along(d)))
    espec$prioridad <- NULL
  }
  espec
}

#' Opciones, colores y marcas de la comparación en su especificación
#' @param original Columna del grupo antes de renombrar. @param formas `TRUE`: una forma distinta por público (ADR 0134).
#' @keywords internal
.dif_en_espec <- function(espec, op, original, claves, colores, mostrar, unidad, formas, orden = "declarado") {
  op <- op %||% list(); niv <- if (is.factor(original)) levels(original) else unique(as.character(original))
  cl <- if (length(claves) == length(niv)) claves
  i <- match(espec$grupos, .cgr_nombres(op, niv, cl)); i[is.na(i)] <- match(espec$grupos[is.na(i)], niv)
  if (!anyNA(i)) {
    # El color automático se busca con el nombre del estudio: cambiar un nombre no cambia el color.
    espec$colores <- .cgr_colores(op, .contraste_colores(niv, colores)[i], niv[i], if (!is.null(cl)) cl[i])
    espec$colores_cifra <- .dumbbell_colores_cifra(espec$colores)
  }
  if (!isTRUE(formas)) espec$formas <- rep("ellipse", length(espec$grupos))
  if (!identical(.cgr_valor(op, "pocos_casos"), "igual")) espec <- .dif_sin_pocos(espec, op, orden)
  espec$opciones <- op; espec$mostrar_diferencia <- isTRUE(mostrar)
  espec$encabezado_diferencia <- .cgr_encabezado_diferencia(op, espec$encabezado_diferencia)
  if (nzchar(.dumbbell_unidad_brecha(unidad))) espec$textos_diferencia <- paste0(espec$textos_diferencia, .dumbbell_unidad_brecha(unidad))
  if (identical(op$forma_diferencia, "barras") && length(espec$grupos) != 2L) {
    .pulso_aviso(.aviso_en_lamina(sprintf("Las barras de diferencia comparan dos %s. Con más, van los puntos.", .cgr_quien(op, TRUE))))
  }
  espec
}
