# Lectura de un CSV de respuestas tal como lo deja una planilla real.
#
# Tres casos que antes llegaban mal sin avisar (medido 2026-12-09):
# - Excel en Windows con configuración regional en español guarda el CSV en
#   Windows-1252 y separado por punto y coma. Leído como UTF-8, `read.csv`
#   cortaba el texto en la primera letra con tilde ("mañana" quedaba "ma") y,
#   con coma como separador, toda la base quedaba en una sola columna
#   ("sexo.edad").
# - Un archivo vacío respondía "Error interno del servidor".
# - Unas comillas sin cerrar hacían que `read.csv` juntara el resto del archivo
#   en una sola celda, con solo un warning.
#
# `.csv_leer_crudo()` resuelve las tres cosas y devuelve todo como texto; quien
# llama decide los tipos (`.read_csv_data()` conserva el cero inicial).

#' Texto del CSV en UTF-8, sin BOM, con la codificación que de verdad trae.
#' @keywords internal
.csv_texto_utf8 <- function(path) {
  n <- file.size(path)
  bytes <- if (is.na(n) || n <= 0) raw(0) else readBin(path, "raw", n)
  # BOM de UTF-8 (lo pone Excel al guardar "CSV UTF-8").
  if (length(bytes) >= 3L && identical(bytes[1:3], as.raw(c(0xef, 0xbb, 0xbf)))) bytes <- bytes[-(1:3)]
  # Bytes NUL (un CSV exportado como UTF-16 a medias): rawToChar no los admite.
  nul <- bytes == as.raw(0)
  if (any(nul)) bytes <- bytes[!nul]
  texto <- rawToChar(bytes)
  if (!validUTF8(texto)) {
    convertido <- iconv(texto, from = "CP1252", to = "UTF-8")
    if (is.na(convertido)) convertido <- iconv(texto, from = "latin1", to = "UTF-8")
    texto <- convertido
  }
  Encoding(texto) <- "UTF-8"
  if (!nzchar(trimws(gsub("[\r\n]", "", texto)))) {
    stop_api(400, "E_DATA_ILEGIBLE",
             "El archivo CSV está vacío: no trae encabezados ni filas.")
  }
  texto
}

#' El separador de un CSV, leído de la primera línea fuera de comillas.
#' Coma por defecto; punto y coma o tabulador si la primera línea los usa más.
#' @keywords internal
.csv_separador <- function(texto) {
  # Primero se quitan los textos entre comillas (pueden traer saltos de línea,
  # como un enunciado de varias líneas en el encabezado) y después se corta la
  # primera línea: al revés, el separador que sigue a la comilla de cierre
  # quedaba fuera y un CSV con ";" se leía como de una sola columna.
  muestra <- substr(texto, 1L, 65536L)
  sin_comillas <- sub("[\r\n].*$", "", gsub("\"[^\"]*\"", "", muestra))
  cuenta <- c(
    "," = lengths(regmatches(sin_comillas, gregexpr(",", sin_comillas, fixed = TRUE))),
    ";" = lengths(regmatches(sin_comillas, gregexpr(";", sin_comillas, fixed = TRUE))),
    "\t" = lengths(regmatches(sin_comillas, gregexpr("\t", sin_comillas, fixed = TRUE)))
  )
  if (max(cuenta) == 0L) return(",")
  names(cuenta)[which.max(cuenta)]
}

#' Un CSV leído entero como texto (`colClasses = "character"` salvo que se pida
#' otra cosa). Acepta los argumentos de `utils::read.csv`; `file`, `text` y
#' `fileEncoding` los fija la función, y `sep` solo se detecta si no se pasa.
#' @keywords internal
.csv_leer_crudo <- function(path, ...) {
  args <- list(...)
  args$fileEncoding <- NULL
  args$encoding <- NULL
  texto <- .csv_texto_utf8(path)
  if (is.null(args$sep)) args$sep <- .csv_separador(texto)
  if (is.null(args$colClasses)) args$colClasses <- "character"
  if (is.null(args$stringsAsFactors)) args$stringsAsFactors <- FALSE
  args$text <- texto
  args$encoding <- "UTF-8"
  comillas_sin_cerrar <- FALSE
  df <- withCallingHandlers(
    tryCatch(
      do.call(utils::read.csv, args),
      error = function(e) {
        stop_api(400, "E_DATA_ILEGIBLE", paste0(
          "El CSV no se pudo leer como tabla: revisa que todas las filas usen el mismo separador ",
          "(coma o punto y coma) y que las comillas estén cerradas."
        ))
      }
    ),
    warning = function(w) {
      if (grepl("EOF within quoted string", conditionMessage(w), fixed = TRUE)) comillas_sin_cerrar <<- TRUE
      if (grepl("incomplete final line|EOF within quoted string", conditionMessage(w))) invokeRestart("muffleWarning")
    }
  )
  if (comillas_sin_cerrar) {
    stop_api(400, "E_DATA_ILEGIBLE", paste0(
      "El CSV tiene unas comillas sin cerrar: desde ahí el resto del archivo se leería como una sola ",
      "celda. Ábrelo en Excel, guárdalo de nuevo y vuelve a subirlo."
    ))
  }
  df
}
