# =============================================================================
# lamina_serie_lineas.R — serie temporal en piezas nativas (lámina 88 del recetario; ADR 0093, N6)
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. La serie de tres o más mediciones salía
# como el ggplot del recetario convertido por rvg dentro del marco de la lámina, y con tres series sus cifras se
# encimaban (E2 de docs/qa/catalogo-desbordes-graficos-2026-12-19.md). Aquí se dibuja con las piezas de la línea por
# nivel (lamina_lineas_nivel.R): guías y cifras del eje, una línea por serie con su punto en cada medición, la cifra de
# cada punto en el primer lugar libre (sin pisar líneas, puntos ni otra cifra), las mediciones bajo el eje y la leyenda
# al pie con la muestra de línea y punto de cada serie.
#
# El eje va de un múltiplo de 10 bajo el mínimo a uno sobre el máximo, con 8 puntos de aire, como la serie de dos
# mediciones (`.espec_serie_dos`) y `.serie_recetario`: el eje X es categórico y ordenado, no una fecha.
#
# También vive aquí la medida de los rótulos de las mediciones de la serie de dos (lámina 87): "Estudiantes 2021" no
# cabía en su caja de 1 in y la lámina caía al gráfico de respaldo.

#' Caja de los rótulos de las mediciones en la serie de dos (lámina 87): hasta 2.6 in y dos líneas a 14 pt
#' @return Lista `w` (ancho de la caja), `h` (alto), `lineas` y `baja` (lo que el gráfico sube para dejarles lugar).
#' @keywords internal
.lam_serie2_periodos_geo <- function(espec) {
  per <- as.character(espec$periodos %||% character(0))
  if (!length(per)) return(list(w = 1, h = 0.3, lineas = 1L, baja = 0))
  w <- min(2.6, max(1, max(.lam_ancho_tinta(per, 14, TRUE)) + 0.3))
  lineas <- max(.lam_lineas_tinta(per, w, 14, TRUE))
  list(w = w, h = lineas * 14 * 1.2 / 72 + 0.1, lineas = as.integer(lineas), baja = (lineas - 1L) * 14 * 1.2 / 72)
}

#' Dónde van las dos mediciones de la serie de dos (lámina 87): el gráfico ocupa la lámina de margen a margen
#'
#' La primera cifra empieza en el margen y, tras la última medición, queda el sitio que mide el nombre más largo con su
#' cifra. Con distancias fijas el gráfico empezaba a 3.7 in del borde (Gonzalo, 2026-12-24).
#' @param pg Medida de los rótulos de las mediciones (`.lam_serie2_periodos_geo`).
#' @return Lista `x1`, `x2` y `w_final` (ancho de la caja del nombre con su cifra final).
#' @keywords internal
.lam_serie2_x <- function(espec, pg) {
  g_ <- .std_geom; fin <- g_("ancho") - g_("margen_der")
  w_final <- max(1, max(.lam_ancho_txt(paste(espec$series, espec$cifras2), 13, TRUE)) + 0.25)
  list(x1 = g_("margen_izq") + 1.55, x2 = fin - max(w_final + 0.2, pg$w / 2), w_final = w_final)
}

#' Especificación de una serie de varias mediciones para su lámina nativa
#'
#' @param df Tabla preparada de la serie (`.serie`, `.periodo`, `.y`), como la de `.espec_serie_dos`.
#' @param cifras `FALSE` cuando el graficador apaga las cifras (más series que `max_series_con_cifras`).
#' @param tabla `TRUE` si el gráfico pide sus cifras: las que no caben junto a los puntos van en la tabla (lamina_serie_tabla.R).
#' @param rotulo Indicador que va sobre la zona de datos ("Top Two Box"), o `NULL`.
#' @return Lista `serie_lineas/1`; `NULL` si no hay dos mediciones con algún valor.
#' @keywords internal
.espec_serie_lineas <- function(df, colores, decimales = 0L, limite_y = NULL, cifras = TRUE, rotulo = NULL, tabla = cifras) {
  periodos <- levels(df$.periodo); series <- levels(droplevels(factor(df$.serie)))
  if (length(periodos) < 2L || !length(series)) return(NULL)
  v <- vapply(series, function(s) vapply(periodos, function(p) {
    x <- df$.y[as.character(df$.serie) == s & as.character(df$.periodo) == p]; if (length(x) == 1L) x else NA_real_
  }, 0), numeric(length(periodos)))
  v <- matrix(v, nrow = length(periodos), dimnames = list(periodos, series))
  if (!any(is.finite(v))) return(NULL)
  dec <- suppressWarnings(as.integer(decimales)[1]); if (!is.finite(dec) || dec < 0L) dec <- 0L
  lim <- suppressWarnings(as.numeric(limite_y))
  declarado <- length(lim) == 2L && all(is.finite(lim))
  if (!declarado) {
    lim <- c(max(0, floor((min(v, na.rm = TRUE) - 8) / 10) * 10), min(100, ceiling((max(v, na.rm = TRUE) + 8) / 10) * 10))
  }
  if (lim[2] <= lim[1]) lim[2] <- lim[1] + 10
  # Guías cada 10 puntos; con más de 60 de rango, cada 20, y el tope sube (o el piso baja) hasta caer en una guía.
  paso <- if (diff(lim) > 60) 20 else 10
  if (diff(lim) %% paso != 0) { if (lim[1] + ceiling(diff(lim) / paso) * paso <= 100) lim[2] <- lim[1] + ceiling(diff(lim) / paso) * paso else lim[1] <- lim[2] - ceiling(diff(lim) / paso) * paso }
  cf <- matrix(ifelse(is.finite(v), .pulso_fmt_pct_half_up(v, dec, escala = 1), ""), nrow = nrow(v), dimnames = dimnames(v))
  rotulo <- trimws(as.character(rotulo %||% "")[1]); if (is.na(rotulo)) rotulo <- ""
  list(version = "serie_lineas/1", tipo = "serie_lineas", periodos = periodos, series = series,
       colores = unname(colores[series]), valores = v, cifras = if (isTRUE(cifras)) cf else NULL, textos = if (isTRUE(tabla)) cf else NULL,
       eje = c(lo = lim[1], hi = lim[2], paso = paso), eje_declarado = declarado, rotulo = rotulo)
}

#' Sitio que la primera y la última medición dejan hasta el borde del gráfico
#'
#' La mitad de su rótulo, y al menos lo que pide una cifra al costado del punto: la línea ocupa el ancho, como en la
#' línea por nivel. Centrar cada medición en su tramo dejaba, con tres, 2 in vacías a cada lado (Gonzalo, 2026-12-24).
#' @param tramo Ancho del gráfico entre el número de mediciones: con muchas, el sitio no pasa de medio tramo.
#' @keywords internal
.lam_serie_lineas_orilla <- function(periodos, tramo) {
  min(tramo / 2, max(0.55, min(2.6, max(.lam_ancho_tinta(periodos, 12, TRUE)) + 0.3) / 2))
}

#' Reparto de la lámina de la serie: leyenda, mediciones, eje y posición de cada medición
#' @return Lista con la geometría que usan la compuerta y el dibujo.
#' @keywords internal
.lam_serie_lineas_geo <- function(espec) {
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  K <- length(espec$periodos)
  x_eje <- ml + 0.6; x_fin <- W - mr - 0.1
  # El rótulo de cada medición tiene su tramo del eje; con pocas mediciones, hasta 2.6 in.
  orilla <- .lam_serie_lineas_orilla(espec$periodos, (x_fin - x_eje) / K)
  XS <- seq(x_eje + orilla, x_fin - orilla, length.out = K); paso <- XS[2] - XS[1]
  w_per <- min(2.6, paso - 0.1); pt_per <- 12
  lin_per <- max(.lam_lineas_tinta(espec$periodos, w_per, pt_per, TRUE))
  if (lin_per > 2L) { pt_per <- 10.5; lin_per <- max(.lam_lineas_tinta(espec$periodos, w_per, pt_per, TRUE)) }
  h_per <- lin_per * pt_per * 1.2 / 72
  ley <- .lam_leyenda_plan_lamina(espec$series, (ml + W - mr) / 2)
  h_ley <- 0.3 * length(ley$filas)
  y_ley <- yf - h_ley
  y_per <- y_ley - 0.18 - h_per
  ybot <- y_per - 0.1
  ytop <- yt + (if (nzchar(espec$rotulo %||% "")) 0.15 else 0.05)
  lo <- espec$eje[["lo"]]; hi <- espec$eje[["hi"]]
  list(x_eje = x_eje, x_fin = x_fin, XS = XS, paso = paso, w_per = w_per, pt_per = pt_per, lin_per = lin_per, h_per = h_per,
       ley = ley, y_ley = y_ley, y_per = y_per, ybot = ybot, ytop = ytop, yv = function(p) ybot - (ybot - ytop) * (p - lo) / (hi - lo))
}

#' Ubica la cifra de cada punto en el primer lugar libre: su lado, los costados, las diagonales y más lejos
#'
#' Libre es dentro del área del gráfico, sin pisar otra cifra, un punto ni el trazo de una línea. En cada medición la
#' serie más alta prueba primero arriba y la más baja abajo. Si una cifra no encuentra lugar a ese cuerpo, se prueba
#' uno menor (12, 11, 10 pt).
#' @return Lista `size` y `cifras` (data.frame `i`, `k`, `xc`, `yc`, `w`, `lab`); `NULL` si no hay cifras.
#' @keywords internal
.lam_serie_lineas_cifras <- function(espec, geo) {
  if (is.null(espec$cifras)) return(NULL)
  V <- espec$valores; K <- nrow(V); S <- ncol(V); XS <- geo$XS; yv <- geo$yv
  segmentos <- do.call(rbind, lapply(seq_len(S), function(k) {
    ok <- which(is.finite(V[-K, k]) & is.finite(V[-1, k]))
    if (!length(ok)) return(NULL)
    data.frame(x1 = XS[ok], y1 = yv(V[ok, k]), x2 = XS[ok + 1L], y2 = yv(V[ok + 1L, k]))
  }))
  pts <- which(is.finite(V), arr.ind = TRUE)
  puntos <- data.frame(x = XS[pts[, 1]], y = yv(V[pts]))
  probar <- function(size) {
    H <- size * 1.15 / 72; ocupado <- list(); out <- list()
    libre <- function(r) {
      if (r[1] < geo$x_eje + 0.02 || r[3] > geo$x_fin || r[2] < geo$ytop - 0.3 || r[4] > geo$ybot - 0.04) return(FALSE)
      for (o in ocupado) if (r[1] < o[3] + 0.04 && o[1] < r[3] + 0.04 && r[2] < o[4] + 0.03 && o[2] < r[4] + 0.03) return(FALSE)
      dx <- pmax(r[1] - puntos$x, 0, puntos$x - r[3]); dy <- pmax(r[2] - puntos$y, 0, puntos$y - r[4])
      if (any(sqrt(dx^2 + dy^2) < 0.1)) return(FALSE)
      t <- seq(0, 1, length.out = 40)
      for (q in seq_len(NROW(segmentos))) {
        sx <- segmentos$x1[q] + t * (segmentos$x2[q] - segmentos$x1[q]); sy <- segmentos$y1[q] + t * (segmentos$y2[q] - segmentos$y1[q])
        if (any(sx > r[1] - 0.03 & sx < r[3] + 0.03 & sy > r[2] - 0.03 & sy < r[4] + 0.03)) return(FALSE)
      }
      TRUE
    }
    todos <- TRUE
    for (i in seq_len(K)) {
      orden <- order(-V[i, ], na.last = NA)
      for (pos in seq_along(orden)) {
        k <- orden[pos]; lab <- espec$cifras[i, k]; if (!nzchar(lab)) next
        x <- XS[i]; y <- yv(V[i, k]); w <- .lam_ancho_tinta(lab, size, TRUE)
        s_v <- if (pos < length(orden) || pos == 1L) -1 else 1   # la más baja prueba primero abajo
        d <- H / 2 + 0.12; lado <- w / 2 + 0.16
        cand <- list(c(0, s_v * d), c(lado, 0), c(-lado, 0), c(lado, s_v * d), c(-lado, s_v * d), c(0, -s_v * d),
                     c(lado, -s_v * d), c(-lado, -s_v * d), c(0, s_v * 2 * d), c(0, -s_v * 2 * d),
                     c(lado + 0.15, s_v * d), c(-lado - 0.15, s_v * d), c(lado + 0.15, -s_v * d), c(-lado - 0.15, -s_v * d),
                     c(lado, s_v * 2 * d), c(-lado, s_v * 2 * d), c(lado, -s_v * 2 * d), c(-lado, -s_v * 2 * d))
        hecho <- FALSE
        for (cd in cand) {
          r <- c(x + cd[1] - w / 2, y + cd[2] - H / 2, x + cd[1] + w / 2, y + cd[2] + H / 2)
          if (libre(r)) { hecho <- TRUE; break }
        }
        if (!hecho) { todos <- FALSE; cd <- cand[[1]]; r <- c(x - w / 2, y + cd[2] - H / 2, x + w / 2, y + cd[2] + H / 2) }
        ocupado[[length(ocupado) + 1L]] <- r
        out[[length(out) + 1L]] <- data.frame(i = i, k = k, xc = (r[1] + r[3]) / 2, yc = (r[2] + r[4]) / 2, w = w, lab = lab,
                                              stringsAsFactors = FALSE)
      }
    }
    list(size = size, cifras = do.call(rbind, out), todos = todos)
  }
  res <- NULL
  for (size in c(12, 11, 10)) { res <- probar(size); if (isTRUE(res$todos)) break }
  res
}

#' ¿La serie cabe en su lámina nativa? Hasta 8 series y 12 mediciones, rótulos en dos líneas y alto para el gráfico
#' @keywords internal
.lam_serie_lineas_cabe <- function(espec) {
  if (!identical(espec$tipo, "serie_lineas")) return(FALSE)
  K <- length(espec$periodos); S <- length(espec$series)
  if (K < 2L || K > 12L || S < 1L) return(FALSE)
  if (.lam_serie_tabla_aplica(espec)) return(TRUE)   # las cifras en su tabla (lamina_serie_tabla.R)
  if (S > 8L) return(FALSE)
  geo <- .lam_serie_lineas_geo(espec)
  geo$lin_per <= 2L && length(geo$ley$filas) <= 3L && isTRUE(geo$ley$cabe %||% TRUE) && geo$ybot - geo$ytop >= 2
}

#' Lámina de una serie de varias mediciones (lámina 88 del recetario, recetario_m3c.R:66-73), en piezas nativas
#' @keywords internal
.lam_laminas_serie_lineas <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                      layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der"); yt <- g_("zona_datos_y0")
  azul <- .std_color("azul"); tenue <- .std_color("texto_tenue"); fondo <- .std_color("tarjeta_fondo")
  con_tabla <- .lam_serie_tabla_aplica(espec)   # las cifras y la leyenda, en la tabla bajo el gráfico (lamina_serie_tabla.R)
  geo <- if (con_tabla) .lam_serie_tabla_geo(espec) else .lam_serie_lineas_geo(espec); yv <- geo$yv; XS <- geo$XS
  V <- espec$valores; K <- nrow(V); S <- ncol(V)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  # El indicador de la serie ("Top Two Box") sobre la zona de datos, donde lo pone la lámina 88 (recetario_m3c.R:71).
  if (nzchar(espec$rotulo %||% "")) .lam_txt(lz, espec$rotulo, ml, yt - 0.25, W - ml - mr, 0.26, 10, .std_color("texto_suave"), bold = TRUE,
                                             nombre = "serie:rotulo")
  eje <- geo$eje %||% espec$eje; lo <- eje[["lo"]]; hi <- eje[["hi"]]; paso <- eje[["paso"]]
  for (gv in seq(lo, hi, by = paso)) {
    .lam_caja(lz, geo$x_eje, yv(gv) - 0.003, geo$x_fin - geo$x_eje, 0.006, .std_color("filete"), nombre = "serie:guia")
    .lam_tyc_txt(lz, paste0(format(gv, trim = TRUE), "%"), geo$x_eje - 0.08, yv(gv), 0.5, 10, tenue, align = "right", nombre = "serie:eje")
  }
  for (k in seq_len(S)) for (i in seq_len(K - 1L)) {
    if (is.finite(V[i, k]) && is.finite(V[i + 1L, k])) .lam_ln_linea(lz, XS[i], yv(V[i, k]), XS[i + 1L], yv(V[i + 1L, k]), espec$colores[k], pt = 2.6, nombre = "serie:linea")
  }
  for (k in seq_len(S)) for (i in seq_len(K)) {
    if (is.finite(V[i, k])) .lam_ln_circulo(lz, XS[i], yv(V[i, k]), 0.075, espec$colores[k], borde = fondo, pt = 1.6, nombre = "serie:punto")
  }
  cf <- if (!con_tabla) .lam_serie_lineas_cifras(espec, geo)
  if (!is.null(cf) && NROW(cf$cifras)) for (q in seq_len(nrow(cf$cifras))) {
    r <- cf$cifras[q, ]
    .lam_tyc_txt(lz, r$lab, r$xc, r$yc, r$w + 0.04, cf$size, espec$colores[r$k], bold = TRUE, align = "center", nombre = "serie:cifra")
  }
  for (i in seq_len(K)) {
    .lam_txt(lz, espec$periodos[i], XS[i] - geo$w_per / 2 - 0.1, geo$y_per - 0.05, geo$w_per + 0.2, geo$h_per + 0.1, geo$pt_per, azul,
             bold = TRUE, align = "center", nombre = "serie:periodo")
  }
  if (con_tabla) .lam_serie_tabla_dibujar(lz, espec, geo)
  # Leyenda al pie: la muestra de cada serie es su trazo con el punto, en el ancho del cuadro de la leyenda.
  pl <- if (con_tabla) list(filas = list()) else geo$ley; y <- geo$y_ley
  for (r in seq_along(pl$filas)) {
    x <- .leyenda_x_fila(pl$totales[r], (ml + W - mr) / 2, ml, W - mr)
    for (k in pl$filas[[r]]) {
      .lam_ln_linea(lz, x - 0.02, y + 0.15, x + 0.2, y + 0.15, espec$colores[k], pt = 2.6, nombre = "serie:leyenda_linea")
      .lam_ln_circulo(lz, x + 0.09, y + 0.15, 0.06, espec$colores[k], borde = fondo, pt = 1.2, nombre = "serie:leyenda_punto")
      .lam_txt(lz, espec$series[k], x + 0.2, y, pl$anchos[k] + 0.3, 0.3, pl$size, azul, nombre = "leyenda:texto")
      x <- x + pl$items[k] + pl$gaps[r]
    }
    y <- y + 0.3
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:serie")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' La especificación nativa de una serie: pendientes si son dos mediciones y caben; si no, líneas si caben; si no, `NULL`
#' @keywords internal
.espec_serie_elegir <- function(df, colores, decimales = 0L, limite_y = NULL, cifras = TRUE, rotulo = NULL, tabla = cifras) {
  e2 <- .espec_serie_dos(df, colores, decimales, limite_y)
  if (!is.null(e2) && isTRUE(cifras) && isTRUE(.lam_numericos_cabe(e2))) return(e2)
  en <- .espec_serie_lineas(df, colores, decimales, limite_y, cifras = cifras, rotulo = rotulo, tabla = tabla)
  if (!is.null(en) && isTRUE(.lam_serie_lineas_cabe(en))) en else NULL
}
