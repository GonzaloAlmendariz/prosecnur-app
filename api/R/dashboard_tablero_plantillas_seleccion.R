# Qué preguntas toman las plantillas del tablero (dashboard_tablero_plantillas.R).
#
# Tres reglas que salieron de armar las plantillas sobre los proyectos de referencia:
#
# - Una pregunta recodificada en Procesamiento convive en la base con su original (`<v>_recod`
#   junto a `<v>`, la misma convención que Analítica, `analitica_frecuencias_preview.R`). La
#   plantilla toma la recodificada y deja la original fuera: con las dos, la misma pregunta
#   salía dos veces con el mismo enunciado.
# - Una pregunta de una opción con una sola respuesta en toda la base (un consentimiento, una
#   pregunta de entrada) daría una barra de 100 %: no entra y se avisa.
# - Las preguntas de una batería (tres o más seguidas con la misma lista y la misma sección) se
#   leen juntas en un bloque Escala; Panorama no las pone como barras sueltas.

#' Variables del resumen sin las originales que tienen recodificada
#' @param variables `$variables` de `.tablero_fuente_resumen`.
#' @return La lista sin cada `<v>` cuya `<v>_recod` también está.
#' @keywords internal
.tablero_plantilla_sin_originales <- function(variables) {
  nombres <- vapply(variables, `[[`, "", "variable")
  Filter(function(v) !paste0(v$variable, "_recod") %in% nombres, variables)
}

#' ¿La pregunta de una opción tiene una sola respuesta con casos en la base?
#' @keywords internal
.tablero_plantilla_una_respuesta <- function(v) {
  identical(v$tipo, "unica") && length(.tablero_panorama_con_casos(v)) == 1L
}

#' Primera batería del cuestionario para un bloque Escala
#'
#' Tramo de preguntas de una opción con casos, seguidas, con la misma lista y la misma sección
#' (`.tablero_plantilla_tramos`), de al menos `.TABLERO_PANORAMA_BATERIA` preguntas. Se corta en
#' `TABLERO_MAX_PARTES`.
#' @return Vector de nombres de variable, o `character(0)` si no hay batería.
#' @keywords internal
.tablero_plantilla_bateria_principal <- function(variables) {
  unicas <- Filter(function(v) identical(v$tipo, "unica") && length(.tablero_panorama_con_casos(v)) >= 2L, variables)
  for (tramo in .tablero_plantilla_tramos(unicas)) {
    if (length(tramo) >= .TABLERO_PANORAMA_BATERIA) {
      return(utils::head(vapply(tramo, `[[`, "", "variable"), TABLERO_MAX_PARTES))
    }
  }
  character(0)
}
