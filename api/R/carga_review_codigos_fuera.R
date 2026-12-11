# Carga > Revisión: códigos que no están en la lista de su pregunta.
#
# Recorrido de 10-12: la comprobación "Códigos de las opciones" decía "Coinciden con su lista" con un 7 en una pregunta
# de escala 1 a 4 (y 99). Esa línea sólo miraba el emparejamiento de textos con códigos, no los valores de la base, y
# el 7 llegaba intacto a la base limpia y al tablero. Aquí se cuentan los códigos de cada pregunta de opciones que su
# lista no tiene. No cambia nada de la base: lo dice, y Validación decide.

#' Códigos de la base que la lista de su pregunta no tiene, o `NULL` si no se puede leer el instrumento.
#' @return `list(n, preguntas)`: cada pregunta con `variable`, `lista`, `codigos` (los distintos, hasta 5) y `casos`.
#' @keywords internal
.carga_review_codigos_fuera <- function(data, instrumento) {
  survey <- instrumento$survey
  choices <- instrumento$choices
  if (!is.data.frame(data) || !is.data.frame(survey) || !is.data.frame(choices)) return(NULL)
  if (!all(c("type", "name", "list_name") %in% names(survey)) || !all(c("list_name", "name") %in% names(choices))) {
    return(NULL)
  }
  tipo <- tolower(trimws(as.character(survey$type)))
  base <- sub("\\s.*$", "", tipo)
  es_opcion <- base %in% c("select_one", "select_multiple")
  preguntas <- list()
  for (i in which(es_opcion)) {
    variable <- trimws(as.character(survey$name[[i]]))
    lista <- trimws(as.character(survey$list_name[[i]]))
    if (is.na(variable) || !nzchar(variable) || !variable %in% names(data)) next
    if (is.na(lista) || !nzchar(lista)) next
    validos <- trimws(as.character(choices$name[!is.na(choices$list_name) & trimws(choices$list_name) == lista]))
    # Una lista que no está en `choices` (opciones externas) no se puede juzgar.
    if (!length(validos)) next
    # "other" es la respuesta de `or_other`. El lector del instrumento (`reporte_instrumento()`) parte `type` en
    # tipo y lista y descarta el modificador, así que aquí no se sabe si la pregunta lo declara: "other" nunca se
    # cuenta como fuera de la lista.
    validos <- c(validos, "other")
    valores <- trimws(as.character(data[[variable]]))
    valores[is.na(valores)] <- ""
    if (identical(base[[i]], "select_multiple")) {
      partes <- strsplit(valores, "\\s+")
      malos_por_caso <- lapply(partes, function(p) setdiff(p[nzchar(p)], validos))
    } else {
      malos_por_caso <- lapply(valores, function(v) if (nzchar(v) && !v %in% validos) v else character(0))
    }
    casos <- sum(lengths(malos_por_caso) > 0L)
    if (casos == 0L) next
    codigos <- sort(unique(unlist(malos_por_caso, use.names = FALSE)))
    preguntas[[length(preguntas) + 1L]] <- list(
      variable = variable,
      lista = lista,
      codigos = as.list(utils::head(codigos, 5L)),
      casos = as.integer(casos)
    )
  }
  list(n = as.integer(length(preguntas)), preguntas = preguntas)
}
