# La hoja de cada pregunta en la plantilla de codificación.
#
# Excel admite 31 caracteres en el nombre de una hoja. La plantilla recorta los
# nombres más largos (`safe_sheet_name()`) y numera los que chocan: "(1)", "(2)".
# Quien lee la plantilla encuentra la hoja con esta función y no con el nombre de
# la pregunta. Antes, el puente buscaba el nombre completo y omitía la pregunta, y
# los lectores tomaban la primera hoja con el mismo recorte, que podía ser de otra.

.CODIF_HOJA_MAX <- 31L

#' En qué columna del encabezado técnico (fila 1) aparece la pregunta; NA si no está.
#' @keywords internal
.codif_columna_en_encabezado <- function(encabezado, variable) {
  encabezado <- trimws(as.character(encabezado))
  encabezado[is.na(encabezado)] <- ""
  which(encabezado %in% c(variable, paste0(variable, "_recod")) |
          startsWith(encabezado, paste0(variable, "/")))[1]
}

#' Nombres de hoja que recibirán las preguntas, en su orden.
#' @param titulos nombres de las preguntas.
#' @param usadas hojas que el libro ya tiene.
#' @keywords internal
.codif_hojas_asignar <- function(titulos, usadas = character(0)) {
  for (i in seq_along(titulos)) {
    titulos[i] <- safe_sheet_name(titulos[i], usadas)
    usadas <- c(usadas, titulos[i])
  }
  titulos
}

#' Hoja de la plantilla que corresponde a una pregunta.
#'
#' @param hojas nombres de las hojas del libro.
#' @param variable nombre de la pregunta.
#' @param encabezado función que recibe una hoja y devuelve su fila 1. Solo se
#'   llama cuando el nombre no basta para decidir.
#' @return nombre de la hoja, o NA si ninguna es de la pregunta.
#' @keywords internal
.codif_hoja_de_variable <- function(hojas, variable, encabezado) {
  hojas <- as.character(hojas)
  variable <- as.character(variable)[1]
  if (is.na(variable) || !nzchar(variable)) return(NA_character_)
  base <- tolower(safe_sheet_name(variable))
  nombres <- tolower(hojas)
  sin_numero <- sub(" \\([0-9]+\\)$", "", nombres)
  numerada <- sin_numero != nombres & startsWith(rep(base, length(hojas)), sin_numero) &
    (nchar(nombres) == .CODIF_HOJA_MAX | sin_numero == base)
  candidatas <- hojas[nombres == base | numerada]
  if (!length(candidatas)) return(NA_character_)
  # Un nombre que entra completo y no choca con otro identifica a su hoja.
  if (length(candidatas) == 1L && nchar(variable) <= .CODIF_HOJA_MAX) return(candidatas)
  columna <- vapply(candidatas, function(h) {
    fila <- tryCatch(encabezado(h), error = function(e) character(0))
    .codif_columna_en_encabezado(fila, variable)
  }, integer(1))
  # La hoja de una pregunta cerrada lleva además la columna de su texto "Otro".
  # La hoja propia es donde la variable aparece antes.
  if (all(is.na(columna))) NA_character_ else candidatas[which.min(columna)]
}

#' Lo mismo sobre un libro abierto con openxlsx.
#' @keywords internal
.codif_hoja_en_libro <- function(wb, variable) {
  .codif_hoja_de_variable(names(wb), variable, function(h) {
    unlist(openxlsx::readWorkbook(wb, sheet = h, rows = 1L, colNames = FALSE), use.names = FALSE)
  })
}

#' Lo mismo sobre un archivo.
#'
#' Una plantilla editada a mano puede traer un nombre parecido: para los nombres
#' que entran completos se conserva esa tolerancia. Con un nombre recortado no,
#' porque dos preguntas largas se distinguen a veces en un solo carácter.
#' @keywords internal
.codif_hoja_en_archivo <- function(path, variable) {
  hojas <- readxl::excel_sheets(path)
  hoja <- .codif_hoja_de_variable(hojas, variable, function(h) {
    unlist(suppressMessages(readxl::read_excel(
      path, sheet = h, col_names = FALSE, col_types = "text", n_max = 1L
    )), use.names = FALSE)
  })
  if (!is.na(hoja) || nchar(variable) > .CODIF_HOJA_MAX) return(hoja)
  limpia <- .ppra_clean(variable)
  limpias <- .ppra_clean(hojas)
  igual <- which(limpias == limpia)
  if (length(igual)) return(hojas[igual[1]])
  distancia <- utils::adist(limpia, limpias)
  j <- which.min(distancia)
  if (length(j) && is.finite(distancia[j]) && distancia[j] <= 5) return(hojas[j])
  NA_character_
}
