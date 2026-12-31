# =============================================================================
# Limpieza: todo cierre parte de la base recibida
# =============================================================================
# Cerrar la limpieza promueve la base limpia a base vigente (ADR 0076). Un segundo cierre leía esa base ya limpia: las
# exclusiones por número de fila caían en otras personas, porque las filas se habían movido, y un caso excluido por
# error no volvía. Aquí se resuelve de qué archivos parte la limpieza (los recibidos) y qué fila del archivo recibido
# es cada fila de la base limpia, para que auditar de nuevo no cambie la numeración de los casos.

.LIMPIEZA_CLAVE_FILAS <- "limpieza_filas_recibidas"

#' Archivos de los que parte la limpieza de una base: los recibidos si la base ya se cerró, los vigentes si no.
#'
#' Misma forma que `.resolve_base_files()`, con `promovida` y `disponible` (FALSE si la base ya se cerró y el archivo
#' recibido no está en el proyecto).
#' @keywords internal
.limpieza_archivos_de_partida <- function(sid, base_nombre) {
  files <- .resolve_base_files(sid, base_nombre)
  files$promovida <- FALSE
  files$disponible <- TRUE
  linaje <- .limpieza_linaje_vigente(sid, base_nombre) %||% list()
  if (!isTRUE(linaje$enabled)) return(files)
  files$promovida <- TRUE
  s <- session_get(sid)
  recibido <- s$files[[calc_str(linaje$source_data_file_id, "")]]
  if (is.null(recibido) || !file.exists(calc_str(recibido$path, ""))) {
    files$disponible <- FALSE
    return(files)
  }
  files$data <- recibido
  files$data_ext <- tolower(calc_str(recibido$ext, tools::file_ext(recibido$path)))
  formulario <- estudio_base_recibida(s, s$estudio$bases[[files$base_nombre]], "xlsform")
  if (!is.null(formulario) && file.exists(calc_str(formulario$path, ""))) files$xlsform <- formulario
  files
}

.limpieza_exigir_recibida <- function(partida) {
  if (isTRUE(partida$disponible)) return(invisible(partida))
  stop_api(409, "E_LIMPIEZA_SIN_RECIBIDA",
           paste("No se cerró la base porque el archivo recibido ya no está en el proyecto:",
                 "aplicar las decisiones sobre la base ya limpia excluiría a otras personas.",
                 "Vuelve a cargar las respuestas recibidas. La base vigente no cambió."))
}

#' Fila del archivo recibido de cada fila de la base limpia vigente, o NULL si la base no se cerró.
#' @keywords internal
.limpieza_filas_recibidas <- function(sid, base_nombre) {
  linaje <- .limpieza_linaje_vigente(sid, base_nombre) %||% list()
  if (!isTRUE(linaje$enabled)) return(NULL)
  guardado <- validacion_scope_get(sid, base_nombre, .LIMPIEZA_CLAVE_FILAS)
  if (!is.list(guardado) ||
      !identical(calc_str(guardado$file_id, ""), calc_str(linaje$effective_data_file_id, "-"))) return(NULL)
  as.integer(guardado$filas)
}

#' Pone en la tabla principal de una lectura el número de fila del archivo recibido.
#' @param filas resultado de `.limpieza_filas_recibidas()`.
#' @keywords internal
.limpieza_renumerar_lectura <- function(datos, filas) {
  if (!length(filas)) return(datos)
  una_tabla <- !any(vapply(datos$tables, function(t) "_parent_index" %in% names(t), NA))
  renumerar <- function(df) {
    if (!.limpieza_tiene_fila_origen(df)) return(df)
    actual <- .limpieza_filas_origen(df)
    if (!length(actual) || max(actual) > length(filas)) return(df)
    df[[.LIMPIEZA_COL_FILA_ORIGEN]] <- filas[actual]
    # Sin `_index` en el archivo, la lectura lo pone igual a la posición, y los casos se identifican con él.
    if (una_tabla && "_index" %in% names(df) &&
        identical(suppressWarnings(as.integer(df[["_index"]])), actual)) df[["_index"]] <- filas[actual]
    df
  }
  datos$principal <- renumerar(datos$principal)
  datos$tables <- lapply(datos$tables, renumerar)
  datos
}

#' ¿La base que saldría de este cierre es la misma que ya rige? Entonces no se promueve otra vez: la codificación que
#' se aplicó sobre ella sigue siendo válida.
#' @keywords internal
.limpieza_cierre_sin_cambios <- function(sid, base_nombre, data_promovible) {
  linaje <- .limpieza_linaje_vigente(sid, base_nombre) %||% list()
  if (!isTRUE(linaje$enabled)) return(FALSE)
  previa <- session_get(sid)$files[[calc_str(linaje$effective_data_file_id, "")]]
  if (is.null(previa) || !file.exists(calc_str(previa$path, ""))) return(FALSE)
  nueva <- tempfile(fileext = ".xlsx")
  on.exit(unlink(nueva), add = TRUE)
  .bases_write_xlsx(data_promovible, data_promovible, nueva, valores = "codigos")
  tryCatch(identical(as.data.frame(.read_data_for_validation(nueva, "xlsx")),
                     as.data.frame(.read_data_for_validation(previa$path, calc_str(previa$ext, "xlsx")))),
           error = function(e) FALSE)
}

#' Retira la codificación aplicada sobre la base limpia: vuelven a regir la base limpia y el formulario recibido. Los
#' códigos y sus definiciones se conservan, y Codificación pide aplicarlos de nuevo.
#' @return TRUE si había una codificación aplicada.
#' @keywords internal
.limpieza_retirar_codificacion <- function(sid, base_nombre) {
  if (!isTRUE(.limpieza_codificada_sobre_la_limpia(sid, base_nombre))) return(FALSE)
  s <- session_get(sid)
  nombre <- .resolve_base_nombre(s, base_nombre)
  meta <- s$estudio$bases[[nombre]]
  formulario <- estudio_base_recibida(s, meta, "xlsform")
  limpia <- s$files[[calc_str(meta$limpieza$effective_data_file_id, "")]]
  if (is.null(formulario) || is.null(limpia)) {
    stop_api(409, "E_LIMPIEZA_REVERTIR_CODIFICADA",
             paste("No se retiró la codificación porque la base limpia o el formulario recibido ya no están en el",
                   "proyecto. La base vigente no cambió."))
  }
  inst <- reporte_instrumento(path = formulario$path)
  datos <- normalize_data_for_xlsform(.read_data_from_path(limpia$path, limpia$ext), inst)
  estudio_replace_base_files(
    sid, nombre, xlsform_file_id = formulario$file_id, data_file_id = limpia$file_id, data_ext = limpia$ext,
    rp_data = reporte_data(datos, instrumento = inst), rp_inst = inst,
    n_filas = nrow(datos), n_columnas = ncol(datos), deriva_de_vigente = TRUE)
  .limpieza_invalidate_downstream(sid, nombre)
  TRUE
}
