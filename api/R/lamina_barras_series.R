# =============================================================================
# lamina_barras_series.R — barras agrupadas de varias series con piezas nativas
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT salen con piezas nativas. Las barras agrupadas con más de
# una serie (un cruce: mujeres, hombres y quienes prefieren no responder; o los públicos de un radar que tiene menos de
# cinco criterios y se dibuja como barras comparativas) no publicaban especificación y salían como el ggplot convertido
# por `rvg`. Aquí cada barra, cifra, rótulo y guía es una pieza del motor.
#
# La especificación (`barras_series/1`) viaja en `attr(p, "pulso_series_espec")`, aparte de `pulso_espec`: así el Word,
# los paneles y el detalle de cifras, que leen `pulso_espec`, no cambian de conducta.
#
#   categorias  rótulo entero de cada categoría (fila), en el orden de lectura (de arriba abajo)
#   series      nombre de cada serie (barra dentro de la fila), de arriba abajo
#   colores     color de cada serie, nombrado por serie
#   valores     matriz categorías x series con la proporción (0 a 1) que mide la barra; NA sin barra
#   cifras      matriz con la cifra rotulada por el graficador ("61%", "33% (2)"); "" sin cifra
#   letras      matriz con las letras de significancia ("" sin letras)
#   escala_completa, marcas_eje  eje de 0 a 100 % y guías con su cifra

.LAM_BS <- list(pt_rot = c(14, 13.5, 13, 12.5, 12, 11.5, 11, 10.5, 10), rot_max = 3.6, rot_frac = 0.4, gap_grupo = 0.2, gap_grupo_min = 0.1, gap_barra = 0.02, b_max = 0.4,
                b_min = 0.12, pt_cifra_max = 12, pt_cifra_min = 8, pt_dentro_min = 9)

#' Especificación de barras de varias series
#' @keywords internal
preparar_barras_series <- function(categorias, series, valores, cifras, colores, letras = NULL, escala_completa = TRUE,
                                   marcas_eje = FALSE) {
  categorias <- trimws(gsub("\\s*\n\\s*", " ", as.character(categorias)))
  series <- as.character(series)
  K <- length(categorias); S <- length(series)
  V <- matrix(suppressWarnings(as.numeric(valores)), K, S, dimnames = list(categorias, series))
  C <- matrix(as.character(cifras), K, S, dimnames = list(categorias, series)); C[is.na(C)] <- ""
  L <- if (is.null(letras)) matrix("", K, S) else matrix(as.character(letras), K, S); L[is.na(L)] <- ""
  dimnames(L) <- list(categorias, series)
  col <- stats::setNames(as.character(colores[series] %||% rep(.std_color("azul"), S)), series)
  col[is.na(col)] <- .std_color("azul")
  list(version = "barras_series/1", tipo = "barras_series", categorias = categorias, series = series, colores = col,
       valores = V, cifras = C, letras = L, escala_completa = isTRUE(escala_completa), marcas_eje = isTRUE(marcas_eje))
}

#' La espec de una agrupada con cruce, desde las filas que rotula el graficador (`df_lab`)
#'
#' Se cruza por categoría y serie (nunca por posición). Sin `df_lab` (el gráfico no muestra cifras) las barras van sin
#' cifra. Sólo la orientación horizontal.
#' @keywords internal
.espec_barras_series_agrupadas <- function(df, var_categoria, orden_categorias, colores, escala_completa = TRUE,
                                           marcas_eje = FALSE, orientacion = "horizontal", df_base = df) {
  if (!identical(orientacion, "horizontal") || !is.data.frame(df) || !nrow(df) || !".serie" %in% names(df)) return(NULL)
  tryCatch({
    limpiar <- function(x) trimws(gsub("\\s+", " ", as.character(x)))
    cats <- limpiar(orden_categorias); cats <- cats[cats %in% limpiar(df[[var_categoria]])]
    series <- if (is.factor(df$.serie)) levels(droplevels(df$.serie)) else unique(as.character(df$.serie))
    if (length(series) < 2L || !length(cats)) return(NULL)
    i <- match(limpiar(df[[var_categoria]]), cats); j <- match(as.character(df$.serie), series)
    ok <- !is.na(i) & !is.na(j)
    V <- matrix(NA_real_, length(cats), length(series)); C <- matrix("", length(cats), length(series)); L <- C
    V[cbind(i[ok], j[ok])] <- suppressWarnings(as.numeric(df$.valor_plot[ok]))
    if (all(c("lab", ".cifra_corta") %in% names(df))) df$lab <- ifelse(nzchar(df$lab), df$lab, df$.cifra_corta)
    if ("lab" %in% names(df)) C[cbind(i[ok], j[ok])] <- as.character(df$lab[ok])
    if (".sig_txt" %in% names(df)) L[cbind(i[ok], j[ok])] <- as.character(df$.sig_txt[ok])
    # Los casos de cada grupo; con ellos, una respuesta sin casos dice 0 % en vez de dejar su lugar en blanco (2026-12-29).
    base <- .casos_junto_base_por_serie(df_base)
    casos <- if (length(base)) unname(base[as.character(df_base$.col_pct)[match(series, as.character(df_base$.serie))]]) else rep(NA_real_, length(series))
    if ("lab" %in% names(df) && any(nzchar(C))) {
      vacia <- !nzchar(C) & (is.na(V) | V <= 0) & rep(is.finite(casos) & casos > 0, each = nrow(V))
      V[vacia] <- 0; C[vacia] <- "0%"
    }
    c(preparar_barras_series(cats, series, V, C, colores, letras = L, escala_completa = escala_completa, marcas_eje = marcas_eje), list(casos = casos))
  }, error = function(e) { message("[espec barras_series] ", conditionMessage(e)); NULL })
}

#' Las opciones del gráfico que la lámina lee de la espec de varias series
#' @keywords internal
.espec_series_opciones <- function(espec, rotulo_niveles = "auto", series_en = "auto", resaltar_diferencias = FALSE, pista = "auto", referencia = NULL) {
  if (is.null(espec)) return(NULL)
  espec$rotulo_niveles <- rotulo_niveles; espec$series_en <- series_en; espec$resaltar_diferencias <- isTRUE(resaltar_diferencias)
  espec$pista <- pista; espec$referencia <- referencia
  espec
}

#' La espec de las barras comparativas del radar entre públicos (`.radar_mb_barras`)
#' @keywords internal
.espec_barras_series_radar <- function(d, ejes_enteros, colores) {
  tryCatch({
    cats <- as.character(ejes_enteros); series <- levels(d$grupo)
    i <- as.integer(factor(as.character(d$eje_entero), levels = cats)); j <- match(as.character(d$grupo), series)
    ok <- !is.na(i) & !is.na(j)
    V <- matrix(NA_real_, length(cats), length(series)); C <- matrix("", length(cats), length(series))
    V[cbind(i[ok], j[ok])] <- d$valor[ok] / 100; C[cbind(i[ok], j[ok])] <- as.character(d$etiqueta[ok])
    c(preparar_barras_series(cats, series, V, C, colores, escala_completa = TRUE, marcas_eje = FALSE), list(publicos = TRUE))
  }, error = function(e) { message("[espec barras_series] ", conditionMessage(e)); NULL })
}

#' Texto de la cifra de una barra (con sus letras de significancia, separadas por un espacio)
#' @keywords internal
.lam_bs_cifra <- function(espec, i, j) {
  c0 <- espec$cifras[i, j]; l0 <- trimws(espec$letras[i, j])
  if (nzchar(l0) && nzchar(c0)) paste(c0, l0) else c0
}

#' Geometría de las barras en una caja: letra de los rótulos, alto de barra, cifras y escala
#' @param caja `c(x, y, w, h)` en pulgadas (sin la leyenda de abajo).
#' @return Lista con `cabe` y, si cabe, todo lo que dibuja `.lam_barras_series_dibujar`.
#' @keywords internal
.lam_barras_series_geom <- function(espec, caja) {
  B <- .LAM_BS; K <- length(espec$categorias); S <- length(espec$series)
  if (K < 1L || S < 2L) return(list(cabe = FALSE))
  alto_eje <- if (isTRUE(espec$marcas_eje)) 0.3 else 0.05
  H <- caja[4] - alto_eje
  gap_g <- min(B$gap_grupo, H * 0.06)
  grosor <- function(gap) min(B$b_max, (H - (K - 1) * gap - K * (S - 1) * B$gap_barra) / (K * S))
  # Con muchos criterios cede el aire entre grupos antes que el gráfico (o su tabla) quede fuera de la lámina.
  while (grosor(gap_g) < .std_comp("barras_paneles", "barra_min") && gap_g - 0.02 >= B$gap_grupo_min - 1e-9) gap_g <- gap_g - 0.02
  b <- grosor(gap_g)
  if (b < B$b_min) return(list(cabe = FALSE))
  alto_grupo <- S * b + (S - 1) * B$gap_barra
  pista <- .lam_bs_pista(espec); dentro <- .lam_cifra_va_dentro()
  # La cifra cabe entre su barra y la vecina, con aire: no se monta sobre la de al lado (lamina_barras_series_paneles.R).
  pt_c <- .lam_bs_cuerpo_cifra(b + B$gap_barra)
  if (pt_c < B$pt_cifra_min) return(list(cabe = FALSE))
  cifras <- vapply(seq_len(K * S), function(z) { i <- (z - 1L) %% K + 1L; j <- (z - 1L) %/% K + 1L; .lam_bs_cifra(espec, i, j) }, "")
  w_cifra <- max(c(0, .lam_ancho_tinta(cifras[nzchar(cifras)], pt_c, FALSE))) + 0.15
  # Con la cifra dentro, la barra llega al borde del gráfico; una barra más delgada que su cifra la lleva al lado.
  if (dentro && .lam_cifra_entra(9, "0", pt_c, FALSE, b)) w_cifra <- 0
  # Rótulos: a todo el ancho, en la columna del inicio común o su escalón (lamina_inicio.R); con una tabla al lado, la que
  # pide su tinta. En ella, el cuerpo más grande con el que cada rótulo cabe en el alto de su grupo, en hasta tres líneas.
  comun <- .lam_inicio_rige(caja[1], caja[3]); aire <- if (comun) .std_comp("inicio", "aire") else 0.1
  columnas <- if (comun) .lam_inicio_pasos(espec$categorias, B$pt_rot[1], TRUE) - aire - caja[1] else NA_real_
  rot <- NULL
  p <- .lam_niveles_de(espec, espec$categorias)   # el nombre y debajo su explicación (lamina_rotulo_niveles.R)
  if (!is.null(p)) for (col in if (comun) columnas else min(B$rot_max, B$rot_frac * caja[3])) if (is.null(rot)) {
    m <- .lam_niveles_en(p, col, alto_grupo + gap_g, B$pt_rot[1])
    if (!is.null(m)) rot <- list(wlab = col, niveles = m)
  }
  for (col in columnas) for (pt in B$pt_rot) if (is.null(rot)) {
    wlab <- if (comun) col else min(B$rot_max, B$rot_frac * caja[3], max(1.2, max(.lam_ancho_tinta(espec$categorias, pt, TRUE)) + 0.25))
    r <- vapply(espec$categorias, function(t) .lam_partir_tinta(t, wlab, pt, TRUE), "", USE.NAMES = FALSE)
    n <- lengths(strsplit(r, "\n", fixed = TRUE))
    if (all(n <= 3L) && all(n * pt * 1.2 / 72 <= alto_grupo + gap_g * 0.8)) rot <- list(pt = pt, wlab = wlab, txt = r, n = n)
  }
  if (is.null(rot)) return(list(cabe = FALSE))
  xb0 <- caja[1] + rot$wlab + aire
  xb1 <- caja[1] + caja[3] - (if (w_cifra > 0) w_cifra + 0.05 else 0)
  if (xb1 - xb0 < 2) return(list(cabe = FALSE))
  v <- espec$valores[is.finite(espec$valores)]
  vmax <- if (isTRUE(espec$escala_completa) || pista || !length(v)) 1 else min(1, max(0.05, max(v) * 1.08))
  alto_total <- K * alto_grupo + (K - 1) * gap_g
  y0 <- caja[2] + max(0, (H - alto_total) / 2)
  list(cabe = TRUE, b = b, gap_g = gap_g, alto_grupo = alto_grupo, rot = rot, pt_c = pt_c, xb0 = xb0, xb1 = xb1, vmax = vmax,
       y0 = y0, y1 = y0 + alto_total, alto_eje = alto_eje, pista = pista, x_tope = caja[1] + caja[3])
}

#' ¿Las barras de varias series van sobre su fondo gris? Con el eje de 0 a 100 % y la "Barra de fondo" del informe
#' @keywords internal
.lam_bs_pista <- function(espec) .lam_barras_pista_activa(espec) && (isTRUE(espec$escala_completa) || identical(espec[["referencia"]], "pista"))

#' Dibuja las barras de varias series en una caja del lienzo
#' @keywords internal
.lam_barras_series_dibujar <- function(lz, espec, caja) {
  G <- .lam_barras_series_geom(espec, caja)
  if (!isTRUE(G$cabe)) return(invisible(G))
  B <- .LAM_BS; K <- length(espec$categorias); S <- length(espec$series)
  azul <- .std_color("azul"); filete <- .std_color("filete"); suave <- .std_color("texto_suave")
  marcadas <- .lam_diferencia_filas(espec)   # lamina_lista_publicos.R
  px <- function(v) G$xb0 + (G$xb1 - G$xb0) * pmin(1, pmax(0, v)) / G$vmax
  # Guías del eje (líneas finas, no cajas: una cifra puede pasar por encima) con su cifra debajo.
  if (isTRUE(espec$marcas_eje)) {
    paso <- if (G$vmax >= 0.6) 0.2 else 0.1
    for (v in seq(0, G$vmax + 1e-9, by = paso)) {
      .lam_linea(lz, px(v), G$y0 - 0.05, px(v), G$y1 + 0.05, filete, pt = 0.75, nombre = "barras:guia")
      .lam_txt(lz, paste0(round(v * 100), "%"), px(v) - 0.4, G$y1 + 0.06, 0.8, 0.26, 9.5, suave, align = "center", nombre = "barras:eje")
    }
  }
  if (!G$pista) .lam_linea(lz, px(0), G$y0 - 0.05, px(0), G$y1 + 0.05, .std_color("texto_tenue"), pt = 0.75, nombre = "barras:base_eje")
  for (i in seq_len(K)) {
    yg <- G$y0 + (i - 1) * (G$alto_grupo + G$gap_g)
    if (!is.null(G$rot$niveles)) .lam_niveles_dibujar(lz, G$rot$niveles, i, caja[1], yg + G$alto_grupo / 2, G$rot$wlab, azul, nombre = "barras:rotulo") else {
    n <- G$rot$n[i]; h <- n * G$rot$pt * 1.2 / 72 + 0.1
    .lam_txt(lz, G$rot$txt[i], caja[1], yg + G$alto_grupo / 2 - h / 2, G$rot$wlab, h, G$rot$pt, azul, bold = TRUE, align = "right",
             nombre = "barras:rotulo", una_linea = TRUE)
    }
    for (j in seq_len(S)) {
      yb <- yg + (j - 1) * (G$b + B$gap_barra)
      v <- espec$valores[i, j]
      if (G$pista) .lam_barras_pista(lz, G$xb0, yb, G$xb1 - G$xb0, G$b)
      if (is.finite(v) && v > 0) .lam_caja(lz, px(0), yb, px(v) - px(0), G$b, .lam_diferencia_color(espec, j, i, marcadas), nombre = "barras:barra", borde = NA)
      cifra <- .lam_bs_cifra(espec, i, j)
      if (nzchar(cifra)) {
        hc <- G$pt_c * 1.2 / 72 + 0.1
        .lam_cifra_barra(lz, cifra, G$xb0, px(if (is.finite(v)) v else 0) - G$xb0, yb + G$b / 2 - hc / 2, hc, G$pt_c, azul, .lam_diferencia_color(espec, j, i, marcadas),
                         x_tope = G$x_tope, w_fuera = .lam_ancho_tinta(cifra, G$pt_c, FALSE) + 0.25, nombre = "barras:cifra", g = G$b)
      }
    }
  }
  invisible(G)
}

#' Caja de las barras en la lámina, con la franja de la leyenda de abajo si la hay
#' @keywords internal
.lam_barras_series_caja <- function(leyenda_abajo) {
  g_ <- .std_geom
  y0 <- g_("zona_datos_y0") + 0.05; y1 <- g_("contenido_y1") - (if (leyenda_abajo) 0.45 else 0.05)
  x0 <- g_("margen_izq"); x1 <- g_("ancho") - g_("margen_der")
  c(x0, y0, x1 - x0, y1 - y0)
}

#' ¿Las barras de varias series caben en la lámina?
#' @keywords internal
.lam_barras_series_cabe <- function(espec, p = NULL) {
  is.list(espec) && identical(espec$tipo, "barras_series") &&
    !is.null(.lam_barras_series_forma(espec, .lam_barras_series_caja_tabla(p, TRUE)$caja, .lam_barras_series_caja(FALSE)))
}

#' La espec de barras de varias series de un gráfico, o `NULL`
#' @keywords internal
.lam_bs_de <- function(p) {
  e <- attr(p, "pulso_series_espec", exact = TRUE)
  if (is.list(e) && identical(e$tipo, "barras_series")) e else NULL
}

#' Lámina de barras de varias series (enganche de `.lam_slide_1_nativa`)
#'
#' La leyenda va bajo la tabla de públicos si la lleva al costado; si no, centrada bajo las barras (Gonzalo, 2026-12-29). La nota de significancia del gráfico se escribe sobre la base (lamina_nota_significancia.R).
#' @keywords internal
.lam_barras_series_slide_1 <- function(doc, p, titulo, ante = NULL, base = NULL, pie = NULL, sub = NULL, layout = "Graficos2",
                                       master = "Office Theme", por_lamina = function(doc) doc) {
  espec <- .lam_bs_de(p); folio <- length(doc) + 1L
  texto <- function(x) {
    x <- if (inherits(x, "ppt_element_text")) x$text else x
    if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  }
  titulo <- texto(titulo) %||% ""; ante <- texto(ante); sub <- texto(sub); base <- .lam_unir_base(texto(base), texto(pie), .lam_diferencia_nota(espec))
  .lam_con_nota_sig(.lam_nota_sig_de(p), por_lamina, function(por_lamina) {
    doc <- officer::add_slide(doc, layout = layout, master = master)
    if (identical(.lam_barras_series_forma(espec, .lam_barras_series_caja_tabla(p, TRUE)$caja, .lam_barras_series_caja(FALSE)), "paneles")) {
      # Un panel por serie: el encabezado de cada uno hace de leyenda y la cifra de cada barra hace de tabla.
      doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
      lz <- .lam_lienzo(); .lam_bs_paneles_dibujar(lz, espec, .lam_barras_series_caja(FALSE))
      return(por_lamina(.lam_pie(.lam_agrupar(doc, lz, nombre = "prosecnur:grafico:barras_series"), base, folio)))
    }
    ct <- .lam_barras_series_caja_tabla(p, TRUE, avisar = TRUE); caja <- ct$caja   # la tabla de datos, si la lleva
    en_tabla <- !is.null(ct$publicos)   # la leyenda va bajo la tabla, como en el radar (lamina_tabla_publicos.R)
    doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
    lz <- .lam_lienzo(); G <- .lam_barras_series_dibujar(lz, espec, caja)
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:barras_series")
    doc <- if (en_tabla) .lam_barras_series_publicos_emitir(doc, ct, G) else .lam_barras_series_tabla_emitir(doc, p, ct$tabla)
    if (!en_tabla) {
      lz <- .lam_lienzo()
      .lam_leyenda(lz, min(caja[2] + caja[4] + 0.12, G$y1 + G$alto_eje + 0.2), espec$series, unname(espec$colores), centrar_en = ((G$xb0 %||% caja[1]) + (G$xb1 %||% (caja[1] + caja[3]))) / 2)
      doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:barras_series:leyenda")
    }
    doc <- .lam_pie(doc, base, folio)
    por_lamina(doc)
  })
}
