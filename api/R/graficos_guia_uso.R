# =============================================================================
# graficos_guia_uso.R — para qué sirve cada gráfico: qué pregunta responde, qué compara, con qué medida y cuándo no conviene
# =============================================================================
#
# Gonzalo, 2026-12-29: "tiene que tener una real justificación para que esté allí […] se tiene que saber qué se compara,
# cómo se compara". La interfaz muestra estas cuatro líneas en la ficha del selector y en el "?" del panel. Valen para
# cualquier estudio: no nombran temas ni públicos de uno en particular. Un tipo sin guía no muestra nada; uno nuevo la trae.

#' @keywords internal
.GRAFICOS_GUIA_USO <- list(
  p_barras_agrupadas = c(
    responde = "¿Qué respuestas se eligieron más y, con un cruce, en cuáles difieren los grupos?",
    compara = "Las respuestas de una pregunta entre sí. Con un cruce, también los grupos: de 2 a 4 juntos, o más en columnas.",
    medida = "Porcentaje de las personas de cada grupo que eligió la respuesta.",
    no_conviene = "En una escala, donde importa el orden de las respuestas."),
  p_barras_categoricas = c(
    responde = "¿Qué respuestas se eligieron más?",
    compara = "Las respuestas de una pregunta entre sí.",
    medida = "Porcentaje de las personas que respondieron.",
    no_conviene = "En una escala, donde importa el orden de las respuestas."),
  p_lollipop = c(
    responde = "¿Qué respuestas se eligieron más?",
    compara = "Las respuestas de una pregunta entre sí, de la mayor a la menor.",
    medida = "Porcentaje de las personas que respondieron.",
    no_conviene = "En una escala, donde importa el orden de las respuestas."),
  p_dicotomica = c(
    responde = "¿Qué parte respondió Sí?",
    compara = "Las dos respuestas de cada pregunta.",
    medida = "Porcentaje de las personas que respondieron.",
    no_conviene = "Con tres respuestas o más."),
  p_pie = c(
    responde = "¿Cómo se reparte el total entre pocas respuestas?",
    compara = "Las partes de un mismo total.",
    medida = "Porcentaje de las personas que respondieron.",
    no_conviene = "Con más de 5 respuestas o en una pregunta de respuesta múltiple."),
  p_donut = c(
    responde = "¿Cómo se reparte el total entre pocas respuestas?",
    compara = "Las partes de un mismo total.",
    medida = "Porcentaje de las personas que respondieron.",
    no_conviene = "Con más de 5 respuestas o en una pregunta de respuesta múltiple."),
  p_barras_apiladas = c(
    responde = "¿Qué nivel de la escala predomina?",
    compara = "Grupos que respondieron la misma escala.",
    medida = "Porcentaje de cada respuesta. El Top Two Box suma las dos favorables.",
    no_conviene = "En una pregunta de respuesta múltiple, que no suma 100 %."),
  p_barras_multiapiladas = c(
    responde = "¿Qué nivel de la escala predomina en cada pregunta?",
    compara = "Preguntas o grupos que comparten la misma escala.",
    medida = "Porcentaje de cada respuesta. El Top Two Box suma las dos favorables.",
    no_conviene = "En una pregunta de respuesta múltiple, que no suma 100 %."),
  p_barras_divergentes = c(
    responde = "¿Pesan más las respuestas favorables o las desfavorables?",
    compara = "Los dos lados de la escala, en preguntas o grupos que la comparten.",
    medida = "Porcentaje de cada respuesta y suma de cada lado.",
    no_conviene = "En una escala sin un lado favorable y otro desfavorable."),
  p_ranking = c(
    responde = "¿Qué opción se prefiere primero y cuál aparece más en la lista?",
    compara = "Las opciones de una pregunta de ordenamiento.",
    medida = "Porcentaje de personas que puso la opción en cada lugar, o su posición promedio.",
    no_conviene = "En una pregunta que no pide ordenar."),
  p_dumbbell = c(
    responde = "¿En qué temas se separan los grupos y por cuántos puntos?",
    compara = "Grupos dentro de cada tema, con una misma medida.",
    no_conviene = "En las respuestas ordenadas de una sola pregunta, ni con más de 8 preguntas y tres o más grupos, que se leen mejor en un mapa de calor."),
  p_panorama = c(
    responde = "¿Qué preguntas tienen el porcentaje más alto y el más bajo, en total o en cada público?",
    compara = "Las preguntas entre sí, en cada público o en cada grupo.",
    medida = "Porcentaje de las respuestas que suma el indicador.",
    no_conviene = "Para medir la distancia entre públicos, que se ve en la brecha entre grupos."),
  p_sintesis_calor = c(
    responde = "¿Cómo cambian varias preguntas entre muchos públicos o grupos a la vez?",
    compara = "Cada pregunta entre los públicos o los grupos.",
    no_conviene = "Con una sola pregunta, que va en barras apiladas, ni con dos grupos, que van en la brecha entre grupos."),
  p_sintesis_columnas = c(
    responde = "¿Cómo se reparten las respuestas de una pregunta de escala en cada público o grupo?",
    compara = "Los públicos o los grupos que respondieron la misma escala.",
    medida = "Porcentaje de cada respuesta. El Top Two Box suma las dos favorables.",
    no_conviene = "Con más de cinco grupos ni con varias preguntas a la vez."),
  p_heatmap_cruce = c(
    responde = "¿Qué grupos tienen las cifras altas y bajas?",
    compara = "Las respuestas de una pregunta en 3 grupos o más.",
    no_conviene = "Con dos grupos, que se leen mejor en barras."),
  p_serie_temporal = c(
    responde = "¿Cómo cambió un resultado entre mediciones?",
    compara = "La misma pregunta en dos mediciones o más.",
    no_conviene = "Si la pregunta o sus respuestas cambiaron de una medición a otra."),
  p_sintesis_anios = c(
    responde = "¿Cómo cambió el resultado de cada público desde las mediciones anteriores?",
    compara = "La misma pregunta en la medición actual y en las anteriores, en cada público. Con un solo público, varias preguntas o varias respuestas de una pregunta múltiple.",
    medida = "Porcentaje de las personas de cada medición que eligió las respuestas que se suman.",
    no_conviene = "Si la pregunta o sus respuestas cambiaron de una medición a otra."),
  p_opciones_publico = c(
    responde = "¿Qué opciones elige cada público y cuáles pesan más en uno que en otro?",
    compara = "Las opciones de una pregunta entre públicos: las bases del informe o los grupos que forma otra pregunta.",
    medida = "Porcentaje de las personas de cada público que eligió la opción.",
    no_conviene = "Con más de seis públicos, o si la pregunta es una escala. Con una sola base, usar Barras agrupadas con una columna por grupo, salvo que se necesite reunir públicos, separar una opción o resaltar la mayor."),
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
