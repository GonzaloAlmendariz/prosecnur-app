# Preguntas territoriales reconocidas por sus opciones (fuente del tablero, ADR 0151).
#
# La biblioteca de Diseño marca qué preguntas ubican al caso en un lugar ("Lugar de
# nacimiento", "¿En qué distrito de Lima Metropolitana?") y con qué nivel se armaría su
# mapa. Se reconoce con lo que ya usa Datos > Territorio para proponer códigos
# (dashboard_tablero_geo_sugerencias.R): los rótulos de las opciones comparados con los
# nombres del catálogo del INEI en cada nivel, sin tildes, mayúsculas ni signos.
#
# Reglas:
#   - Solo cuentan las opciones sustantivas ("No sabe", "Otro" quedan fuera).
#   - Una pregunta es territorial si al menos `.TABLERO_TERRITORIAL_MINIMO` de sus
#     opciones, y al menos la mitad, llevan el nombre de un área del mismo nivel.
#   - El nivel es el que reconoce más opciones; en empate gana el más amplio
#     (departamento antes que provincia, provincia antes que distrito): "Arequipa" es
#     departamento, provincia y distrito, y una lista de regiones es de departamentos.
#   - Es una propuesta para orientar a quien arma el tablero. No declara el territorio
#     ni empareja áreas: eso sigue siendo por código y lo confirma el analista.

# Opciones con nombre de área que hacen falta para llamar territorial a una pregunta.
.TABLERO_TERRITORIAL_MINIMO <- 3L

#' Nivel territorial que reconocen las opciones de una pregunta
#'
#' @param opciones Lista de `{codigo, etiqueta, no_sustantiva}` de la pregunta.
#' @return `NULL` si la pregunta no es territorial; si lo es,
#'   `list(nivel, coinciden, opciones)`: el nivel propuesto, cuántas opciones
#'   sustantivas llevan el nombre de un área de ese nivel y cuántas son.
#' @keywords internal
.tablero_fuente_territorial <- function(opciones) {
  if (!length(opciones)) return(NULL)
  sustantiva <- !vapply(opciones, function(o) isTRUE(o$no_sustantiva), logical(1))
  claves <- .tablero_geo_nombre_comparable(vapply(opciones[sustantiva], function(o) as.character(o$etiqueta %||% "")[1], ""))
  claves <- unique(claves[nzchar(claves)])
  if (length(claves) < .TABLERO_TERRITORIAL_MINIMO) return(NULL)
  mejor <- NULL
  # Del nivel más amplio al más fino: en empate se queda el primero.
  for (nivel in c("departamento", "provincia", "distrito")) {
    n <- sum(claves %in% .tablero_geo_nombres(nivel)$clave)
    if (is.null(mejor) || n > mejor$coinciden) mejor <- list(nivel = nivel, coinciden = as.integer(n), opciones = length(claves))
  }
  if (mejor$coinciden < .TABLERO_TERRITORIAL_MINIMO || mejor$coinciden * 2L < mejor$opciones) return(NULL)
  mejor
}
