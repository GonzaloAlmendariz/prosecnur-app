# Ajuste de los rótulos de las síntesis a la lámina (premisas, calor, puntos y pendiente).
#
# Una síntesis puede llevar muchas preguntas con enunciados largos. Las filas se reparten el alto del panel, así que el
# rótulo de cada fila se parte y se achica hasta que no pisa al de la fila vecina: primero a lo ancho declarado, después
# un poco más ancho (sin pasar de una fracción de la lámina) y bajando el cuerpo de 10 a 8 pt. Si ni así cabe, la lámina
# queda con el cuerpo mínimo y se avisa al analista, que puede declarar nombres cortos o repartir las preguntas.

.SINTESIS_PT_MIN <- 8
.SINTESIS_INTERLINEA <- 0.95        # interlineado de los rótulos de dos o más líneas, en múltiplos del cuerpo
.SINTESIS_TINTA_LINEA <- 1.15       # alto de una línea de Arial, en múltiplos del cuerpo
.SINTESIS_ANCHO_IN <- 9.5           # medidas de la ranura de un gráfico cuando el render no las da
.SINTESIS_ALTO_IN <- 4.9

#' Alto que piden las filas de una síntesis para que ningún rótulo pise al de al lado, hasta el de una página del Word
#' @param filas Rótulos. @param ancho Caracteres por línea. @param fijo Pulgadas que no son filas (encabezado, nota y leyenda).
#' @param extra Alto de los títulos entre filas, en filas.
#' @return Pulgadas, o `NULL` si basta el alto de fábrica.
#' @keywords internal
.sintesis_alto_filas <- function(filas, ancho, fijo = 1.3, extra = 0) {
  lineas <- .sintesis_lineas(stringr::str_wrap(as.character(filas), ancho))
  h <- fijo + (length(filas) + extra) * (max(1L, lineas) * .SINTESIS_PT_ROTULO * .SINTESIS_TINTA_LINEA / 72 + 0.06)
  if (h <= .SINTESIS_ALTO_IN) NULL else min(h, 8.5)
}

#' Medida de la ranura en pulgadas, o la de fábrica
#' @keywords internal
.sintesis_medida <- function(x, defecto) {
  v <- suppressWarnings(as.numeric(x)[1])
  if (length(v) && is.finite(v) && v > 0.5) v else defecto
}

#' Nota al pie partida al ancho del gráfico (10 pt), para que no se salga por la derecha
#' @keywords internal
.sintesis_nota_partida <- function(texto, ancho_in, pt = 10) {
  if (is.null(texto) || !nzchar(texto)) return(texto)
  por_linea <- max(40L, floor((ancho_in - 0.3) * 72 / (pt * 0.52)))
  stringr::str_wrap(texto, por_linea)
}

#' Alto del panel de un ggplot dibujado a `ancho` x `alto` pulgadas
#'
#' Suma los altos fijos (título, nota, eje, franjas, leyenda) en un dispositivo del mismo tamaño y lo resta del total.
#' Deja el dispositivo activo como estaba.
#' @keywords internal
.sintesis_alto_panel <- function(p, ancho, alto) {
  previo <- grDevices::dev.cur()
  archivo <- tempfile(fileext = ".png")
  grDevices::png(archivo, width = ancho, height = alto, units = "in", res = 72)
  on.exit({
    grDevices::dev.off()
    if (previo > 1L) grDevices::dev.set(previo)
    unlink(archivo)
  }, add = TRUE)
  g <- ggplot2::ggplotGrob(p)
  h <- g$heights
  nulos <- grid::unitType(h) == "null"
  fijo <- sum(grid::convertHeight(h[!nulos], "in", valueOnly = TRUE))
  max(alto - fijo, 0.5)
}

#' Líneas de cada rótulo ya partido
#' @keywords internal
.sintesis_lineas <- function(x) lengths(strsplit(x, "\n", fixed = TRUE))

#' Cuerpo y ancho de partición con que los rótulos de las filas caben sin pisarse
#'
#' @param rotulos Rótulos en el orden de las filas (de arriba abajo o al revés: sólo importan los vecinos).
#' @param alto_fila Distancia entre los centros de dos filas, en pulgadas.
#' @param ancho Caracteres por línea declarados.
#' @param ancho_max_in Ancho máximo que puede ocupar la columna de rótulos, en pulgadas.
#' @return Lista con `texto` (partido), `pt`, `ancho` y `cabe`.
#' @keywords internal
.sintesis_rotulos_que_caben <- function(rotulos, alto_fila, ancho, ancho_max_in, pt_max = .SINTESIS_PT_ROTULO,
                                        pt_min = .SINTESIS_PT_MIN) {
  rotulos <- as.character(rotulos)
  ancho <- max(10L, as.integer(ancho)[1])
  fila_pt <- alto_fila * 72
  cabe_con <- function(w, pt) {
    l <- .sintesis_lineas(w)
    if (length(l) < 2L) return(TRUE)
    # Dos filas vecinas: la mitad del bloque de cada una más una línea de tinta (y 1 pt de aire) caben en la distancia.
    medio <- (l - 1L) * pt * .SINTESIS_INTERLINEA / 2
    all(medio[-1] + medio[-length(medio)] + pt * .SINTESIS_TINTA_LINEA + 1 <= fila_pt)
  }
  ultimo <- NULL
  for (pt in seq(pt_max, pt_min, by = -0.5)) {
    tope <- max(ancho, floor(ancho_max_in * 72 / (pt * 0.5)))
    for (a in unique(pmin(as.integer(round(ancho * c(1, 1.25, 1.5, 1.75, 2))), tope))) {
      w <- stringr::str_wrap(rotulos, a)
      ultimo <- list(texto = w, pt = pt, ancho = a, cabe = FALSE)
      if (cabe_con(w, pt)) { ultimo$cabe <- TRUE; return(ultimo) }
    }
  }
  ultimo
}

#' Ajusta el eje de filas de una síntesis a la lámina y avisa si no cabe
#'
#' @param p El gráfico con las filas en el eje y (escala discreta).
#' @param items Preguntas en el orden de las filas, de abajo arriba (como `limits` de la escala).
#' @param rot Rótulos por pregunta.
#' @param expandir Filas extra que ocupa la expansión del eje (0.6 por lado en una escala discreta de fábrica).
#' @param extra_escala Argumentos extra de `scale_y_discrete`.
#' @keywords internal
.sintesis_ajustar_filas <- function(p, items, rot, ancho_rotulo, ancho, alto, titulo = NULL, expandir = 1.2,
                                    fraccion_rotulo = 0.45, extra_escala = list()) {
  ancho <- .sintesis_medida(ancho, .SINTESIS_ANCHO_IN)
  alto <- .sintesis_medida(alto, .SINTESIS_ALTO_IN)
  panel <- .sintesis_alto_panel(p, ancho, alto)
  alto_fila <- panel / (length(items) + expandir)
  aj <- .sintesis_rotulos_que_caben(unname(rot[items]), alto_fila, ancho_rotulo, ancho * fraccion_rotulo)
  if (!isTRUE(aj$cabe)) {
    .pulso_aviso("Las ", length(items), " preguntas de \"", titulo %||% "una síntesis",
                 "\" no caben con sus rótulos completos: conviene declarar nombres cortos o repartirlas en dos láminas.")
  }
  escala <- do.call(ggplot2::scale_y_discrete, c(list(limits = items, labels = aj$texto), extra_escala))
  suppressMessages(p + escala +
    ggplot2::theme(axis.text.y = ggplot2::element_text(colour = .std_color("azul"), size = aj$pt, hjust = 1,
                                                       lineheight = .SINTESIS_INTERLINEA)))
}
