# Segmento de una consulta del tablero (segunda prueba con un estudio real, defectos S6 y
# S2; ADR 0151 §7).
#
# Una consulta que declara `cruce` se parte por ese segmento o falla con su causa: el
# `cruce` nunca se ignora. Antes, una frecuencia o una múltiple con `cruce` devolvía el
# total del estudio sin segmentar y sin ningún aviso (S6), y un mapa de calor de
# frecuencias llegaba con sus partes sin columnas (S2).
#
#   cruce, promedio        ya se partían por su segmento (dashboard_tablero_resolver.R,
#                          dashboard_tablero_promedio.R).
#   frecuencia, multiple   con `cruce` se calculan como el cruce: `.tablero_medida_cruce`,
#                          sobre la base de Cruces, con su peso, sus exclusiones y la misma
#                          protección. El resultado lleva `medida` "cruce", como cualquier
#                          cruce. En una múltiple, cada celda es el porcentaje del grupo que
#                          marcó esa opción; la base de cada columna (`denominador`) son los
#                          casos del grupo que marcaron al menos una opción de la pregunta
#                          (`denominador_validos` de Cruces); `proporciones_suman_uno` es
#                          FALSE y va el aviso `multiple_no_suma_uno`. El nivel es el grupo.
#                          La medida pedida se exige igual que sin segmento: una frecuencia
#                          sobre una pregunta de respuesta múltiple (o al revés) falla.
#   media, mediana, conteo el tablero no los parte por un segmento: con `cruce` fallan con
#                          E_TABLERO_CONSULTA (`motivo` "medida_sin_segmento"). Se revisa en
#                          cada consulta y no en el documento entero, para que los demás
#                          bloques se sigan calculando (con `errores_por_bloque`).
#   con ítems              una fila de cifras no lleva segmento: lo rechaza
#                          `.tablero_partes_de_items` (dashboard_tablero_resolver_partes.R).

.TABLERO_MEDIDAS_QUE_SE_CRUZAN <- c("frecuencia", "multiple")
.TABLERO_MEDIDAS_SIN_SEGMENTO <- c("media", "mediana", "conteo", "orden")

#' Variable que parte la consulta en segmentos, o NULL
#'
#' La misma regla en el resolver, en la protección entre estados y en la cuenta del tope
#' del paquete: toda medida que se calcula por segmento con su `cruce`.
#' @keywords internal
.tablero_segmento_de_consulta <- function(q) {
  if (is.null(q) || is.null(q$cruce) || length(q$items %||% list())) return(NULL)
  if (isTRUE(q$medida %in% c("cruce", "promedio", .TABLERO_MEDIDAS_QUE_SE_CRUZAN))) q$cruce else NULL
}

#' La consulta con la medida con que se calcula: una frecuencia o una múltiple con `cruce`
#' pasa a `cruce`. Sin `cruce`, o con otra medida, vuelve igual.
#' @keywords internal
.tablero_consulta_segmentada <- function(q) {
  if (is.null(q) || is.null(q$cruce) || length(q$items %||% list())) return(q)
  if (isTRUE(q$medida %in% .TABLERO_MEDIDAS_QUE_SE_CRUZAN)) q$medida <- "cruce"
  q
}

#' Falla si la consulta (normalizada) pide un segmento que su medida no admite, o si la
#' medida pedida no es la del tipo de pregunta
#' @keywords internal
.tablero_exigir_segmento <- function(fuente, q, bloque = NA_character_) {
  if (is.null(q) || is.null(q$cruce) || length(q$items %||% list())) return(invisible(TRUE))
  if (q$medida %in% .TABLERO_MEDIDAS_SIN_SEGMENTO) {
    que <- switch(q$medida, media = "La media", mediana = "La mediana", "El conteo de casos")
    .tablero_consulta_error(
      sprintf("%s no se calcula por grupos en el tablero: la consulta la parte por %s y la cifra saldría sin partir. Quita esa pregunta o usa una pregunta de opciones.",
              que, .tablero_pregunta_en_aviso(fuente, q$cruce)),
      bloque = bloque, medida = q$medida, cruce = q$cruce, motivo = "medida_sin_segmento")
  }
  if (!q$medida %in% .TABLERO_MEDIDAS_QUE_SE_CRUZAN) return(invisible(TRUE))
  # Como sin segmento (`.tablero_medida_frecuencia`): la medida es la del tipo de pregunta.
  for (var in unlist(q$variables)) {
    if (!.has_var_or_dummies(fuente$data, var)) next   # la busca la base de Cruces, que falla con su causa
    es_sm <- identical(.freq_deteccion_variable(fuente$data, var, fuente$survey, NULL, fuente$orders_list)$tipo, "sm")
    if (identical(q$medida, "multiple") && !es_sm) {
      .tablero_consulta_error(sprintf("'%s' es de respuesta única: usa la medida 'frecuencia'.", var),
                              bloque = bloque, variable = var)
    }
    if (identical(q$medida, "frecuencia") && es_sm) {
      .tablero_consulta_error(sprintf("'%s' es de respuesta múltiple: usa la medida 'multiple'.", var),
                              bloque = bloque, variable = var)
    }
  }
  invisible(TRUE)
}
