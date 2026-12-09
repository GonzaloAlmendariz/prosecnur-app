# Una planilla con filas de título arriba de los encabezados ("Base de datos
# del estudio 2026", una fila en blanco y recién los nombres de las preguntas)
# se leía con el título como encabezado, y el aviso de "no calza" decía que la
# base traía columnas "Base de datos del estudio 2026", "...2" y "...3", sin
# decir por qué (medido 2026-12-09). Ahora el aviso dice en qué fila están.

.CARGA_FILAS_A_MIRAR <- 15L

#' La fila (1 = la primera) donde aparecen los nombres de las preguntas, si no
#' es la primera; `NA` si no se encuentra o el archivo no se puede mirar.
#' Cuenta como fila de encabezados la que trae al menos la mitad de los nombres.
#' @keywords internal
.carga_fila_de_encabezados <- function(meta, instrumento) {
  nombres <- tolower(trimws(.carga_data_survey_names(instrumento)))
  nombres <- nombres[nzchar(nombres)]
  if (!length(nombres)) return(NA_integer_)
  ext <- tolower(as.character(meta$ext %||% tools::file_ext(meta$path %||% ""))[1])
  filas <- tryCatch({
    if (ext %in% c("xlsx", "xls")) {
      crudo <- suppressMessages(suppressWarnings(readxl::read_excel(
        meta$path, col_names = FALSE, n_max = .CARGA_FILAS_A_MIRAR, col_types = "text", .name_repair = "minimal"
      )))
      lapply(seq_len(nrow(crudo)), function(i) as.character(unlist(crudo[i, ], use.names = FALSE)))
    } else if (identical(ext, "csv")) {
      texto <- .csv_texto_utf8(meta$path)
      lineas <- utils::head(strsplit(texto, "\r?\n")[[1]], .CARGA_FILAS_A_MIRAR)
      sep <- .csv_separador(paste(lineas[nzchar(trimws(lineas))][-1], collapse = "\n"))
      lapply(lineas, function(l) gsub("^\"|\"$", "", strsplit(l, sep, fixed = TRUE)[[1]]))
    } else {
      list()
    }
  }, error = function(e) list())
  for (i in seq_along(filas)) {
    celdas <- tolower(trimws(filas[[i]]))
    if (sum(nombres %in% celdas) >= max(1L, ceiling(length(nombres) / 2))) {
      return(if (i == 1L) NA_integer_ else as.integer(i))
    }
  }
  NA_integer_
}
