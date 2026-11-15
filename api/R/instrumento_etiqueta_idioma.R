# Etiqueta visible de cada fila de una hoja del XLSForm (survey o choices).
#
# Un XLSForm multilingüe puede traer la columna `label` vacía y las etiquetas
# en `label::<idioma>` (p. ej. `label::Español (es)`, `label::English (en)`).
# Leer solo `label` dejaba la etiqueta igual al `name` en secciones y preguntas.
#
# Regla, por fila:
#   1. `label` cuando trae texto (comportamiento de siempre);
#   2. si no, la primera `label::<idioma>` con texto, prefiriendo español, con
#      el resolvedor compartido `resolve_label_es()` (validacion_ast_introspect.R);
#   3. si ninguna trae texto, NA. Nunca inventa ni cae al `name`: quien llama
#      decide el respaldo.
.instrumento_etiqueta_por_fila <- function(df) {
  if (!is.data.frame(df)) return(character(0))
  n <- nrow(df)
  if (!n) return(character(0))
  cols <- names(df)
  tiene_texto <- function(v) !is.na(v) & nzchar(trimws(as.character(v)))

  out <- rep(NA_character_, n)
  if ("label" %in% cols) {
    base <- as.character(df[["label"]])
    ok <- tiene_texto(base)
    out[ok] <- base[ok]
  }

  idioma_cols <- cols[startsWith(tolower(cols), "label::")]
  faltan <- which(is.na(out))
  if (!length(idioma_cols) || !length(faltan)) return(out)

  valores <- lapply(idioma_cols, function(cc) as.character(df[[cc]]))
  names(valores) <- idioma_cols
  for (i in faltan) {
    fila <- lapply(valores, `[[`, i)
    v <- resolve_label_es(fila, idioma_cols)
    if (tiene_texto(v)) out[i] <- v
  }
  out
}
