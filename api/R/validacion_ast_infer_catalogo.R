# =============================================================================
# Validación AST: códigos fuera de la lista de su pregunta (regla automática)
# =============================================================================
# Decisión de Gonzalo del 2026-12-10: Validación marca sola, en cada pregunta de
# una opción, los casos con un código que la lista de la pregunta no tiene (en el
# recorrido de ese día, acuerdo_3 = 7 con una lista 1 a 4 y 99 llegó al tablero
# como una categoría más). Carga ya lo avisa (carga_review_codigos_fuera.R); aquí
# se vuelve un hallazgo que se decide como cualquier otro.
#
# Alcance: select_one. En select_multiple la respuesta es una lista de códigos
# separados por espacio y el AST no tiene una primitiva para "algún código fuera
# del conjunto"; queda fuera, y Carga sigue avisando.
#
# Valores admitidos: los códigos de la lista, sus rótulos (una base que guarda el
# texto de la opción no se marca entera) y "other" si la pregunta declara
# `or_other`. Una respuesta vacía no se juzga.

.infer_catalog <- function(survey, ctx_map, choices, choices_map = NULL, collector = NULL) {
  rules <- list()
  if (is.null(choices) || !nrow(choices) || !all(c("list_name", "name") %in% names(choices))) return(rules)
  label_cols <- grep("^label", names(choices), value = TRUE)
  por_lista <- split(choices, as.character(choices$list_name))
  for (row in ctx_map) {
    i <- row$row_index
    tipo <- trimws(as.character(survey$type[i]))
    if (is.na(tipo)) next
    m <- regmatches(tipo, regexec("^select_one\\s+(\\S+)(\\s+or_other)?\\s*$", tipo, perl = TRUE))[[1]]
    if (!length(m)) next
    lista <- m[[2]]
    ch <- por_lista[[lista]]
    # Una lista que no está en `choices` (opciones externas) no se puede juzgar.
    if (is.null(ch) || !nrow(ch)) next
    codigos <- trimws(as.character(ch$name))
    codigos <- codigos[!is.na(codigos) & nzchar(codigos)]
    if (!length(codigos)) next
    rotulos <- unlist(lapply(label_cols, function(cl) trimws(as.character(ch[[cl]]))), use.names = FALSE)
    rotulos <- rotulos[!is.na(rotulos) & nzchar(rotulos)]
    admitidos <- unique(c(codigos, rotulos, if (nzchar(m[[3]])) "other"))

    var <- row$name
    label <- resolve_label_es(as.list(survey[i, , drop = FALSE]), names(survey))
    seccion <- if (length(row$group_path)) tail(row$group_path, 1) else NULL
    tabla <- if (!is.null(row$repeat_context)) row$repeat_context else "principal"
    nombre <- if (!is.null(label) && nzchar(label) && label != var) {
      sprintf("[%s] Código fuera de la lista: \"%s\"", var, label)
    } else {
      sprintf("[%s] Código fuera de la lista", var)
    }

    r <- .infer_emit(collector, "catalog", row, survey, function() {
      # Una respuesta vacía no es un código fuera de la lista.
      predicate <- ast_normalize(ast_and(ast_not(ast_is_missing(var)), ast_not_in_set(var, admitidos)))
      rr <- make_rule(
        nombre = nombre,
        tipo_regla = "catalog",
        fuente = "instrumento",
        predicate = predicate,
        gate = row$gate,
        severidad = "error",
        objetivo = sprintf("%sLa respuesta es uno de los %d códigos de la lista %s.",
                           .context_prefix(tabla, row$repeat_context, seccion), length(codigos), lista),
        seccion = seccion,
        tabla = tabla,
        repeat_context = row$repeat_context
      )
      .rule_apply_metadata(
        rr,
        primary_var = var,
        variable_roles = list(
          target = var,
          drivers = if (!is.null(row$gate)) ast_variables(row$gate) else character(0),
          compare = character(0),
          gate = if (!is.null(row$gate)) ast_variables(row$gate) else character(0)
        ),
        presentation = list(subtipo_semantico = "catalogo")
      )
    })
    if (!is.null(r)) rules[[length(rules) + 1L]] <- r
  }
  rules
}
