# =============================================================================
# lamina_cobertura.R — cobertura y participación con formas nativas (ADR 0135, punto 6)
# =============================================================================
#
# Página 2 del resumen de Arte y Diseño FG 2026 (`cobertura/1`, graficador_cobertura.R). Una fila por público: la cifra
# grande de casos, el público en negrita y "de 327" debajo y, a su derecha, la barra de la tasa de respuesta con la meta de
# la propuesta marcada encima y las dos cifras en su columna (lamina_cobertura_barra.R, 2026-12-23; antes, dos barras por
# público en un bloque aparte). Luego las filas extra, sin barra, y abajo la leyenda. Sin padrón no hay tasa: la fila sólo
# lleva la cifra.

.COBERTURA_FILAS_MAX <- 7L

#' Geometría de la lámina: columna de casos, público, barra y cifras de la barra
#' @keywords internal
.lam_cobertura_geom <- function(espec) {
  g_ <- .std_geom; ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der")
  pb <- espec$publicos; ex <- espec$extras; barras <- isTRUE(espec$con_barras) && nrow(pb) > 0L
  filas <- nrow(pb) + nrow(ex)
  wc <- max(.lam_ancho_tinta(c(pb$texto_casos, ex$cifra), 36, TRUE)) + 0.24; xt <- ml + wc
  zona0 <- g_("zona_datos_y0") + 0.1; zona1 <- g_("contenido_y1") - 0.2; ley <- if (barras) 0.5 else 0
  h <- min(1.2, (zona1 - zona0 - ley) / max(1L, filas))
  y0 <- zona0 + max(0, zona1 - zona0 - ley - h * filas) / 2
  wv <- if (barras) .lam_cobertura_cifras_ancho(pb) else 0
  # La columna del texto mide su tinta; una fila extra con un detalle largo la usa hasta el borde, porque no lleva barra.
  wtxt <- if (barras) max(.lam_ancho_tinta(pb$rotulo, 16, TRUE), .lam_ancho_tinta(pb$texto_padron, 13)) + 0.3 else fin - xt
  xb <- xt + wtxt + 0.15
  list(ml = ml, fin = fin, wc = wc, xt = xt, wtxt = wtxt, h = h, y0 = y0, filas = filas, barras = barras, xb = xb, wv = wv,
       wb = fin - wv - xb, g = min(0.46, h * 0.42), y_ley = y0 + h * filas + 0.2)
}

#' ¿La lámina cabe? Hasta siete filas y el área de barras con al menos 3 in
#' @keywords internal
.lam_cobertura_cabe <- function(espec) {
  if (!identical(espec$tipo, "cobertura")) return(FALSE)
  if (.lam_es_cobcat(espec)) return(.lam_cobcat_cabe(espec))   # ADR 0140: por categorías (lamina_cobertura_categorias.R)
  ge <- .lam_cobertura_geom(espec)
  ge$filas >= 1L && ge$filas <= .COBERTURA_FILAS_MAX && (!ge$barras || ge$wb >= 3)
}

#' Lámina de cobertura y participación (`cobertura/1`)
#' @keywords internal
.lam_laminas_cobertura <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                   layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  if (.lam_es_cobcat(espec)) {   # ADR 0140: por categorías (lamina_cobertura_categorias.R)
    return(.lam_laminas_cobcat(doc, espec, titulo, ante = ante, base = base, folio = folio, sub = sub, layout = layout,
                               master = master, por_lamina = por_lamina))
  }
  force(folio)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  ge <- .lam_cobertura_geom(espec); pb <- espec$publicos; ex <- espec$extras; np <- nrow(pb)
  ref <- .lam_referencia_barra(espec, "pista")   # B8: la pista del 100 % o, si se pide, un eje sobrio (lamina_referencia_barra.R)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  fila <- function(cifra, color, rotulo, detalle, i, w) {
    yc <- ge$y0 + (i - 0.5) * ge$h
    if (i > 1L) .lam_caja(lz, ge$ml, yc - ge$h / 2, ge$fin - ge$ml, 0.008, .std_color("filete"), nombre = "cobertura:filete", borde = NA)
    .lam_txt(lz, cifra, ge$ml - 0.1, yc - 0.38, ge$wc + 0.1, 0.76, 36, color, bold = TRUE, align = "right", nombre = "cobertura:cifra", anclaje = "ctr")
    con_detalle <- nzchar(detalle)
    .lam_txt(lz, rotulo, ge$xt, yc - (if (con_detalle) 0.32 else 0.18), w, 0.36, 16, azul, bold = TRUE, nombre = "cobertura:rotulo")
    if (con_detalle) .lam_txt(lz, detalle, ge$xt, yc - 0.01, w, 0.32, 13, suave, nombre = "cobertura:detalle")
    yc
  }
  for (i in seq_len(np)) {
    yc <- fila(pb$texto_casos[i], if (isTRUE(espec$colores_propios)) pb$color[i] else azul, pb$rotulo[i], pb$texto_padron[i], i, ge$wtxt + 0.1)
    if (!ge$barras) next
    .lam_cobertura_barra(lz, pb, i, ge$xb, ge$wb, yc, ge$g, color = espec$colores[["tasa"]], pista = identical(ref, "pista"))
    .lam_cobertura_cifras(lz, pb, i, ge$xb + ge$wb + 0.04, ge$wv + 0.1, yc)
  }
  for (j in seq_len(nrow(ex))) fila(ex$cifra[j], azul, ex$rotulo[j], ex$detalle[j], np + j, ge$fin - ge$xt)
  if (ge$barras) {
    if (identical(ref, "eje")) .lam_eje_barras(lz, ge$xb, ge$wb, ge$y0 + ge$h * np - 0.06, marcas = c(0, 50, 100), nombre = "cobertura:eje")
    .lam_cobertura_leyenda(lz, espec, ge$ml, ge$fin, ge$y_ley, color = espec$colores[["tasa"]])
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:cobertura")
  doc <- .lam_pie(doc, .lam_unir_base(base), folio)
  list(doc = por_lamina(doc), partes = 1L)
}
