# =============================================================================
# graficos_maqueta_cifras.R: lo que afirma cada gráfico de una lámina, para la maqueta conceptual del editor
# =============================================================================
#
# La maqueta de Láminas dibuja en el navegador, con letra grande y sin LibreOffice, lo mismo que dice la lámina. Sus
# cifras tienen que ser las del PowerPoint, así que no se recalculan: se leen de la especificación que cada graficador
# publica (`pulso_espec`), con el motor del export en `solo_lista` (sin armar el archivo) y la misma preparación de la
# vista previa (fuentes, filtros, pesos, exclusiones, presets, paletas y orden de las filas).
#
# La lámina se pide una vez y vuelve con todos sus gráficos. El fallo de un gráfico va en su entrada y no tumba a los
# demás. `forma` es el dibujo que el frontend conoce; una especificación sin dibujo conceptual vuelve `sin_dibujo` y la
# maqueta muestra la ficha del tipo.
#
#   {slide, config?, scope?} -> list(ok, graficos = list(<slot> = list(forma, ...)))
#
#   escala       categorias [{rotulo, color, especial}], filas [{rotulo, tema, total, n, u, cifras, caja, caja2}], caja, caja2,
#                parcial (la barra no llega al 100 % y la caja es su total)
#   divergente   categorias [{rotulo, color, lado}], filas [{rotulo, u, neg, pos}]
#   barras       orientacion, filas [{rotulo, v, cifra, color, destacada}], tope, encabezado, punto (línea con punto)
#   torta        hueco, partes [{rotulo, v, cifra, color}]
#   calor        columnas, filas [{rotulo, cifras, colores, claro, caja}], caja
#   cuadrantes   puntos [{rotulo, x, y, cuadrante}], cx, cy, lim_x, lim_y, eje_x, eje_y, nombres, destacado
#   brecha       grupos [{rotulo, color}], filas [{rotulo, v, cifras, diferencia}], eje, encabezado
#   serie        periodos, series [{rotulo, color, v, cifras, diferencia}], eje, eje_fijo
#   paneles      columnas, colores?, casos?, filas [{rotulo, v, cifras, tenue}]: una columna de barras por público
#   anios        mediciones, color, color_anterior, paneles [{rotulo, casos, v, cifras, actual}]: columnas por medición
#   pendiente    mediciones (dos), filas [{rotulo, v, cifras}], color
#   puntos       filas [{rotulo, color, v, centro, cifra, detalle}], eje, referencia, encabezado, encabezado_detalle
#   radar        ejes, grupos [{rotulo, color, v, cifras}], lo, hi
#   grupos       series [{rotulo, color}], filas [{rotulo, v, cifras}]
#   histograma   rotulos, grupos [{rotulo, color}], filas [{v, cifra}], nota
#   tabla        encabezado, columnas, filas [{rotulo, cifras}]
#   nube         palabras [{rotulo, n, color}], ranking [{rotulo, n}]
#   mapa         caja, areas [{d, color}], filas [{rotulo, v, cifra, color}], titulo, cifra {valor, rotulo, detalle}
#   rango        filas [{rotulo, lo, hi, q1, q3, centro, cifra}], eje
#   cifra        valor, rotulo, detalle
#   partes       partes [{titulo, dibujo}]
#
# Cada dibujo suma, si la lámina lleva un solo gráfico: `laminas` (en cuántas sale), `base` (el pie que escribe el motor),
# `subtitulo` (el que pone el gráfico si la lámina no trae uno) y `con_pregunta` (la lámina escribe su pregunta).
# También `inicio` (dónde empieza el gráfico, de 0 a 1), `inicio_corto` (dónde, si todos sus rótulos entran en una línea) y, en las barras, `dentro` (la cifra va dentro si cabe) y `aviso`.
# Con varios gráficos lo dice `.maqueta_composicion()`, que se pide aparte porque compone la lámina entera.

.MAQUETA_PALABRAS <- 28L

#' Vector como lista, para que un solo elemento viaje como arreglo JSON
#' @keywords internal
.mq_l <- function(x) as.list(unname(x))

#' Número redondeado para el JSON (`NA` sale `null`)
#' @keywords internal
.mq_n <- function(x, dig = 4L) { x <- suppressWarnings(as.numeric(x)); x[!is.finite(x)] <- NA_real_; round(unname(x), dig) }

#' Texto de una línea, sin saltos
#' @keywords internal
.mq_t <- function(x) { x <- trimws(gsub("\\s+", " ", as.character(x %||% ""))); x[is.na(x)] <- ""; unname(x) }

#' `{rotulo, color}` por serie o grupo
#' @keywords internal
.mq_grupos <- function(rotulos, colores) {
  rotulos <- .mq_t(rotulos); colores <- unname(as.character(colores))
  lapply(seq_along(rotulos), function(i) list(rotulo = rotulos[i], color = colores[i] %||% NA_character_))
}

#' El dibujo conceptual de una especificación
#'
#' @param e Especificación (`pulso_espec`, `pulso_series_espec` o la multilista).
#' @param el Elemento del plan (`ppt_element`): decide la orientación de las barras.
#' @return `list(forma, ...)`; `list(forma = "sin_dibujo", tipo)` si no hay uno para su tipo.
#' @keywords internal
.maqueta_dibujo <- function(e, el = NULL) {
  tipo <- as.character((if (is.list(e)) e$tipo) %||% "")[1]
  fn <- switch(tipo,
    escala = .mq_escala, divergentes = .mq_divergente, categorica = .mq_categorica, pie = .mq_torta, heatmap_dim = .mq_calor,
    cuadrantes = .mq_cuadrantes, pesas = .mq_pesas, contraste = .mq_contraste, serie2 = .mq_serie2, serie_lineas = .mq_serie,
    radar = .mq_radar, barras_series = .mq_series, histograma = .mq_histograma, histograma_grupos = .mq_histograma_grupos,
    tabla = .mq_tabla, nube = .mq_nube, mapa = .mq_mapa, boxplot = .mq_boxplot, media_rango = .mq_media_rango,
    numerico = .mq_numerico, cifra = .mq_cifra, fortalezas = .mq_fortalezas, panorama = .mq_panorama, cobertura = .mq_cobertura,
    ranking = .mq_ranking, filtro_sub = .mq_filtro_sub, multilista = .mq_multilista, total_y_cruce = .mq_total_y_cruce, gn_tabla = .mq_gn_tabla, gn_barras = .mq_gn_barras,
    if (grepl("^sintesis_", tipo)) .mq_sintesis else NULL)
  out <- if (is.function(fn)) fn(e, el) else NULL
  out %||% list(forma = "sin_dibujo", tipo = tipo)
}

.mq_escala <- function(e, el = NULL) {
  k <- e$leyenda %||% seq_len(nrow(e$categorias)); ct <- e$categorias
  o <- e$orden$aplicado %||% seq_len(nrow(e$filas)); f <- e$filas
  caja <- function(b, i) if (length(b$cifras)) .mq_t(b$cifras[i]) else NA_character_
  list(forma = "escala",
       categorias = lapply(seq_len(nrow(ct)), function(j) list(rotulo = .mq_t(ct$rotulo[j]), color = ct$color[j], especial = isTRUE(ct$especial[j]),
                                                                leyenda = j %in% k)),
       # `id` y `grupo_id` ubican la fila en la tabla de variables del editor: por identificador, no por rótulo.
       filas = lapply(o, function(i) list(
         id = as.character((f$ref %||% f$id)[i]), grupo_id = as.character(f$grupo_id[i]),
         rotulo = .mq_t(f$rotulo[i]), tema = if (is.na(f$grupo_titulo[i])) NA_character_ else .mq_t(f$grupo_titulo[i]), total = isTRUE(f$es_total[i]),
         n = .mq_n(.espec_casos(f)[i]), u = .mq_l(.mq_n(ifelse(e$dibujar[i, ], e$anchos[i, ], 0))), cifras = .mq_l(.mq_t(e$cifras[i, ])),
         caja = caja(e$box, i), caja2 = caja(e$box2, i))),
       caja = if (length(e$box$cifras)) .mq_t(e$box$rotulo) else NA_character_,
       caja2 = if (length(e$box2$cifras)) .mq_t(e$box2$rotulo) else NA_character_)
}

.mq_divergente <- function(e, el = NULL) {
  ct <- e$categorias; k <- 100 * 10^(e$decimales %||% 0L)
  list(forma = "divergente",
       categorias = lapply(seq_len(nrow(ct)), function(j) list(rotulo = .mq_t(ct$rotulo[j]), color = ct$color[j], lado = ct$lado[j])),
       orden_neg = .mq_l(as.integer(e$orden_neg)), orden_pos = .mq_l(as.integer(e$orden_pos)),
       filas = lapply(seq_along(e$filas), function(i) list(rotulo = .mq_t(e$filas[i]), u = .mq_l(.mq_n(e$unidades[i, ] / k)),
                                                           neg = .mq_t(e$cifras_neg[i]), pos = .mq_t(e$cifras_pos[i]))))
}

#' Barras o columnas de una serie. `tope` es el largo de la pista (1 = 100 %).
#' @keywords internal
.mq_barras <- function(rotulos, valores, cifras, colores = NULL, destacada = NULL, orientacion = "barras", tope = 1, encabezado = NULL) {
  valores <- .mq_n(valores); n <- length(rotulos); rotulos <- .mq_t(rotulos); cifras <- .mq_t(cifras)
  color <- if (length(colores) == n) unname(as.character(colores)) else rep(NA_character_, n)
  list(forma = "barras", orientacion = orientacion, tope = .mq_n(tope), encabezado = if (length(encabezado)) .mq_t(encabezado) else NA_character_,
       filas = lapply(seq_len(n), function(i) list(rotulo = rotulos[i], v = valores[i], cifra = cifras[i], color = color[i],
                                                   destacada = if (length(destacada) == n) isTRUE(destacada[i]) else FALSE)),
       dentro = .lam_cifra_va_dentro())
}

.mq_categorica <- function(e, el = NULL) {
  # Sí/No que reparte el 100 %: una sola barra partida, como la dibuja la lámina.
  if (!identical(e$forma, "lollipop") && isTRUE(.lam_es_dicotomia(e))) return(c(.mq_escala(.lam_dicotomia_como_escala(e)), list(con_pregunta = TRUE)))
  forma <- if (identical(e$forma, "lollipop") || !identical(el$.element_type, "barras_categoricas")) "barras" else
    tryCatch(.lam_categorica_forma(e, "columnas"), error = function(err) "barras")
  col <- if (length(e$colores)) unname(e$colores[e$rotulos]) else NULL
  destacada <- if (length(e$resaltar)) e$rotulos %in% e$resaltar else
    if (isTRUE(e$realce)) { v <- suppressWarnings(as.numeric(e$valores)); v == max(v, na.rm = TRUE) } else NULL
  out <- .mq_barras(e$rotulos, e$valores, e$cifras, col, destacada, if (identical(forma, "columnas")) "columnas" else "barras",
                    tope = if (isTRUE(e$escala_completa %||% TRUE)) 1 else max(e$valores, na.rm = TRUE))
  if (identical(e$forma, "lollipop")) out$punto <- TRUE
  if (identical(forma, "columnas") && identical(.lam_direccion_pedida(e), "columnas")) out$pedida <- TRUE   # las eligió el analista: también en un panel bajo
  out
}

.mq_torta <- function(e, el = NULL) {
  rot <- .mq_t(e$rotulos); v <- .mq_n(e$valores); cf <- .mq_t(e$cifras); col <- unname(.lam_colores_pie(length(rot), e))
  # Al centro de la dona, la porción que la lámina destaca (la primera de la especificación), no la mayor.
  list(forma = "torta", hueco = identical(e$forma, "donut"), centro = list(cifra = cf[1], rotulo = .mq_t(e$frase_centro %||% rot[1])),
       partes = lapply(seq_along(rot), function(i) list(rotulo = rot[i], v = v[i], cifra = cf[i], color = col[i] %||% NA_character_)))
}

.mq_calor <- function(e, el = NULL) {
  V <- e$valores; crudo <- e$valores_crudos %||% V; lo <- e$rango[1]; hi <- e$rango[2]; modo <- .lam_calor_modo(e)
  jb <- if (length(e$col_box)) e$col_box else integer(0); js <- setdiff(seq_len(ncol(V)), jb)
  pct <- function(v) ifelse(is.finite(v), paste0(v, "%"), "")
  filas <- lapply(seq_len(nrow(V)), function(i) {
    v <- as.numeric(crudo[i, js]); col <- rep(.std_color("cebra"), length(js)); ok <- is.finite(v)
    if (any(ok)) col[ok] <- .lam_calor(v[ok], lo, hi, modo)
    list(rotulo = .mq_t(e$filas[i]), cifras = .mq_l(pct(as.numeric(V[i, js]))), colores = .mq_l(col),
         textos = .mq_l(vapply(col, .lam_texto_sobre, "", USE.NAMES = FALSE)), caja = if (length(jb)) pct(as.numeric(V[i, jb[1]])) else NA_character_)
  })
  list(forma = "calor", columnas = .mq_l(.mq_t(e$columnas$rotulo[js])), filas = filas,
       caja = if (length(jb)) .mq_t(e$columnas$rotulo[jb[1]]) else NA_character_)
}

.mq_cuadrantes <- function(e, el = NULL) {
  tema <- .mq_t(e$temas)
  list(forma = "cuadrantes",
       puntos = lapply(seq_along(tema), function(i) list(rotulo = tema[i], x = .mq_n(e$x[i]), y = .mq_n(e$y[i]), cuadrante = e$cuadrante[i])),
       cx = .mq_n(e$cx), cy = .mq_n(e$cy), lim_x = .mq_l(.mq_n(e$lim_x)), lim_y = .mq_l(.mq_n(e$lim_y)),
       eje_x = .mq_t(e$col_x), eje_y = .mq_t(e$col_y), nombres = lapply(e$nombres, .mq_t), destacado = .mq_t(e$destacado %||% "ninguno"),
       linea = .mq_t(e$linea), corte_x = .cuadrantes_fmt(e$cx, e$unidad_x), corte_y = .cuadrantes_fmt(e$cy, e$unidad_y))
}

.mq_brecha <- function(grupos, colores, rotulos, V, cifras, diferencia, eje, encabezado) {
  rotulos <- .mq_t(rotulos)
  list(forma = "brecha", grupos = .mq_grupos(grupos, colores), eje = .mq_l(.mq_n(eje[1:2])), encabezado = .mq_t(encabezado),
       filas = lapply(seq_along(rotulos), function(i) list(rotulo = rotulos[i], v = .mq_l(.mq_n(V[i, ])), cifras = .mq_l(.mq_t(cifras[i, ])),
                                                           diferencia = if (length(diferencia)) .mq_t(diferencia[i]) else NA_character_)))
}
.mq_pesas <- function(e, el = NULL) .mq_brecha(e$leyenda %||% e$grupos, e$colores, e$rotulos, cbind(e$a, e$b), cbind(e$cifras_a, e$cifras_b),
                                               if (isTRUE(e$mostrar_diferencia %||% TRUE)) e$textos_diferencia, e$eje, e$encabezado_diferencia)
.mq_contraste <- function(e, el = NULL) {
  d <- .mq_brecha(.cgr_nombres(e$opciones, e$grupos, e$claves) %||% e$grupos, e$colores, e$rotulos, e$valores, e$cifras, e$textos_diferencia, e$eje, e$encabezado_diferencia)
  if (identical(.dif_dibujo(e), "extremos")) d$extremos <- TRUE   # solo el más alto y el más bajo llevan color y nombre
  if (identical(.dif_dibujo(e), "barras")) {   # la diferencia en barras desde el cero
    d$barras <- TRUE; d$con_cifras <- isTRUE(.dif_op(e, "cifras_publicos"))
    l <- .dif_barras_lados(e); if (length(l) == 2L) d$lados <- .mq_l(.mq_t(l))
  }
  # La marca de las diferencias grandes: recuadro en la cifra o, en las barras, gris en las demás.
  if (isTRUE(.dif_op(e, "marcar_diferencias"))) for (i in seq_along(d$filas)) d$filas[[i]]$marca <- if (.dif_grande(e, i)) "grande" else "menor"
  if (isTRUE(d$barras) && isTRUE(.dif_op(e, "casos_publico")) && is.matrix(e$casos)) d$casos <- .mq_l(vapply(seq_along(e$grupos), function(j) { b <- .base_n(e$casos[, j]); if (is.na(b)) "" else paste0("N = ", b) }, ""))
  d
}

.mq_serie_de <- function(periodos, series, colores, V, C, eje, dif = NULL) {
  list(forma = "serie", periodos = .mq_l(.mq_t(periodos)), eje = .mq_l(.mq_n(eje[1:2])),
       series = lapply(seq_along(series), function(j) list(
         rotulo = .mq_t(series[j]), color = unname(colores[j]), v = .mq_l(.mq_n(V[, j])),
         cifras = .mq_l(if (is.null(C)) rep("", nrow(V)) else .mq_t(C[, j])), diferencia = if (length(dif)) .mq_t(dif[j]) else NA_character_)))
}
.mq_serie2 <- function(e, el = NULL) .mq_serie_de(e$periodos, e$series, e$colores, rbind(e$v1, e$v2), rbind(e$cifras1, e$cifras2), e$eje, e$textos_diferencia)
.mq_serie <- function(e, el = NULL) .mq_serie_de(e$periodos, e$series, e$colores, e$valores, e$cifras, e$eje)

.mq_radar <- function(e, el = NULL) {
  e$valores <- .radar_valores(e)   # sin dato no es 0: la línea se corta
  list(forma = "radar", tabla = !isFALSE(e$con_tabla), ejes = .mq_l(.mq_t(e$ejes)), lo = .mq_n(e$lo / 100), hi = .mq_n(e$hi / 100),
       grupos = lapply(seq_along(e$grupos), function(j) list(rotulo = .mq_t(e$grupos[j]), color = unname(e$colores[e$grupos[j]]),
                                                             v = .mq_l(.mq_n(e$valores[, j])), cifras = .mq_l(.mq_t(e$cifras[, j])))))
}

#' Barras de varias series: juntas o, si la lámina las reparte así, una columna por grupo con su color y sus casos
#' @keywords internal
.mq_series <- function(e, el = NULL) {
  forma <- tryCatch(.lam_barras_series_forma(e, .lam_barras_series_caja(TRUE), .lam_barras_series_caja(FALSE)), error = function(err) NULL)
  marcadas <- .lam_diferencia_filas(e)   # NULL: ninguna fila cede su color
  filas <- lapply(seq_along(e$categorias), function(i) list(rotulo = .mq_t(e$categorias[i]), v = .mq_l(.mq_n(e$valores[i, ])), cifras = .mq_l(.mq_t(e$cifras[i, ])),
                                                            tenue = !is.null(marcadas) && !marcadas[i]))
  aviso <- c(.lam_barras_series_aviso(e, forma), .lam_diferencia_aviso(e)); aviso <- if (length(aviso)) paste(aviso, collapse = ". ") else NA_character_
  if (identical(forma, "paneles")) return(list(forma = "paneles", columnas = .mq_l(.mq_t(e$series)), colores = .mq_l(unname(e$colores[e$series])),
                                               casos = .mq_l(.lam_bs_casos(e)), filas = filas, dentro = .lam_cifra_va_dentro(), aviso = aviso))
  list(forma = "grupos", series = .mq_grupos(e$series, e$colores[e$series]), tope = if (isTRUE(e$escala_completa)) 1 else .mq_n(max(e$valores, na.rm = TRUE)),
       filas = filas, dentro = .lam_cifra_va_dentro(), aviso = aviso)
}

.mq_histograma <- function(e, el = NULL) {
  rot <- .mq_t(e$rotulos); cf <- .mq_t(e$cifras); v <- .mq_n(e$valores)
  list(forma = "histograma", rotulos = .mq_l(rot), grupos = list(), nota = .mq_t(e$texto_mediana),
       filas = lapply(seq_along(rot), function(i) list(v = list(v[i]), cifra = cf[i])))
}

.mq_histograma_grupos <- function(e, el = NULL) {
  # Un total por tramo: los casos del tramo si la especificación los trae; si no, su porcentaje.
  casos <- if (is.matrix(e$casos)) format(round(rowSums(e$casos)), big.mark = ",", trim = TRUE)
  cf <- casos %||% .pulso_fmt_pct_half_up(rowSums(e$valores), 0L)
  list(forma = "histograma", rotulos = .mq_l(.mq_t(e$rotulos)), grupos = .mq_grupos(e$grupos, e$colores), nota = "",
       filas = lapply(seq_along(e$rotulos), function(i) list(v = .mq_l(.mq_n(e$valores[i, ])), cifra = cf[i])))
}

.mq_tabla <- function(e, el = NULL) {
  list(forma = "tabla", encabezado = .mq_t(e$encabezado), columnas = .mq_l(.mq_t(e$grupos)),
       filas = lapply(seq_along(e$ejes), function(i) list(rotulo = .mq_t(e$ejes[i]), cifras = .mq_l(.mq_t(e$cifras[i, ])))))
}

.mq_nube <- function(e, el = NULL) {
  o <- utils::head(order(-e$n, seq_along(e$n)), .MAQUETA_PALABRAS)
  par <- function(p, n, col = NULL) lapply(seq_along(p), function(i) list(rotulo = .mq_t(p[i]), n = .mq_n(n[i], 1L), color = col[i] %||% NA_character_))
  list(forma = "nube", palabras = par(e$palabras[o], e$n[o], e$colores[o]),
       ranking = if (length(e$ranking$palabras)) par(e$ranking$palabras, e$ranking$n) else list())
}

#' Polígonos de un mapa como trazos SVG en una caja de ancho 1000 (la latitud, corregida)
#'
#' La maqueta no necesita el detalle de la costa: se guardan los vértices que se distinguen a ese tamaño.
#' @param df `x`, `y`, `group`, `fill`. @param caja `c(xmin, xmax, ymin, ymax)`.
#' @keywords internal
.mq_mapa_areas <- function(df, caja) {
  if (!NROW(df)) return(NULL)
  ancho <- caja[["xmax"]] - caja[["xmin"]]; alto <- caja[["ymax"]] - caja[["ymin"]]
  if (!all(is.finite(c(ancho, alto))) || ancho <= 0 || alto <= 0) return(NULL)
  geo <- abs(caja[["ymax"]]) <= 90 && abs(caja[["xmax"]]) <= 180
  ky <- if (geo) 1 / cos(mean(c(caja[["ymin"]], caja[["ymax"]])) * pi / 180) else 1
  esc <- 1000 / ancho; x <- round((df$x - caja[["xmin"]]) * esc); y <- round((caja[["ymax"]] - df$y) * esc * ky); H <- round(alto * esc * ky)
  areas <- lapply(split(seq_len(nrow(df)), factor(df$group, levels = unique(df$group))), function(g) {
    px <- x[g]; py <- y[g]
    if (max(px) < 0 || min(px) > 1000 || max(py) < 0 || min(py) > H) return(NULL)
    paso <- 4L; q <- paste(px %/% paso, py %/% paso); px <- px[c(TRUE, q[-1] != q[-length(q)])]; py <- py[c(TRUE, q[-1] != q[-length(q)])]
    if (length(px) < 3L) return(NULL)
    list(d = paste0("M", paste(px, py, collapse = "L"), "Z"), color = as.character(df$fill[g[1]]))
  })
  list(areas = unname(Filter(Negate(is.null), areas)), caja = list(1000, H))
}

.mq_mapa <- function(e, el = NULL) {
  if (identical(e$forma, "distribucion")) {
    a <- e$carto$areas; m <- match(a$clave, e$areas$clave)
    col <- as.character(e$areas$color[m]); col[is.na(col)] <- .std_color("mapa_fuera")
    df <- .mapa_sf_poligonos(a, col)
    v <- .mapa_dist_ventana(e)   # la ventana de la lámina
    caja <- c(xmin = v$lon[[1]], xmax = v$lon[[2]], ymin = v$lat[[1]], ymax = v$lat[[2]])
    r <- e$lista; conteo <- identical(e$medida, "conteo")
    filas <- if (NROW(r)) lapply(seq_len(nrow(r)), function(i) list(rotulo = .mq_t(r$nombre[i]), v = .mq_n(e$ranking$barra[i]),
      cifra = .mq_t(if (conteo && nzchar(r$pct[i] %||% "")) r$pct[i] else r$valor[i]), color = r$color[i])) else list()
    titulo <- e$ranking_titulo; cifra <- NULL
  } else {
    df <- do.call(rbind, lapply(e$capas, function(k) k$datos[, c("x", "y", "group", "fill")])); caja <- e$caja
    r <- e$ranking; filas <- list(); titulo <- NULL; cifra <- e$cifra
    if (NROW(r)) { titulo <- e$panel$titulo; filas <- lapply(seq_len(nrow(r)), function(i) list(rotulo = .mq_t(r$distrito[i]), v = .mq_n(r$valor[i] / 100), cifra = paste0(r$valor[i], "%"), color = r$color[i])) }
    if (length(e$grupos)) { titulo <- e$encabezado; mx <- max(1, unlist(lapply(e$grupos, function(g) g$filas$valor)))
      filas <- unlist(lapply(e$grupos, function(g) lapply(seq_len(nrow(g$filas)), function(i) list(rotulo = .mq_t(g$filas$distrito[i]), v = .mq_n(g$filas$valor[i] / mx),
        cifra = format(g$filas$valor[i], big.mark = ","), color = g$color))), recursive = FALSE) }
  }
  m <- .mq_mapa_areas(df, caja); if (is.null(m)) return(NULL)
  list(forma = "mapa", caja = m$caja, areas = m$areas, filas = filas, titulo = .mq_t(titulo),
       cifra = if (length(cifra)) lapply(cifra[c("valor", "rotulo", "detalle")], .mq_t) else NA)
}

.mq_rango <- function(rotulos, lo, hi, centro, cifras, q1 = NULL, q3 = NULL, eje = range(c(lo, hi), na.rm = TRUE)) {
  rotulos <- .mq_t(rotulos)
  list(forma = "rango", eje = .mq_l(.mq_n(eje)), filas = lapply(seq_along(rotulos), function(i) list(
    rotulo = rotulos[i], lo = .mq_n(lo[i]), hi = .mq_n(hi[i]), q1 = if (length(q1)) .mq_n(q1[i]) else NA_real_, q3 = if (length(q3)) .mq_n(q3[i]) else NA_real_,
    centro = .mq_n(centro[i]), cifra = .mq_t(cifras[i]))))
}
.mq_boxplot <- function(e, el = NULL) { g <- e$grupos; .mq_rango(g$rotulo, g$bigote_inf, g$bigote_sup, g$mediana, .cifra_mediana(g$mediana, e$enteros), g$q1, g$q3, e$rango) }
.mq_media_rango <- function(e, el = NULL) .mq_rango(e$rotulos, e$inf, e$sup, e$media, e$cifras)

.mq_numerico <- function(e, el = NULL) {
  mx <- if (identical(e$metrica, "pct")) 100 else max(abs(e$valores), na.rm = TRUE)
  .mq_barras(e$rotulos, if (is.finite(mx) && mx > 0) e$valores / mx else 0, e$cifras, encabezado = e$etiqueta)
}
.mq_cifra <- function(e, el = NULL) list(forma = "cifra", valor = .mq_t(e$item$valor), rotulo = .mq_t(e$item$rotulo), detalle = .mq_t(e$item$detalle))

.mq_fortalezas <- function(e, el = NULL) list(forma = "partes", partes = lapply(Filter(function(k) length(k$rotulos), e$columnas), function(k)
  list(titulo = .mq_t(k$titulo), dibujo = .mq_barras(k$rotulos, k$valores / 100, k$cifras, rep(k$color, length(k$rotulos))))))
.mq_panorama <- function(e, el = NULL) {
  ref <- .mq_n(e$referencia); con_ref <- length(ref) == 1L && is.finite(ref)
  list(forma = "puntos", eje = .mq_l(.mq_n(e$eje[1:2])), referencia = if (con_ref) ref else NA_real_, encabezado = "Mediana",
       encabezado_detalle = if (con_ref) .mq_t(e$encabezado_bajo) else "",
       filas = lapply(seq_along(e$publicos), function(i) list(
         rotulo = .mq_t(e$publicos[i]), color = unname(e$colores[i]), v = .mq_l(.mq_n(e$valores[[i]])), centro = .mq_n(e$medianas[i]),
         cifra = .mq_t(e$textos_mediana[i]), detalle = if (con_ref) .mq_t(e$textos_bajo[i]) else "")))
}

#' La franja del total y, debajo, una línea por serie entre los niveles del cruce
#' @keywords internal
.mq_total_y_cruce <- function(e, el = NULL) {
  if (!identical(e$protagonista, "lineas_nivel")) return(NULL)
  puntos <- lapply(e$series, `[[`, "puntos"); V <- vapply(puntos, `[[`, numeric(nrow(e$niveles)), "p"); V <- matrix(V, nrow = nrow(e$niveles))
  C <- matrix(ifelse(is.finite(V), .pulso_fmt_pct_half_up(V, 0L, escala = 1), ""), nrow = nrow(V))
  serie <- .mq_serie_de(e$niveles$etiqueta, vapply(e$series, `[[`, "", "rotulo"), vapply(e$series, `[[`, "", "color"), V, C,
                        c(0, min(100, ceiling((max(V, na.rm = TRUE) + 1) / 10) * 10)))
  serie$eje_fijo <- TRUE
  sg <- e$total$segmentos
  if (!NROW(sg)) return(serie)
  llave <- e$total$llave; cf <- .pulso_fmt_pct_half_up(sg$pct, 0L, escala = 1)
  franja <- list(forma = "escala",
    categorias = lapply(seq_len(nrow(sg)), function(i) list(rotulo = .mq_t(sg$rotulo[i]), color = sg$color[i], especial = FALSE, leyenda = TRUE)),
    filas = list(list(rotulo = "", tema = NA_character_, total = TRUE, n = .mq_n(e$total$n), u = .mq_l(.mq_n(sg$pct / 100)), cifras = .mq_l(cf),
                      caja = if (length(llave)) .pulso_fmt_pct_half_up(llave$pct, 0L, escala = 1) else NA_character_, caja2 = NA_character_)),
    caja = if (length(llave)) .mq_t(llave$rotulo) else NA_character_, caja2 = NA_character_)
  list(forma = "partes", apiladas = TRUE, partes = list(list(titulo = .mq_t(e$total$rotulo %||% "Total"), dibujo = franja),
                                                        list(titulo = .mq_t(e$seccion), dibujo = serie)))
}
.mq_cobertura <- function(e, el = NULL) {
  p <- e$publicos; con <- is.finite(p$tasa)
  .mq_barras(p$rotulo, ifelse(con, p$tasa / 100, 0), ifelse(con, p$texto_tasa, p$texto_casos), p$color)
}
.mq_ranking <- function(e, el = NULL) {
  if (identical(e$forma, "primeros")) return(.mq_barras(e$rotulos, e$valores, e$columna$cifras, destacada = e$destacadas, encabezado = e$columna$encabezado))
  if (!length(e$cifras_promedio) || !is.matrix(e$anchos)) return(NULL)
  list(forma = "escala",
       categorias = lapply(seq_len(nrow(e$categorias)), function(j) list(rotulo = .mq_t(e$categorias$rotulo[j]), color = e$categorias$color[j], especial = FALSE, leyenda = TRUE)),
       filas = lapply(seq_along(e$rotulos), function(i) list(rotulo = .mq_t(e$rotulos[i]), tema = NA_character_, total = FALSE, n = NA_real_,
         u = .mq_l(.mq_n(e$anchos[i, ])), cifras = .mq_l(.mq_t(e$cifras[i, ])), caja = .mq_t(if (identical(e$forma, "dos_tonos")) e$columna$cifras[i] else e$cifras_promedio[i]), caja2 = NA_character_)),
       caja = if (identical(e$forma, "dos_tonos")) .mq_t(e$columna$encabezado) else if (identical(e$centro, "mediana")) "Mediana" else "Promedio", caja2 = NA_character_, caja_neutra = TRUE)   # no es un Top Two Box: va en el color de las cifras
}
.mq_filtro_sub <- function(e, el = NULL) {
  # Cada lado conserva la orientación de su lámina: barras horizontales.
  lados <- list(list(e$pregunta_filtro, e$filtro), list(e$pregunta_sub, e$sub), list(e$pregunta_sub2, e$sub2))
  partes <- lapply(Filter(function(l) !is.null(l[[2]]), lados), function(l) list(titulo = .mq_t(l[[1]]), dibujo = .maqueta_dibujo(l[[2]])))
  if (length(partes) < 2L || any(vapply(partes, function(p) identical(p$dibujo$forma, "sin_dibujo"), NA))) return(NULL)
  list(forma = "partes", partes = partes)
}
.mq_multilista <- function(e, el = NULL) {
  b <- Filter(function(b) identical(b$espec$tipo, "escala"), e$bloques)
  if (!length(b)) return(NULL)
  list(forma = "partes", apiladas = TRUE, partes = lapply(b, function(k) list(titulo = .mq_t(k$titulo %||% ""), dibujo = .mq_escala(k$espec))))
}
.mq_sintesis <- function(e, el = NULL) {
  if (identical(e$tipo, "sintesis_anios")) return(.mq_anios(e))
  if (identical(e$tipo, "sintesis_columnas")) {   # las respuestas en filas y los públicos en paneles
    op <- e$opciones %||% list(); con_box <- isTRUE(.cgr_valor(op, "mostrar_corte")) && !is.null(e$box); ex <- .lam_columnas_extremos(e)
    return(list(forma = "paneles", vertical = TRUE, resumen = .mq_l(if (con_box) .mq_t(paste(e$box$rotulo, e$box$cifras)) else ""), color_resumen = if (con_box) unname(e$box$color) else NA_character_,
                extremos = if (nzchar(ex)) paste0(ex, ".") else NA_character_, columnas = .mq_l(.mq_t(.cgr_nombres(e$opciones, e$publicos, e$claves))),
                casos = .mq_l(if (isTRUE(.cgr_valor(e$opciones %||% list(), "casos_publico"))) paste0("N = ", vapply(e$casos, .base_n, "")) else ""), filas = lapply(seq_len(nrow(e$categorias)), function(i)
      list(rotulo = .mq_t(e$categorias$rotulo[i]), color = unname(e$categorias$color[i]), v = .mq_l(.mq_n(e$valores[, i] / 100)), cifras = .mq_l(.mq_t(e$cifras[, i]))))))
  }
  d <- e$celdas; V <- matrix(NA_real_, length(e$items), length(e$publicos)); C <- matrix("", nrow(V), ncol(V))
  ij <- cbind(match(as.character(d$item), e$items), match(as.character(d$publico), e$publicos)); ok <- !is.na(ij[, 1]) & !is.na(ij[, 2])
  V[ij[ok, , drop = FALSE]] <- d$valor[ok] / 100; C[ij[ok, , drop = FALSE]] <- d$texto[ok]
  filas <- function() lapply(seq_along(e$rotulos), function(i) list(rotulo = .mq_t(e$rotulos[i]), v = .mq_l(.mq_n(V[i, ])), cifras = .mq_l(.mq_t(C[i, ]))))
  switch(sub("^sintesis_", "", e$tipo),
    calor = {
      r <- .cgr_calor_rejilla(e); aparte <- r$poco | r$vacia
      list(forma = "calor", columnas = .mq_l(.mq_t(r$columnas)), casos_columnas = .mq_l(.mq_t(r$casos_columna)), neutra = TRUE,
           caja = if (r$transpuesta || is.null(r$diferencia)) NA_character_ else .mq_t(r$encabezado_diferencia), filas = lapply(seq_along(r$filas), function(i)
        list(rotulo = .mq_t(r$filas[i]), cifras = .mq_l(.mq_t(ifelse(r$vacia[i, ], "", r$texto[i, ]))), colores = .mq_l(ifelse(aparte[i, ], .std_color("cebra"), r$fondo[i, ])),
             textos = .mq_l(ifelse(aparte[i, ], .std_color("azul"), r$letra[i, ])),
             caja = if (r$transpuesta || is.null(r$diferencia)) NA_character_ else .mq_t(r$diferencia[i]))))
    },
    puntos = .mq_brecha(e$publicos, e$colores %||% .sintesis_colores(e$publicos), e$rotulos, V * 100, C, NULL, c(0, 100), ""),
    pendiente = if (ncol(V) == 2L) list(forma = "pendiente", mediciones = .mq_l(.mq_t(e$mediciones %||% e$publicos)), color = .std_color("azul"), filas = filas()),
    if (ncol(V) == 1L) .mq_barras(e$rotulos, V[, 1], C[, 1], encabezado = e$indicador)
    else {
      r <- .lam_sint_premisas_resolver(e)
      list(forma = "paneles", columnas = .mq_l(.mq_t(r$nombres)), casos = .mq_l(.mq_t(r$casos)), filas_de = "preguntas", dentro = .lam_cifra_va_dentro(),
           colores = if (length(unique(r$colores)) > 1L || !identical(toupper(unname(r$colores[1])), toupper(.std_color("azul")))) .mq_l(unname(r$colores)), filas = filas())
    })
}

#' Resultado por medición: los mismos paneles y colores de la lámina
#' @keywords internal
.mq_anios <- function(e) {
  d <- e$celdas
  list(forma = "anios", mediciones = .mq_l(.mq_t(e$items)), color = unname(e$colores[["actual"]]), color_anterior = unname(e$colores[["anterior"]]),
       paneles = lapply(seq_along(e$publicos), function(j) {
         k <- match(e$items, ifelse(d$publico == e$publicos[j], as.character(d$item), NA_character_))
         list(rotulo = .mq_t((e$nombres %||% e$publicos)[j]), casos = if (isTRUE(e$casos_medicion) || !any(nzchar(e$nombres %||% e$publicos))) "" else .mq_t(e$casos[j]), v = .mq_l(.mq_n(d$valor[k] / 100)),
              cifras = .mq_l(.mq_t(d$texto[k])), actual = .mq_l(d$actual[k] %in% TRUE), gris = .mq_l(ifelse(d$poco[k] %in% TRUE, unname(e$colores[ifelse(d$actual[k] %in% TRUE, "poco_actual", "poco_anterior")]), "")),
              casos_medicion = .mq_l(if (isTRUE(e$casos_medicion)) .mq_t(d$casos[k]) else character(0)))
       }))
}

#' Puestos, opciones que se eligen juntas y diferencias con el total
#' @keywords internal
.mq_gn_tabla <- function(e, el = NULL) {
  ley <- e$leyenda
  list(forma = "calor", columnas = .mq_l(.mq_t(e$columnas$rotulo)), caja = NA_character_,
       casos = if (isTRUE(e$con_n)) .mq_t(e$enc_n), leyenda = if (!is.null(ley)) list(
         titulo = .mq_t(ley$titulo %||% ""), escala = identical(ley$tipo, "escala"), colores = .mq_l(ley$colores),
         rotulos = .mq_l(.mq_t(ley$rotulos %||% ley$cortes))), filas = lapply(seq_len(nrow(e$filas)), function(i) {
    col <- e$fondo[i, ]; col[is.na(col)] <- .std_color("cebra")
    txt <- ifelse(is.na(e$texto[i, ]), "", e$texto[i, ])
    if (!is.null(e$cola) && ncol(e$texto) <= 5L) txt <- trimws(paste(txt, ifelse(is.na(e$cola[i, ]), "", trimws(e$cola[i, ]))))
    list(rotulo = .mq_t(e$filas$rotulo[i]), n = if (isTRUE(e$con_n)) .dumbbell_fmt_casos(e$filas$n[i]), cifras = .mq_l(.mq_t(txt)), colores = .mq_l(col),
         textos = .mq_l(vapply(col, .lam_texto_sobre, "", USE.NAMES = FALSE)), caja = NA_character_)
  }))
}

#' Opciones por público, por tipo, por tramos y casos
#' @keywords internal
.mq_gn_barras <- function(e, el = NULL) {
  F <- e$filas; tema <- if (!is.null(e$secciones)) e$secciones$titulo[F$seccion] else rep("", nrow(F))
  rot <- ifelse(nzchar(F$rotulo), F$rotulo, tema)
  P <- length(e$tramos); derecha <- if (length(e$derecha)) e$derecha[[1]]$textos
  if (P > 1L) {
    V <- vapply(e$tramos, function(m) as.numeric(m[, 1]), numeric(nrow(F))); V <- matrix(V, nrow = nrow(F))
    C <- ifelse(is.finite(V), .gn_pct(V), "")
    return(list(forma = "paneles", columnas = .mq_l(.mq_t(e$paneles$rotulo)), colores = .mq_l(e$paneles$color),
                casos = .mq_l(sprintf("N = %s", .dumbbell_fmt_casos(e$paneles$n))), dentro = identical(e$cifra, "dentro") && .lam_cifra_va_dentro(),
                filas = lapply(seq_along(rot), function(i) list(rotulo = .mq_t(rot[i]), v = .mq_l(.mq_n(V[i, ])), cifras = .mq_l(C[i, ])))))
  }
  V <- e$tramos[[1]]
  V[!is.finite(V)] <- 0
  con_tema <- any(nzchar(tema)) && any(duplicated(tema))
  if (ncol(V) == 1L && !con_tema) return(.mq_barras(rot, V[, 1], derecha %||% .gn_pct(V[, 1])))
  # La barra no llega al 100 %: lo que falta va en el color de la pista, sin nombre en la leyenda.
  falta <- pmax(0, 1 - rowSums(V)); parcial <- any(falta > 0.005); cif <- matrix(.gn_pct(V), nrow(V)); cols <- e$leyenda$colores; nom <- e$leyenda$rotulos
  if (ncol(V) == 1L) { derecha <- derecha %||% cif[, 1]; cif[] <- ""; cols <- .std_color("azul"); nom <- "" }
  if (parcial) { V <- cbind(V, falta); cif <- cbind(cif, ""); cols <- c(cols, .gn_color_pista()); nom <- c(nom, "") }
  if (con_tema) rot <- F$rotulo
  suma <- if (length(e$derecha) > 1L) e$derecha[[2]]
  list(forma = "escala", parcial = parcial, suma = if (!is.null(suma)) .mq_t(suma$titulo),
       categorias = lapply(seq_len(ncol(V)), function(j) list(rotulo = .mq_t(nom[j]), color = cols[j], especial = FALSE, leyenda = nzchar(nom[j]))),
       filas = lapply(seq_along(rot), function(i) list(rotulo = .mq_t(rot[i]), tema = if (con_tema) .mq_t(tema[i]) else NA_character_, total = FALSE, n = .mq_n(F$n[i]),
         u = .mq_l(.mq_n(V[i, ])), cifras = .mq_l(cif[i, ]), caja = if (length(derecha)) derecha[i] else NA_character_, caja2 = NA_character_,
         suma = if (!is.null(suma)) suma$textos[i])),
       caja = if (length(e$derecha)) .mq_t(e$derecha[[1]]$titulo) else NA_character_, caja2 = NA_character_)
}

#' La especificación que la lámina dibuja de un gráfico ya renderizado, con los ajustes del compositor
#' @keywords internal
.maqueta_espec <- function(p, el = NULL) {
  ml <- attr(p, "pulso_multilista")
  if (!is.null(ml)) return(list(tipo = "multilista", bloques = ml$bloques))
  e <- .lam_espec_de(p) %||% .lam_bs_de(p)
  # Una batería de afirmaciones sale por Top Two Box, como en la lámina (lamina_compositor.R); los niveles de un cruce no.
  if (identical(e$tipo, "escala") && identical(el$.element_type, "barras_multiapiladas") && identical(el$modo %||% "var", "var")) e <- .espec_ordenar_filas(e, el)
  e
}

#' ¿Sólo hace falta la especificación del gráfico? La maqueta la lee y descarta el dibujo de ggplot
#' @keywords internal
.solo_espec <- function() isTRUE(getOption("prosecnur.solo_espec"))

#' Un lienzo vacío con la especificación, para no dibujar lo que nadie verá; `NULL` si el dibujo hace falta
#' @keywords internal
.lienzo_solo_espec <- function(espec) {
  if (!.solo_espec() || is.null(espec)) return(NULL)
  p <- ggplot2::ggplot(); attr(p, "pulso_espec") <- espec
  p
}

#' Un gráfico de la lámina renderizado sin escribir el archivo
#' @return `list(p, el)`, o `list(ausente = <dibujo sin cifras>)`.
#' @keywords internal
.maqueta_render <- function(ctx, g, presets) {
  mini <- list(tipo = "p_slide_1_grafico", id = ctx$slide$id, payload = list(titulo = "Maqueta", grafico = g))
  conteo <- new.env(parent = emptyenv())
  sl <- .mini_rebuild_slide(mini, icon_registry = ctx$icon_registry, conteo = conteo)
  if (any(conteo$motivos %in% c("borrador_incompleto", "tipo_retirado"))) return(list(ausente = list(forma = "sin_dibujo", tipo = "", motivo = conteo$motivos[1])))
  el <- sl$slots$plot %||% sl$slots$grafico
  if (is.null(el)) el <- Find(function(x) inherits(x, "ppt_element") && !identical(x$.element_type, "text"), sl$slots)
  degradado <- FALSE
  previo <- options(prosecnur.solo_espec = TRUE); on.exit(options(previo), add = TRUE)
  r <- withCallingHandlers(
    reporte_ppt_plan(data = ctx$data_sources, instrumento = ctx$inst_sources, presets = presets, plan = p_plan(slides = list(sl)),
                     env_diapos = .graficos_palette_env(ctx$paletas %||% list(), parent = environment()), template_pptx = ctx$template_pptx, template_id = ctx$template_id,
                     auto_otros_slides = FALSE, solo_lista = TRUE, mensajes_progreso = FALSE),
    pulso_lamina_degradada = function(cnd) degradado <<- TRUE,
    message = function(m) invokeRestart("muffleMessage"), warning = function(w) invokeRestart("muffleWarning"))
  p <- if (length(r$rendered)) r$rendered[[1]]
  if (degradado || is.null(p)) return(list(ausente = list(forma = "sin_datos")))
  list(p = p, el = el)
}

#' Dónde empieza el gráfico, como parte del ancho útil de la lámina (lamina_inicio.R)
#' @keywords internal
.maqueta_inicio <- function(x = .lam_inicio_x()) .mq_n(if (is.null(x)) NA_real_ else (x - .std_geom("margen_izq")) / (.std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der")))

#' Un gráfico de la lámina leído como dibujo conceptual
#' @keywords internal
.maqueta_grafico <- function(ctx, g, presets) {
  r <- .maqueta_render(ctx, g, presets)
  if (!is.null(r$ausente)) return(r$ausente)
  e <- .maqueta_espec(r$p, r$el); pie <- attr(r$p, "pulso_pie", exact = TRUE)
  c(.maqueta_dibujo(e, r$el), list(inicio = if (identical(ctx$slide$tipo, "p_slide_1_grafico")) .maqueta_inicio() else NA_real_, inicio_corto = .maqueta_inicio(.lam_inicio_corto()), laminas = .maqueta_laminas(r$p, e, ctx$slide), base = .mq_t(pie), subtitulo = .mq_t(e$subtitulo)))
}

#' En cuántas láminas sale un gráfico solo, con el mismo reparto que lo compone
#'
#' La escala, la multilista y el radar son los que se reparten. Un título de más de tres líneas baja la zona de datos.
#' @keywords internal
.maqueta_laminas <- function(p, e, slide) {
  texto <- function(x) if (is.character(x) && length(x) && !is.na(x[1]) && nzchar(trimws(x[1]))) trimws(x[1])
  titulo <- texto(slide$payload$titulo) %||% ""; sub <- texto(slide$payload$subtitulo)
  tryCatch(
    if (identical(e$tipo, "radar")) 1L + identical(.lam_radar_disposicion(e), "siguiente")
    else if (!isTRUE(.lam_compositor_aplica(p, NULL))) 1L
    else if (identical(e$tipo, "multilista")) .lam_multilista_cuantas(attr(p, "pulso_multilista"), titulo, sub)
    else if (identical(e$tipo, "escala")) .lam_escala_cuantas(e, titulo, sub)
    else 1L, error = function(err) 1L)   # sin cuenta no hay aviso: el dibujo sigue
}

#' Guarda en el gráfico el pie que escribe su lámina, cuando sólo se lee su especificación (`.lam_slide_1_nativa`)
#'
#' `base` y `nota` se evalúan sólo entonces: el export no las paga dos veces.
#' @keywords internal
.solo_espec_con_pie <- function(p, el, base, nota) {
  if (!.solo_espec() || is.null(p)) return(p)
  attr(p, "pulso_pie") <- tryCatch({
    b <- .lam_unir_base(base); n <- .lam_unir_base(nota)
    if (!nzchar(b) && !nzchar(n)) b <- .lam_unir_base(attr(p, "pulso_espec")$nota)   # la base de una categórica viaja en su nota
    e <- attr(p, "pulso_espec")
    if (startsWith(as.character(e$tipo %||% "")[1], "sintesis_")) n <- .lam_unir_base(.lam_sintesis_nota(e))
    if (identical(e$tipo, "contraste") && length(e$nota_base)) return({ attr(p, "pulso_pie") <- .lam_unir_base(.lam_contraste_pie(e), e$nota_filas_chicas, e$nota_omitidas); p })   # trae la base de cada grupo
    publico <- .lam_base_visible(el)
    if (nzchar(b) && any(grepl("$", el$var %||% "", fixed = TRUE)) && nzchar(publico)) b <- .lam_base_con_publico(b, publico)
    .lam_unir_base(b, n)
  }, error = function(e) NULL)   # sin pie, la maqueta escribe el suyo
  p
}

#' Cómo sale la lámina con varios gráficos: en cuántas láminas y con qué base
#'
#' Si los gráficos no caben juntos, el motor la reparte (lamina_partir_composicion.R). Esa decisión mide cada panel, así que
#' se compone la lámina con las especificaciones, sin dibujar los gráficos ni pasar por LibreOffice, y se cuentan sus partes.
#' Si los dos gráficos van en una sola lista de respuestas (lamina_lista_publicos.R), vuelve además su dibujo en `lista`.
#' @return `list(ok, laminas, base, lista)`.
#' @keywords internal
.maqueta_composicion <- function(ctx) {
  ajustes <- .casos_junto_fijar(if (length(ctx$presets_json)) .build_presets(ctx$presets_json)); on.exit(options(ajustes), add = TRUE)
  oye <- new.env(parent = emptyenv())
  previo <- options(prosecnur.solo_espec = TRUE, prosecnur.maqueta_lista = oye); on.exit(options(previo), add = TRUE)
  f <- tempfile(fileext = ".pptx"); on.exit(unlink(f), add = TRUE)
  suppressWarnings(suppressMessages(.mini_render_pptx(ctx, f)))
  laminas <- .pptx_slide_paths(f)
  xml <- if (length(laminas)) .pptx_leer_parte(f, laminas[[1]]) else ""
  forma <- grep('name="Base lamina"', regmatches(xml, gregexpr("(?s)<p:sp>.*?</p:sp>", xml, perl = TRUE))[[1]], fixed = TRUE, value = TRUE)
  base <- if (length(forma)) regmatches(forma[1], gregexpr("(?<=<a:t>)[^<]*", forma[1], perl = TRUE))[[1]] else ""
  base <- gsub("&amp;", "&", gsub("&gt;", ">", gsub("&lt;", "<", paste(base, collapse = ""), fixed = TRUE), fixed = TRUE), fixed = TRUE)
  lista <- if (!is.null(oye$espec)) c(.mq_series(oye$espec), list(inicio = .maqueta_inicio(), inicio_corto = .maqueta_inicio(.lam_inicio_corto()))) else NA
  list(ok = TRUE, laminas = max(1L, length(laminas)), base = .mq_t(base), lista = lista)
}

#' Los gráficos unidos por una dependencia, cada uno en su ranura
#'
#' El dependiente se calcula sobre quienes dieron la respuesta que lo habilita. Como al exportar, la lámina se compone con
#' `p_filtro_subpregunta` (graficos_dependencia.R) y de ella se lee cada lado: su base es la misma.
#' @keywords internal
.maqueta_dependencia <- function(ctx, d, presets) {
  g <- .dependencia_como_lamina(ctx$slide)$payload$grafico
  slots <- c(d$de, d$a, d$a2)
  r <- .maqueta_render(ctx, g, presets)
  if (!is.null(r$ausente)) return(stats::setNames(rep(list(r$ausente), length(slots)), slots))
  e <- attr(r$p, "pulso_espec")
  lados <- list(list(e$plot_filtro, r$el$independiente), list(e$plot_sub, r$el$dependiente), list(e$plot_sub2, r$el$dependiente2))[seq_along(slots)]
  stats::setNames(lapply(lados, function(l) if (is.null(l[[1]])) list(forma = "sin_datos") else .maqueta_dibujo(.maqueta_espec(l[[1]], l[[2]]), l[[2]])), slots)
}

#' Los gráficos de una lámina como dibujos conceptuales, por ranura
#'
#' @param ctx Contexto de la lámina (`.graficos_preview_lamina_ctx`): el mismo de la vista previa.
#' @return `list(ok, graficos = list(<slot> = dibujo))`.
#' @keywords internal
.maqueta_cifras_lamina <- function(ctx) {
  presets <- if (length(ctx$presets_json)) .build_presets(ctx$presets_json) else NULL
  # Los mismos ajustes del informe que activa la vista previa (`.mini_render_pptx`).
  o1 <- .sig_informe_activar(ctx$opciones_motor[["prosecnur.sig_informe"]]); on.exit(options(o1), add = TRUE)
  o2 <- options(prosecnur.rotulos_base = ctx$opciones_motor[["prosecnur.rotulos_base"]]); on.exit(options(o2), add = TRUE)
  o3 <- .informe_activar(ctx$opciones_motor[["prosecnur.informe"]]); on.exit(options(o3), add = TRUE)
  o4 <- .casos_junto_fijar(presets); on.exit(options(o4), add = TRUE)   # el dibujo se lee después del render: inicio y lugar de la cifra siguen vigentes
  ctx$slide <- .sig_slide_como_leer(ctx$slide)
  payload <- as.list(ctx$slide$payload %||% list())
  con <- names(payload)[vapply(payload, function(x) is.list(x) && length(x$graficador) == 1L && nzchar(as.character(x$graficador)), NA)]
  # El fallo de un cálculo queda en su ranura: los demás gráficos se dibujan.
  seguro <- function(expr) tryCatch(expr, error = function(e) {
    id <- .api_error_id()
    message(sprintf("[prosecnur-app] maqueta %s: %s", id, conditionMessage(e)))
    list(forma = "error", ref = id)
  })
  d <- .dependencia_de(ctx$slide); unidos <- c(d$de, d$a, d$a2)
  juntos <- if (length(unidos)) seguro(.maqueta_dependencia(ctx, d, presets))
  graficos <- stats::setNames(lapply(con, function(nm) {
    if (!(nm %in% unidos)) seguro(.maqueta_grafico(ctx, payload[[nm]], presets))
    else if (identical(juntos$forma, "error")) juntos
    else juntos[[nm]]
  }), con)
  list(ok = TRUE, graficos = if (length(graficos)) graficos else structure(list(), names = character(0)))
}

#' Las fuentes de Gráficos leídas una sola vez mientras se evalúa `expr`
#'
#' Preparar un pedido lee las fuentes procesadas tres veces (la data del gráfico, el contexto de diferencias y sus
#' familias), con el mismo resultado: 0.2 a 0.3 s cada una con el catálogo del recetario. La maqueta pide cifras en cada
#' lámina que se abre, así que se leen una vez. Vale sólo dentro del pedido: nada queda guardado entre uno y otro.
#' @keywords internal
.graficos_con_fuentes_una_vez <- function(sid, expr) {
  previo <- options(prosecnur.fuentes_del_pedido = list(sid = sid, fuentes = .graficos_processing_sources(sid)))
  on.exit(options(previo), add = TRUE)
  force(expr)
}

#' Las fuentes ya leídas en este pedido para esa sesión, o `NULL`
#' @keywords internal
.graficos_fuentes_del_pedido <- function(sid) {
  p <- getOption("prosecnur.fuentes_del_pedido")
  if (is.list(p) && identical(p$sid, sid)) p$fuentes else NULL
}
