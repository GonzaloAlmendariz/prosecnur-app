# Lo que el conversor (pyxform 5) rechaza y el validador del editor no
# bloqueaba (validación de flujos, 2026-12-10): un tipo que no existe
# ("selec_one"), un cálculo sin fórmula, una opción sin código y un código
# repetido dentro de una lista. Se probaron uno a uno con pyxform: los cuatro
# impiden convertir el formulario, así que son errores y bloquean publicar.
# Los ids son los del editor (parsing/diagnostics.ts) para que la lista
# fusionada no los cuente dos veces.

.XLSFORM_TIPOS_BASE <- c(
  "acknowledge", "audio", "audit", "background-audio", "background-geopoint", "barcode", "calculate", "csv-external",
  "date", "datetime", "decimal", "deviceid", "email", "end", "file", "geopoint", "geoshape", "geotrace", "gps",
  "hidden", "image", "imei", "int", "integer", "location", "note", "percentage", "phonenumber", "photo", "range",
  "rank", "simserial", "start", "start-geopoint", "string", "subscriberid", "text", "time", "today", "trigger",
  "username", "video", "xml-external", "select_one", "select_multiple", "select_one_from_file",
  "select_multiple_from_file", "select_one_external", "select1", "begin_group", "end_group", "begin_repeat",
  "end_repeat", "uri:deviceid", "uri:email", "uri:phonenumber", "uri:simserial", "uri:subscriberid", "uri:username"
)

.XLSFORM_TIPOS_ALIAS <- c(
  "^select (one|multiple)( from( file)?| using| external)?\\b", "^select all that apply( from)?\\b",
  "^(begin|end) (group|repeat|loop|looped group)\\b", "^(begin|end)_(loop|looped_group)\\b", "^date ?time$",
  "^(start|end) time$", "^(get |q )", "^add .* prompt", "^(device|sim|subscriber) id$", "^phone number$",
  "^number of days in last "
)

.xlsform_tipo_reconocido <- function(raw) {
  t <- trimws(as.character(raw %||% ""))
  if (is.na(t) || !nzchar(t)) return(TRUE)
  base <- tolower(strsplit(t, "\\s+")[[1]][1])
  if (base %in% .XLSFORM_TIPOS_BASE) return(TRUE)
  bajo <- gsub("\\s+", " ", tolower(t))
  any(vapply(.XLSFORM_TIPOS_ALIAS, function(r) grepl(r, bajo, perl = TRUE), logical(1)))
}

.xlsform_permite_opciones_repetidas <- function(settings) {
  v <- if (!is.null(settings) && "allow_choice_duplicates" %in% names(settings) && nrow(settings) >= 1L)
    tolower(trimws(as.character(settings$allow_choice_duplicates[[1]]))) else ""
  isTRUE(v %in% c("yes", "true", "true()", "1"))
}

xlsform_editor_validar_conversion <- function(survey, choices, settings, diag = .xlsform_editor_diag) {
  out <- list()
  tipos <- as.character(survey$type %||% character(nrow(survey)))
  tipos[is.na(tipos)] <- ""
  calc <- if ("calculation" %in% names(survey)) as.character(survey$calculation) else rep("", length(tipos))
  calc[is.na(calc)] <- ""
  for (i in seq_along(tipos)) {
    if (!.xlsform_tipo_reconocido(tipos[i])) {
      out[[length(out) + 1L]] <- diag(
        id = paste0("type-unknown-", i - 1L), level = "error",
        title = sprintf("Tipo de pregunta desconocido: \"%s\"", trimws(tipos[i])),
        detail = "El conversor no reconoce ese tipo y el formulario no se publica. Elige el tipo en la ficha de la pregunta.",
        row_index = i - 1L)
    }
    base <- tolower(strsplit(trimws(tipos[i]), "\\s+")[[1]][1] %||% "")
    if (identical(base, "calculate") && !nzchar(trimws(calc[i]))) {
      out[[length(out) + 1L]] <- diag(
        id = paste0("calculate-", i - 1L), level = "error", title = "El cálculo está vacío",
        detail = "Un cálculo sin fórmula impide convertir el formulario. Escribe la fórmula o borra la fila.",
        row_index = i - 1L)
    }
  }
  if (!is.null(choices) && nrow(choices) && "list_name" %in% names(choices)) {
    lista <- trimws(as.character(choices$list_name)); lista[is.na(lista)] <- ""
    nombre <- if ("name" %in% names(choices)) trimws(as.character(choices$name)) else rep("", length(lista))
    nombre[is.na(nombre)] <- ""
    repetidas_ok <- .xlsform_permite_opciones_repetidas(settings)
    clave <- paste(lista, nombre, sep = "\r")
    repetida <- duplicated(clave) & nzchar(nombre)
    for (k in seq_along(lista)) {
      if (!nzchar(lista[k])) next
      if (!nzchar(nombre[k])) {
        out[[length(out) + 1L]] <- diag(
          id = paste0("catalog-code-", k - 1L), level = "error",
          title = sprintf("Hay una opción sin código en \"%s\"", lista[k]),
          detail = "Una opción sin código impide convertir el formulario. Asígnale uno en la lista.",
          catalog_name = lista[k])
      } else if (repetida[k] && !repetidas_ok) {
        out[[length(out) + 1L]] <- diag(
          id = paste0("catalog-duplicate-", k - 1L), level = "error",
          title = sprintf("El código \"%s\" está repetido", nombre[k]),
          detail = sprintf("Dentro de la lista \"%s\" cada código va una sola vez; repetido, el formulario no se convierte.", lista[k]),
          catalog_name = lista[k])
      }
    }
  }
  out
}
