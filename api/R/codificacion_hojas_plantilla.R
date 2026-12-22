# Qué hoja de la plantilla de codificación es de qué variable.
#
# La plantilla lleva una hoja por pregunta y Excel admite 31 caracteres en el
# nombre de una hoja. Una pregunta con un nombre más largo queda en una hoja con
# el nombre recortado, y dos preguntas que empiezan igual se distinguen con
# " (1)", " (2)". Buscar la hoja por el nombre completo no la encontraba (la
# pregunta se omitía al aplicar) y buscarla solo por el recorte tomaba la de la
# otra pregunta. Por eso, cuando hay más de una candidata, decide la fila 1 de la
# hoja, que lleva el nombre completo de la variable.

#' Nombre de hoja válido en Excel para una variable, sin resolver repetidos.
#' @keywords internal
.codif_hoja_nombre_base <- function(x) {
  x <- trimws(as.character(x %||% "Hoja"))
  x <- gsub("[]\\[*:?/\\\\]", "_", x)
  x <- gsub("^'+|'+$", "", x)
  if (!nzchar(x)) x <- "Hoja"
  substr(x, 1, 31)
}

#' Hojas que pueden ser de la variable: su nombre (recortado) o ese nombre con " (k)".
#' @keywords internal
.codif_hojas_candidatas <- function(variable, hojas) {
  base <- tolower(.codif_hoja_nombre_base(variable))
  h <- tolower(hojas)
  sufijo <- regmatches(h, regexpr(" \\([0-9]+\\)$", h))
  con_sufijo <- grepl(" \\([0-9]+\\)$", h)
  esperado <- rep("", length(h))
  esperado[con_sufijo] <- paste0(substr(rep(base, sum(con_sufijo)), 1, 31L - nchar(sufijo)), sufijo)
  hojas[h == base | h == tolower(as.character(variable)) | (con_sufijo & h == esperado)]
}

#' ¿La fila 1 de una hoja es de la variable?
#' @keywords internal
.codif_cabecera_es_de_variable <- function(cabecera, variable) {
  cab <- trimws(as.character(cabecera))
  cab <- cab[!is.na(cab) & nzchar(cab)]
  any(cab == variable | cab == paste0(variable, "_recod") | startsWith(cab, paste0(variable, "/")))
}

#' Hoja de una variable entre las del libro, o NA si no tiene.
#'
#' @param hojas nombres de hoja.
#' @param leer_cabecera función que recibe una hoja y devuelve su fila 1. Solo se
#'   llama si hay más de una candidata.
#' @keywords internal
.codif_hoja_de_variable <- function(variable, hojas, leer_cabecera) {
  variable <- as.character(variable %||% "")[1]
  if (is.na(variable) || !nzchar(variable) || !length(hojas)) return(NA_character_)
  cand <- .codif_hojas_candidatas(variable, hojas)
  if (!length(cand)) return(NA_character_)
  if (length(cand) == 1L) return(cand)
  propia <- vapply(cand, function(h) {
    .codif_cabecera_es_de_variable(tryCatch(leer_cabecera(h), error = function(e) character(0)), variable)
  }, logical(1))
  # Una plantilla hecha a mano puede no llevar la variable en la fila 1: vale la de nombre exacto.
  if (any(propia)) cand[propia][1] else cand[1]
}

#' @keywords internal
.codif_hoja_de_variable_en_archivo <- function(path, variable, hojas = readxl::excel_sheets(path)) {
  .codif_hoja_de_variable(variable, hojas, function(h) {
    unlist(suppressMessages(readxl::read_excel(path, sheet = h, col_names = FALSE, n_max = 1, col_types = "text",
                                               .name_repair = "minimal")), use.names = FALSE)
  })
}

#' @keywords internal
.codif_hoja_de_variable_en_libro <- function(wb, variable, hojas = names(wb)) {
  .codif_hoja_de_variable(variable, hojas, function(h) {
    unlist(openxlsx::readWorkbook(wb, sheet = h, rows = 1, colNames = FALSE, skipEmptyCols = FALSE), use.names = FALSE)
  })
}

#' Nombre final de cada hoja de variable, en el orden en que se crean, para los
#' enlaces de NAVEGACION.
#' @keywords internal
.codif_hojas_destino <- function(variables, sheets, usadas) {
  vapply(as.character(variables), function(v) {
    df <- sheets[[v]]
    if (is.null(df) || !ncol(df)) return(.codif_hoja_nombre_base(v))   # no se crea hoja
    nm <- safe_sheet_name(v, usadas)
    usadas <<- c(usadas, nm)
    nm
  }, character(1), USE.NAMES = FALSE)
}
