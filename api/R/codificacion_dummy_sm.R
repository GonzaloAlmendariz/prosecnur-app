# Dummies de select_multiple en Codificación.
#
# Una opción de select_multiple puede venir en la base como dummy física
# (`<padre>/<codigo>`, o `<padre>_<codigo>` / `<padre>.<codigo>` según quién la
# exportó) o solo como token dentro de la columna madre (`<padre>` = "a other"),
# que es lo que deja `normalize_data_for_xlsform()`.
#
# El riesgo está en la convención de Kobo para "Otro": la opción se llama
# `other` y el texto `<padre>_other`. Si se busca la dummy por nombre, la
# candidata `<padre>_other` encuentra la columna de TEXTO. Por eso una columna
# solo cuenta como dummy si lo que trae es 0/1; si no, la opción se lee de los
# tokens de la madre.

# ¿La columna trae valores de dummy (0/1, verdadero/falso)? Una columna vacía
# no prueba nada y no se toma como dummy: la madre dice más.
.codif_es_dummy_binaria <- function(v) {
  if (is.null(v)) return(FALSE)
  if (is.logical(v)) return(any(!is.na(v)))
  if (is.numeric(v)) {
    v <- v[!is.na(v)]
    return(length(v) > 0L && all(v %in% c(0, 1)))
  }
  s <- tolower(trimws(as.character(v)))
  s <- s[!is.na(s) & nzchar(s)]
  if (!length(s)) return(FALSE)
  # Los mismos valores que `.norm01` lee como 0/1 al aplicar.
  all(s %in% c("0", "1", "0.0", "1.0", "true", "false", "t", "f",
               "yes", "no", "y", "n", "s", "si", "sí", "verdadero", "falso"))
}

# Columna dummy física de la opción `code` de `parent`, o NA si no hay una que
# sea dummy de verdad.
.codif_sm_dummy_col <- function(parent, code, data_df) {
  parent <- as.character(parent %||% "")[1]
  code <- as.character(code %||% "")[1]
  if (is.na(parent) || is.na(code) || !nzchar(parent) || !nzchar(code)) return(NA_character_)
  cols <- names(data_df)
  for (cc in c(paste0(parent, "/", code), paste0(parent, "_", code), paste0(parent, ".", code))) {
    if (cc %in% cols && .codif_es_dummy_binaria(data_df[[cc]])) return(cc)
  }
  NA_character_
}

# Código de la opción a partir de la columna de Otro guardada. Quita el prefijo
# `<padre>` con su separador; así `p_other` da `other` y `p/no_sabe` da
# `no_sabe` (un recorte por el último `_` lo rompería en `sabe`).
.codif_sm_codigo_de_dummy <- function(dummy_col, parent = "") {
  d <- as.character(dummy_col %||% "")[1]
  if (is.na(d) || !nzchar(d)) return("")
  parent <- as.character(parent %||% "")[1]
  if (!is.na(parent) && nzchar(parent)) {
    for (sep in c("/", "_", ".")) {
      pre <- paste0(parent, sep)
      if (startsWith(d, pre) && nchar(d) > nchar(pre)) return(substring(d, nchar(pre) + 1L))
    }
  }
  sub("^.+/", "", d)
}

# La columna de Otro que se debe usar: la guardada si es una dummy de verdad;
# si no (por ejemplo, es el texto `p_other`), `<padre>/<codigo>`, que se lee de
# los tokens de la madre.
.codif_sm_dummy_efectiva <- function(dummy_col, parent, data_df) {
  d <- as.character(dummy_col %||% "")[1]
  if (is.na(d) || !nzchar(d)) return("")
  if (d %in% names(data_df) && .codif_es_dummy_binaria(data_df[[d]])) return(d)
  code <- .codif_sm_codigo_de_dummy(d, parent)
  parent <- as.character(parent %||% "")[1]
  if (!nzchar(code) || is.na(parent) || !nzchar(parent)) return(d)
  real <- .codif_sm_dummy_col(parent, code, data_df)
  if (!is.na(real)) return(real)
  paste0(parent, "/", code)
}

# Cuántas personas marcaron la opción de Otro. Es el contador de Codificación
# ("X marcados con Otro"): sale de la dummy si es dummy, si no de los tokens.
.codif_sm_otros_stats <- function(dummy_col, parent_col, data_df) {
  d <- .codif_sm_dummy_efectiva(dummy_col, parent_col, data_df)
  if (!nzchar(d)) return(NULL)
  if (d %in% names(data_df)) {
    dv <- data_df[[d]]
    v01 <- suppressWarnings(as.integer(as.character(dv)))
    if (all(is.na(v01))) {
      s <- tolower(as.character(dv))
      v01 <- ifelse(s %in% c("true", "t", "1"), 1L,
                    ifelse(s %in% c("false", "f", "0"), 0L, NA_integer_))
    }
    return(list(dummy_col = d, n_otros_marcados = as.integer(sum(!is.na(v01) & v01 == 1L))))
  }
  parent_col <- as.character(parent_col %||% "")[1]
  if (is.na(parent_col) || !nzchar(parent_col) || !parent_col %in% names(data_df)) return(NULL)
  code <- .codif_sm_codigo_de_dummy(d, parent_col)
  pv <- data_df[[parent_col]]
  toks <- strsplit(ifelse(is.na(pv), "", as.character(pv)), "\\s+")
  list(
    dummy_col = d,
    n_otros_marcados = as.integer(sum(vapply(toks, function(tt) code %in% tt, logical(1))))
  )
}
