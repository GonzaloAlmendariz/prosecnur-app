# Casos de un cruce sin respuesta en la pregunta que lo parte (revisión metodológica del tablero publicado, F3;
# checklist-dashboard-reforma-2026-11-20).
#
# Un gráfico comparado dibuja cada grupo con la cifra del cruce. Los casos que respondieron la pregunta y no la de
# comparar no forman ningún grupo, y la app escribe "N casos no respondieron <pregunta>". Ese N lo cuenta el motor
# aquí, una vez, y viaja en todo resultado de un cruce; la app y el visor lo leen y no lo deducen restando bases.
#
# Campo `sin_respuesta_en_cruce` del resultado de un cruce (`medida = "cruce"`, también cada parte de un cruce de
# varias preguntas, el cruce de una escena comparada y el mapa de resultado, que se parte por la variable
# territorial):
#
#   variable  la pregunta que parte el cruce (`cruce` del resultado): al comparar, la pregunta de comparar
#   casos     casos sin ponderar, en la unidad de la base del cruce, que respondieron la pregunta del resultado y no
#             `variable`, ni con un valor que no es ningún grupo (esos son `fuera`, ya avisados aparte). Es
#             `sin_respuesta` de `.tablero_cruce_cuenta` (dashboard_tablero_cruce_otra_base.R): base de la tabla de
#             Cruces menos la suma de las bases de sus columnas menos los valores sin columna. null si no se publica.
#   estado    "publicable"; "suprimida" en protección estricta (con `casos` null); "no_se_cuenta" si el número no
#             existe como casos
#   motivo    null si es publicable; si no:
#               base_suprimida     la base del cruce es menor que `suprimir`: el resultado no publica ninguna cifra
#               menos_del_minimo   de 1 a `suprimir - 1` casos, con la regla de supresión de las celdas
#               comparar_multiple  la pregunta de comparar es de respuesta múltiple: una persona está en varios
#                                  grupos y la suma de sus bases no es un número de casos
#
# Base y nivel: la base del cruce (la de `base` del resultado, con el corte efectivo); nivel, el resultado. Con
# ponderación el número sigue siendo de casos sin ponderar, como la base y el `denominador` de cada grupo.
# En modo aviso (umbrales en cero) siempre es publicable.
#
# Es el único lugar donde se decide si ese número se publica. El aviso `grupos_sobre_otra_base` del mismo cruce
# (dashboard_tablero_cruce_otra_base.R) recibe este campo y escribe su `casos`: protegido aquí, protegido allí.

TABLERO_SIN_RESPUESTA_CAMPO <- "sin_respuesta_en_cruce"
TABLERO_SIN_RESPUESTA_ESTADOS <- c("publicable", "suprimida", "no_se_cuenta")
TABLERO_SIN_RESPUESTA_MOTIVOS <- c("base_suprimida", "menos_del_minimo", "comparar_multiple")

#' Casos de un cruce sin respuesta en su pregunta de partir, con la regla de supresión del estudio
#'
#' @param segmento Pregunta que parte el cruce.
#' @param cuenta `.tablero_cruce_cuenta` del cruce (lo calcula `.tablero_medida_cruce`).
#' @param base Base que publica el resultado: NA si quedó bajo `suprimir`.
#' @param modo `.tablero_modo`: en estricto, `minimo$suprimir` es el del documento; en aviso, cero.
#' @return `list(variable, casos, estado, motivo)`.
#' @keywords internal
.tablero_sin_respuesta_en_cruce <- function(segmento, cuenta, base, modo) {
  sale <- function(casos, estado, motivo = NULL) {
    list(variable = as.character(segmento), casos = casos, estado = estado, motivo = motivo)
  }
  if (is.null(cuenta)) stop_internal(sprintf("El cruce por '%s' no trae su cuenta de casos.", segmento))
  if (isTRUE(cuenta$multiple_segmento)) return(sale(NA_integer_, "no_se_cuenta", "comparar_multiple"))
  casos <- as.integer(cuenta$sin_respuesta)
  if (length(casos) != 1L || is.na(casos) || casos < 0L) {
    stop_internal(sprintf("Cuenta de casos sin respuesta inválida en el cruce por '%s': base %s, grupos %s, fuera %s.",
                          segmento, cuenta$base_cruce, cuenta$base_grupos, cuenta$fuera))
  }
  suprimir <- as.integer(modo$minimo$suprimir %||% 0L)
  if (isTRUE(modo$estricta)) {
    if (length(base) != 1L || is.na(base) || base < suprimir) return(sale(NA_integer_, "suprimida", "base_suprimida"))
    if (casos > 0L && casos < suprimir) return(sale(NA_integer_, "suprimida", "menos_del_minimo"))
  }
  sale(casos, "publicable")
}
