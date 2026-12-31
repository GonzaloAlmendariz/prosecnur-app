# =============================================================================
# lamina_histograma_grupos.R — histograma por grupos en piezas nativas (lámina 81 del recetario)
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. El histograma de una serie ya era
# nativo (`.lam_laminas_histograma`); el apilado por grupos salía como el ggplot de `graficar_histograma()` convertido
# por rvg. Aquí se dibuja lo mismo que ese gráfico (graficos_histograma_grupos.R, el estándar de Ing. Civil): la
# composición del público arriba ("Hombre 46%, Mujer 51%"), una columna por valor apilada por grupo con el primer
# grupo arriba, sobre cada columna una línea por grupo con su frecuencia y su porcentaje dentro de la columna, los
# valores debajo y la leyenda al pie. Las cifras son las que calcula el graficador, no se recalculan.

#' Especificación del histograma por grupos a partir de la tabla del graficador
#'
#' @param tab Tabla larga del graficador (`.bin`, `.grupo`, `n`, `.valor`, `.label`).
#' @param top_data Rótulos de la cima por columna (`.bin`, `.label_top`), o `NULL`.
#' @param colores Colores por grupo, con nombre.
#' @param resumen Composición del público ("Hombre 46%, Mujer 51%"), o `NULL`.
#' @param segmento `TRUE` cuando las cifras van dentro de cada segmento (`posicion_etiquetas = "segmento"`).
#' @return Lista `histograma_grupos/1`, o `NULL` sin grupo ni columnas.
#' @keywords internal
.espec_histograma_grupos <- function(tab, top_data, colores, grupos, resumen = NULL, segmento = FALSE, mostrar_valores = TRUE,
                                     mostrar_leyenda = TRUE) {
  if (!is.data.frame(tab) || !nrow(tab) || length(grupos) < 1L) return(NULL)
  bins <- levels(droplevels(factor(tab$.bin, levels = levels(tab$.bin))))
  if (!length(bins)) return(NULL)
  celda <- function(col) {
    m <- matrix(0, nrow = length(bins), ncol = length(grupos), dimnames = list(bins, grupos))
    i <- match(as.character(tab$.bin), bins); j <- match(as.character(tab$.grupo), grupos); ok <- !is.na(i) & !is.na(j)
    m[cbind(i[ok], j[ok])] <- as.numeric(col[ok]); m
  }
  valores <- celda(tab$.valor); valores[!is.finite(valores)] <- 0
  cima <- rep("", length(bins))
  if (isTRUE(mostrar_valores) && is.data.frame(top_data) && nrow(top_data)) {
    k <- match(bins, as.character(top_data$.bin)); cima[!is.na(k)] <- as.character(top_data$.label_top[k[!is.na(k)]])
  }
  dentro <- NULL
  if (isTRUE(mostrar_valores) && isTRUE(segmento)) {
    dentro <- matrix("", nrow = length(bins), ncol = length(grupos), dimnames = list(bins, grupos))
    lab <- celda(seq_len(nrow(tab))); dentro[] <- ifelse(lab > 0 & tab$n[pmax(1, lab)] > 0, as.character(tab$.label[pmax(1, lab)]), "")
  }
  list(version = "histograma_grupos/1", tipo = "histograma_grupos", rotulos = bins, grupos = as.character(grupos),
       colores = unname(as.character(colores[grupos])), valores = valores, casos = celda(tab$n), cima = cima, dentro = dentro,
       resumen = trimws(as.character(resumen %||% "")[1]), leyenda = isTRUE(mostrar_leyenda) && length(grupos) > 1L)
}

#' Reparto de la lámina: resumen arriba, cuerpo de las cifras, alto de las columnas y leyenda
#' @keywords internal
.lam_histograma_grupos_geo <- function(espec) {
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  x <- ml + .LAM_SANGRIA_TXT; w <- W - mr - .LAM_SANGRIA_TXT - x
  n <- length(espec$rotulos); wcol <- w / n
  # El resumen arriba, centrado, en las líneas que pida.
  h_res <- if (nzchar(espec$resumen %||% "")) .lam_lineas_tinta(espec$resumen, w, 13, TRUE) * 13 * 1.2 / 72 + 0.12 else 0
  # Las cifras de la cima: de 12 a 9 pt hasta que su línea más ancha quepa en la columna.
  lineas <- strsplit(espec$cima, "\n", fixed = TRUE)
  pt <- 12
  for (pt in c(12, 11, 10, 9)) if (all(.lam_ancho_tinta(unlist(lineas), pt, TRUE) <= wcol - 0.08)) break
  h_cima <- vapply(lineas, function(l) if (length(l) && any(nzchar(l))) length(l) * pt * 1.2 / 72 else 0, 0)
  ley <- if (isTRUE(espec$leyenda)) .lam_leyenda_plan_lamina(espec$grupos, (ml + W - mr) / 2) else NULL
  h_ley <- if (is.null(ley)) 0 else 0.3 * length(ley$filas) + 0.1
  y_ley <- yf - h_ley + 0.05
  y_rot <- yf - h_ley - 0.32
  yb <- y_rot - 0.06
  y_top <- yt + h_res
  tot <- rowSums(espec$valores); vmax <- max(tot, 0)
  # Alto de las columnas: el mayor que deja la cifra de cada una dentro de la zona.
  hb <- yb - y_top
  if (vmax > 0) for (k in which(tot > 0)) hb <- min(hb, (yb - y_top - .LAM_HIST_AIRE - h_cima[k]) * vmax / tot[k])
  list(x = x, w = w, wcol = wcol, pt = pt, h_cima = h_cima, h_res = h_res, ley = ley, y_ley = y_ley, y_rot = y_rot, yb = yb,
       y_top = y_top, hb = max(0, hb), vmax = vmax, tot = tot)
}

#' ¿El histograma por grupos cabe? De 2 a 30 valores, rótulos del eje en su columna y columnas de al menos 1 in de alto
#' @keywords internal
.lam_histograma_grupos_cabe <- function(espec) {
  if (!identical(espec$tipo, "histograma_grupos")) return(FALSE)
  n <- length(espec$rotulos); if (n < 1L || n > 30L) return(FALSE)
  geo <- .lam_histograma_grupos_geo(espec)
  all(.lam_ancho_tinta(espec$rotulos, 11, FALSE) <= geo$wcol - 0.04) &&
    all(.lam_ancho_tinta(unlist(strsplit(espec$cima, "\n", fixed = TRUE)), geo$pt, TRUE) <= geo$wcol - 0.08) &&
    geo$hb >= 1 && (is.null(geo$ley) || length(geo$ley$filas) <= 3L)
}

#' Lámina del histograma por grupos (lámina 81 del recetario), en piezas nativas
#' @keywords internal
.lam_laminas_histograma_grupos <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                           layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der"); yt <- g_("zona_datos_y0")
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  geo <- .lam_histograma_grupos_geo(espec); V <- espec$valores; n <- nrow(V); G <- ncol(V)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  if (geo$h_res > 0) .lam_txt(lz, espec$resumen, geo$x, yt - 0.05, geo$w, geo$h_res, 13, azul, bold = TRUE, align = "center",
                              nombre = "histograma_grupos:resumen")
  wb <- geo$wcol * 0.78
  for (k in seq_len(n)) {
    xk <- geo$x + (k - 1) * geo$wcol; xb <- xk + (geo$wcol - wb) / 2
    # El primer grupo va arriba: se apila desde la base con el último.
    y <- geo$yb
    for (j in rev(seq_len(G))) {
      hj <- if (geo$vmax > 0) geo$hb * V[k, j] / geo$vmax else 0
      if (hj <= 0) next
      .lam_caja(lz, xb, y - hj, wb, hj, espec$colores[j], nombre = "histograma_grupos:segmento")
      if (!is.null(espec$dentro) && nzchar(espec$dentro[k, j]) && hj >= 0.3 &&
          .lam_ancho_tinta(espec$dentro[k, j], 10, TRUE) <= wb - 0.06) {
        .lam_tyc_txt(lz, espec$dentro[k, j], xb + wb / 2, y - hj / 2, wb - 0.04, 10, .lam_texto_sobre(espec$colores[j]), bold = TRUE,
                     align = "center", nombre = "histograma_grupos:cifra_segmento")
      }
      y <- y - hj
    }
    if (nzchar(espec$cima[k])) {
      lin <- strsplit(espec$cima[k], "\n", fixed = TRUE)[[1]]
      .lam_txt(lz, paste(lin, collapse = "\n"), xk, y - .LAM_HIST_AIRE - geo$h_cima[k] - 0.05, geo$wcol, geo$h_cima[k] + 0.1, geo$pt, azul,
               bold = TRUE, align = "center", nombre = "histograma_grupos:cifra", una_linea = TRUE)
    }
    .lam_txt(lz, espec$rotulos[k], xk, geo$y_rot, geo$wcol, 0.3, 11, suave, align = "center", nombre = "histograma_grupos:valor")
  }
  .lam_linea(lz, geo$x, geo$yb, geo$x + geo$w, geo$yb, tenue, pt = 0.75, nombre = "histograma_grupos:base")
  if (!is.null(geo$ley)) .lam_leyenda(lz, geo$y_ley, espec$grupos, espec$colores, centrar_en = (ml + W - mr) / 2)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:histograma_grupos")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' La especificación del histograma por grupos si su lámina nativa cabe; si no, `NULL` (sigue el gráfico del graficador)
#' @keywords internal
.espec_histograma_grupos_si_cabe <- function(...) {
  e <- tryCatch(.espec_histograma_grupos(...), error = function(err) NULL)
  if (!is.null(e) && isTRUE(.lam_histograma_grupos_cabe(e))) e else NULL
}
