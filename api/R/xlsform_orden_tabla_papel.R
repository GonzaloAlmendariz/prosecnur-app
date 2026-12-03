# La pregunta de orden con tabla de lugares en papel (Word y PDF del formulario).
#
# En papel no hay cálculos ni filtros: va la selección `pX` como siempre y,
# debajo, una matriz con una fila por opción ordenable y una columna por lugar
# (1.º a N.º), con las celdas vacías para escribir. El enunciado de la matriz es
# la instrucción; que solo se responde si marcó más de una opción se dice una vez
# en la ayuda. `pX_otro` va sin número. Las notas, la cabecera, el grupo y los
# puestos no se imprimen. Contrato: docs/qa/checklist-orden-tabla-lugares-2026-11-24.md.

# Rótulo de la fila de "Otro" en el formulario ("Otro: ${p2_otro}") sin la referencia.
.ot_papel_sin_referencia <- function(x) trimws(sub(":?\\s*\\$\\{[^}]+\\}\\s*$", "", x))

#' Survey de papel para las preguntas de orden con tabla de lugares
#'
#' Acepta la fila compacta (la expande) o un bloque ya expandido (lo reconoce).
#'
#' @param survey,choices data.frames de las hojas del XLSForm.
#' @return list(survey, choices, matrix_groups): `matrix_groups` son los grupos
#'   de matriz de las tablas de lugares, para sumar a los que manda el editor.
#' @keywords internal
xlsform_orden_tabla_papel <- function(survey, choices) {
  exp <- xlsform_orden_tabla_expandir(survey, choices)
  s <- exp$survey
  ch <- exp$choices
  bloques <- xlsform_orden_tabla_reconocer(s, ch)
  if (!length(bloques)) return(list(survey = s, choices = ch, matrix_groups = list()))
  s <- .ot_asegurar(s, c("hint", "paper_number", "relevant", "constraint", "choice_filter", "appearance", "required"))
  label_cols <- .ot_cols_idioma(names(s), "label")
  hint_cols <- .ot_cols_idioma(names(s), "hint")
  msg_cols <- .ot_cols_idioma(names(s), "constraint_message")
  nombres <- s$name
  quitar <- integer(0)
  grupos <- list()
  for (b in bloques) {
    x <- b$nombre
    # Los textos del analista (la fila compacta); un bloque que llegó ya expandido no trae ayuda de papel.
    del_editor <- exp$bloques[[x]]$textos %||% list()
    en_bloque <- nombres[b$filas]
    s$paper_number[b$filas[en_bloque == paste0(x, "_otro")]] <- "-"
    lugares <- b$filas[en_bloque %in% b$lugares]
    for (col in c("relevant", "constraint", "choice_filter", "appearance", "required", msg_cols)) {
      s[[col]][lugares] <- ""
    }
    s$paper_number[lugares] <- "-"
    for (col in hint_cols) s[[col]][lugares] <- ""
    for (col in hint_cols) s[[col]][lugares[[1]]] <- del_editor$ayuda_papel %||% ""
    for (col in label_cols) s[[col]][lugares] <- .ot_papel_sin_referencia(s[[col]][lugares])
    conservar <- en_bloque == x | en_bloque == paste0(x, "_otro") | en_bloque %in% b$lugares
    quitar <- c(quitar, b$filas[!conservar])
    instruccion <- trimws(b$textos$instruccion)
    if (!nzchar(instruccion)) instruccion <- trimws(del_editor$instruccion %||% "")
    grupos[[length(grupos) + 1L]] <- list(
      members = as.list(b$lugares),
      tenor = sub(":\\s*$", ".", instruccion),
      special = "none",
      header = "categorias",
      vacias = TRUE
    )
  }
  s <- s[setdiff(seq_len(nrow(s)), quitar), , drop = FALSE]
  rownames(s) <- NULL
  list(survey = s, choices = ch, matrix_groups = grupos)
}

#' Grupos de matriz del papel con las tablas de lugares sumadas
#'
#' `grupos_editor` es lo que manda el editor en `options$matrix_groups`. Si lo
#' manda (aunque sea vacío), el motor no autodetecta y aquí se suman las tablas.
#' Si no lo manda, el motor autodetectaría, y basta un grupo explícito para
#' apagar eso: entonces se fijan aquí los grupos autodetectados del survey de
#' papel (sin los que pisan una tabla) más las tablas.
#' @keywords internal
xlsform_orden_tabla_papel_grupos <- function(survey, grupos_editor, grupos_orden) {
  if (!length(grupos_orden)) return(grupos_editor)
  miembros <- unlist(lapply(grupos_orden, function(g) unlist(g$members)))
  pisa <- function(g) {
    m <- if (is.list(g) && !is.null(g[["members"]])) unlist(g[["members"]]) else unlist(g)
    any(as.character(m) %in% miembros)
  }
  if (is.null(grupos_editor)) {
    s <- .ot_asegurar(.ot_df(survey), "paper_group")
    keys <- .form_pdf_matrix_keys(s)
    claves <- unique(keys[nzchar(keys)])
    grupos_editor <- lapply(claves, function(k) list(members = as.list(s$name[keys == k])))
  }
  c(Filter(Negate(pisa), grupos_editor), grupos_orden)
}
