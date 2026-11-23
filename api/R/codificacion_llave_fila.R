# **Con qué se empareja cada fila de la base al volcar el catálogo.**
#
# `/aplicar` trabaja en tres pasos sobre la misma base: arma la plantilla
# (`construir_plantilla_desde_familias()`), vuelca en ella el catálogo
# (`.bridge_grupos_to_plantilla()`) y lanza el job que la adapta
# (`ppra_adaptar_data()`). Los tres emparejan filas por un identificador de
# plataforma (`.codif_key_candidates`).
#
# Una base que no trae ninguno con valores (una encuesta en papel digitada a
# Excel con formato de plataforma: `_uuid`, `_id` e `_index` presentes y vacías)
# se empareja por la posición de la fila: `.codif_prepare_data_for_adapt()`
# numera las filas en `_index`, y la plantilla y el job leen esa copia. Hasta el
# 2026-11-23 el puente leía otra copia (`codif_data_cached()`), sin la
# numeración: no encontraba llave, dejaba todas las preguntas en `$skipped` y la
# base salía con `<pregunta>_recod` vacía en los casos de "Otro".
#
# La posición es exacta porque plantilla, puente y job leen la misma copia en el
# mismo pedido. No se usa la llave que el estudio declara en Validación
# (`operational_config$identity$variables`): Limpieza la tiene apagada
# (`.LIMPIEZA_IDENTIDAD_DECLARADA_ACTIVA`) y Carga la sigue, de modo que
# Codificación sería la única etapa que identifica los casos de otro modo; y la
# plantilla sólo sabe llevar las columnas de plataforma.

#' La copia de la base con que el puente empareja las filas de la plantilla.
#'
#' @param sid sesión.
#' @param data_df la copia con que se armó la plantilla (la que devuelve
#'   `.codif_prepare_data_for_adapt()`). `NULL` cae a la base de Codificación,
#'   preparada con la misma regla.
#' @return data.frame con una llave de fila con valores, salvo que no tenga filas.
#' @keywords internal
.codif_puente_data <- function(sid, data_df = NULL) {
  if (is.null(data_df)) data_df <- codif_data_cached(sid)
  if (!is.data.frame(data_df)) return(data_df)
  if (!is.na(.resolve_uuid_col(data_df))) return(data_df)
  .codif_prepare_data_for_adapt(data_df)
}

#' ¿La hoja de una pregunta no tiene con qué emparejar sus filas?
#'
#' Pasa cuando la base tiene un identificador que la plantilla no sabe llevar:
#' la hoja queda con sus filas y con todas las columnas de identificador vacías.
#' Una hoja sin filas no cuenta: ahí no hay nada que emparejar.
#'
#' @param wb libro de la plantilla, ya abierto.
#' @param sheet hoja de la pregunta.
#' @param data_df la copia de la base del puente.
#' @keywords internal
.codif_hoja_sin_llave <- function(wb, sheet, data_df) {
  if (!is.data.frame(data_df) || !nrow(data_df)) return(FALSE)
  if (is.na(.resolve_uuid_col(data_df))) return(TRUE)
  h <- .read_sheet_headers(wb, sheet)
  if (is.null(h) || nrow(h$df) < 3L) return(FALSE)
  is.na(h$uuid_idx)
}

#' De las preguntas que el puente omitió, las que no se pudieron emparejar.
#'
#' @param wb libro de la plantilla.
#' @param skipped `$skipped` del puente (nombre de la pregunta o de su texto).
#' @param rows filas de `familias_draft`.
#' @param data_df la copia de la base del puente.
#' @return vector de nombres, subconjunto de `skipped`.
#' @keywords internal
.codif_omitidas_sin_llave <- function(wb, skipped, rows, data_df) {
  skipped <- unique(as.character(skipped %||% character(0)))
  skipped <- skipped[!is.na(skipped) & nzchar(skipped)]
  if (!length(skipped)) return(character(0))
  indexes <- .codif_group_row_indexes(rows %||% list())
  hojas <- tryCatch(names(wb), error = function(e) character(0))
  sin <- vapply(skipped, function(k) {
    row <- .codif_group_owner_row(k, indexes)
    if (is.null(row)) return(FALSE)
    sheet <- as.character(row$parent %||% k)[1]
    if (is.na(sheet) || !sheet %in% hojas) return(FALSE)
    isTRUE(.codif_hoja_sin_llave(wb, sheet, data_df))
  }, logical(1))
  skipped[sin]
}
