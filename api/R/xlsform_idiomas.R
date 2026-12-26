# Nombre del idioma principal al escribir un XLSForm.
#
# El editor guarda el idioma principal en las columnas sin sufijo (`label`) y su
# nombre en `default_language`; los demás conservan su columna
# (`label::English (en)`). Al exportar o publicar un formulario con varios
# idiomas, el principal recupera su sufijo: así cada idioma queda nombrado en el
# archivo, como en el original. Ver frontend/src/api/idiomasXlsform.ts.

.XLSFORM_BASES_IDIOMA <- c("label", "hint", "constraint_message", "required_message", "guidance_hint")

xlsform_nombrar_idioma_principal <- function(survey, choices, settings) {
  out <- list(survey = survey, choices = choices)
  if (is.null(settings) || !nrow(settings) || !"default_language" %in% names(settings)) return(out)
  principal <- trimws(as.character(settings$default_language[[1]] %||% ""))
  if (is.na(principal) || !nzchar(principal)) return(out)
  con_idioma <- sprintf("^(%s)::", paste(.XLSFORM_BASES_IDIOMA, collapse = "|"))
  if (!any(grepl(con_idioma, c(names(survey), names(choices)), ignore.case = TRUE))) return(out)
  lapply(out, function(df) {
    if (is.null(df) || !ncol(df)) return(df)
    nuevos <- names(df)
    for (base in .XLSFORM_BASES_IDIOMA) {
      destino <- paste0(base, "::", principal)
      i <- which(tolower(nuevos) == base)
      if (length(i) == 1L && !tolower(destino) %in% tolower(nuevos)) nuevos[i] <- destino
    }
    names(df) <- nuevos
    df
  })
}
