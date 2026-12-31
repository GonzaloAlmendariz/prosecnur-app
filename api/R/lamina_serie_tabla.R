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
#'
#' El gráfico empieza en el margen, con las mismas guías y mediciones que la serie sin tabla: la columna de nombres solo
#' ocupa el sitio que queda a la izquierda de la primera cifra. Antes esa columna corría también el gráfico, que empezaba
#' a media lámina (Gonzalo, 2026-12-24). Los nombres van en las líneas que hagan falta y la primera medición se corre
#' solo lo que les falte.
#' @return Lista con lo que usa `.lam_laminas_serie_lineas` (`x_eje`, `XS`, `yv`...) más las filas, o `NULL` si no cabe.
#' @keywords internal
.lam_serie_tabla_geo <- function(espec) {
  C <- function(v) as.numeric(unlist(.std_comp("serie_tabla", v))); g_ <- .std_geom; ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der")
  K <- length(espec$periodos); S <- length(espec$series); x_eje <- ml + 0.6; x_fin <- fin - 0.1
  orilla <- .lam_serie_lineas_orilla(espec$periodos, (x_fin - x_eje) / K)
  w_cif <- max(.lam_ancho_tinta(espec$textos, C("cifra_pt"))); x_nom <- ml + C("marca"); aire <- 0.2
  ytop <- g_("zona_datos_y0") + (if (nzchar(espec$rotulo %||% "")) 0.15 else 0.05)
  mejor <- NULL
  for (pt in C("nombre_pt")) for (lineas in 1:3) {
    # La columna más angosta con los nombres en esas líneas y ninguna palabra partida; si sobra sitio antes de la primera
    # cifra, lo toma.
    anchos <- seq(1, C("nombre_max"), by = 0.1); palabra <- max(.lam_ancho_tinta(unlist(strsplit(espec$series, "\\s+")), pt))
    caben <- vapply(anchos, function(w) w >= palabra && max(.lam_lineas_tinta(espec$series, w + 0.22, pt)) <= lineas, TRUE); if (!any(caben)) next
    x1 <- max(x_eje + orilla, x_nom + anchos[which(caben)[1]] + aire + w_cif / 2); w_nom <- x1 - w_cif / 2 - aire - x_nom
    XS <- seq(x1, x_fin - orilla, length.out = K); paso <- XS[2] - XS[1]; if (paso < w_cif + 0.12) next
    w_per <- min(2.6, paso - 0.1); pt_per <- 12; lin_per <- max(.lam_lineas_tinta(espec$periodos, w_per, pt_per, TRUE))
    if (lin_per > 2L) { pt_per <- 10.5; lin_per <- max(.lam_lineas_tinta(espec$periodos, w_per, pt_per, TRUE)) }
    if (lin_per > 2L) next
    h_per <- lin_per * pt_per * 1.2 / 72
    h_fila <- max(C("fila"), max(.lam_lineas_tinta(espec$series, w_nom + 0.22, pt)) * pt * 1.2 / 72 + 0.04)
    y_filas <- g_("contenido_y1") - S * h_fila; y_per <- y_filas - h_per - 0.08; ybot <- y_per - 0.08; alto <- ybot - ytop
    if (alto < C("grafico_min")) next
    # Pierde lo que se corre la primera medición, lo que le falta al gráfico para su alto cómodo, que pesa más, y la letra.
    pierde <- (x1 - x_eje - orilla) + 3 * max(0, C("grafico_comodo") - alto) + 0.2 * (max(C("nombre_pt")) - pt)
    if (is.null(mejor) || pierde < mejor$pierde - 1e-9) {
      mejor <- list(pierde = pierde, XS = XS, paso = paso, w_per = w_per, pt_per = pt_per, lin_per = lin_per, h_per = h_per, y_per = y_per, ybot = ybot,
                    pt = pt, w_nom = w_nom, h_fila = h_fila, y_filas = y_filas)
    }
  }
  if (is.null(mejor)) return(NULL)
  eje <- .lam_serie_tabla_eje(espec); lo <- eje[["lo"]]; hi <- eje[["hi"]]; ybot <- mejor$ybot
  c(mejor, list(eje = eje, ml = ml, fin = fin, x_eje = x_eje, x_fin = x_fin, x_nom = x_nom, w_cif = w_cif, ytop = ytop,
                yv = function(p) ybot - (ybot - ytop) * (p - lo) / (hi - lo)))
}

#' Dibuja la tabla de cifras: trazo y nombre de cada serie y sus valores bajo cada medición
#' @keywords internal
.lam_serie_tabla_dibujar <- function(lz, espec, G) {
  C <- function(v) .std_comp("serie_tabla", v); azul <- .std_color("azul"); y <- G$y_filas
  for (k in seq_along(espec$series)) {
    h <- G$h_fila; yc <- y + h / 2
    if (k %% 2L == 1L) .lam_caja(lz, G$ml, y, G$fin - G$ml, h, .std_comp("tabla_radar", "cebra"), nombre = "serie:cebra", borde = NA)
    .lam_ln_linea(lz, G$ml + 0.06, yc, G$ml + C("marca") - 0.08, yc, espec$colores[k], pt = 2.6, nombre = "serie:leyenda_linea")
    .lam_ln_circulo(lz, G$ml + (C("marca") - 0.02) / 2, yc, 0.06, espec$colores[k], borde = .std_color("tarjeta_fondo"), pt = 1.2, nombre = "serie:leyenda_punto")
    .lam_txt(lz, espec$series[k], G$x_nom - 0.1, y, G$w_nom + 0.25, h, G$pt, azul, nombre = "leyenda:texto", anclaje = "ctr")
    for (i in seq_along(espec$periodos)) if (nzchar(espec$textos[i, k])) {
      .lam_txt(lz, espec$textos[i, k], G$XS[i] - G$w_cif / 2 - 0.12, y, G$w_cif + 0.24, h, C("cifra_pt"), azul, align = "center", nombre = "serie:cifra", anclaje = "ctr")
    }
    y <- y + h
  }
  invisible(lz)
}
