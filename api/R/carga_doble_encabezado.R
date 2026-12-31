# Base con dos filas de encabezado (casos limite, 2026-12-09). Solo se mira al
# subir una base (read_data_preview), no al releer una ya guardada.
#
# La exportacion de SurveyMonkey a Excel o CSV pone el enunciado en la primera
# fila y en la segunda el rotulo de cada columna: "Response" (o "Respuesta")
# para una pregunta simple y el nombre de la opcion para cada columna de una
# pregunta de varias respuestas, que en la primera fila queda vacia. Leida como
# una base comun, esa segunda fila entraba como un encuestado mas (31 filas en
# vez de 30, la edad como texto) y las columnas de opciones quedaban sin nombre.
# La app no lo avisaba. Esa forma no se puede leer pregunta por pregunta sin
# adivinar, asi que se rechaza con la causa y el camino que si funciona.

.CARGA_ROTULOS_SEGUNDA_FILA <- c(
  "response", "open-ended response", "respuesta", "respuesta abierta",
  "respuesta de texto abierto"
)

#' TRUE si la primera fila de datos es la segunda fila de encabezado de una
#' exportacion de SurveyMonkey.
#' @keywords internal
.carga_tiene_doble_encabezado <- function(df) {
  if (!is.data.frame(df) || nrow(df) < 1L || ncol(df) < 2L) return(FALSE)
  fila <- vapply(df[1, , drop = FALSE], function(x) {
    v <- x[[1]]
    if (is.null(v) || length(v) != 1L || is.na(v)) "" else tolower(trimws(as.character(v)))
  }, character(1))
  marcas <- sum(fila %in% .CARGA_ROTULOS_SEGUNDA_FILA)
  if (marcas == 0L) return(FALSE)
  # Ademas de la marca, una senal de estructura que una base comun no tiene:
  # la fila es de rotulos y no de un encuestado (su primera celda, el ID, va
  # vacia), o hay columnas sin encabezado con rotulo en esa fila (las opciones
  # de una pregunta de varias respuestas).
  sin_id <- !nzchar(fila[1])
  nombres <- names(df)
  sin_encabezado <- is.na(nombres) | !nzchar(trimws(nombres)) | grepl("^\\.\\.\\.[0-9]+$|^X[0-9]*$|^V[0-9]+$", nombres)
  opciones_sueltas <- any(sin_encabezado & nzchar(fila))
  sin_id || opciones_sueltas
}

#' Responde 400 si la base trae la segunda fila de encabezado de SurveyMonkey.
#' Devuelve `df` intacto en otro caso.
#' @keywords internal
.carga_sin_doble_encabezado <- function(df) {
  if (.carga_tiene_doble_encabezado(df)) {
    stop_api(400, "E_DATA_ILEGIBLE", paste0(
      "La base tiene dos filas de encabezado: la segunda dice \"Response\" o el nombre de cada opción, ",
      "como en la exportación de SurveyMonkey a Excel o CSV. Así esa fila se leería como una respuesta más. ",
      "Exporta las respuestas en SPSS (.sav) o conecta la cuenta de SurveyMonkey en Ajustes, Cuentas conectadas, e impórtala desde la Carga."
    ))
  }
  df
}
