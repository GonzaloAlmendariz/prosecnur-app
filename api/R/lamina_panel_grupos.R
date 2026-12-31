# =============================================================================
# lamina_panel_grupos.R — la escala de un panel escribe la afirmación de cada bloque de públicos
# =============================================================================
#
# Una escala cruzada por público ("Tiempo completo", "Tiempo parcial") rotula cada barra con el público, y la afirmación
# va en `grupo_titulo`. La lámina de un gráfico la escribe como enunciado del bloque; los paneles de una lámina de varios
# gráficos solo leían el rótulo de la fila: salían cuatro barras con los públicos repetidos y ningún texto decía a qué
# afirmación correspondían. Norma 1 del ADR 0164: nada se pierde.
#
# Regla:
#   - una sola afirmación: es la pregunta del panel, si el analista no le puso otra;
#   - varias, a todo el ancho: el enunciado a la izquierda y el público junto a su barra, como en la lámina de escala;
#   - varias, en media lámina: el enunciado encima de las barras de su bloque.
# Las compuertas y el dibujo leen la misma medida (`.lam_panel_escala_geo`).

#' Bloques de una escala cruzada por público, en el orden en que se dibujan
#' @param filas Índices de `espec$filas`, en su orden.
#' @return `list(tramo, texto, filas_por)` con el bloque de cada fila, la afirmación y las filas de cada bloque; `NULL` sin bloques.
#' @keywords internal
.lam_panel_bloques <- function(espec, filas = espec$orden$aplicado %||% seq_len(NROW(espec$filas))) {
  id <- as.character(espec$filas$grupo_id)[filas]
  if (!length(id) || anyNA(id)) return(NULL)
  tit <- as.character(espec$filas$grupo_titulo %||% NA_character_)
  tit <- if (length(tit) == NROW(espec$filas)) tit[filas] else rep(NA_character_, length(id))
  sin <- is.na(tit) | !nzchar(trimws(tit)); tit[sin] <- id[sin]
  tramo <- cumsum(c(TRUE, id[-1] != id[-length(id)]))
  list(tramo = tramo, texto = tit[!duplicated(tramo)], filas_por = tabulate(tramo))
}

#' ¿La escala compara públicos en dos o más afirmaciones?
#' @keywords internal
.lam_panel_con_bloques <- function(espec) {
  is.list(espec) && identical(espec$tipo, "escala") && length(.lam_panel_bloques(espec)$texto) >= 2L
}

#' La pregunta de un panel: la que ya tiene o, si no tiene, la única afirmación de su escala
#' @keywords internal
.lam_panel_pregunta <- function(espec, pregunta = NULL) {
  if (!is.null(pregunta) && length(pregunta) && !is.na(pregunta[1]) && nzchar(trimws(pregunta[1]))) return(pregunta)
  if (!is.list(espec) || !identical(espec$tipo, "escala")) return(pregunta)
  b <- .lam_panel_bloques(espec)
  # La fila que ya se rotula con la afirmación no la repite.
  if (length(b$texto) != 1L || any(vapply(as.character(espec$filas$rotulo), .lam_mismo_texto, TRUE, b = b$texto))) return(pregunta)
  b$texto
}

#' Lo que piden los bloques de una escala, con esa letra y esas columnas
#'
#' @param ancha A todo el ancho: enunciado al lado. Si no, encima. @param col Ancho de la columna de rótulos (in).
#' @return Los bloques con `lado`, el ancho del público (`w_publico`) y del enunciado (`w_enunciado`), el alto de cada enunciado
#'   (`alto`), el aire entre bloques (`sep`), lo que agregan al alto de las filas (`extra`) y lo que cada enunciado al lado pide por fila (`por_fila`).
#' @keywords internal
.lam_panel_bloques_medir <- function(bloques, rot, size, col, w, ancha) {
  if (is.null(bloques)) return(NULL)
  R <- .std_comp("panel_escala"); G <- length(bloques$texto); linea <- size * 1.2 / 72
  sep <- R$entre_bloques * (G - 1L)
  if (!ancha) {
    lineas <- .lam_lineas_tinta(bloques$texto, w, size, TRUE)
    alto <- unname(lineas) * linea + 0.08
    return(c(bloques, list(lado = FALSE, w_publico = col, alto = alto, lineas = max(lineas), sep = R$entre_bloques, extra = sep + sum(alto), por_fila = 0)))
  }
  # La columna del público: la más angosta que lo escribe en dos líneas sin partir una palabra.
  anchos <- seq(R$publico_min, R$publico_max, by = 0.1)
  sirve <- vapply(anchos, function(a) max(.lam_lineas_tinta(rot, a, size, TRUE)) <= 2L && .lam_palabra_max(rot, size) + 0.2 <= a, TRUE)
  wp <- if (any(sirve)) anchos[which(sirve)[1]] else R$publico_max
  we <- col - wp - 0.1
  lineas <- .lam_lineas_tinta(bloques$texto, we, size, TRUE); alto <- unname(lineas) * linea
  c(bloques, list(lado = TRUE, w_publico = wp, w_enunciado = we, alto = alto, lineas = max(lineas), sep = R$entre_bloques, extra = sep, por_fila = max((alto + R$entre_enunciados) / bloques$filas_por)))
}

#' La palabra más ancha de unos textos (in de tinta)
#' @keywords internal
.lam_palabra_max <- function(textos, size, negrita = TRUE) {
  max(0, .lam_ancho_tinta(unlist(strsplit(as.character(textos), "[[:space:]]+")), size, negrita))
}

#' Escribe el enunciado del bloque que empieza en `yy`
#' @return El `y` donde empieza su primera fila.
#' @keywords internal
.lam_panel_bloque_texto <- function(lz, b, k, x, w, yy, fila, size) {
  if (k > 1L) yy <- yy + b$sep
  azul <- .std_color("azul")
  if (!b$lado) {
    .lam_txt(lz, b$texto[k], x, yy, w, b$alto[k] + 0.04, size, azul, bold = TRUE, align = "left", nombre = "panel:enunciado")
    return(yy + b$alto[k])
  }
  h <- b$alto[k] + 0.1
  .lam_txt(lz, b$texto[k], x, yy + 0.05 + (b$filas_por[k] * fila - h) / 2, b$w_enunciado, h, size, azul, bold = TRUE, align = "left",
           nombre = "panel:enunciado", anclaje = "ctr")
  yy
}
