# =============================================================================
# lamina_numericos.R — gráficos de números del recetario, con formas nativas (ADR 0093, N4)
# =============================================================================
#
# Histograma (lámina 79, recetario_graficos2.R:4-18): lo dibuja graficador_histograma_lamina.R, con
# las barras contiguas sobre su base y la mediana como línea fina rotulada (revisión del PPT v7 de CCSS).

#' Lámina de un histograma (lámina 79 del recetario)
#' @keywords internal
.lam_laminas_histograma <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                    layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); ancho <- W - ml - g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  # Barras contiguas, base y la mediana como línea rotulada (graficador_histograma_lamina.R); mismo margen a ambos lados.
  .lam_histograma_distribucion(lz, espec, ml + .LAM_SANGRIA_TXT, yt, W - 2 * (ml + .LAM_SANGRIA_TXT), yf - 0.05)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:histograma")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Columnas de una métrica por grupo (lámina 80, recetario_m3b.R:13-24)
#'
#' Columnas desde cero (guía 4.4) hasta 3.3 in, de 56 % de su paso, sobre un filete; la cifra a 16 pt en
#' negrita y, encima, los casos del grupo en gris claro; el rótulo del grupo debajo, a 12 pt en negrita.
#' @keywords internal
.lam_columnas_metrica <- function(lz, espec, x0, ybase, wv, hmax = 3.3, unidad_n = "respuestas", encabezado = NULL) {
  azul <- .std_color("azul"); tenue <- .std_color("texto_tenue")
  k <- length(espec$valores); paso <- wv / k; wcol <- paso * 0.56
  hi <- ceiling(max(espec$valores, na.rm = TRUE) * 1.1); if (!is.finite(hi) || hi <= 0) hi <- 1
  .lam_caja(lz, x0 - 0.1, ybase, wv + 0.2, 0.012, tenue, nombre = "numerico:base")
  if (!is.null(encabezado) && nzchar(encabezado)) {
    .lam_txt(lz, encabezado, x0 - 0.1, ybase - hmax - 0.75, 4, 0.26, 10, .std_color("texto_suave"), bold = TRUE, nombre = "numerico:encabezado")
  }
  for (i in seq_len(k)) {
    v <- espec$valores[i]; hk <- if (is.finite(v) && v > 0) hmax * v / hi else 0
    xk <- x0 + (i - 1) * paso + (paso - wcol) / 2
    if (hk > 0) .lam_caja(lz, xk, ybase - hk, wcol, hk, azul, nombre = "numerico:columna")
    .lam_txt(lz, espec$cifras[i], xk - 0.3, ybase - hk - 0.42, wcol + 0.6, 0.36, 16, azul, bold = TRUE, align = "center", nombre = "numerico:cifra")
    if (is.finite(espec$n[i])) {
      .lam_txt(lz, sprintf("%s %s", format(round(espec$n[i]), big.mark = ",", trim = TRUE), unidad_n), xk - 0.4, ybase - hk - 0.68,
               wcol + 0.8, 0.26, 10, tenue, align = "center", nombre = "numerico:casos")
    }
    wr <- min(wcol + 0.8, paso - 0.05)   # el rótulo no pisa al del grupo vecino (verificador de N4)
    .lam_txt(lz, espec$rotulos[i], xk + wcol / 2 - wr / 2, ybase + 0.1, wr, .lam_alto_txt(espec$rotulos[i], wr, 12, TRUE), 12, azul,
             bold = TRUE, align = "center", nombre = "numerico:rotulo")
  }
  invisible(lz)
}

#' Lámina de un indicador numérico por grupo (lámina 80 del recetario)
#' @keywords internal
.lam_laminas_numerico <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, unidad_n = "respuestas",
                                  encabezado = NULL, layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); ancho <- g_("ancho") - ml - g_("margen_der")
  if (identical(espec$forma, "filas")) return(.lam_laminas_numerico_filas(doc, espec, titulo, ante, base, folio, sub, unidad_n, encabezado, layout, master, por_lamina))   # lamina_numericos_muchos.R
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  # El encabezado («Media») va 0.35 bajo la zona de datos: en la lámina de siempre manda el alto del recetario (3.3);
  # con una narrativa arriba (N7) la zona baja y las columnas se acortan, sin subir a la franja (verificador de N7).
  yt_ <- .std_geom("zona_datos_y0")
  .lam_columnas_metrica(lz, espec, x0 = ml + 0.6, ybase = 6.05, wv = ancho - 1.2, hmax = min(3.3, 6.05 - 0.75 - (yt_ + 0.35)),
                        unidad_n = unidad_n, encabezado = encabezado)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:numerico")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Paso de las guías de un eje: el menor de 1, 2, 5, 10… que deja a lo sumo 12 guías
#' @keywords internal
.lam_paso_guias <- function(lo, hi) {
  for (p in c(1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000)) if ((hi - lo) / p <= 12) return(p)
  10^ceiling(log10((hi - lo) / 10))
}

#' Lámina de un diagrama de caja por grupo (lámina 81, recetario_m3b.R:27-45)
#'
#' Guías verticales con su valor arriba; por grupo, el rótulo a la derecha, el bigote gris a 1.5 RIC con sus
#' topes, la caja del 50 % central en azul claro con borde azul, la mediana como barra azul, los atípicos como
#' puntos grises y, en la columna de la derecha, la mediana escrita. Leyenda centrada bajo el eje.
#' @param unidad Unidad que acompaña a la mediana («años»); vacía, sólo la cifra.
#' @keywords internal
.lam_laminas_boxplot <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, encabezado = NULL,
                                 unidad = "", etiqueta_caja = "50 % central de los casos", layout = "Graficos2",
                                 master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue"); claro <- .std_color("azul_rango")
  G <- espec$grupos; k <- NROW(G)
  # Como el recetario, el eje va del mínimo al máximo enteros con guías cada paso; con pasos de 5 o más arranca
  # y termina en múltiplos del paso (con rangos grandes salían guías en 59, 1059, 2059…).
  lo <- floor(espec$rango[1]); hi <- ceiling(espec$rango[2]); if (hi <= lo) hi <- lo + 1
  paso <- .lam_paso_guias(lo, hi)
  if (paso >= 5) { lo <- floor(lo / paso) * paso; hi <- ceiling(hi / paso) * paso; paso <- .lam_paso_guias(lo, hi) }
  wr <- .lam_num_ancho_rotulo((espec$todo %||% G)$rotulo, 1.75, 12)   # rótulos largos: la columna crece y el eje cede (lamina_rotulos_numericos.R)
  xl <- .lam_inicio_eje(ml + wr + 0.15, W - mr - 1.7, rotulos = (espec$todo %||% G)$rotulo, pt = 12, bold = TRUE); wr <- xl - ml - 0.15; wl <- W - mr - xl - 1.7; px <- function(v) xl + wl * (v - lo) / (hi - lo); fila <- (yf - yt - 0.9) / k
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  for (v in seq(lo, hi, by = paso)) {
    .lam_caja(lz, px(v), yt + 0.35, 0.006, k * fila, .std_color("filete"), nombre = "boxplot:guia")
    .lam_txt(lz, .lam_num(v), px(v) - 0.45, yt + 0.05, 0.9, 0.24, 10, tenue, align = "center", nombre = "boxplot:eje")
  }
  if (!is.null(encabezado) && nzchar(encabezado)) .lam_txt(lz, encabezado, xl, yt - 0.25, 3, 0.26, 10, suave, bold = TRUE, nombre = "boxplot:encabezado")
  sufijo_mediana <- if (nzchar(unidad)) paste0(" ", unidad) else ""
  for (i in seq_len(k)) {
    yc <- yt + 0.35 + (i - 0.5) * fila; hb <- min(0.42, fila * 0.55)
    hr <- .lam_alto_txt(G$rotulo[i], wr, 12, TRUE)
    .lam_txt(lz, G$rotulo[i], ml, yc - 0.15 - max(0, hr - 0.3) / 2, wr, hr, 12, azul, bold = fila >= 0.4, align = "right", nombre = "boxplot:rotulo")   # con filas juntas, sin negrita, como los demás
    bi <- G$bigote_inf[i]; bs <- G$bigote_sup[i]
    .lam_caja(lz, px(bi), yc - 0.008, max(px(bs) - px(bi), 0.002), 0.016, suave, nombre = "boxplot:bigote")
    .lam_caja(lz, px(bi) - 0.006, yc - hb / 4, 0.012, hb / 2, suave, nombre = "boxplot:tope")
    .lam_caja(lz, px(bs) - 0.006, yc - hb / 4, 0.012, hb / 2, suave, nombre = "boxplot:tope")
    .lam_caja(lz, px(G$q1[i]), yc - hb / 2, max(px(G$q3[i]) - px(G$q1[i]), 0.002), hb, claro, nombre = "boxplot:caja", borde = azul)
    .lam_caja(lz, px(G$mediana[i]) - 0.015, yc - hb / 2, 0.03, hb, azul, nombre = "boxplot:mediana")
    for (o in espec$atipicos[[i]]) .lam_caja(lz, px(o) - 0.045, yc - 0.045, 0.09, 0.09, suave, nombre = "boxplot:atipico", geom = "ellipse")
    .lam_txt(lz, paste0(.cifra_mediana(G$mediana[i], espec$enteros %||% FALSE), sufijo_mediana), W - mr - 1.25, yc - 0.16, 1.25, 0.32, .std_pt("cifra"), azul, bold = TRUE, align = "center",
             nombre = "boxplot:cifra")
  }
  .lam_txt(lz, "Mediana", W - mr - 1.25, yt + 0.03, 1.25, 0.26, 10, azul, bold = TRUE, align = "center", nombre = "boxplot:titulo_columna")
  .lam_leyenda(lz, yf - 0.25, c(etiqueta_caja, "Mediana"), c(claro, azul), centrar_en = xl + wl / 2)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:boxplot")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Tamaño del rótulo de grupo en media y rango: 13 pt como el recetario, o 12 / 11 si a 13 no cabe en dos líneas con
#' sus casos debajo. Antes la regla de «cabe» exigía 13 pt y un rótulo de dos líneas en cinco grupos («Dependiente e
#' independiente») mandaba la lámina entera al gráfico anterior por 0.016 in (pedido de Gonzalo, 2026-10-15: «se ve
#' muy mal, muy simplón y aburrido»). `NA` si ni a 11 pt cabe.
#' @keywords internal
.lam_media_rango_rotulo_pt <- function(rotulos, fila, w = 2.05) {
  for (pt in c(13, 12, 11)) {
    lineas <- vapply(rotulos, function(x) .lam_lineas(x, w, pt, TRUE), 0)
    altos <- vapply(rotulos, function(x) .lam_alto_txt(x, w, pt, TRUE), 0)
    if (all(lineas <= 2) && all(altos + 0.3 <= fila)) return(pt)
  }
  NA_real_
}

#' Lámina de media y rango por grupo (lámina 82, recetario_m3b.R:48-63)
#'
#' Guías verticales cada paso redondo; por grupo, el rótulo en 13 pt y sus casos debajo, la barra delgada del
#' rango en azul claro con sus extremos escritos a los lados, la media como punto azul y «Media N» a la derecha.
#' @param etiqueta_rango Rótulo de la leyenda para la barra; por defecto, según `espec$tipo_rango`.
#' @keywords internal
.lam_laminas_media_rango <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, encabezado = NULL,
                                     unidad_n = "respuestas", etiqueta_rango = NULL, layout = "Graficos2", master = "Office Theme",
                                     por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue"); claro <- .std_color("azul_rango")
  k <- length(espec$media)
  dom <- espec$dominio %||% c(min(espec$inf), max(espec$sup))   # repartido en varias láminas, el eje es uno (lamina_numericos_muchos.R)
  paso <- .lam_paso_guias(dom[1], dom[2])
  lo <- floor(dom[1] / paso) * paso; hi <- ceiling(dom[2] / paso) * paso; if (hi <= lo) hi <- lo + paso
  paso <- .lam_paso_guias(lo, hi)
  # Un extremo justo en el borde del eje no tiene dónde escribirse al costado y se subía encima de la barra: el eje gana
  # un paso de ese lado (abajo, sólo si no cruza el cero).
  if (dom[2] >= hi) hi <- hi + paso
  if (dom[1] <= lo && (lo - paso >= 0 || dom[1] < 0)) lo <- lo - paso
  dn <- if (isTRUE(espec$denso)) .lam_numericos_denso(espec)   # muchos grupos: filas juntas (lamina_numericos_muchos.R)
  wr <- dn$w %||% .lam_num_ancho_rotulo((espec$todo %||% espec)$rotulos, 2.05, 13)   # al cuerpo mayor que puede tocarle; rótulos largos: la columna crece y el eje cede (lamina_rotulos_numericos.R)
  xl <- .lam_inicio_eje(ml + wr + 0.15, W - mr - 1.8, rotulos = (espec$todo %||% espec)$rotulos, pt = 13, bold = TRUE); wr <- xl - ml - 0.15; wl <- W - mr - xl - 1.8
  # Si el mínimo sigue en el borde (el eje no baja de cero), el eje se corre a la derecha lo que mide ese número, que
  # así se escribe a su costado como los demás en vez de subirse encima de la barra.
  if (dom[1] <= lo) { corre <- .lam_ancho_tinta(.lam_num(lo), 10.5) + 0.3; xl <- xl + corre; wl <- wl - corre }
  px <- function(v) xl + wl * (v - lo) / (hi - lo); fila <- (yf - yt - 1.0) / k
  num <- .lam_num
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  for (v in seq(lo, hi, by = paso)) {
    .lam_caja(lz, px(v), yt + 0.35, 0.006, k * fila, .std_color("filete"), nombre = "media_rango:guia")
    .lam_txt(lz, .lam_num(v), px(v) - 0.45, yt + 0.05, 0.9, 0.24, 10, tenue, align = "center", nombre = "media_rango:eje")
  }
  if (!is.null(encabezado) && nzchar(encabezado)) .lam_txt(lz, encabezado, xl, yt - 0.25, wl, 0.26, 10, suave, bold = TRUE, nombre = "media_rango:encabezado")
  if (!is.null(dn)) .lam_txt(lz, "Media", W - mr - 1.25, yt + 0.03, 1.25, 0.26, 10, azul, bold = TRUE, align = "center", nombre = "media_rango:titulo_columna")
  pt_rot <- .lam_media_rango_rotulo_pt(espec$rotulos, fila, wr)
  if (!is.finite(pt_rot)) pt_rot <- 13
  h1 <- .lam_alto_txt("X", wr, pt_rot, TRUE)
  for (i in seq_len(k)) {
    yc <- yt + 0.35 + (i - 0.5) * fila
    hr <- .lam_alto_txt(espec$rotulos[i], wr, pt_rot, TRUE)
    if (!is.null(dn)) .lam_txt(lz, dn$rotulos[i], ml, yc - dn$alto[i] / 2, wr, dn$alto[i], dn$pt, azul, align = "right", nombre = "media_rango:rotulo") else
      .lam_txt(lz, espec$rotulos[i], ml, yc - 0.27 - max(0, hr - h1), wr, hr, pt_rot, azul, bold = TRUE, align = "right", nombre = "media_rango:rotulo")
    if (is.null(dn) && is.finite(espec$n[i])) .lam_txt(lz, sprintf("%s %s", format(round(espec$n[i]), big.mark = ",", trim = TRUE), unidad_n), ml, yc + 0.02, wr,
                                        0.26, 10, tenue, align = "right", nombre = "media_rango:casos")
    .lam_caja(lz, px(espec$inf[i]), yc - 0.03, max(px(espec$sup[i]) - px(espec$inf[i]), 0.002), 0.06, claro, nombre = "media_rango:rango")
    # Cada extremo en una caja de su propio ancho; si mínimo y máximo coinciden, no hay rango que rotular.
    if (espec$sup[i] > espec$inf[i]) {
      # Ancho medido de la tinta más los márgenes internos de la caja (0.1 in por lado).
      t1 <- num(espec$inf[i]); t2 <- num(espec$sup[i]); w1 <- .lam_ancho_tinta(t1, 10.5) + 0.3; w2 <- .lam_ancho_tinta(t2, 10.5) + 0.3
      # Si un extremo no cabe a su costado (choca con los rótulos o con la columna «Media»), va encima del final
      # de la barra.
      if (px(espec$inf[i]) - 0.05 - w1 >= ml + wr + 0.05) {
        .lam_txt(lz, t1, px(espec$inf[i]) - 0.05 - w1, yc - 0.15, w1, 0.28, 10.5, suave, align = "right", nombre = "media_rango:minimo")
      } else {
        .lam_txt(lz, t1, max(ml + wr + 0.05, px(espec$inf[i]) - w1 / 2), yc - 0.4, w1, 0.28, 10.5, suave, align = "center", nombre = "media_rango:minimo")
      }
      if (px(espec$sup[i]) + 0.06 + w2 <= W - mr - 1.65) {
        .lam_txt(lz, t2, px(espec$sup[i]) + 0.06, yc - 0.15, w2, 0.28, 10.5, suave, nombre = "media_rango:maximo")
      } else {
        .lam_txt(lz, t2, min(W - mr - 1.65 - w2, px(espec$sup[i]) - w2 / 2), yc - 0.4, w2, 0.28, 10.5, suave, align = "center", nombre = "media_rango:maximo")
      }
    }
    dm <- if (is.null(dn)) 0.26 else min(0.26, fila * 0.66)
    .lam_caja(lz, px(espec$media[i]) - dm / 2, yc - dm / 2, dm, dm, azul, nombre = "media_rango:media", geom = "ellipse")
    if (!is.null(dn)) .lam_txt(lz, espec$cifras[i], W - mr - 1.25, yc - 0.15, 1.25, 0.3, 12, azul, bold = TRUE, align = "center", nombre = "media_rango:cifra") else
      .lam_txt(lz, paste("Media", espec$cifras[i]), W - mr - 1.6, yc - 0.15, 1.6, 0.3, 12, azul, bold = TRUE, nombre = "media_rango:cifra")
  }
  etiqueta_rango <- etiqueta_rango %||% switch(espec$tipo_rango %||% "minmax", minmax = "Rango (mínimo a máximo)",
                                               iqr = "50 % central (cuartiles 1 a 3)", p10_p90 = "Percentiles 10 a 90", "Rango")
  .lam_leyenda(lz, yf - 0.25, c("Media", etiqueta_rango), c(azul, claro), centrar_en = xl + wl / 2)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:media_rango")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Lámina de pesas: dos valores por fila unidos por un segmento (láminas 85 y 86, recetario_m3c.R:13-45)
#'
#' Eje de porcentaje con guías y su título; por fila, el rótulo (con sus casos debajo si los hay), el segmento
#' gris entre los dos valores, un punto por grupo en su color y cada cifra al costado exterior de su punto
#' (`cifras_par`). Con diferencia (brecha entre dos públicos, 86) la columna «Diferencia» a la derecha en azul
#' neutro; sin ella (puntos comparativos, 85) el eje ocupa ese ancho.
#' @keywords internal
.lam_laminas_pesas <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, unidad_n = "respuestas",
                               layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  con_dif <- isTRUE(espec$mostrar_diferencia); con_n <- any(is.finite(espec$n_fila))
  k <- length(espec$rotulos)
  # Tabla de datos (radar entre públicos con `tabla = "si"`): al costado o debajo, y el gráfico cede ese sitio; si no cabe
  # en ninguno se omite con aviso (lamina_tabla_costado.R).
  tp <- .lam_pesas_tabla_plan(espec); x_der <- W - mr; ley_y <- g_("leyenda_y") - 0.05; ley_c <- W / 2
  if (!is.null(tp)) {
    .lam_tabla_costado_avisar(tp)
    if (!identical(tp$lugar, "omitir")) {
      x_der <- tp$graf_x1; yf <- tp$graf_y1; ley_c <- (ml + x_der) / 2
      if (identical(tp$lugar, "debajo")) ley_y <- yf - 0.35
    }
  }
  dn <- if (isTRUE(espec$denso)) .lam_numericos_denso(espec)   # muchas filas: juntas, con la columna más ancha (lamina_numericos_muchos.R)
  if (is.null(tp) && nzchar(titulo %||% "")) yt <- min(yt, .lam_titulo_fin(titulo, sub) + .LAM_AIRE_BAJO_TITULO_IN)   # bajo el título, como el contraste
  arriba <- is.null(tp); sin_pct <- function(x) if (arriba) sub("\\s*%$", "", x) else x   # sin tabla, la misma disposición que con tres públicos o más
  if (!is.null(dn)) con_n <- FALSE else espec$rotulos <- .lam_pesas_rotulos(espec$rotulos, con_dif, avisar = TRUE)   # R3: completos; recorte con aviso sólo si no caben en 3 líneas
  wrot0 <- dn$w %||% .lam_pesas_ancho_rotulo(if (is.null(espec$todo)) espec$rotulos else .lam_pesas_rotulos(espec$todo$rotulos, con_dif), con_dif); if (!is.finite(wrot0)) wrot0 <- if (con_dif) 2.8 else 2.2   # L10-1
  xl <- .lam_inicio_eje(ml + wrot0 + 0.2, x_der - (if (con_dif) 2.4 else 1.0), rotulos = (espec$todo %||% espec)$rotulos, pt = 13, bold = TRUE); wrot0 <- xl - ml - 0.2; wl <- x_der - xl - (if (con_dif) 2.4 else 1.0)
  yb <- yt + 0.75; fila <- (yf - yb - 0.6) / k
  tp <- .lam_pesas_tabla_alinear(tp, yb, fila)   # la tabla al costado ocupa el alto del gráfico, fila con fila (lamina_tabla_costado.R)
  lo <- espec$eje[["lo"]]; hi <- espec$eje[["hi"]]; paso <- espec$eje[["paso"]]
  px <- function(v) xl + wl * (v - lo) / (hi - lo)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  # PPT 39 (Renzo, v3): la leyenda no sube al antetítulo (salía diminuta y pegada al título): va como en las demás láminas,
  # a `leyenda_y`, a `.std_pt("leyenda")` y centrada a toda la lámina.
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  for (v in seq(lo, hi, by = paso)) {
    .lam_caja(lz, px(v), yb, 0.006, k * fila, .std_color("filete"), nombre = "pesas:guia")
    .lam_txt(lz, paste0(format(v, trim = TRUE), "%"), px(v) - 0.35, if (arriba) yb + k * fila + 0.03 else yb - 0.3, 0.7, 0.24, 10, tenue, align = "center", nombre = "pesas:eje")
  }
  if (!is.null(espec$titulo_eje) && nzchar(espec$titulo_eje)) .lam_txt(lz, espec$titulo_eje, xl, if (arriba) yb + k * fila + 0.27 else yb - 0.58, 6, 0.26, 10, suave, bold = TRUE, nombre = "pesas:titulo_eje")
  # Separadores entre bloques de preguntas: la línea punteada tenue del contraste (lamina_contraste.R), a lo ancho.
  for (s in espec$separadores %||% integer(0)) .lam_linea(lz, ml, yb + s * fila, x_der, yb + s * fila, tenue, pt = 0.9, nombre = "pesas:separador", dash = "dash")
  if (con_dif && !is.null(espec$encabezado_diferencia) && nzchar(espec$encabezado_diferencia)) {
    # D6: quién menos quién va en el pie («Diferencia: A menos B, en puntos», `note_outside` del gráfico), no bajo el
    # encabezado; la columna lleva sólo «Diferencia» y la cifra en negrita.
    .lam_txt(lz, espec$encabezado_diferencia, W - mr - 1.3, yb - 0.3, 1.3, 0.26, 10, suave, bold = TRUE, align = "center", nombre = "pesas:encabezado")
  }
  ca <- espec$colores[1]; cb <- espec$colores[2]; tc <- espec$colores_cifra %||% espec$colores; dp <- if (con_dif) 0.13 else 0.12; hs <- if (con_dif) 0.04 else 0.024
  if (!is.null(dn)) dp <- min(dp, fila * 0.33)
  for (i in seq_len(k)) {
    yc <- yb + (i - 0.5) * fila; a <- espec$a[i]; b <- espec$b[i]; wrot <- wrot0
    if (!is.null(dn)) {
      .lam_txt(lz, dn$rotulos[i], ml, yc - dn$alto[i] / 2, wrot, dn$alto[i], dn$pt, azul, align = "left", nombre = "pesas:rotulo")
    } else if (con_n && is.finite(espec$n_fila[i])) {
      hr <- .lam_alto_txt(espec$rotulos[i], wrot, 13, TRUE)
      .lam_txt(lz, espec$rotulos[i], ml, yc - 0.27 - max(0, hr - 0.317), wrot, hr, 13, azul, bold = TRUE, align = "left", nombre = "pesas:rotulo")
      .lam_txt(lz, sprintf("%s %s", format(round(espec$n_fila[i]), big.mark = ",", trim = TRUE), unidad_n), ml, yc + 0.02, wrot, 0.26, 10, tenue,
               align = "left", nombre = "pesas:casos")
    } else {
      hr <- .lam_alto_txt(espec$rotulos[i], wrot, 13, TRUE)
      .lam_txt(lz, espec$rotulos[i], ml, yc - 0.15 - max(0, hr - 0.317) / 2, wrot, hr, 13, azul, bold = TRUE, align = "left", nombre = "pesas:rotulo")
    }
    .lam_caja(lz, px(min(a, b)), yc - hs / 2, max(0.01, px(max(a, b)) - px(min(a, b))), hs, tenue, nombre = "pesas:segmento")
    # D7: borde blanco, como las marcas del contraste (lamina_contraste.R).
    .lam_caja(lz, px(b) - dp, yc - dp, 2 * dp, 2 * dp, cb, nombre = "pesas:punto_b", geom = "ellipse", borde = "#FFFFFF", borde_pt = 1)
    .lam_caja(lz, px(a) - dp, yc - dp, 2 * dp, 2 * dp, ca, nombre = "pesas:punto_a", geom = "ellipse", borde = "#FFFFFF", borde_pt = 1)
    # cifras_par (recetario_piezas.R:138-143): cada cifra al costado exterior de su punto.
    mayor_a <- a >= b
    xa <- if (mayor_a) px(a) + 0.18 else px(a) - 0.18 - 0.7; xb <- if (mayor_a) px(b) - 0.18 - 0.7 else px(b) + 0.18
    # La cifra de la izquierda que no cabe antes de su punto (valor en 0 o junto al eje) sube sobre su punto: así no
    # entra en la columna de rótulos ni tapa el punto del otro grupo.
    piso <- ml + wrot + 0.05
    sube_a <- xa < piso; sube_b <- xb < piso
    .lam_txt(lz, sin_pct(espec$cifras_a[i]), if (sube_a) px(a) - 0.35 else xa, if (sube_a) yc - 0.46 else yc - 0.16, 0.7, 0.3, 12, tc[1], bold = TRUE,
             align = if (sube_a) "center" else if (mayor_a) "left" else "right", nombre = "pesas:cifra_a")
    .lam_txt(lz, sin_pct(espec$cifras_b[i]), if (sube_b) px(b) - 0.35 else xb, if (sube_b) yc - 0.46 else yc - 0.16, 0.7, 0.3, 12, tc[2], bold = TRUE,
             align = if (sube_b) "center" else if (mayor_a) "right" else "left", nombre = "pesas:cifra_b")
    if (con_dif) .lam_txt(lz, espec$textos_diferencia[i], W - mr - 1.3, yc - 0.15, 1.3, 0.3, 13, azul, bold = TRUE, align = "center", nombre = "pesas:diferencia")
  }
  if (is.null(tp$publicos)) .lam_leyenda(lz, if (arriba) yt + 0.05 else ley_y, espec$leyenda, espec$colores, centrar_en = ley_c)   # con la tabla de públicos, va bajo ella
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:pesas")
  doc <- .lam_pesas_tabla_emitir(doc, espec, tp)
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Lámina de una serie de dos mediciones (lámina 87, recetario_m3c.R:47-64)
#'
#' Dos verticales para los períodos y guías horizontales con su cifra; por serie, la pendiente en su color con
#' un punto en cada extremo, la primera cifra a la izquierda y, a la derecha, «Serie N%» con la diferencia en
#' puntos debajo, en coral.
#' @keywords internal
.lam_laminas_serie2 <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, encabezado = NULL,
                                layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  azul <- .std_color("azul"); tenue <- .std_color("texto_tenue")
  pg <- .lam_serie2_periodos_geo(espec)   # períodos largos en dos líneas (lamina_serie_lineas.R)
  sx <- .lam_serie2_x(espec, pg); x1 <- sx$x1; x2 <- sx$x2; yt_ <- yt + 0.6; hy <- yf - yt_ - 0.5 - pg$baja
  lo <- espec$eje[["lo"]]; hi <- espec$eje[["hi"]]; paso <- espec$eje[["paso"]]
  py <- function(v) yt_ + hy * (hi - v) / (hi - lo)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  for (v in seq(lo, hi, by = paso)) {
    .lam_caja(lz, x1, py(v), x2 - x1, 0.006, .std_color("filete"), nombre = "serie2:guia")
    .lam_txt(lz, paste0(format(v, trim = TRUE), "%"), x1 - 0.75, py(v) - 0.13, 0.6, 0.26, 10, tenue, align = "right", nombre = "serie2:eje")
  }
  for (k in 1:2) {
    xk <- if (k == 1) x1 else x2
    .lam_caja(lz, xk, yt_ - 0.05, 0.012, hy + 0.1, tenue, nombre = "serie2:periodo_linea")
    .lam_txt(lz, espec$periodos[k], xk - pg$w / 2, yt_ + hy + 0.12, pg$w, pg$h, 14, azul, bold = TRUE, align = "center", nombre = "serie2:periodo")
  }
  if (!is.null(encabezado) && nzchar(encabezado)) .lam_txt(lz, encabezado, ml, yt_ - 0.45, 2, 0.26, 10, .std_color("texto_suave"), bold = TRUE,
                                                           nombre = "serie2:encabezado")
  for (i in seq_along(espec$series)) {
    col <- espec$colores[i]; a <- espec$v1[i]; b <- espec$v2[i]
    .lam_linea(lz, x1, py(a), x2, py(b), col, pt = 3, nombre = "serie2:pendiente")
    .lam_caja(lz, x1 - 0.13, py(a) - 0.13, 0.26, 0.26, col, nombre = "serie2:punto", geom = "ellipse")
    .lam_caja(lz, x2 - 0.13, py(b) - 0.13, 0.26, 0.26, col, nombre = "serie2:punto", geom = "ellipse")
    .lam_txt(lz, espec$cifras1[i], x1 - 1.55, py(a) - 0.16, 0.75, 0.32, 13, col, bold = TRUE, align = "right", nombre = "serie2:cifra_inicial")
    .lam_txt(lz, paste(espec$series[i], espec$cifras2[i]), x2 + 0.2, py(b) - 0.16, sx$w_final, 0.32, 13, col, bold = TRUE, nombre = "serie2:cifra_final")
    .lam_txt(lz, espec$textos_diferencia[i], x2 + 0.2, py(b) + 0.14, sx$w_final, 0.26, 11, .std_color("coral"), bold = TRUE, nombre = "serie2:diferencia")
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:serie2")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' Cifra para ejes y rótulos de números: sin notación científica, coma de millares y un decimal si no es entera
#' @keywords internal
.lam_num <- function(v) {
  vapply(v, function(x) {
    if (!is.finite(x)) return("")
    x <- .pulso_round_half_up(x, 1)
    formatC(x, format = "f", digits = if (abs(x - round(x)) < 1e-9) 0L else 1L, big.mark = ",")
  }, "")
}

#' ¿El gráfico de números cabe en su lámina nativa? Lo que no cabe sigue por la ruta anterior
#'
#' Mide lo que el renderer va a dibujar: rótulos que deben caber en su fila o columna (dos líneas como mucho),
#' cifras en su caja y, en la serie de dos mediciones, que las cifras de las series no se encimen (verificador
#' de N4: las compuertas sólo contaban grupos).
#' @keywords internal
.lam_numericos_cabe <- function(espec) {
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1"); ancho <- W - ml - g_("margen_der")
  dos_lineas <- function(t, w, size) all(vapply(t, function(x) .lam_lineas(x, w, size, TRUE) <= 2L, TRUE))
  switch(espec$tipo,
    histograma = {
      n <- length(espec$valores); wcol <- ancho / n
      n >= 2L && n <= 30L && all(.lam_ancho_txt(espec$rotulos, 12, TRUE) <= wcol - 0.02) &&
        all(.lam_ancho_txt(unlist(strsplit(.histograma_cifras_en_columna(espec$cifras, wcol)$textos, "\n", fixed = TRUE)), 12, TRUE) <=
              wcol - (if (any(grepl(" (", espec$cifras, fixed = TRUE))) 0.22 else 0.02))
    },
    numerico = {
      k <- length(espec$valores); paso <- (ancho - 1.2) / k; wr <- min(paso * 0.56 + 0.8, paso - 0.05)
      k >= 1L && k <= 12L && dos_lineas(espec$rotulos, wr, 12) && all(.lam_ancho_txt(espec$cifras, 16, TRUE) <= paso - 0.05)
    },
    boxplot = {
      k <- NROW(espec$grupos); fila <- (yf - yt - 0.9) / max(1L, k); wr <- .lam_num_ancho_rotulo((espec$todo %||% espec$grupos)$rotulo, 1.75, 12)   # lamina_rotulos_numericos.R
      k >= 1L && fila >= 0.3 &&   # hasta trece grupos; con más se reparte (lamina_numericos_muchos.R)
        all(vapply(espec$grupos$rotulo, function(x) .lam_alto_txt(x, wr, 12, TRUE), 0) <= fila * 0.95) &&
        is.null(espec$cortes_chip)
    },
    media_rango = {
      k <- length(espec$media); fila <- (yf - yt - 1.0) / max(1L, k)
      k >= 1L && k <= 12L && is.finite(.lam_media_rango_rotulo_pt(espec$rotulos, fila, .lam_num_ancho_rotulo((espec$todo %||% espec)$rotulos, 2.05, 13))) &&
        all(.lam_ancho_txt(paste("Media", espec$cifras), 12, TRUE) <= 1.55)
    },
    pesas = {
      k <- length(espec$rotulos)
      tp <- .lam_pesas_tabla_plan(espec); if (!is.null(tp) && !identical(tp$lugar, "omitir")) yf <- tp$graf_y1   # la tabla debajo le quita alto
      fila <- (yf - yt - 0.75 - 0.6) / max(1L, k)
      rot <- .lam_pesas_rotulos(espec$rotulos, espec$mostrar_diferencia)   # R3: hasta 3 líneas (graficos_rotulo_completo.R)
      wrot <- .lam_pesas_ancho_rotulo(if (is.null(espec$todo)) rot else .lam_pesas_rotulos(espec$todo$rotulos, espec$mostrar_diferencia), espec$mostrar_diferencia); extra <- if (any(is.finite(espec$n_fila))) 0.3 else 0
      k >= 1L && k <= 12L && is.finite(wrot) && .lam_pesas_caben(rot, wrot) &&
        all(vapply(rot, function(x) .lam_alto_txt(x, wrot, 13, TRUE), 0) + extra <= fila)
    },
    serie2 = {
      pg <- .lam_serie2_periodos_geo(espec); x1h <- yt + 0.6; hy <- yf - x1h - 0.5 - pg$baja; lo <- espec$eje[["lo"]]; hi <- espec$eje[["hi"]]
      py <- function(v) hy * (hi - v) / (hi - lo)
      sep <- function(y, m) length(y) < 2L || min(diff(sort(y))) >= m
      length(espec$series) %in% 1:4 && sep(py(espec$v1), 0.34) && sep(py(espec$v2), 0.5) &&
        all(.lam_ancho_txt(paste(espec$series, espec$cifras2), 13, TRUE) <= 2.5) && pg$lineas <= 2L
    },
    FALSE)
}
