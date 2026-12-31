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

#' Marca las preguntas cuyos códigos fuera de lista ya se decidieron en Validación, con la fecha del cierre.
#'
#' Revisión lee lo recibido, así que esos códigos siguen en el archivo después de limpiar. Una pregunta está resuelta
#' si la base se cerró y la base limpia ya no los tiene, o si la regla de su lista se registró sin cambios. Al reabrir
#' la base (el linaje deja de regir) vuelven a estar por decidir.
#' @param fuera resultado de `.carga_review_codigos_fuera()`.
#' @return `fuera` con `n` (las que faltan decidir), `n_resueltas`, `resuelto_en` y `resuelta` en cada pregunta.
#' @keywords internal
.carga_review_codigos_resueltos <- function(sid, base_nombre, fuera, instrumento) {
  if (is.null(fuera)) return(NULL)
  linaje <- .limpieza_linaje_vigente(sid, base_nombre) %||% list()
  cerrada <- isTRUE(linaje$enabled)
  limpia <- if (cerrada && length(fuera$preguntas)) {
    session_get(sid)$files[[calc_str(linaje$effective_data_file_id, "")]]
  }
  siguen <- NULL
  if (!is.null(limpia) && file.exists(calc_str(limpia$path, ""))) {
    datos <- .carga_normalizar_respuestas(
      limpia$path, calc_str(limpia$ext, tools::file_ext(limpia$path)), instrumento,
      .carga_editor_choice_code_maps(sid, base_nombre), "alta"
    )
    siguen <- vapply(.carga_review_codigos_fuera(datos, instrumento)$preguntas, `[[`, "", "variable")
  }
  aceptadas <- if (is.null(siguen)) character(0) else .carga_review_codigos_aceptados(sid, base_nombre)
  fuera$preguntas <- lapply(fuera$preguntas, function(p) {
    p$resuelta <- !is.null(siguen) && (!p$variable %in% siguen || p$variable %in% aceptadas)
    p
  })
  resueltas <- vapply(fuera$preguntas, function(p) isTRUE(p$resuelta), logical(1))
  fuera$n <- as.integer(sum(!resueltas))
  fuera$n_resueltas <- as.integer(sum(resueltas))
  fuera$resuelto_en <- if (any(resueltas)) calc_str(linaje$applied_at, "") else ""
  fuera
}

# Preguntas cuya regla "Respuesta fuera de lista" se dejó sin cambios en una decisión lista.
.carga_review_codigos_aceptados <- function(sid, base_nombre) {
  scope <- validacion_scope_get(sid, base_nombre)
  sin_cambios <- Filter(function(d) {
    identical(calc_str(d$status, ""), "ready") && identical(calc_str(d$action_type, ""), "ignore_rule") &&
      !length(.limpieza_ids_explicitos(d))
  }, scope$limpieza_draft %||% list())
  ids <- vapply(sin_cambios, function(d) calc_str(d$source_id, ""), character(1))
  reglas <- Filter(function(r) {
    identical(calc_str(r$tipo, ""), "fuera_catalogo") && calc_str(r$id, "") %in% ids
  }, scope$reglas_custom %||% list())
  unique(as.character(unlist(lapply(reglas, function(r) r$variables), use.names = FALSE)))
}
