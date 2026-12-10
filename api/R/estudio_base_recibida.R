# Lo recibido de una base: el formulario y las respuestas tal como llegaron, antes de codificar.
#
# Decisión de Gonzalo (2026-12-10, D1): después de codificar, Carga sigue mostrando la base recibida y
# Formularios y el Home el formulario publicado; lo codificado se ve solo en Codificación y en la Entrega.
# Al aplicar, `xlsform_file_id` / `data_file_id` pasan a los archivos adaptados (los que leen Validación,
# Analítica y Gráficos) y el par recibido queda en `original_*`. Esta es la única lectura de ese par para
# las superficies de entrada; usa la misma regla que Codificación (`codificacion_fuente_meta`): si el
# archivo vigente no es un adaptado, lo recibido es el vigente.

#' Archivo recibido de una base (`slot` "xlsform" o "data"), o `NULL`.
#' @keywords internal
estudio_base_recibida <- function(s, base, slot = c("xlsform", "data")) {
  slot <- match.arg(slot)
  meta <- codificacion_fuente_meta(s, base, slot = slot, prefer_original = TRUE)
  if (!identical(slot, "data") || is.null(meta)) return(meta)
  # Depurar en Validación también reemplaza las respuestas: si lo de antes de codificar es la base
  # depurada, lo recibido es su origen (`limpieza$source_data_file_id`, la "base recibida" del cierre).
  lin <- (base %||% list())$limpieza %||% list()
  efectiva <- as.character(lin$effective_data_file_id %||% "")[1]
  origen <- as.character(lin$source_data_file_id %||% "")[1]
  if (isTRUE(lin$enabled) && !is.na(efectiva) && identical(as.character(meta$file_id %||% "")[1], efectiva) &&
      !is.na(origen) && nzchar(origen) && !is.null(s$files[[origen]])) {
    return(s$files[[origen]])
  }
  meta
}

#' Extensión de las respuestas recibidas: la que la base guardó para ese archivo, o la del archivo.
#' @keywords internal
estudio_base_recibida_ext <- function(base, data_meta) {
  base <- base %||% list()
  fid <- as.character((data_meta %||% list())$file_id %||% "")[1]
  ext <- if (identical(fid, as.character(base$data_file_id %||% "")[1])) {
    base$data_ext %||% data_meta$ext
  } else if (identical(fid, as.character(base$original_data_file_id %||% "")[1])) {
    base$original_data_ext %||% data_meta$ext
  } else {
    data_meta$ext %||% base$data_ext
  }
  as.character(ext %||% "")[1]
}

#' `file_id` del archivo recibido de una base, o el vigente si no hay sesión o archivo registrado.
#' @keywords internal
.estudio_base_recibida_fid <- function(s, base, slot = c("xlsform", "data")) {
  slot <- match.arg(slot)
  vigente <- base[[if (identical(slot, "xlsform")) "xlsform_file_id" else "data_file_id"]]
  if (is.null(s)) return(vigente)
  meta <- estudio_base_recibida(s, base, slot)
  fid <- as.character((meta %||% list())$file_id %||% "")[1]
  if (is.na(fid) || !nzchar(fid)) vigente else fid
}

.ESTUDIO_INST_RECIBIDO_MEMO <- new.env(parent = emptyenv())

#' Hojas `survey` y `choices` del formulario recibido de una base, para contar sus preguntas.
#'
#' Si la base no se codificó, es el instrumento ya leído (`rp_inst_sources`); si se codificó, se lee el
#' archivo recibido, con memoria por ruta y fecha para que el Home no lo relea en cada consulta.
#' @keywords internal
.estudio_instrumento_recibido <- function(s, base_nombre) {
  base <- (((s %||% list())$estudio %||% list())$bases %||% list())[[base_nombre]]
  leido <- (s$rp_inst_sources %||% list())[[base_nombre]]
  if (is.null(base)) return(leido)
  fid <- .estudio_base_recibida_fid(s, base, "xlsform")
  if (identical(as.character(fid %||% "")[1], as.character(base$xlsform_file_id %||% "")[1])) return(leido)
  path <- as.character((s$files[[fid]] %||% list())$path %||% "")[1]
  if (is.na(path) || !nzchar(path) || !file.exists(path)) return(leido)
  clave <- paste(path, as.numeric(file.mtime(path)))
  memo <- .ESTUDIO_INST_RECIBIDO_MEMO[[clave]]
  if (!is.null(memo)) return(memo)
  hojas <- tryCatch(openxlsx::getSheetNames(path), error = function(e) character(0))
  leer <- function(h) {
    if (!h %in% hojas) return(data.frame())
    tryCatch(openxlsx::read.xlsx(path, sheet = h), error = function(e) data.frame())
  }
  inst <- list(survey = leer("survey"), choices = leer("choices"))
  if (!nrow(inst$survey)) return(leido)
  assign(clave, inst, envir = .ESTUDIO_INST_RECIBIDO_MEMO)
  inst
}
