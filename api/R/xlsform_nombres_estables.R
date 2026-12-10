# xlsform_nombres_estables.R — el nombre de una variable publicada no cambia.
#
# Principio 2 de la propuesta "Formularios como herramienta de registro de datos" (aprobada por Gonzalo el
# 9 dic 2026): el nombre de la variable es un contrato. Una vez publicado el formulario, renombrar o quitar una
# pregunta parte la serie: las respuestas viejas quedan en una columna y las nuevas en otra, y la base ligada a la
# revisión pierde la variable. No se bloquea (a veces se quiere quitar una pregunta), pero se avisa con los nombres.
#
# La revisión guarda sus nombres al publicarse (`variables`). Las revisiones anteriores a este cambio no los
# guardaban: se leen una vez de su XLSX.

# Filas sin columna de datos. `end` solo (la hora de fin de la plataforma) sí guarda datos; `end group` no.
.XNE_SIN_DATOS <- c("begin_group", "end_group", "begin_repeat", "end_repeat", "note", "xml-external", "csv-external")

#' Nombres de las filas que reciben datos de un workbook del editor (`{columns, rows}` por hoja).
#' @keywords internal
xlsform_nombres_de_variables <- function(workbook) {
  survey <- (workbook %||% list())$survey %||% list()
  cols <- tolower(as.character(unlist(survey$columns %||% list(), use.names = FALSE)))
  i_type <- match("type", cols)
  i_name <- match("name", cols)
  if (is.na(i_type) || is.na(i_name)) return(character(0))
  celda <- function(row, i) {
    v <- if (length(row) >= i) row[[i]] else ""
    v <- as.character(v %||% "")[1]
    if (is.na(v)) "" else trimws(v)
  }
  rows <- survey$rows %||% list()
  tipos <- tolower(vapply(rows, celda, "", i = i_type))
  # `begin group` con espacio se lee como `begin_group`; de un `select_one lista` queda la base.
  tipos <- sub("^(begin|end)\\s+(group|repeat)$", "\\1_\\2", tipos)
  tipos <- sub("\\s.*$", "", tipos)
  nombres <- vapply(rows, celda, "", i = i_name)
  unique(nombres[nzchar(nombres) & nzchar(tipos) & !tipos %in% .XNE_SIN_DATOS])
}

.xne_nombres_de_revision <- function(s, revision) {
  guardados <- revision$variables
  if (!is.null(guardados)) return(as.character(unlist(guardados, use.names = FALSE)))
  meta <- (s$files %||% list())[[as.character(revision$xlsform_file_id %||% "")[1]]]
  path <- as.character((meta %||% list())$path %||% "")[1]
  if (is.na(path) || !nzchar(path) || !file.exists(path)) return(NULL)
  # Revisión de antes de este cambio: se leen los nombres del XLSX publicado.
  survey <- tryCatch(readxl::read_excel(path, sheet = "survey", col_types = "text"), error = function(e) NULL)
  if (is.null(survey) || !all(c("type", "name") %in% names(survey))) return(NULL)
  tipos <- tolower(trimws(as.character(survey$type)))
  tipos <- sub("\\s.*$", "", sub("^(begin|end)\\s+(group|repeat)$", "\\1_\\2", tipos))
  nombres <- trimws(as.character(survey$name))
  ok <- !is.na(nombres) & nzchar(nombres) & !is.na(tipos) & !tipos %in% .XNE_SIN_DATOS
  unique(nombres[ok])
}

#' Aviso de variables publicadas que el borrador ya no tiene. Lista vacía si no hay revisión o no falta ninguna.
#' @keywords internal
xlsform_nombres_estables_avisos <- function(s, workbook, latest) {
  if (is.null(latest)) return(list())
  publicados <- .xne_nombres_de_revision(s, latest)
  if (!length(publicados)) return(list())
  actuales <- xlsform_nombres_de_variables(workbook)
  faltan <- setdiff(publicados, actuales)
  if (!length(faltan)) return(list())
  nuevos <- setdiff(actuales, publicados)
  muestra <- function(x) {
    x <- sprintf("\"%s\"", x)
    if (length(x) > 5) paste0(paste(x[1:5], collapse = ", "), sprintf(" y %d más", length(x) - 5)) else paste(x, collapse = ", ")
  }
  detalle <- sprintf(
    "La revisión %s publicada tiene %s y el borrador ya no. Si se renombró, las respuestas de antes y las de después quedan en columnas distintas.",
    as.character(latest$revision_no %||% "")[1], muestra(faltan)
  )
  if (length(faltan) == 1L && length(nuevos) == 1L) {
    detalle <- sprintf("%s Puede que ahora se llame \"%s\": si es la misma pregunta, vuelve al nombre publicado.", detalle, nuevos)
  }
  list(list(
    id = "nombres-publicados-cambiados",
    level = "warn",
    title = if (length(faltan) == 1L) "Cambió el nombre de una variable publicada" else
      sprintf("Cambió el nombre de %d variables publicadas", length(faltan)),
    detail = detalle,
    variables = as.list(faltan)
  ))
}
