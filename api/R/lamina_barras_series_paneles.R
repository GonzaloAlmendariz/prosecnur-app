# =============================================================================
# lamina_barras_series_paneles.R — barras de varias series, un panel por serie
# =============================================================================
#
# Con muchos criterios o muchos públicos las barras agrupadas quedaban tan delgadas que cada cifra se montaba sobre la de
# al lado (nueve temas por tres grupos, doce criterios por dos públicos), y pasadas 24 barras la lámina salía como el
# gráfico de respaldo, con los criterios recortados. Aquí cada serie tiene su columna: la encabeza la franja de su color
# con el nombre encima, igual que la tabla del radar, y los criterios van una sola vez, enteros, en las mismas filas.
#
# Decide `.lam_barras_series_forma`: agrupadas mientras la barra no baje de `barra_min`, que es el alto con el que su cifra
# de 12 pt no toca a la vecina. Los valores están en `ppt.composicion.barras_paneles`.

#' Cuerpo (pt) de la cifra de una barra agrupada: el que deja aire con la cifra de la barra vecina
#' @param paso Distancia (in) entre el inicio de dos barras vecinas.
#' @keywords internal
.lam_bs_cuerpo_cifra <- function(paso) {
  P <- .std_comp("barras_paneles")
  fuera <- floor(min(.LAM_BS$pt_cifra_max, (paso - P$aire_cifras) * 72 / P$alto_numero) * 2) / 2
  if (!.lam_cifra_va_dentro()) return(fuera)
  # Dentro de la barra, el mayor cuerpo que entra en su grosor; bajo el piso, la cifra va al lado.
  for (pt in seq(.LAM_BS$pt_cifra_max, .LAM_BS$pt_dentro_min, by = -0.5)) if (.lam_cifra_entra(9, "0", pt, FALSE, paso - .LAM_BS$gap_barra)) return(pt)
  fuera
}

#' ¿Barras agrupadas o un panel por serie?
#' @param caja `c(x, y, w, h)` de las barras agrupadas. @param caja_paneles La de los paneles (sin leyenda ni tabla).
#' @return `"grupos"`, `"paneles"` o `NULL` si no cabe ninguna de las dos.
#' @keywords internal
.lam_barras_series_forma <- function(espec, caja, caja_paneles) {
  g <- .lam_barras_series_geom(espec, caja)
  if (isTRUE(g$cabe) && g$b >= .std_comp("barras_paneles", "barra_min") - 1e-9) return("grupos")
  if (isTRUE(.lam_bs_paneles_geom(espec, caja_paneles)$cabe)) return("paneles")
  if (isTRUE(g$cabe)) "grupos"
}

#' Geometría de los paneles: columna de criterios, filas, encabezados y barra
#' @param caja `c(x, y, w, h)` en pulgadas.
#' @return Lista con `cabe` y, si cabe, lo que dibuja `.lam_bs_paneles_dibujar`.
#' @keywords internal
.lam_bs_paneles_geom <- function(espec, caja) {
  P <- .std_comp("barras_paneles"); K <- length(espec$categorias); S <- length(espec$series)
  if (K < 1L || S < 2L) return(list(cabe = FALSE))
  cifras <- vapply(seq_len(K * S), function(z) .lam_bs_cifra(espec, (z - 1L) %% K + 1L, (z - 1L) %/% K + 1L), "")
  w_cifra <- max(c(0, .lam_ancho_tinta(cifras[nzchar(cifras)], P$cifra_pt, TRUE))) + P$sep_cifra + 0.05
  pista <- .lam_bs_pista(espec); w_aire <- if (.lam_cifra_va_dentro() && pista) 0 else w_cifra   # dentro, la barra usa todo su panel
  panel <- function(wlab) (caja[3] - wlab - P$sep_rotulo - (S - 1) * P$entre) / S
  tope <- caja[3] - P$sep_rotulo - (S - 1) * P$entre - S * (w_cifra + P$barra_larga_min)   # lo que las barras dejan a los criterios
  if (tope < P$rotulo_min) return(list(cabe = FALSE))
  mejor <- NULL
  # A todo el ancho, el primer panel empieza donde los demás gráficos del informe (lamina_inicio.R) mientras las barras tengan
  # lugar; si no, la letra más grande que cabe y, con ella, la columna más angosta.
  comunes <- if (.lam_inicio_rige(caja[1], caja[3])) .lam_inicio_pasos() - P$sep_rotulo - caja[1]; comunes <- comunes[comunes <= tope]
  opciones <- rbind(expand.grid(pt = unlist(P$rotulo_pt), w = comunes), expand.grid(w = pmin(tope, unlist(P$columna) * caja[3]), pt = unlist(P$rotulo_pt))[, c("pt", "w")])
  for (z in seq_len(nrow(opciones))) if (is.null(mejor)) {
    pt <- opciones$pt[z]; w <- opciones$w[z]
    txt <- vapply(espec$categorias, function(t) .lam_partir_tinta(t, w, pt, FALSE), "", USE.NAMES = FALSE)
    lin <- strsplit(txt, "\n", fixed = TRUE); n <- lengths(lin)
    if (max(.lam_ancho_tinta(unlist(lin), pt, FALSE)) > w - 0.2 + 0.01) next   # una palabra más ancha que su columna se partiría por letras
    wlab <- if (w %in% comunes) w else min(w, max(P$rotulo_min, max(.lam_ancho_tinta(unlist(lin), pt, FALSE)) + 0.25))
    wp <- panel(wlab)
    enc <- vapply(espec$series, function(t) .lam_partir_tinta(t, wp + 0.2, P$nombre_pt, TRUE), "", USE.NAMES = FALSE)
    lin_enc <- strsplit(enc, "\n", fixed = TRUE); n_enc <- max(lengths(lin_enc))
    if (max(.lam_ancho_tinta(unlist(lin_enc), P$nombre_pt, TRUE)) > wp + 0.02) next   # el nombre de la serie no pasa de su panel
    y_filas <- caja[2] + n_enc * P$nombre_pt * 1.2 / 72 + P$sobre_franja + P$franja + P$bajo_franja
    fila <- min(P$fila_max, (caja[2] + caja[4] - y_filas) / K)
    if (max(n) <= 3L && n_enc <= 3L && max(n * pt * 1.2 / 72 + ifelse(n > 1L, P$aire_lineas, 0)) <= fila) {
      mejor <- list(cabe = TRUE, pt = pt, txt = txt, n = n, wlab = wlab, wp = wp, enc = enc, n_enc = n_enc, fila = fila)
    }
  }
  if (is.null(mejor)) return(list(cabe = FALSE))
  alto <- K * mejor$fila + (n_cab <- mejor$n_enc * P$nombre_pt * 1.2 / 72 + P$sobre_franja + P$franja + P$bajo_franja)
  y0 <- caja[2] + max(0, caja[4] - alto) / 2
  utils::modifyList(mejor, list(b = min(P$barra_max, P$barra_frac * mejor$fila), w_cifra = w_cifra, w_aire = w_aire, pista = pista, y0 = y0, y_filas = y0 + n_cab,
                                x0 = caja[1], xp = caja[1] + mejor$wlab + P$sep_rotulo + (seq_len(S) - 1) * (mejor$wp + P$entre)))
}

#' Dibuja los paneles: encabezado con la franja de color, criterios enteros, barras y cifras
#' @return Invisible: la geometría.
#' @keywords internal
.lam_bs_paneles_dibujar <- function(lz, espec, caja) {
  G <- .lam_bs_paneles_geom(espec, caja)
  if (!isTRUE(G$cabe)) return(invisible(G))
  P <- .std_comp("barras_paneles"); K <- length(espec$categorias); S <- length(espec$series); azul <- .std_color("azul")
  v <- espec$valores[is.finite(espec$valores)]
  vmax <- if (isTRUE(espec$escala_completa) || !length(v)) 1 else min(1, max(0.05, max(v)))
  largo <- G$wp - G$w_aire
  if (!G$pista) for (i in seq(1L, K, 2L)) .lam_caja(lz, G$x0, G$y_filas + (i - 1) * G$fila, caja[3], G$fila, .std_comp("tabla_radar", "cebra"),
                                      nombre = "barras:cebra", borde = NA)
  h_enc <- G$n_enc * P$nombre_pt * 1.2 / 72
  for (j in seq_len(S)) {
    n <- length(strsplit(G$enc[j], "\n", fixed = TRUE)[[1]]); h <- n * P$nombre_pt * 1.2 / 72
    .lam_txt(lz, G$enc[j], G$xp[j] - 0.1, G$y0 + h_enc - h - 0.05, G$wp + 0.2, h + 0.1, P$nombre_pt, azul, bold = TRUE,
             nombre = "barras:serie", una_linea = TRUE)
    .lam_caja(lz, G$xp[j], G$y0 + h_enc + P$sobre_franja, G$wp, P$franja, espec$colores[[j]], nombre = "barras:franja", borde = NA)
  }
  mayores <- if (isTRUE(espec$publicos)) .lam_radar_mayores(list(cifras = espec$cifras))   # la mayor de cada criterio, como en la tabla
  for (i in seq_len(K)) {
    yc <- G$y_filas + (i - 0.5) * G$fila; h <- G$n[i] * G$pt * 1.2 / 72 + 0.1
    .lam_txt(lz, G$txt[i], G$x0, yc - h / 2, G$wlab, h, G$pt, azul, nombre = "barras:rotulo", una_linea = TRUE)
    for (j in seq_len(S)) {
      x <- espec$valores[i, j]; w <- if (is.finite(x)) largo * pmin(1, pmax(0, x) / vmax) else 0
      if (G$pista) .lam_barras_pista(lz, G$xp[j], yc - G$b / 2, largo, G$b)
      if (w > 0) .lam_caja(lz, G$xp[j], yc - G$b / 2, w, G$b, espec$colores[[j]], nombre = "barras:barra", borde = NA)
      cifra <- .lam_bs_cifra(espec, i, j)
      if (!nzchar(cifra)) next
      negrita <- !is.null(mayores) && j %in% mayores[[i]]; hc <- P$cifra_pt * 1.2 / 72 + 0.1
      .lam_cifra_barra(lz, cifra, G$xp[j], w, yc - hc / 2, hc, P$cifra_pt, azul, espec$colores[[j]], x_tope = G$xp[j] + G$wp,
                       w_fuera = .lam_ancho_tinta(cifra, P$cifra_pt, negrita) + 0.25, bold = negrita, nombre = "barras:cifra", g = G$b)
    }
  }
  invisible(G)
}
