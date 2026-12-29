# =============================================================================
# lamina_panel_ajustado.R — el panel de categórica que no cabe con la regla del recetario se ajusta, no cae al respaldo
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT con piezas nativas. En las láminas de tres a seis gráficos,
# una categórica de cinco o seis opciones con rótulos largos ("Quinto ciclo (tercer año de estudios)") no cabía en su
# celda y el panel iba con su gráfico de respaldo (ggplot por rvg), con la letra a 7 pt y otra columna de rótulos que el
# panel vecino. La dicotomía con una pregunta de tres líneas tampoco entraba en la celda de 2.1 in.
#
# Último recurso, después de todas las reglas anteriores (que no cambian): barras horizontales que usan todo el alto de la
# celda, con el rótulo partido en líneas y la letra que baja de medio en medio punto hasta 7.5 pt (el respaldo escribía
# esas mismas celdas a 7 pt); en las celdas más bajas la columna de rótulos crece del 55 % al 62 % del panel. Lo que ya cabía sale igual.

.LAM_AJUSTADO_PISO_PT <- 7.5
.LAM_AJUSTADO_FILA_MIN <- 0.16

#' Geometría de un panel con la regla del recetario (`.lam_panel_geo_regla`, lamina_mixtas.R)
#'
#' Es la que leen las compuertas. Dentro de la segunda pasada de `.lam_perfil_plan` (opción `prosecnur.lam_panel_ajustar`)
#' también cuenta las barras ajustadas, para que el reparto de alto entre filas las considere.
#' @keywords internal
.lam_panel_geo <- function(espec, x, y, w, h, pregunta = NULL, publico = NULL, leyenda = TRUE, receta = NULL, estilo = NULL) {
  f <- if (isTRUE(getOption("prosecnur.lam_panel_ajustar"))) .lam_panel_geo_dibujo else .lam_panel_geo_regla
  f(espec, x, y, w, h, pregunta, publico, leyenda, receta = receta, estilo = estilo)
}

#' Geometría con la que se dibuja un panel: la de siempre o, si la categórica no cabe, sus barras ajustadas
#'
#' Sólo la usa el dibujo (`.lam_panel_mixto`). Las compuertas (`.lam_mixta_cabe`, el reparto de alto de
#' `.lam_perfil_plan`) siguen leyendo `.lam_panel_geo`, así que el reparto entre filas, el piso de la barra y el grosor
#' común se prueban primero; el ajuste entra sólo en el panel que después de todo eso iría al respaldo
#' (`.lam_perfil_ultimo_recurso`).
#' @inheritParams .lam_panel_geo_regla
#' @keywords internal
.lam_panel_geo_dibujo <- function(espec, x, y, w, h, pregunta = NULL, publico = NULL, leyenda = TRUE, receta = NULL, estilo = NULL) {
  geo <- .lam_panel_geo_regla(espec, x, y, w, h, pregunta, publico, leyenda, receta = receta, estilo = estilo)
  if (isTRUE(geo$cabe) && identical(geo$tipo, "columnas") && identical(.lam_direccion_pedida(espec), "columnas")) return(geo)
  if (!is.null(estilo$filas_iguales) && is.null(receta) && is.list(espec) && identical(espec$tipo, "categorica")) {   # lamina_perfil_filas_iguales.R
    return(.lam_panel_barras_ajustadas(espec, x, y, w, h, pregunta, publico, estilo = estilo) %||% geo)
  }
  if (isTRUE(geo$cabe) || !is.list(espec) || !identical(espec$tipo, "categorica")) return(geo)
  .lam_panel_barras_ajustadas(espec, x, y, w, h, pregunta, publico, receta = receta, estilo = estilo) %||% geo
}

#' Último paso de `.lam_perfil_plan`: el panel que sigue sin caber pasa a nativo si sus barras ajustadas caben
#'
#' @param plan Lo que arma `.lam_perfil_plan` (`geo`, `estilo`, `caben`).
#' @return `plan$caben` con los paneles rescatados en `TRUE`.
#' @keywords internal
.lam_perfil_ultimo_recurso <- function(plan, especs, preguntas, publicos, compartida) {
  caben <- plan$caben
  for (k in which(!caben)) {
    p <- plan$geo$paneles[[k]]; e <- especs[[k]]
    if (is.null(p) || !is.null(p$receta$lateral) || !is.list(e) || !identical(e$tipo, "categorica")) next
    g <- .lam_panel_geo_dibujo(e, p$x, p$y, p$w, p$h, preguntas[[k]], publicos[[k]], !compartida[k], receta = p$receta,
                               estilo = plan$estilo)
    caben[k] <- isTRUE(g$cabe)
  }
  caben
}

#' y (in) de la primera fila de las barras ajustadas: bajo la caja de la pregunta y su público, como las barras con el estilo
#' de la lámina (lamina_perfil_panel.R)
#' @keywords internal
.lam_panel_ajustado_y0 <- function(y, w, pregunta = NULL, publico = NULL, estilo = NULL, receta = NULL) {
  con_pub <- !is.null(publico) && nzchar(publico)
  dy <- if (!is.null(pregunta) && nzchar(pregunta)) {
    if (!is.null(estilo)) .lam_perfil_dy(pregunta, w, estilo) else 0.22 * (.lam_panel_lineas(pregunta, w) - 1)
  } else 0
  y + (receta$barras$dy %||% (if (!is.null(pregunta) && nzchar(pregunta)) 0.3 + (if (con_pub) 0.26 else 0) + .std_comp("perfil", "aire_titulo") else 0.05)) + dy
}

#' Barras de una categórica ajustadas a su celda: todo el alto, rótulos partidos y la letra hasta 8 pt
#'
#' @return Geometría `barras` (la que dibuja `.lam_panel_mixto` con `.lam_barras_h`) con `ajustada = TRUE`, o `NULL` si ni
#'   a 7.5 pt los rótulos caben en su fila (filas de menos de 0.16 in).
#' @keywords internal
.lam_panel_barras_ajustadas <- function(espec, x, y, w, h, pregunta = NULL, publico = NULL, receta = NULL, estilo = NULL) {
  if (!is.null(receta) && !isTRUE(receta$conserva_estilo)) estilo <- NULL
  n <- length(espec$largos); if (n < 1L || length(espec$rotulos) != n) return(NULL)
  fin <- y + h
  y0 <- .lam_panel_ajustado_y0(y, w, pregunta, publico, estilo, receta)
  fila <- (fin - y0 - .std_comp("perfil", "margen_inf")) / n
  if (!is.finite(fila) || fila < .LAM_AJUSTADO_FILA_MIN) return(NULL)
  fila <- min(fila, 0.5)
  nb <- .std_negrita_forzada("categorias")
  iguales <- estilo$filas_iguales   # la letra y la columna que comparte con el gráfico de al lado (lamina_perfil_filas_iguales.R)
  inicio <- iguales$size %||% min(estilo$rotulo_pt %||% .std_pt("rotulo_categoria"), 11)
  for (frac in c(0.55, 0.62)) for (size in seq(inicio, .LAM_AJUSTADO_PISO_PT, by = -0.5)) {
    wcif <- max(0.55, max(.lam_ancho_txt(espec$cifras, size, TRUE)) + 0.12)
    wlab <- min(w * frac, max(0.6, max(.lam_ancho_tinta(espec$rotulos, size, nb)) + 0.3))
    if (w - wlab - wcif < 0.6) wlab <- max(0.6, w - wcif - 0.6)
    wlab <- iguales$wlab %||% wlab
    altos <- vapply(espec$rotulos, function(r) .lam_alto_tinta(r, wlab, size, nb), 0)
    if (all(altos - 0.1 <= fila - 0.02)) {
      g <- max(0.06, min(.std_grosor(n, "categorias"), fila * 0.62))
      return(list(tipo = "barras", x = x, w = w, y0 = y0, fila = fila, g = g, wlab = wlab, size = size, receta = receta,
                  cabe = TRUE, ajustada = TRUE))
    }
  }
  NULL
}
