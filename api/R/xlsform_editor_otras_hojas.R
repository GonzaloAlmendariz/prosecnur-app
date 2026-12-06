# Hojas del .xlsx que no son de ODK ni del editor (instrucciones, catálogos propios del cliente). El editor no las
# edita, pero importar las trae y exportar las vuelve a escribir con su nombre y su contenido. Antes exportar las
# perdía sin aviso.

#' Hojas que el editor lee o escribe por su cuenta; las demás son "otras hojas".
#' @keywords internal
.XLSFORM_EDITOR_HOJAS_PROPIAS <- c("survey", "choices", "settings", "paper", "diagnostico", "external_choices", "entities")

#' Las otras hojas del .xlsx, como lista con nombre de data frames de texto (vacía si no hay).
#' @keywords internal
.xlsform_editor_leer_otras_hojas <- function(path) {
  hojas <- tryCatch(readxl::excel_sheets(path), error = function(e) character(0))
  otras <- hojas[!tolower(hojas) %in% .XLSFORM_EDITOR_HOJAS_PROPIAS]
  out <- list()
  for (hoja in otras) {
    df <- tryCatch(
      readxl::read_excel(path, sheet = hoja, col_types = "text", col_names = TRUE, .name_repair = "minimal"),
      error = function(e) NULL
    )
    if (is.null(df)) next
    out[[hoja]] <- .xlsform_editor_df_to_char(df)
  }
  out
}

#' Las otras hojas como payload del workbook: lista sin nombres de `list(name, columns, rows)`.
#' @keywords internal
.xlsform_editor_otras_hojas_payload <- function(otras) {
  if (!length(otras)) return(NULL)
  unname(lapply(names(otras), function(nm) .xlsform_editor_sheet_payload(otras[[nm]], nm)))
}

#' Escribe en el libro de salida las otras hojas del workbook, después de las de ODK y con su nombre original.
#' @keywords internal
.xlsform_editor_escribir_otras_hojas <- function(wb, workbook) {
  otras <- workbook$otras_hojas %||% list()
  for (hoja in otras) {
    nombre <- as.character(hoja$name %||% "")[1]
    if (is.na(nombre) || !nzchar(nombre)) next
    if (tolower(nombre) %in% c(.XLSFORM_EDITOR_HOJAS_PROPIAS, tolower(names(wb)))) next
    df <- .xlsform_editor_payload_to_df(hoja, nombre)
    openxlsx::addWorksheet(wb, nombre)
    if (ncol(df)) openxlsx::writeData(wb, nombre, df)
  }
  invisible(wb)
}
