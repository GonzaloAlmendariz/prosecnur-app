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
  codificacion_fuente_meta(s, base, slot = slot, prefer_original = TRUE)
}

#' Extensión de las respuestas recibidas: la del original si lo recibido es el original.
#' @keywords internal
estudio_base_recibida_ext <- function(base, data_meta) {
  fid_original <- as.character((base %||% list())$original_data_file_id %||% "")[1]
  es_original <- !is.null(data_meta) && !is.na(fid_original) && nzchar(fid_original) &&
    identical(as.character(data_meta$file_id %||% "")[1], fid_original)
  ext <- if (es_original) base$original_data_ext %||% data_meta$ext else base$data_ext %||% data_meta$ext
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
