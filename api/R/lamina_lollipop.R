# =============================================================================
# lamina_lollipop.R — ranking con puntos nativo (lámina 72, recetario_m3a.R:81-95)
# =============================================================================
#
# Salió de lamina_categorica.R (L10-5, bandeja CCSS 2026-10-24): con once opciones y un rótulo de dos líneas
# («Académica (grupos de lectura, seminarios temáticos, ...)») la fila medía 0.42 in, el rótulo 0.47 y la lámina caía a
# la imagen ggplot con caja blanca y letra diminuta. El rótulo ahora baja de 11 pt hasta el piso de lectura antes de
# rendirse, y las residuales se pintan con el color de no sustantivo.

#' El encabezado sobre las barras de una lista: el que escribe el analista, el de fábrica o ninguno
#' @param el Elemento del plan: `overrides$encabezado_barras` (texto) y `overrides$mostrar_encabezado_barras`.
#' @keywords internal
.lam_lista_encabezado <- function(espec, el) {
  ov <- (if (is.list(el)) el$overrides) %||% list()
  if (identical(ov$mostrar_encabezado_barras, FALSE)) return(NULL)
  t <- trimws(as.character(unlist(ov$encabezado_barras) %||% "")[1])
  if (!is.na(t) && nzchar(t)) t else espec$encabezado
}

#' Cómo se dibuja una lista ordenada: en barras (de fábrica) o con puntos
#'
#' En barras la espec es la de cualquier categórica de una serie, con su pista de 0 a 100 %, y toma el inicio común, el lugar
#' de la cifra y el grosor del informe (lamina_categorica.R). Con puntos lleva `forma = "lollipop"` y la dibuja este archivo.
#' @keywords internal
.espec_lista_dibujo <- function(e, dibujo = "barras") {
  if (identical(dibujo, "puntos")) e$forma <- "lollipop" else { e$lista <- TRUE; e$escala_completa <- TRUE }
  e
}

#' Las láminas de una lista en barras: una o, si no entran todas las filas, las parejas que hagan falta
#'
#' @return Lista de especificaciones, una por lámina. Con piezas que no caben en ninguna partición, la de entrada.
#' @keywords internal
.lam_lista_partes <- function(espec) {
  cabe <- function(e) identical(.lam_categorica_forma(e, "barras"), "barras")
  if (!isTRUE(espec$lista) || cabe(espec)) return(list(espec))
  for (tope in c(15L, 12L, 10L, 8L, 6L)) if (length(espec$rotulos) > tope) {
    partes <- .lam_lollipop_partes(espec, tope)
    if (all(vapply(partes, cabe, TRUE))) return(partes)
  }
  list(espec)
}

#' Lámina de ranking con puntos (lámina 72, recetario_m3a.R:81-95)
#'
#' Rótulos alineados a la derecha en una columna que mide el más largo (hasta 6.3 in), guías cada 10 % con su cifra arriba, un tallo fino y un punto
#' por opción con su cifra a la derecha; las residuales («Otros», «No sabe») al final y, sólo con `residuales_gris`, en gris claro.
#' @keywords internal
.lam_laminas_lollipop <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, encabezado = NULL,
                                  layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  partes <- .lam_lollipop_partes(espec)
  if (length(partes) > 1L) {
    for (z in seq_along(partes)) doc <- .lam_laminas_lollipop(doc, partes[[z]], if (z == 1L) titulo else .particion_titulo_cont(titulo), ante, base, if (is.null(folio)) NULL else folio + z - 1L,
                                                              sub, encabezado, layout, master, por_lamina)$doc
    return(list(doc = doc, partes = length(partes)))
  }
  g_ <- .std_geom; ml <- g_("margen_izq"); W <- g_("ancho"); mr <- g_("margen_der")
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1")
  azul <- .std_color("azul"); tenue <- .std_color("texto_tenue"); gris <- .graficos_no_sustantivo_color()
  pt <- espec$pt_rotulo %||% .lam_lollipop_pt(.lam_lollipop_textos(espec)); if (!is.finite(pt)) pt <- 9
  lab <- espec$rotulos; pc <- espec$largos * 100; k <- length(lab); cols_u <- .espec_colores_de(espec, lab)
  # Con los casos de cada público (`n_rotulo`), el nombre va solo y ellos en su propia letra (lamina_rotulo_casos.R).
  nom <- espec$nombres %||% lab; casos <- if (is.null(espec$n_rotulo)) rep("", k) else .lam_n_texto(espec$n_rotulo)
  debajo <- espec$casos_debajo %||% .lam_lollipop_casos_debajo(espec, pt)
  rot_todos <- espec$rotulos_todos %||% .lam_lollipop_textos(espec, debajo); wl <- .lam_lollipop_columna(rot_todos, pt)
  xs <- .lam_inicio_eje(ml + wl + 0.25, W - mr - 0.7, rotulos = rot_todos, pt = pt, bold = TRUE); wl <- xs - ml - 0.25; ws <- W - mr - xs - 0.7; fl <- (yf - yt - 0.45) / k
  esc <- max(10, ceiling(max(pc, (espec$tope_largo %||% 0) * 100) / 10) * 10)   # repartido, el eje es el mismo en todas las láminas
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  for (v in seq(0, esc, 10)) {
    xv <- xs + ws * v / esc
    .lam_caja(lz, xv, yt + 0.35, 0.006, k * fl, .std_color("filete"), nombre = "lollipop:guia")
    .lam_txt(lz, paste0(v, "%"), xv - 0.3, yt + 0.05, 0.6, 0.24, 10, tenue, align = "center", nombre = "lollipop:eje")
  }
  for (i in seq_len(k)) {
    yc <- yt + 0.35 + (i - 0.5) * fl; xv <- xs + ws * pc[i] / esc
    # Las que el analista resalta van en coral (como la ruta anterior); las residuales, en gris.
    # Con paleta del usuario (ADR 0097) cada punto lleva el color de su opción; el resaltado sigue en coral.
    # `residuales_gris` gana sobre la paleta de la lista: es una decisión explícita (CCSS 2026-11-04).
    col <- if (lab[i] %in% (espec$resaltar %||% character(0))) .std_color("coral") else
      if (isTRUE(espec[["residuales_gris"]]) && grepl(.CATEGORIAS_RESIDUALES, lab[i], ignore.case = TRUE)) gris else
      if (!is.null(cols_u)) cols_u[i] else azul
    hl <- if (debajo && nzchar(casos[i])) .lam_alto_casos(nom[i], wl, pt) else .lam_alto_txt(.lam_lollipop_textos(espec)[i], wl, pt)
    .lam_txt_casos(lz, nom[i], casos[i], ml, yc - hl / 2, wl, hl, pt, azul, align = "right", nombre = "lollipop:rotulo", debajo = debajo)
    # L10-8: el tallo es una línea de 0.024 in, no un rectángulo con contorno: el contorno se ajusta al píxel y el relleno
    # no, y según la fila se veían dos trazos paralelos (láminas 38 y 66 del mazo V2 de CCSS).
    .lam_linea(lz, xs, yc, max(xs + 0.002, xv), yc, col, pt = 0.024 * 72 + 0.25, nombre = "lollipop:tallo")   # el grosor visible de antes
    .lam_caja(lz, xv - 0.1, yc - 0.1, 0.2, 0.2, col, nombre = "lollipop:punto", geom = "ellipse")
    .lam_txt(lz, espec$cifras[i], xv + 0.14, yc - 0.15, 0.7, 0.3, 12, azul, bold = TRUE, nombre = "lollipop:cifra")
  }
  if (!is.null(encabezado) && nzchar(encabezado)) .lam_txt(lz, encabezado, xs, yt - 0.25, ws, 0.26, 10, .std_color("texto_suave"), bold = TRUE,
                                                           nombre = "lollipop:encabezado")
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:lollipop")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' ¿El ranking con puntos cabe? Con rótulos en su fila (dos líneas en 6.3 in, a 11 pt o algo menos), en una o en varias láminas
#' @keywords internal
.lam_lollipop_cabe <- function(espec) {
  k <- length(espec$rotulos)
  k >= 1L && all(vapply(.lam_lollipop_partes(espec), function(e) is.finite(.lam_lollipop_pt(.lam_lollipop_textos(e))), TRUE))
}

#' Texto de cada rótulo tal como ocupa el ancho: el nombre con sus casos en la misma línea o, si van debajo, la línea más larga
#' @keywords internal
.lam_lollipop_textos <- function(espec, debajo = FALSE) {
  if (is.null(espec$n_rotulo)) return(espec$rotulos)
  if (debajo) c(espec$nombres, .lam_n_texto(espec$n_rotulo)) else trimws(paste0(espec$nombres, "  ", .lam_n_texto(espec$n_rotulo)))
}

#' ¿Los casos van debajo del nombre en todas las filas? (`.lam_casos_debajo`)
#' @keywords internal
.lam_lollipop_casos_debajo <- function(espec, pt) {
  if (is.null(espec$n_rotulo)) return(FALSE)
  .lam_casos_debajo(espec$nombres, 6.3, pt, (.std_geom("contenido_y1") - .std_geom("zona_datos_y0") - 0.45) / max(1L, length(espec$nombres)))
}

#' El ranking con puntos repartido en láminas parejas de hasta quince filas, con el mismo eje, la misma columna de
#' rótulos y la misma letra: un 50 % mide lo mismo en todas
#' @return Lista de especificaciones, una por lámina.
#' @keywords internal
.lam_lollipop_partes <- function(espec, tope = 15L) {
  k <- length(espec$rotulos); if (k <= tope) return(list(espec))
  cortes <- unname(split(seq_len(k), .lam_reparto_parejo(k, ceiling(k / tope))))
  parte <- function(i) {
    e <- espec
    for (cc in c("rotulos", "cifras", "largos", "casos", "n", "nombres", "n_rotulo")) if (length(espec[[cc]]) == k) e[[cc]] <- espec[[cc]][i]
    e
  }
  partes <- lapply(cortes, parte)
  pt <- min(vapply(partes, function(e) .lam_lollipop_pt(.lam_lollipop_textos(e)), 0))
  debajo <- is.finite(pt) && all(vapply(partes, .lam_lollipop_casos_debajo, TRUE, pt = pt))
  lapply(partes, function(e) {
    e$tope_largo <- max(espec$largos); e$rotulos_todos <- .lam_lollipop_textos(espec, debajo); e$pt_rotulo <- pt; e$casos_debajo <- debajo
    e
  })
}

#' Ancho de la columna de rótulos (in): la tinta del más largo a ese tamaño, hasta 6.3 in (dos líneas)
#'
#' Era fija y con rótulos cortos ("Octavo ciclo") el gráfico empezaba a media lámina (Gonzalo, 2026-12-23).
#' @keywords internal
.lam_lollipop_columna <- function(rotulos, pt) min(6.3, max(1, .lam_ancho_tinta(rotulos, pt) + 0.25))

#' Tamaño de los rótulos del ranking: 12 pt o, si alguno no cabe en su fila en dos líneas, el mayor
#' (hasta 9 pt, sobre el piso de lectura de 8) en que todos caben; `NA` si ni así
#' @keywords internal
.lam_lollipop_pt <- function(rotulos) {
  k <- length(rotulos); fl <- (.std_geom("contenido_y1") - .std_geom("zona_datos_y0") - 0.45) / max(1L, k)
  for (pt in c(12, 11.5, 11, 10.5, 10, 9.5, 9)) {
    if (all(vapply(rotulos, function(r) .lam_alto_txt(r, 6.3, pt) <= max(fl, 0.4) + 0.03 && .lam_lineas(r, 6.3, pt) <= 2L, TRUE))) return(pt)
  }
  NA_real_
}
