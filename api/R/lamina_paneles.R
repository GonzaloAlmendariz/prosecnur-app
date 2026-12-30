# =============================================================================
# lamina_paneles.R — láminas de varios gráficos del recetario (ADR 0093, N2)
# =============================================================================
#
# Porta `panel_titulo()` (recetario.R:359-363), `separador_v/h()` y `likert_panel()`
# (recetario_piezas.R:6-28) y la composición de `p_slide_2_graficos` del recetario
# (recetario_m2.R:9-16, lámina 133): cada panel lleva su pregunta encima, su Likert
# compacto debajo, un filete vertical entre columnas y UNA leyenda para la lámina.

#' Líneas que compone la pregunta de un panel de ancho `w`: una sola cuenta para dibujarla y para reservar su alto
#'
#' Corte por palabras sobre la tinta (`.lam_lineas_tinta`), como PowerPoint. La reserva de `.lam_panel_geo` dividía la
#' tinta por el ancho y quedaba una línea corta en 64 de 369 preguntas de las muestras a 4 in: el gráfico arrancaba
#' bajo la última línea de la pregunta.
#' @keywords internal
.lam_panel_lineas <- function(texto, w, size = .std_pt("pregunta")) .lam_lineas_tinta(texto, w, size, TRUE)

#' Encabezado de panel: la pregunta en negrita y, debajo, su base en gris
#'
#' @param size,align Tamaño y alineación de la pregunta. Por defecto la del recetario (13 pt a la izquierda); las láminas
#'   mixtas y de perfil la piden a 16 pt y centrada sobre su panel, como Contabilidad (lamina_perfil_panel.R, ítem 20).
#'   La caja crece con el tamaño (0.3 in la primera línea y 0.22 cada una más, a 13 pt).
#' @keywords internal
.lam_panel_titulo <- function(lz, x, y, w, texto, base = NULL, size = .std_pt("pregunta"), align = "left") {
  if (is.null(texto) || !nzchar(texto)) {   # sin enunciado, los casos del panel se escriben igual: si no, su base se perdía
    if (is.null(base) || !nzchar(base)) return(invisible(y))
    .lam_txt(lz, base, x, y, w, 0.26, .std_pt("n"), .std_color("texto_tenue"), align = align, nombre = "panel:base")
    return(invisible(y + 0.26))
  }
  nl <- .lam_panel_lineas(texto, w, size); k <- size / .std_pt("pregunta")
  alto <- (0.3 + 0.22 * (nl - 1)) * k
  .lam_txt(lz, texto, x, y, w, alto, size, .std_color("azul"), bold = TRUE, align = align, nombre = "panel:pregunta")
  if (!is.null(base) && nzchar(base)) {
    .lam_txt(lz, base, x, y + alto - 0.04, w, 0.26, .std_pt("n"), .std_color("texto_tenue"), align = align, nombre = "panel:base")
  }
  invisible(y + alto + (if (!is.null(base) && nzchar(base)) 0.26 else 0))
}

.lam_separador_v <- function(lz, x, y0, y1) .lam_caja(lz, x, y0, 0.008, y1 - y0, .std_color("filete"), nombre = "separador")
.lam_separador_h <- function(lz, x0, x1, y) .lam_caja(lz, x0, y, x1 - x0, 0.008, .std_color("filete"), nombre = "separador")

#' Likert compacto en un panel: rótulo a la izquierda, barra y Top Two Box de 1 in
#'
#' `filas` = índices de la especificación, en el orden en que se dibujan.
#' @keywords internal
.lam_likert_panel <- function(lz, espec, x, y, w, filas, g = 0.34, fila = 0.66, wlab = 1.45, size_lab = 11, altos = NULL,
                              aire = NULL, alinear = "right", hueco = 0.1, cab = 0.3, bloques = NULL) {
  ttb_col <- !is.null(espec$box$unidades)
  verde <- .color_top_two_box(espec)
  wttb <- if (ttb_col) .std_geom("columna_top_two_box") else 0
  xb <- x + wlab + 0.12; wb <- w - wlab - 0.12 - wttb - (if (ttb_col) hueco else 0)
  if (ttb_col) {
    # En mayúsculas, como en la escala de lámina entera; la caja crece con la tinta (más sus márgenes internos) para que
    # «TOP TWO BOX» quepa en una línea, siempre centrada sobre la columna de cifras.
    rot <- .lam_rotulo_box(espec$box$rotulo %||% .PPT_ROTULO_TOP_TWO_BOX)
    wr <- max(wttb + 0.2, .lam_ancho_tinta(rot, .std_pt("rotulo_top_two_box"), TRUE) + 0.25)
    .lam_txt(lz, rot, .lam_cabecera_box_x(x, w, wttb, wr), y - 0.05, wr, 0.24, .std_pt("rotulo_top_two_box"), verde,
             bold = TRUE, align = "center", nombre = "box:rotulo")
  }
  yy <- y + cab
  # `aire`: la fila ya cuenta el lugar de sus cifras chicas (lamina_panel_escala.R) y no se agranda aquí.
  if (is.null(aire) && any(vapply(filas, function(i) .lam_tiene_peq(.lam_escala_seg(espec, i), wb), TRUE)) && fila - g < .std_geom("aire_cifra_chica")) {
    fila <- g + .std_geom("aire_cifra_chica")
  }
  # G2 (ola 2): `altos` da el alto de cada fila (el rótulo envuelto manda si es más alto que la fila; lamina_paneles_vertical_alto.R).
  altos <- if (length(altos) == length(filas)) pmax(altos, fila) else rep(fila, length(filas))
  for (j in seq_along(filas)) {
    i <- filas[[j]]; fila <- altos[j]; lab <- espec$filas$rotulo[i]; wl <- wlab; al <- alinear
    if (!is.null(bloques)) {   # varias afirmaciones por público: cada bloque escribe la suya (lamina_panel_grupos.R)
      k <- bloques$tramo[j]; wl <- bloques$w_publico; al <- "right"
      if (j == 1L || bloques$tramo[j - 1L] != k) yy <- .lam_panel_bloque_texto(lz, bloques, k, x, w, yy, fila, size_lab)
      if (.lam_mismo_texto(lab, bloques$texto[k])) lab <- ""
    }
    yb <- yy + (fila - g) / 2 + 0.05
    h <- .lam_alto_txt(lab, wl, size_lab, TRUE)
    if (nzchar(lab)) .lam_txt(lz, lab, x + wlab - wl, yb + g / 2 - h / 2, wl, h, size_lab, .std_color("azul"), bold = is.null(bloques) || bloques$lado,
                              align = al, nombre = "panel:rotulo")
    .lam_barra_apilada(lz, xb, yb, wb, .lam_escala_seg(espec, i), g, aire = aire %||% Inf)
    if (ttb_col) .lam_txt(lz, espec$box$cifras[i], x + w - wttb, yb + (g - 0.3) / 2, wttb, 0.3, .std_pt("cifra"), verde,
                          bold = TRUE, align = "center", nombre = "box:cifra")
    yy <- yy + fila
  }
  invisible(yy)
}

#' ¿Las especificaciones de los paneles comparten la escala (y por lo tanto una sola leyenda)?
#' @keywords internal
.lam_paneles_misma_escala <- function(especs) {
  firmas <- vapply(especs, function(e) paste(e$categorias$rotulo, e$categorias$color, collapse = "|"), "")
  length(unique(firmas)) == 1L
}

#' Lámina de varios gráficos de escala, con las ranuras del tipo de lámina
#'
#' @param especs Lista de especificaciones `preparar_escala()`, una por ranura, en el orden de las ranuras.
#' @param preguntas Pregunta de cada panel.
#' @param tipo Id del tipo de lámina en `estandar_pulso.json` (hoy `p_slide_2_graficos`).
#' @keywords internal
.lam_laminas_paneles <- function(doc, especs, preguntas, tipo = "p_slide_2_graficos", titulo, ante = NULL, base = NULL,
                                 folio = NULL, layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc, sub = NULL) {
  force(folio)   # antes de add_slide: el documento officer se modifica en sitio
  g_ <- .std_geom
  ranuras <- Filter(function(r) identical(r$tipo, "grafico"), .std_tipo_lamina(tipo)$ranuras)
  ranuras <- ranuras[order(vapply(ranuras, function(r) r$x, 0))]
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  preguntas <- lapply(seq_along(especs), function(k) .lam_panel_pregunta(especs[[k]], preguntas[[k]]))   # lamina_panel_grupos.R
  pr <- .lam_paneles_preguntas(preguntas, c(titulo, sub)); w <- vapply(ranuras, function(r) r$w, 0)[seq_along(especs)]
  # La pregunta común va una vez y el alto se reparte (lamina_paneles_reparto.R).
  R <- .lam_paneles_reparto(vapply(especs, function(e) length(e$orden$aplicado), 0L), pr, w)
  if (!is.null(pr$comun)) .lam_panel_titulo(lz, ranuras[[1]]$x, R$y0, g_("ancho") - ranuras[[1]]$x - g_("margen_der"), pr$comun)
  for (k in seq_along(especs)) {
    r <- ranuras[[k]]; e <- especs[[k]]
    if (nzchar(pr$preguntas[[k]])) .lam_panel_titulo(lz, r$x, R$y0, r$w, pr$preguntas[[k]])
    .lam_likert_panel(lz, e, r$x, R$y, r$w, e$orden$aplicado, g = R$g, fila = R$fila[k], cab = R$cab[k])
  }
  if (length(ranuras) >= 2L) {
    for (k in seq_len(length(ranuras) - 1L)) {
      xm <- (ranuras[[k]]$x + ranuras[[k]]$w + ranuras[[k + 1L]]$x) / 2
      .lam_separador_v(lz, xm, if (is.null(pr$comun)) R$y0 else R$y, R$y_fin)
    }
  }
  e1 <- especs[[1]]; ley <- e1$leyenda
  .lam_leyenda(lz, R$y_leyenda, e1$categorias$rotulo[ley], e1$categorias$color[ley], centrar_en = g_("ancho") / 2)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:paneles")
  doc <- .lam_pie(doc, base, folio)
  por_lamina(doc)
}

#' Lámina de dos gráficos apilados a lo ancho (recetario_m2.R:81-91, lámina 142)
#'
#' Cada bloque sigue al anterior: la pregunta a lo ancho, su Likert compacto (rótulo de 1.6 in, barra de 0.4 in,
#' fila de 0.72 in) y el segundo bloque 0.2 in más abajo; la leyenda sigue a las barras, centrada en la lámina.
#' @keywords internal
.lam_laminas_vertical <- function(doc, especs, preguntas, titulo, ante = NULL, base = NULL, folio = NULL,
                                  layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  g_ <- .std_geom; ml <- g_("margen_izq"); w <- g_("ancho") - ml - g_("margen_der")
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante)
  lz <- .lam_lienzo()
  # G1/G2 (ola 2): el alto libre se reparte y cada fila mide al menos su rótulo (lamina_paneles_vertical_alto.R).
  preguntas <- lapply(seq_along(especs), function(k) .lam_panel_pregunta(especs[[k]], preguntas[[k]]))   # lamina_panel_grupos.R
  pr <- .lam_paneles_preguntas(preguntas, titulo); preguntas <- as.list(pr$preguntas)   # una sola vez (lamina_paneles_reparto.R)
  if (!is.null(pr$comun)) preguntas[[1]] <- pr$comun
  pl <- .lam_vertical_plan(especs, preguntas)
  y <- pl$y0
  for (k in seq_along(especs)) {
    if (k > 1) y <- y + pl$gap
    if (pl$pregunta_alto[k] > 0) .lam_panel_titulo(lz, ml, y, w, preguntas[[k]])
    y <- .lam_likert_panel(lz, especs[[k]], ml, y + pl$pregunta_alto[k], w, especs[[k]]$orden$aplicado, g = pl$g, fila = pl$fila,
                           wlab = pl$wlab, size_lab = pl$size_lab, altos = pl$altos[[k]])
  }
  e1 <- especs[[1]]; ley <- e1$leyenda
  .lam_leyenda(lz, y + 0.02, e1$categorias$rotulo[ley], e1$categorias$color[ley], centrar_en = g_("ancho") / 2)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:paneles")
  doc <- .lam_pie(doc, base, folio)
  por_lamina(doc)
}

#' Geometría de la lámina apilada: la del recetario (barra 0.4, fila 0.72; con cifras chicas la fila crece
#' hasta tener su aire y la barra no cambia) si cabe sobre la base; si no, la fila se acorta a lo que cabe y
#' la barra cede, nunca bajo 0.24 in
#' @return `list(g, fila, cabe)`.
#' @keywords internal
.lam_vertical_geo <- function(especs) {
  g_ <- .std_geom
  n <- sum(vapply(especs, function(e) length(e$orden$aplicado), 0L))
  # por bloque: pregunta (0.4) y cabecera del panel (0.3); 0.2 entre bloques; la leyenda (0.32) antes de la base
  disp <- (g_("base_y") - 0.1 - 0.32) - (g_("zona_datos_y0") - 0.05) - length(especs) * 0.7 - 0.2 * (length(especs) - 1L)
  w <- g_("ancho") - g_("margen_izq") - g_("margen_der")
  wb <- w - 1.6 - 0.12 - (if (any(vapply(especs, function(e) !is.null(e$box$unidades), TRUE))) 1.1 else 0)
  chica <- any(vapply(especs, function(e) any(vapply(e$orden$aplicado, function(i) .lam_tiene_peq(.lam_escala_seg(e, i), wb), TRUE)), TRUE))
  aire <- if (chica) g_("aire_cifra_chica") else 0.32
  if (n * max(0.72, 0.4 + aire) <= disp) return(list(g = 0.4, fila = 0.72, cabe = TRUE))   # el recetario tal cual
  fila <- disp / max(1L, n); g <- fila - aire
  list(g = max(0.24, g), fila = max(fila, 0.24 + aire), cabe = g >= 0.24)
}
