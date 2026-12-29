# =============================================================================
# graficos_guia_uso.R — para qué sirve cada gráfico: qué pregunta responde, qué compara, con qué medida y cuándo no conviene
# =============================================================================
#
# Gonzalo, 2026-12-29: "tiene que tener una real justificación para que esté allí […] se tiene que saber qué se compara,
# cómo se compara". La interfaz muestra estas cuatro líneas en la ficha del selector y en el "?" del panel. Valen para
# cualquier estudio: no nombran temas ni públicos de uno en particular. Un tipo sin guía no muestra nada; uno nuevo la trae.

#' @keywords internal
.GRAFICOS_GUIA_USO <- list(
  p_opciones_publico = c(
    responde = "¿Qué opciones elige cada público y cuáles pesan más en uno que en otro?",
    compara = "Las opciones de una pregunta entre públicos: las bases del informe o los grupos que forma otra pregunta.",
    medida = "Porcentaje de las personas de cada público que eligió la opción.",
    no_conviene = "Con más de seis públicos, o si la pregunta es una escala."),
  p_opciones_tipo = c(
    responde = "¿Qué opciones se eligen más dentro de cada tipo?",
    compara = "Las opciones de una pregunta, reunidas en los tipos que se definen en el panel.",
    medida = "Porcentaje de personas que eligió cada opción.",
    no_conviene = "Con menos de nueve opciones, o sin una clasificación acordada."),
  p_tipos_respuesta = c(
    responde = "¿Cuántas personas se quedan en un solo tipo de respuesta y cuántas combinan varios?",
    compara = "Los públicos entre sí, según los tipos de opciones que se definen en el panel.",
    medida = "Porcentaje de las personas de cada público: en un solo tramo, o con al menos una opción del tipo.",
    no_conviene = "Si la agrupación de las opciones no se acordó antes."),
  p_opcion_frecuencia = c(
    responde = "¿Cuántas personas eligen cada opción y qué dicen de ella?",
    compara = "Las opciones de una pregunta múltiple, cada una dividida por la pregunta que abre: frecuencia, satisfacción, gravedad.",
    medida = "Porcentaje de todas las personas que respondieron, no solo de quienes eligieron la opción.",
    no_conviene = "Si el cuestionario no tiene esa pregunta para cada opción, con las mismas respuestas."),
  p_puestos = c(
    responde = "¿En qué puesto queda cada opción en cada público?",
    compara = "El orden de las opciones de una pregunta entre públicos.",
    medida = "Puesto según el porcentaje de cada público. Dos porcentajes iguales comparten puesto.",
    no_conviene = "Con un solo público, o si los porcentajes difieren en 1 o 2 puntos."),
  p_diferencias_total = c(
    responde = "¿En qué opciones se aparta cada grupo del total?",
    compara = "Los grupos que forma una pregunta de respuesta única con el total de su base.",
    medida = "Diferencia en puntos porcentuales con el total, o el porcentaje de cada grupo. El color mide distancia, no significancia estadística.",
    no_conviene = "Con menos de cinco grupos, o si casi todos tienen pocos casos."),
  p_opciones_juntas = c(
    responde = "¿Qué opciones suele elegir la misma persona?",
    compara = "Cada opción de una pregunta múltiple con las demás.",
    medida = "Entre quienes eligieron la opción de la fila, el porcentaje que eligió también la de la columna.",
    no_conviene = "Con más de diez opciones, o si las opciones tienen pocos casos."),
  p_casos_publico = c(
    responde = "¿Cuántas personas de cada público respondieron?",
    compara = "Los públicos del informe por su número de casos.",
    medida = "Casos y porcentaje del total de personas que respondieron.",
    no_conviene = "Con tres públicos o menos."),
  p_slide_resumen_publico = c(
    responde = "¿Qué respondió un público en cuatro preguntas clave?",
    compara = "Cuatro preguntas de un solo público. Los demás públicos salen en su propia lámina.",
    medida = "La de cada gráfico, sobre las personas que respondieron su pregunta.",
    no_conviene = "Para comparar públicos.")
)

#' La guía de un gráfico o una lámina para el registro; `NULL` si no tiene
#' @keywords internal
.graficos_guia_uso <- function(nombre) {
  g <- .GRAFICOS_GUIA_USO[[nombre]]
  if (is.null(g)) NULL else as.list(g)
}
