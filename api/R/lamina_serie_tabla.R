# Serie de muchas líneas: las cifras en una tabla bajo el gráfico, cada columna debajo de su medición.
#
# Con más series que `max_series_con_cifras`, o cuando las cifras no encontraban lugar junto a su punto, la lámina salía
# sin ningún número y con una leyenda de seis azules parecidos. La tabla es la leyenda, como en el radar: cada fila
# empieza con el trazo de su serie y su nombre, y sigue con sus cifras alineadas con los puntos.

#' ¿La serie lleva sus cifras en la tabla? Cuando el gráfico las pide y no caben junto a los puntos
#' @keywords internal
.lam_serie_tabla_aplica <- function(espec) {
  if (is.null(espec$textos) || length(espec$series) < 2L) return(FALSE)
  if (!is.null(espec$cifras)) {
    geo <- .lam_serie_lineas_geo(espec)
    if (length(geo$ley$filas) <= 3L && isTRUE(geo$ley$cabe %||% TRUE) && isTRUE(.lam_serie_lineas_cifras(espec, geo)$todos)) return(FALSE)
  }
  !is.null(.lam_serie_tabla_geo(espec))
}

#' Eje del gráfico con tabla: las decenas que abrazan los datos, sin el aire que piden las cifras junto a los puntos
#' @keywords internal
.lam_serie_tabla_eje <- function(espec) {
  if (isTRUE(espec$eje_declarado) || espec$eje[["paso"]] > 10) return(espec$eje)
  v <- espec$valores[is.finite(espec$valores)]; lo <- floor(min(v) / 10) * 10; hi <- ceiling(max(v) / 10) * 10
  if (hi - lo < 20) { if (hi < 100) hi <- hi + 10 else lo <- lo - 10 }
  if (hi - lo < 20) lo <- max(0, lo - 10)
  c(lo = lo, hi = hi, paso = 10)
}

#' Geometría del gráfico con su tabla debajo
#' @return Lista con lo que usa `.lam_laminas_serie_lineas` (`x_eje`, `XS`, `yv`...) más las filas, o `NULL` si no cabe.
#' @keywords internal
.lam_serie_tabla_geo <- function(espec) {
  C <- function(v) as.numeric(unlist(.std_comp("serie_tabla", v))); g_ <- .std_geom; ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der")
  K <- length(espec$periodos)
  # Primero el nombre en una línea, si cada medición conserva un paso cómodo; si no, la columna corta y dos líneas.
  for (pt in C("nombre_pt")) for (ancho in C("nombre_max")) {
    w_nom <- min(ancho, max(.lam_ancho_tinta(espec$series, pt)) + 0.12)
    lineas <- .lam_lineas_tinta(espec$series, w_nom + 0.22, pt); if (max(lineas) > 2L) next
    x_eje <- max(ml + C("marca") + w_nom + 0.15, ml + 0.6); paso <- (fin - x_eje) / K
    if (ancho > min(C("nombre_max")) && w_nom > min(C("nombre_max")) && paso < C("paso_comodo")) next
    if (paso < max(.lam_ancho_tinta(espec$textos, C("cifra_pt"))) + 0.12) next
    w_per <- min(2.6, paso - 0.1); lin_per <- max(.lam_lineas_tinta(espec$periodos, w_per, 12, TRUE)); if (lin_per > 2L) next
    h_per <- lin_per * 12 * 1.2 / 72; h_filas <- pmax(C("fila"), lineas * pt * 1.2 / 72 + 0.08)
    y_filas <- g_("contenido_y1") - sum(h_filas); y_per <- y_filas - h_per - 0.08; ybot <- y_per - 0.08
    ytop <- g_("zona_datos_y0") + (if (nzchar(espec$rotulo %||% "")) 0.15 else 0.05)
    if (ybot - ytop < C("grafico_min")) next
    eje <- .lam_serie_tabla_eje(espec); lo <- eje[["lo"]]; hi <- eje[["hi"]]
    return(list(eje = eje, ml = ml, fin = fin, x_eje = x_eje, x_fin = fin, XS = x_eje + (seq_len(K) - 0.5) * paso, paso = paso, w_per = w_per, pt_per = 12, lin_per = lin_per, h_per = h_per,
                y_per = y_per, ybot = ybot, ytop = ytop, yv = local({ a <- ybot; b <- ytop; function(p) a - (a - b) * (p - lo) / (hi - lo) }),
                pt = pt, w_nom = w_nom, h_filas = h_filas, y_filas = y_filas, x_nom = ml + C("marca")))
  }
  NULL
}

#' Dibuja la tabla de cifras: trazo y nombre de cada serie y sus valores bajo cada medición
#' @keywords internal
.lam_serie_tabla_dibujar <- function(lz, espec, G) {
  C <- function(v) .std_comp("serie_tabla", v); azul <- .std_color("azul"); y <- G$y_filas
  for (k in seq_along(espec$series)) {
    h <- G$h_filas[k]; yc <- y + h / 2
    if (k %% 2L == 1L) .lam_caja(lz, G$ml, y, G$fin - G$ml, h, .std_comp("tabla_radar", "cebra"), nombre = "serie:cebra", borde = NA)
    .lam_ln_linea(lz, G$ml + 0.06, yc, G$ml + C("marca") - 0.08, yc, espec$colores[k], pt = 2.6, nombre = "serie:leyenda_linea")
    .lam_ln_circulo(lz, G$ml + (C("marca") - 0.02) / 2, yc, 0.06, espec$colores[k], borde = .std_color("tarjeta_fondo"), pt = 1.2, nombre = "serie:leyenda_punto")
    .lam_txt(lz, espec$series[k], G$x_nom - 0.1, y, G$w_nom + 0.25, h, G$pt, azul, nombre = "leyenda:texto", anclaje = "ctr")
    for (i in seq_along(espec$periodos)) if (nzchar(espec$textos[i, k])) {
      .lam_txt(lz, espec$textos[i, k], G$XS[i] - G$paso / 2, y, G$paso, h, C("cifra_pt"), azul, align = "center", nombre = "serie:cifra", anclaje = "ctr")
    }
    y <- y + h
  }
  invisible(lz)
}
