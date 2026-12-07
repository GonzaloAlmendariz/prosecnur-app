# Enunciado de una variable recodificada (`*_recod`) cuando el analista le puso una etiqueta propia.
#
# Frecuencias y Cruces rotulan una recodificada con el enunciado de su original y el sufijo "(Recodificada)": así
# "edad_recod" sale "Edad (años) (Recodificada)". Si el analista renombra la recodificada en Analítica > Variables
# ("Grupo de edad"), esa etiqueta manda y sale tal como la escribió. La etiqueta editada llega como `labels_override` o
# aplicada por `.analitica_apply_label_overrides`, que la marca con `etiqueta_editada` en la columna y en la entrada de
# `orders_list` (una múltiple guardada en columnas por opción no tiene una columna con su nombre). Sin esa marca, la
# etiqueta que trae la columna es la de la recodificación y sigue la regla de siempre.

#' Etiqueta propia de una recodificada, o NULL si no la tiene
#' @keywords internal
.titulo_recod_propio <- function(var, labels_override = NULL, df = NULL, orders_list = NULL) {
  if (!is.null(labels_override) && var %in% names(labels_override)) {
    lab <- as.character(labels_override[[var]] %||% "")[1]
    if (!is.na(lab) && nzchar(trimws(lab))) return(lab)
  }
  if (!is.null(df) && var %in% names(df) && isTRUE(attr(df[[var]], "etiqueta_editada", exact = TRUE))) {
    lab <- as.character(attr(df[[var]], "label", exact = TRUE) %||% "")[1]
    if (!is.na(lab) && nzchar(trimws(lab))) return(lab)
  }
  ord <- if (is.list(orders_list)) orders_list[[var]] else NULL
  if (is.list(ord) && isTRUE(ord$etiqueta_editada)) {
    lab <- as.character(ord$label %||% "")[1]
    if (!is.na(lab) && nzchar(trimws(lab))) return(lab)
  }
  NULL
}
