# =============================================================================
# lamina_calor_publicos.R — mapa de calor de preguntas y públicos
# =============================================================================
#
# Gonzalo, 2026-12-29, sobre la comparación de muchos públicos: ningún público se oculta por tener pocos casos, y el eje, el
# color, el orden y los textos los decide el analista "de la misma forma de un mapa de calor". `.cgr_calor_rejilla()` arma la
# tabla una sola vez (filas, columnas, cifras, tonos, diferencia y títulos) y de ella salen la lámina nativa de este archivo
# y el dibujo de respaldo y del Word (`.cgr_calor_gg`). Las opciones, en graficos_comparacion_opciones.R.

#' La tabla del mapa de calor, ya resuelta
#'
#' La diferencia es la cifra mayor menos la menor de los públicos de la pregunta, sobre lo que se lee en las celdas (ADR 0093);
#' un público en gris o sin cifra por sus pocos casos no entra. El promedio de la fila es el simple de esos mismos públicos.
#' @keywords internal
.cgr_calor_rejilla <- function(espec) {
  op <- espec$opciones %||% list(); pub <- espec$publicos; it <- espec$items; dec <- espec$decimales %||% 0L
  k <- length(pub); n <- length(it)
  num <- function(campo) matrix(unlist(lapply(pub, function(p) vapply(it, function(i) suppressWarnings(as.numeric(.lam_sint_celda(espec, p, i, campo))), 0))), n, k)
  V <- num("valor"); N <- if ("n" %in% names(espec$celdas)) num("n") else matrix(NA_real_, n, k)
  Tx <- matrix(unlist(lapply(pub, function(p) vapply(it, function(i) as.character(.lam_sint_celda(espec, p, i, "texto")), ""))), n, k)
  R <- matrix(.pulso_round_half_up(V, dec), n, k)
  poco <- is.finite(V) & is.finite(N) & N < .cgr_valor(op, "casos_minimos") & !identical(.cgr_valor(op, "pocos_casos"), "igual")
  U <- R; U[poco] <- NA
  dif <- .cgr_rango(U)
  prom <- rowMeans(V * ifelse(is.na(U), NA, 1), na.rm = TRUE)
  base <- if (identical(.cgr_valor(op, "medida_color"), "promedio_fila")) V - prom else V
  esc <- .cgr_calor_escala(op, base[is.finite(U)])
  modo <- .cgr_calor_modo(op)
  # Con el color por la cifra se pinta lo que se lee: dos celdas con el mismo porcentaje nunca llevan tonos distintos.
  if (!identical(.cgr_valor(op, "medida_color"), "promedio_fila")) base <- R
  fondo <- matrix("#FFFFFF", n, k); ok <- is.finite(base) & !poco
  fondo[ok] <- .lam_calor_color(base[ok], esc[1], esc[2], modo)
  letra <- matrix(.std_color("texto_suave"), n, k); letra[ok] <- vapply(fondo[ok], .lam_texto_sobre, "")
  ocultar <- identical(.cgr_valor(op, "pocos_casos"), "ocultar")
  texto <- Tx; texto[!is.finite(V)] <- "Sin cifra"; if (ocultar) texto[poco] <- ""
  if (!isTRUE(.cgr_valor(op, "mostrar_cifras"))) texto[is.finite(V)] <- ""
  fam <- .cgr_por_publico(op$familias, pub, espec$claves)
  casos <- if (isTRUE(.cgr_valor(op, "casos_publico")) && any(is.finite(N))) {
    vapply(seq_len(k), function(j) { b <- .base_n(N[, j]); if (is.na(b)) "" else paste0("N = ", b) }, "")
  } else rep("", k)
  # Un público con pocos casos en todas sus preguntas también atenúa su nombre.
  gris_pub <- vapply(seq_len(k), function(j) any(poco[, j]) && all(poco[is.finite(V[, j]), j]), TRUE)
  con_dif <- isTRUE(.cgr_valor(op, "columna_diferencia")) && k > 1L
  t_dif <- ifelse(is.finite(dif), .pulso_fmt_half_up(dif, dec), "")
  tr <- identical(.cgr_valor(op, "ejes_calor"), "publicos")
  nombres <- .cgr_nombres(op, pub, espec$claves)
  vuelta <- function(m) if (tr) t(m) else m
  secc <- if (tr) .cgr_calor_familias_filas(fam) else .cgr_secciones_de(op, n)
  .cgr_calor_tramo(espec$tramo, list(filas = if (tr) nombres else espec$rotulos, columnas = if (tr) espec$rotulos else nombres, casos_fila = if (tr) casos else rep("", n),
       casos_columna = if (tr) rep("", n) else casos, gris_fila = if (tr) gris_pub else rep(FALSE, n), gris_columna = if (tr) rep(FALSE, n) else gris_pub,
       familias = if (tr) rep(NA_character_, n) else fam, texto = vuelta(texto), fondo = vuelta(fondo), letra = vuelta(letra),
       poco = vuelta(poco), vacia = vuelta(!is.finite(V)), diferencia = if (con_dif) t_dif else NULL,
       encabezado_diferencia = .cgr_encabezado_diferencia(op), secciones = secc, transpuesta = tr, modo = modo, escala = esc,
       sufijo = if (identical(.cgr_valor(op, "medida_color"), "promedio_fila")) " pts" else "%",
       leyenda = isTRUE(.cgr_valor(op, "leyenda_calor")), titulo_leyenda = op$titulo_leyenda %||% "",
       hay_pocos = any(poco)))
}

#' Las filas del mapa que van en una lámina de la serie; el color, los casos y la diferencia son los del mapa entero
#' @param tramo `NULL` o el de `.lam_sint_tramos`.
#' @keywords internal
.cgr_calor_tramo <- function(tramo, r) {
  r$medida <- list(filas = r$filas, casos_fila = r$casos_fila, alto = length(r$filas), secciones = length(r$secciones)); r$ultima <- TRUE
  if (is.null(tramo)) return(r)
  f <- tramo$filas; r$medida$alto <- tramo$alto; r$medida$secciones <- max(vapply(tramo$todos, function(g) length(.cgr_secciones_tramo(r$secciones, g)), 1L))
  r$secciones <- .cgr_secciones_tramo(r$secciones, f); r$ultima <- tramo$ultima
  for (nm in c("filas", "casos_fila", "gris_fila")) r[[nm]] <- r[[nm]][f]
  for (nm in c("texto", "fondo", "letra", "poco", "vacia")) r[[nm]] <- r[[nm]][f, , drop = FALSE]
  if (!is.null(r$diferencia) && !r$transpuesta) r$diferencia <- r$diferencia[f]
  r
}

#' Mayor menos menor de cada fila, sin las celdas `NA`; `NA` con menos de dos cifras
#' @keywords internal
.cgr_rango <- function(M) apply(M, 1L, function(v) { v <- v[is.finite(v)]; if (length(v) < 2L) NA_real_ else max(v) - min(v) })

#' Con los públicos en filas, sus encabezados pasan a ser títulos entre filas
#' @keywords internal
.cgr_calor_familias_filas <- function(fam) {
  if (all(is.na(fam))) return(list())
  f <- ifelse(is.na(fam), "", fam); i <- which(c(TRUE, f[-1] != f[-length(f)]))
  Filter(function(e) nzchar(e$texto), lapply(i, function(z) list(desde = as.integer(z), texto = f[z])))
}

#' @keywords internal
.cgr_calor_modo <- function(op) {
  pal <- .cgr_valor(op, "paleta_calor")
  # Con la distancia al promedio el cero va casi blanco: cada color propio es un lado.
  medio <- if (identical(.cgr_valor(op, "medida_color"), "promedio_fila")) .std_color("fondo")
  .lam_calor_modo(list(paleta = pal, color = .cgr_valor(op, "color_calor"), cortes = .cgr_cortes(op$cortes_calor),
                       colores = if (identical(pal, "propia")) c(op$color_bajo %||% "#FFFFFF", medio, op$color_alto %||% .std_color("azul"))))
}

#' Extremos de la escala del color
#'
#' La de los datos (de 5 en 5, con 20 puntos como mínimo para que cifras casi iguales no lleven tonos opuestos), fija de 0 a 100 o la que escribe el analista. La distancia al promedio va simétrica alrededor de 0.
#' @keywords internal
.cgr_calor_escala <- function(op, v) {
  v <- v[is.finite(v)]; dist <- identical(.cgr_valor(op, "medida_color"), "promedio_fila"); tipo <- .cgr_valor(op, "escala_calor")
  r5 <- function(x, f) f(x / 5) * 5
  M <- if (length(v)) max(5, r5(max(abs(v)), ceiling)) else 5
  auto <- if (dist) c(-M, M) else if (!length(v)) c(0, 100) else {
    lo <- max(0, r5(min(v), floor)); hi <- min(100, r5(max(v), ceiling)); if (hi - lo < 20) hi <- min(100, lo + 20); if (hi - lo < 20) lo <- hi - 20
    c(lo, hi)
  }
  if (identical(tipo, "propia")) {
    s <- c(op$escala_min %||% auto[1], op$escala_max %||% auto[2])
    if (s[1] < s[2]) return(s)
    .pulso_aviso(.aviso_en_lamina("Los límites de la escala del color están invertidos: se usa la de los datos."))
    return(auto)
  }
  if (dist || identical(tipo, "datos")) auto else c(0, 100)
}

#' Tramos de la leyenda: su color y su texto ("Menos de 60%", "60% a 74%", "75% o más")
#' @keywords internal
.cgr_calor_leyenda <- function(r) {
  m <- r$modo; f <- function(x) paste0(format(round(x, 1), trim = TRUE), r$sufijo)
  if (!identical(m$color, "tramos")) return(NULL)
  cortes <- m$cortes; cols <- if (length(cortes)) .lam_calor_colores_cortes(m) else .lam_calor_tramos(m$paleta, m$colores)
  if (!length(cortes)) cortes <- r$escala[1] + diff(r$escala) * (1:4) / 5
  q <- length(cortes)
  medio <- if (q > 1L) vapply(seq_len(q - 1L), function(i) {
    entero <- cortes[i + 1L] == round(cortes[i + 1L]) && cortes[i] == round(cortes[i]) && cortes[i + 1L] - cortes[i] > 1
    if (entero && cortes[i + 1L] - 1 > cortes[i]) paste(f(cortes[i]), "a", f(cortes[i + 1L] - 1)) else paste("Desde", f(cortes[i]))
  }, "")
  list(colores = cols, textos = c(paste("Menos de", f(cortes[1])), medio, paste(f(cortes[q]), "o más")))
}

#' Geometría del mapa de calor, o `NULL` si no entra en una lámina
#' @keywords internal
.cgr_calor_geom <- function(espec, titulo = NULL, sub = NULL, r = .cgr_calor_rejilla(espec)) {
  g_ <- .std_geom; ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der")
  nf <- r$medida$alto; nc <- length(r$columnas); if (nf < 1L || nc < 1L) return(NULL)
  filas <- r$medida$filas; casos_fila <- r$medida$casos_fila   # las del mapa entero: en una serie, todas las láminas empiezan en el mismo punto
  y0 <- .lam_sint_y0(espec, titulo, sub)
  y1 <- g_("contenido_y1") - 0.1
  w_dif <- if (is.null(r$diferencia) || r$transpuesta) 0 else max(0.8, max(.lam_ancho_tinta(strsplit(r$encabezado_diferencia, "\\s+")[[1]], 11, TRUE), 0) + 0.15)
  dif_fila <- !is.null(r$diferencia) && r$transpuesta
  h_fam <- if (all(is.na(r$familias))) 0 else 0.36
  h_ley <- if (r$leyenda) 0.5 else 0
  libre <- y1 - y0 - h_fam - h_ley - 0.33 * r$medida$secciones
  con_casos <- any(nzchar(r$casos_columna)); casos_f <- any(nzchar(casos_fila))
  # Primero el inicio común; si los nombres de las columnas no entran a 10 pt, la columna de las filas se angosta.
  pasos <- expand.grid(pc = c(12, 11, 10), ang = c(Inf, 3.2, 2.9, 2.6, 2.3, 2, 1.8, 1.6)); pasos <- rbind(pasos, transform(pasos[pasos$pc == 10, ], pc = 9))
  for (z in seq_len(nrow(pasos))) {
    pc <- pasos$pc[z]
    for (h in c(0.62, 0.56, 0.5, 0.44, 0.38, 0.34, 0.31, 0.28, 0.26, 0.24)) {
      # Los casos de un público en filas van bajo su nombre o, si la fila es baja, en la misma línea.
      debajo <- h >= 0.44
      ini <- .cgr_inicio(if (casos_f && !debajo) paste(filas, casos_fila, sep = "  ") else filas, rep(h - if (casos_f && debajo) 0.17 else 0, length(filas)), 0.62 * nc + w_dif, angosta = pasos$ang[z])
      if (is.null(ini)) next
      wc <- (fin - ini$x - w_dif) / nc
      nl <- .lam_lineas_tinta(r$columnas, wc + 0.12, pc, TRUE)   # el cuadro del encabezado mide 0.12 in más que la celda
      palabra <- vapply(strsplit(r$columnas, "\\s+"), function(p) max(.lam_ancho_tinta(p, pc, TRUE)), 0)
      if (any(palabra > wc - 0.11) || max(nl) > (if (r$transpuesta) 9L else 4L)) next   # con las preguntas en columnas, el enunciado entero
      h_enc <- max(nl) * pc * 1.2 / 72 + (if (con_casos) 0.19 else 0) + 0.12
      if (h * (nf + dif_fila) > libre - h_enc + 1e-6) next
      h <- max(h, min(0.62, (libre - h_enc) / (nf + dif_fila)))   # las filas llenan el alto
      return(list(ini = ini, wc = wc, w_dif = w_dif, h = h, pc = pc, h_enc = h_enc, h_fam = h_fam, h_ley = h_ley, y0 = y0,
                  yf = y0 + h_fam + h_enc, ml = ml, fin = fin, dif_fila = dif_fila, debajo = debajo))
    }
  }
  NULL
}

#' Dibuja el mapa de calor en el lienzo
#' @keywords internal
.cgr_calor_dibujar <- function(lz, espec, ge, r = .cgr_calor_rejilla(espec)) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  nf <- length(r$filas); nc <- length(r$columnas); x0 <- ge$ini$x; a <- 0.03
  x_de <- function(j) x0 + (j - 1) * ge$wc
  # Encabezado compartido por públicos seguidos.
  if (ge$h_fam > 0) {
    f <- ifelse(is.na(r$familias), "", r$familias); g <- cumsum(c(TRUE, f[-1] != f[-nc]))
    for (z in unique(g)) { j <- which(g == z); if (!nzchar(f[j[1]])) next
      xa <- x_de(j[1]) + 0.05; xb <- x_de(j[length(j)]) + ge$wc - 0.05
      .lam_txt(lz, f[j[1]], xa - 0.05, ge$y0, xb - xa + 0.1, 0.3, 12, .std_color("coral"), bold = TRUE, align = "center", nombre = "calor:familia")
      .lam_linea(lz, xa, ge$y0 + 0.31, xb, ge$y0 + 0.31, .std_color("tenue"), pt = 1.5, nombre = "calor:filete") }
  }
  for (j in seq_len(nc)) .lam_encabezado_casos(lz, r$columnas[j], r$casos_columna[j], x_de(j) - 0.06, ge$yf - ge$h_enc, ge$wc + 0.12, ge$h_enc - 0.04, ge$pc,
                                               if (r$gris_columna[j]) tenue else azul)
  if (ge$w_dif > 0 && nzchar(r$encabezado_diferencia)) .lam_encabezado_casos(lz, r$encabezado_diferencia, "", x_de(nc + 1) - 0.08, ge$yf - ge$h_enc, ge$w_dif + 0.16, ge$h_enc - 0.04, 11, suave)
  rep_ <- .cgr_repartir_filas(rep(ge$h, nf), r$secciones, ge$yf, h_titulo = 0.33)
  for (s in seq_along(r$secciones)) .cgr_titulo_seccion(lz, r$secciones[[s]]$texto, rep_$titulos[s], 0.33, ge$ml, ge$fin)
  pt <- if (ge$h >= 0.42 && ge$wc >= 0.7) 14 else if (ge$h >= 0.3) 12 else 11
  for (i in seq_len(nf)) {
    yt <- rep_$filas[i]
    .lam_txt_casos(lz, r$filas[i], r$casos_fila[i], ge$ml - 0.1, yt, ge$ini$w + 0.1, ge$h, ge$ini$size, if (r$gris_fila[i]) tenue else azul,
                   nombre = "sintesis:rotulo", debajo = ge$debajo)
    lz$formas[[length(lz$formas)]] <- sub('anchor="t"', 'anchor="ctr"', lz$formas[[length(lz$formas)]], fixed = TRUE)
    for (j in seq_len(nc)) {
      aparte <- r$poco[i, j] || r$vacia[i, j]
      .lam_caja(lz, x_de(j) + a, yt + a, ge$wc - 2 * a, ge$h - 2 * a, if (aparte) .std_color("banda_clara") else r$fondo[i, j], nombre = "sintesis:celda", borde = NA)
      if (nzchar(r$texto[i, j])) .lam_txt(lz, r$texto[i, j], x_de(j) - 0.05, yt, ge$wc + 0.1, ge$h, if (r$vacia[i, j]) 9 else pt, if (aparte) tenue else r$letra[i, j],
                                          bold = !aparte, align = "center", nombre = if (r$vacia[i, j]) "sintesis:sin_cifra" else "sintesis:cifra", anclaje = "ctr")
    }
    if (ge$w_dif > 0) .lam_txt(lz, r$diferencia[i], x_de(nc + 1), yt, ge$w_dif, ge$h, pt, azul, bold = TRUE, align = "center", nombre = "calor:diferencia", anclaje = "ctr")
  }
  y <- rep_$fin
  if (ge$dif_fila && r$ultima) {
    if (nzchar(r$encabezado_diferencia)) .lam_txt(lz, r$encabezado_diferencia, ge$ml - 0.1, y, ge$ini$w + 0.1, ge$h, ge$ini$size, suave, bold = TRUE, nombre = "calor:encabezado", anclaje = "ctr")
    for (j in seq_len(nc)) .lam_txt(lz, r$diferencia[j], x_de(j) - 0.05, y, ge$wc + 0.1, ge$h, pt, azul, bold = TRUE, align = "center", nombre = "calor:diferencia", anclaje = "ctr")
    y <- y + ge$h
  }
  if (r$leyenda) .cgr_calor_leyenda_dibujar(lz, r, x0, x_de(nc + 1), y + 0.14)
  invisible(lz)
}

#' Encabezado de columna centrado y apoyado abajo, con los casos en letra secundaria
#' @keywords internal
.lam_encabezado_casos <- function(lz, texto, casos, l, t, w, h, size, color) {
  .lam_txt_casos(lz, texto, casos, l, t, w, h, size, color, bold = TRUE, align = "center", nombre = "sintesis:publico", debajo = TRUE)
  k <- length(lz$formas); lz$formas[[k]] <- sub('anchor="t"', 'anchor="b"', lz$formas[[k]], fixed = TRUE)
  invisible(lz)
}

#' @keywords internal
.cgr_calor_leyenda_dibujar <- function(lz, r, x0, x1, y) {
  suave <- .std_color("texto_suave"); x <- x0
  if (nzchar(r$titulo_leyenda)) {
    w <- .lam_ancho_tinta(r$titulo_leyenda, 11, TRUE) + 0.3
    .lam_txt(lz, r$titulo_leyenda, x - 0.1, y - 0.05, w + 0.1, 0.3, 11, suave, bold = TRUE, nombre = "calor:escala_rotulo"); x <- x + w
  }
  ley <- .cgr_calor_leyenda(r)
  if (is.null(ley)) {
    w <- min(3.6, x1 - x - 1.4); n <- 48L; lo <- r$escala[1]; hi <- r$escala[2]
    f <- function(v) paste0(format(round(v, 1), trim = TRUE), r$sufijo)
    wt <- .lam_ancho_tinta(f(lo), 11, FALSE) + 0.12
    .lam_txt(lz, f(lo), x - 0.1, y - 0.05, wt + 0.2, 0.3, 11, suave, nombre = "calor:escala_corte"); x <- x + wt
    cols <- .lam_calor_color(lo + (seq_len(n) - 0.5) / n * (hi - lo), lo, hi, r$modo)
    for (i in seq_len(n)) .lam_caja(lz, x + (i - 1) * w / n, y, w / n + 0.005, 0.2, cols[i], nombre = "calor:escala_tramo", borde = NA)
    .lam_txt(lz, f(hi), x + w + 0.02, y - 0.05, 0.9, 0.3, 11, suave, nombre = "calor:escala_corte")
    return(invisible(lz))
  }
  anchos <- .lam_ancho_tinta(ley$textos, 11, FALSE)
  paso <- anchos + 0.55; pt <- 11
  if (sum(paso) > x1 - x) { pt <- 9; anchos <- .lam_ancho_tinta(ley$textos, 9, FALSE); paso <- anchos + 0.42 }
  for (i in seq_along(ley$textos)) {
    .lam_caja(lz, x, y, 0.2, 0.2, ley$colores[i], nombre = "calor:escala_tramo", borde = NA)
    .lam_txt(lz, ley$textos[i], x + 0.18, y - 0.05, anchos[i] + 0.25, 0.3, pt, suave, nombre = "calor:escala_corte")
    x <- x + paso[i]
  }
  invisible(lz)
}

#' Nota del pie del mapa: qué es la cifra, qué celdas van aparte y, si se eligió, qué mide el color
#' @keywords internal
.cgr_calor_nota <- function(espec, r = .cgr_calor_rejilla(espec)) {
  op <- espec$opciones %||% list()
  auto <- .sintesis_nota(espec$indicador, espec$vacios %||% data.frame(), NULL, quien = .cgr_quien(op))
  if (identical(.cgr_valor(op, "medida_color"), "promedio_fila")) auto <- .lam_unir_base(auto, sprintf("El color es la distancia al promedio simple de los %s en cada pregunta, en puntos", .cgr_quien(op, TRUE)))
  .lam_unir_base(.cgr_nota(op, auto), .cgr_nota_pocos(op, r$hay_pocos, !is.null(r$diferencia)))
}

#' La leyenda del mapa en ggplot: la misma de la lámina, continua o por tramos, bajo las celdas
#' @param nc Columnas del mapa: la leyenda usa su ancho. @param y Centro de la leyenda, en filas.
#' @keywords internal
.cgr_calor_gg_leyenda <- function(r, nc, y, font_family = "Arial") {
  txt <- function(x, t, hjust = 0, face = "plain") ggplot2::annotate("text", x = x, y = y, label = t, hjust = hjust, size = .sintesis_pt(10), colour = .std_color("texto_suave"), fontface = face, family = font_family)
  caja <- function(x0, x1, fill) ggplot2::annotate("rect", xmin = x0, xmax = x1, ymin = y - 0.18, ymax = y + 0.18, fill = fill)
  x <- 0.5; out <- list()
  if (nzchar(r$titulo_leyenda)) { out <- list(txt(x, r$titulo_leyenda, face = "bold")); x <- x + nc * min(0.4, 0.03 + nchar(r$titulo_leyenda) * 0.013) }
  ley <- .cgr_calor_leyenda(r)
  if (is.null(ley)) {
    n <- 48L; lo <- r$escala[1]; hi <- r$escala[2]; f <- function(v) paste0(format(round(v, 1), trim = TRUE), r$sufijo)
    x0 <- x + nc * 0.11; w <- nc * 0.4; b <- x0 + (seq_len(n) - 1) * w / n
    return(c(out, list(txt(x0 - nc * 0.01, f(lo), 1), caja(b, b + w / n, .lam_calor_color(lo + (seq_len(n) - 0.5) / n * (hi - lo), lo, hi, r$modo)), txt(x0 + w + nc * 0.01, f(hi)))))
  }
  k <- length(ley$textos); b <- x + (seq_len(k) - 1) * (nc + 0.5 - x) / k
  c(out, list(caja(b, b + nc * 0.02, ley$colores), txt(b + nc * 0.028, ley$textos)))
}

#' El mismo mapa en ggplot, para el Word y para lo que no entra en una lámina nativa
#' @keywords internal
.cgr_calor_gg <- function(espec, font_family = "Arial", ancho_rotulo = 50L, titulo = NULL, subtitulo = NULL, nota = NULL, ancho = NULL, alto = NULL) {
  r <- .cgr_calor_rejilla(espec); nf <- length(r$filas); nc <- length(r$columnas); azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  alto_s <- 0.6; desde <- vapply(r$secciones, `[[`, 0, "desde")
  yf <- -(seq_len(nf) + alto_s * vapply(seq_len(nf), function(i) sum(desde <= i), 0L))
  d <- expand.grid(i = seq_len(nf), j = seq_len(nc)); at <- cbind(d$i, d$j); aparte <- r$poco[at] | r$vacia[at]
  d$y <- yf[d$i]; d$fill <- ifelse(aparte, .std_color("banda_clara"), r$fondo[at]); d$t <- r$texto[at]
  d$col <- ifelse(aparte, .std_color("texto_tenue"), r$letra[at])
  cab <- stringr::str_wrap(r$columnas, max(8, floor(70 / nc))); cab <- ifelse(nzchar(r$casos_columna), paste0(cab, "\n", r$casos_columna), cab)
  p <- ggplot2::ggplot(d, ggplot2::aes(x = .data$j, y = .data$y)) +
    ggplot2::geom_tile(ggplot2::aes(fill = .data$fill), colour = "#FFFFFF", linewidth = 1.2, height = 1, width = 1) +
    ggplot2::geom_text(ggplot2::aes(label = .data$t, colour = .data$col), size = .sintesis_pt(.SINTESIS_PT_CIFRA + 1), family = font_family) +
    ggplot2::scale_fill_identity() + ggplot2::scale_colour_identity()
  brk <- seq_len(nc); xmax <- nc + 0.5; ymin <- min(yf) - 0.5
  if (!is.null(r$diferencia)) {
    dd <- if (r$transpuesta) data.frame(x = seq_len(nc), y = ymin - 0.5, t = r$diferencia) else data.frame(x = nc + 1, y = yf, t = r$diferencia)
    if (r$transpuesta) ymin <- ymin - 1 else { brk <- c(brk, nc + 1); cab <- c(cab, r$encabezado_diferencia); xmax <- nc + 1.5 }
    p <- p + ggplot2::geom_text(data = dd, ggplot2::aes(x = .data$x, y = .data$y, label = .data$t), size = .sintesis_pt(.SINTESIS_PT_CIFRA + 1),
                                colour = azul, fontface = "bold", family = font_family)
  }
  if (length(desde)) p <- p + ggplot2::annotate("text", x = 0.5, y = yf[desde] + 0.5 + alto_s / 2, label = vapply(r$secciones, `[[`, "", "texto"), hjust = 0,
                                                size = .sintesis_pt(11), colour = .std_color("coral"), fontface = "bold", family = font_family)
  if (any(!is.na(r$familias))) {
    f <- ifelse(is.na(r$familias), "", r$familias); g <- cumsum(c(TRUE, f[-1] != f[-nc]))
    fx <- tapply(seq_len(nc), g, mean); ft <- f[!duplicated(g)]
    p <- p + ggplot2::annotate("text", x = as.numeric(fx), y = -0.1 - alto_s * sum(desde == 1L) + if (length(desde) && any(desde == 1L)) alto_s else 0, label = ft,
                               size = .sintesis_pt(10), colour = .std_color("coral"), fontface = "bold", family = font_family)
  }
  y_cuerpo <- ymin; if (r$leyenda) { p <- p + .cgr_calor_gg_leyenda(r, nc, ymin - 0.75, font_family); ymin <- ymin - 1.1 }
  filas <- r$filas; if (any(nzchar(r$casos_fila))) filas <- ifelse(nzchar(r$casos_fila), paste0(filas, " (", r$casos_fila, ")"), filas)
  if (r$transpuesta && !is.null(r$diferencia)) { yf <- c(yf, y_cuerpo + 0.5); filas <- c(filas, r$encabezado_diferencia) }
  # Las filas toman el alto que piden sus rótulos; con un alto dado, los rótulos se parten y se achican hasta entrar.
  fijo <- 0.9 + 0.17 * (max(.sintesis_lineas(cab)) + .sintesis_lineas(nota %||% "")); extra <- alto_s * length(desde) + 1.1 * r$leyenda
  alto_filas <- if (is.null(alto)) .sintesis_alto_filas(filas, ancho_rotulo, fijo, extra)
  aj <- .sintesis_rotulos_que_caben(filas, (.sintesis_medida(alto %||% alto_filas, .SINTESIS_ALTO_IN) - fijo) / (length(filas) + extra), ancho_rotulo,
                                    .sintesis_medida(ancho, .SINTESIS_ANCHO_IN) * 0.45)
  p <- p +
    ggplot2::scale_x_continuous(breaks = brk, labels = cab, position = "top", limits = c(0.5, xmax), expand = c(0, 0)) +
    ggplot2::scale_y_continuous(breaks = yf, labels = aj$texto, limits = c(ymin, if (any(!is.na(r$familias))) 0.2 else -0.5), expand = c(0, 0)) +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota) + .sintesis_tema(font_family) +
    ggplot2::theme(axis.text.x.top = ggplot2::element_text(colour = azul, face = "bold", size = 10), axis.text.y = ggplot2::element_text(size = aj$pt), legend.position = "none")
  attr(p, "alto_word_sugerido") <- alto_filas
  p
}
