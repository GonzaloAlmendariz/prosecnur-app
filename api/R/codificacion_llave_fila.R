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
#
# **Identificador incompleto.** Una fila sin valor en la llave no se empareja
# con nada. Con `_uuid` en unas filas y vacío en otras (respuestas de plataforma
# más casos digitados), las filas sin `_uuid` salían con todas sus `_recod`
# vacías, también con `_index` completo: cada paso tomaba la primera llave con
# algún valor. Ahora rige una sola regla en los tres pasos: se prefiere la llave
# que cubre todas las filas, y si ninguna lo hace se completa `_index`.

# Los identificadores que la plantilla lleva con su mismo nombre (`resolve_ids()`
# en codificacion_flujo_hibrido.R). `_uuid` ahí es además el primero con valor
# entre los de su familia, e `_index` sólo viaja como entero.
.CODIF_LLAVES_DE_PLANTILLA <- c("_uuid", "respondent_id", "response_id", "_index")

#' ¿La columna trae valor en todas las filas?
#' @keywords internal
.codif_llave_cubre_todo <- function(v) {
  if (is.null(v) || !length(v)) return(FALSE)
  s <- trimws(.to_key_char(v))
  all(!is.na(s) & nzchar(s))
}

#' `_index` como entero, que es como lo lleva la plantilla; NA donde no lo es.
#' @keywords internal
.codif_indice_entero <- function(v) {
  n <- suppressWarnings(as.numeric(trimws(.to_key_char(v))))
  out <- rep(NA_integer_, length(n))
  ok <- !is.na(n) & n == floor(n)
  out[ok] <- as.integer(n[ok])
  out
}

#' La primera llave de plantilla que identifica todas las filas de la base.
#' @return nombre de columna, o `NA_character_` si ninguna cubre todas las filas.
#' @keywords internal
.codif_llave_completa <- function(data_df) {
  if (!is.data.frame(data_df)) return(NA_character_)
  for (k in intersect(.CODIF_LLAVES_DE_PLANTILLA, names(data_df))) {
    v <- data_df[[k]]
    cubre <- if (identical(k, "_index")) length(v) > 0L && !anyNA(.codif_indice_entero(v)) else .codif_llave_cubre_todo(v)
    if (cubre) return(k)
  }
  NA_character_
}

#' Deja la base con una llave que cubre todas las filas.
#'
#' Si ninguna llave de plantilla lo hace, la llave pasa a ser `_index`: se
#' numera entero cuando no existe o viene vacío, y cuando trae valores sólo se
#' llenan los huecos, con la posición de la fila si está libre y si no con el
#' siguiente número sin usar. Los valores que ya traía la base no se tocan, y un
#' `_index` que no es número de fila se deja como está.
#'
#' @keywords internal
.codif_asegurar_llave_de_fila <- function(out) {
  if (!is.na(.codif_llave_completa(out))) return(out)
  n <- nrow(out)
  if (!"_index" %in% names(out) || !.codif_key_has_values(out[["_index"]])) {
    out[["_index"]] <- seq_len(n)
    return(out[, c("_index", setdiff(names(out), "_index")), drop = FALSE])
  }
  idx <- .codif_indice_entero(out[["_index"]])
  texto <- trimws(.to_key_char(out[["_index"]]))
  if (any(!is.na(texto) & nzchar(texto) & is.na(idx))) return(out)
  usados <- idx[!is.na(idx)]
  siguiente <- max(c(usados, n))
  for (i in which(is.na(idx))) {
    if (i %in% usados) {
      siguiente <- siguiente + 1L
      idx[i] <- siguiente
    } else {
      idx[i] <- i
    }
    usados <- c(usados, idx[i])
  }
  out[["_index"]] <- idx
  out
}

#' Con qué columna de la hoja y con cuál de la base se emparejan las filas.
#'
#' Las dos se deciden juntas. La hoja sola engaña: trae un subconjunto de las
#' filas, y una llave incompleta en la base puede verse completa ahí.
#'
#' @param df la hoja leída sin encabezados (fila 1 nombres técnicos, fila 2 rótulos).
#' @param tech_row los nombres técnicos de la fila 1.
#' @param data_df la copia de la base del puente; `NULL` resuelve sólo la hoja.
#' @return `list(idx, col)`: columna de la hoja y columna de la base; NA si no hay.
#' @keywords internal
.codif_llave_de_hoja <- function(df, tech_row, data_df = NULL) {
  valores <- function(idx) if (nrow(df) > 2L) df[3:nrow(df), idx, drop = TRUE] else NULL
  completa <- .codif_llave_completa(data_df)
  if (!is.na(completa)) {
    idx <- unname(which(tech_row == completa)[1])
    if (!is.na(idx) && .codif_key_has_values(valores(idx))) return(list(idx = idx, col = completa))
  }
  # Sin una llave completa que la hoja lleve: la primera con algún valor en cada lado.
  key_idx <- NA_integer_
  for (candidate in .codif_key_candidates) {
    idx <- unname(which(tech_row == candidate)[1])
    if (is.na(idx)) next
    if (.codif_key_has_values(valores(idx))) {
      key_idx <- idx
      break
    }
  }
  list(idx = key_idx, col = if (is.data.frame(data_df)) .resolve_uuid_col(data_df) else NA_character_)
}

#' La copia de la base con que el puente empareja las filas de la plantilla.
#'
#' @param sid sesión.
#' @param data_df la copia con que se armó la plantilla (la que devuelve
#'   `.codif_prepare_data_for_adapt()`). `NULL` cae a la base de Codificación,
#'   preparada con la misma regla.
#' @return data.frame con una llave de fila con valores, salvo que no tenga filas.
#' @keywords internal
.codif_puente_data <- function(sid, data_df = NULL) {
  if (!is.null(data_df)) return(data_df)
  data_df <- codif_data_cached(sid)
  if (!is.data.frame(data_df)) return(data_df)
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
  h <- .read_sheet_headers(wb, sheet, data_df)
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
    sheet <- .codif_hoja_de_variable_en_libro(wb, as.character(row$parent %||% k)[1], hojas)
    if (is.na(sheet)) return(FALSE)
    isTRUE(.codif_hoja_sin_llave(wb, sheet, data_df))
  }, logical(1))
  skipped[sin]
}
