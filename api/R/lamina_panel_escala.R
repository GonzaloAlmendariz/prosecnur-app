# =============================================================================
# lamina_panel_escala.R — la escala de un panel usa el ancho y el alto que tiene antes de mandar la lámina a partirse
# =============================================================================
#
# Pedido de Gonzalo (2026-12-23): las multiapiladas puestas en la misma lámina que otro gráfico, con otra lista. La
# regla del recetario (`.lam_panel_geo_regla`) fija la columna de enunciados en 1.6 in y la fila en 0.5 in: con
# enunciados de una oración ninguna escala cabía en su panel y la lámina se partía en un gráfico por lámina, aunque
# sobrara lugar. Él prefiere una sola lámina cuando los gráficos caben.
#
# Regla:
#   1. En un panel de todo el ancho de la lámina (uno sobre otro, uno arriba y dos abajo) la escala se dibuja como en su
#      propia lámina: enunciado a la izquierda, bajo el título, y la barra donde empieza en ella. Si las filas son nombres
#      cortos (públicos), la columna angosta y la barra larga del recetario (lámina 152), salvo que otra escala de la
#      lámina lleve enunciados: entonces las dos empiezan igual.
#   2. En un panel alto de media lámina la fila y la barra crecen con el alto que hay, y la columna, con su texto. En uno
#      bajo se conserva la regla del recetario y esto entra sólo si con ella no cabe.
#   3. Todas las escalas de una lámina llevan la misma letra y la misma barra (`estilo$escala`, `.lam_perfil_plan`).
#   4. Si ni así cabe, la lámina se parte (lamina_partir_composicion.R). La barra no baja del piso de panel (0.66 cm) ni
#      la letra del tamaño del recetario.
#
# Los valores viven en el estándar, `composicion.panel_escala` (estandar_pulso.json).

#' ¿La escala del panel lleva las columnas de la lámina de escala? (panel de todo el ancho, con enunciados)
#' @param estilo El de la lámina: con `estilo$escala$enunciados` otra escala ya las lleva y esta se alinea con ella.
#' @keywords internal
.lam_panel_escala_ancha <- function(espec, w, estilo = NULL) {
  if (w < .std_comp("panel_escala", "ancho_desde")) return(FALSE)
  if (isTRUE(estilo$escala$enunciados)) return(TRUE)
  max(.lam_ancho_tinta(as.character(espec$filas$rotulo), .std_pt("rotulo_categoria"), TRUE)) + 0.25 > .std_comp("panel_escala", "columna_min")
}

#' ¿La escala del panel se compone siempre con `.lam_panel_escala_geo`? (todo el ancho con enunciados, o alto; sin receta)
#' @keywords internal
.lam_panel_escala_propia <- function(espec, w, h, receta = NULL, estilo = NULL) {
  (is.null(receta) || isTRUE(receta$conserva_estilo)) && (h >= .std_comp("panel_escala", "alto_desde") || .lam_panel_escala_ancha(espec, w, estilo))
}

#' Geometría de una escala en un panel, con la columna y la fila a la medida de sus enunciados
#'
#' @inheritParams .lam_panel_geo_regla
#' @param dy Lo que bajan las líneas de más de la pregunta. @param estilo El de la lámina (`.lam_perfil_plan`).
#' @return Geometría `escala` (la que dibuja `.lam_panel_mixto`) con `cabe`, o `NULL` si no hay filas.
#' @keywords internal
.lam_panel_escala_geo <- function(espec, x, y, w, h, pregunta = NULL, publico = NULL, leyenda = TRUE, estilo = NULL, dy = 0) {
  R <- .std_comp("panel_escala")
  filas <- espec$orden$aplicado %||% seq_len(NROW(espec$filas)); n <- length(filas)
  if (n < 1L) return(NULL)
  fin <- y + h; ancho <- .lam_panel_escala_ancha(espec, w, estilo)
  con_preg <- !is.null(pregunta) && nzchar(trimws(pregunta)); con_pub <- !is.null(publico) && nzchar(publico)
  rot <- as.character(espec$filas$rotulo[filas])
  # A todo el ancho, las columnas de la lámina de escala (`ppt.geometria.likert`): el enunciado, la barra y el Top Two Box
  # quedan donde en ella, y dos escalas una sobre otra empiezan y terminan igual aunque una no lleve Top Two Box.
  L <- .std_valor("ppt", "geometria", "likert"); wttb <- .std_geom("columna_top_two_box"); con_box <- !is.null(espec$box$unidades)
  hueco <- if (ancho) L$x_top_two_box + 0.75 - wttb / 2 - L$x_barra - L$ancho_barra else 0.1
  fija <- L$x_barra - x - 0.12
  wb <- function(wlab) if (ancho) L$ancho_barra else w - wlab - 0.12 - (if (con_box) wttb + hueco else 0)
  y0 <- y + (if (con_pub) 0.45 else if (!con_preg) 0 else if (ancho) 0.35 else 0.2) + dy
  if (con_box) y0 <- .lam_panel_y0_bajo_pregunta(y0, y, w, pregunta, con_pub, estilo$titulo_pt %||% .std_pt("pregunta"))
  ley <- if (isTRUE(leyenda)) .lam_leyenda_filas(espec$categorias$rotulo[espec$leyenda], w) else list()
  # Bajo la cabecera del Top Two Box, el lugar de la cifra chica de la primera barra.
  cab <- if (ancho && con_box) R$cabecera else 0.3
  disp <- fin - (y0 + cab) - (if (isTRUE(leyenda)) 0.15 + 0.3 * length(ley) else 0.35)
  piso <- .std_piso_panel_in()
  tamanos <- estilo$escala[[if (ancho) "pt_ancha" else "pt"]] %||% unlist(if (ancho) R$letra_ancho_pt else R$letra_pt)
  tope <- min(R$columna_max, w * R$columna_frac)
  # Lo que pide cada fila con esa letra y esa columna: el enunciado y su separación, o la barra con el aire de sus cifras.
  # El reparto de alto entre paneles pregunta muchas veces por la misma medida: se guarda (`.lam_panel_escala_medida`).
  segs <- lapply(filas, function(i) .lam_escala_seg(espec, i))
  medir <- function(size, wlab) {
    m <- .lam_panel_escala_medida(segs, rot, size, wlab, wb(wlab))
    lineas <- m$lineas; chica <- m$chica
    aire <- if (!chica) R$aire else if (ancho) R$aire_cifra_chica else .std_geom("aire_cifra_chica")
    list(size = size, wlab = wlab, lineas = max(lineas), aire = aire, pide = max(piso + aire, max(lineas) * size * 1.2 / 72 + R$entre_enunciados))
  }
  if (n * (piso + R$aire) > disp + 1e-6) return(list(tipo = "escala", cabe = FALSE))   # ni con la barra mínima
  mejor <- NULL
  for (size in tamanos) {
    for (wlab in if (ancho) fija else seq(min(R$columna_min, tope), tope, by = 0.1)) {
      m <- medir(size, wlab)
      if (is.null(mejor) || m$pide < mejor$pide - 1e-9) mejor <- m
      if (m$pide * n <= disp && m$lineas <= 3) { mejor <- m; break }
    }
    if (mejor$pide * n <= disp && mejor$lineas <= 3) break
  }
  fila <- max(mejor$pide, min(unlist(R$fila_max)[min(n, 3L)], disp / n))
  g <- estilo$escala$g %||% max(piso, min(R$grosor_max_cm / 2.54, round(fila * R$grosor_frac, 2), fila - mejor$aire))
  list(tipo = "escala", filas = filas, y0 = y0, fila = fila, g = g, wlab = mejor$wlab, size_lab = mejor$size,
       ttb = if (con_box) wttb + hueco else 0, hueco = hueco, cab = cab,
       w = if (ancho) fija + 0.12 + L$ancho_barra + (if (con_box) hueco + wttb else 0) else w,
       aire = fila - g, alinear = if (ancho) "left" else "right", ajustada = TRUE,
       ancha = ancho,
       cabe = mejor$pide * n <= disp + 1e-6 && (!isTRUE(leyenda) || isTRUE(attr(ley, "plan")$cabe)))
}

#' La letra y la barra comunes de las escalas de una lámina: las menores que decidió alguno de sus paneles
#'
#' La barra es también la de los paneles de categorías, si los hay: una sola en la lámina, la más delgada. La letra es una
#' para las escalas a todo el ancho y otra para las de media lámina, que tienen una columna más angosta.
#' @param geos Geometrías por panel.
#' @return `list(pt, pt_ancha, enunciados, g)`; `NULL` si ninguna escala usa esta geometría o la única no tiene barras al lado.
#' @keywords internal
.lam_panel_escala_comun <- function(geos) {
  de <- function(tipo) Filter(function(x) isTRUE(x$cabe) && identical(x$tipo, tipo), geos)
  e <- de("escala"); b <- de("barras")
  if (length(e) + length(b) < 2L || !any(vapply(e, function(x) isTRUE(x$ajustada), TRUE))) return(NULL)
  ancha <- vapply(e, function(x) isTRUE(x$ancha), TRUE)
  menor <- function(k) if (any(k)) min(vapply(e[k], `[[`, 0, "size_lab"))
  list(pt = menor(!ancha), pt_ancha = menor(ancha), enunciados = any(ancha), g = min(vapply(c(e, b), `[[`, 0, "g")))
}

#' ¿Hay una escala a todo el ancho y la lámina quedó con su letra o con alguna barra cerca del mínimo?
#' @keywords internal
.lam_panel_escala_apretada <- function(geos) {
  e <- Filter(function(x) isTRUE(x$ancha) && isTRUE(x$cabe), geos)
  if (!length(e)) return(FALSE)
  barras <- c(e, Filter(function(x) identical(x$tipo, "barras"), geos))
  min(vapply(e, `[[`, 0, "size_lab")) < unlist(.std_comp("panel_escala", "letra_ancho_pt"))[1] ||
    min(vapply(barras, `[[`, 0, "g")) < 1.2 * .std_piso_panel_in()
}

#' Líneas de los enunciados y si alguna cifra sale de su barra, con esa letra y esas columnas (con memoria)
#' @keywords internal
.lam_panel_escala_medida <- function(segs, rot, size, wlab, wb) {
  clave <- paste(c(size, round(wlab, 3), round(wb, 3), rot, unlist(lapply(segs, function(s) c(s$cifra, round(s$ancho, 4), s$dibujar)))), collapse = "|")
  if (is.null(.LAM_PANEL_ESCALA_MEMO[[clave]])) {
    if (length(.LAM_PANEL_ESCALA_MEMO) > 500L) rm(list = ls(.LAM_PANEL_ESCALA_MEMO), envir = .LAM_PANEL_ESCALA_MEMO)
    assign(clave, list(lineas = vapply(rot, function(r) .lam_lineas_tinta(r, wlab, size, TRUE), 0),
                       chica = any(vapply(segs, function(s) isTRUE(.lam_tiene_peq(s, wb)), TRUE))), envir = .LAM_PANEL_ESCALA_MEMO)
  }
  .LAM_PANEL_ESCALA_MEMO[[clave]]
}
.LAM_PANEL_ESCALA_MEMO <- new.env(parent = emptyenv())
