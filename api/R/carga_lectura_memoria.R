# Una lectura y una normalización por archivo en Carga.
#
# Subir las respuestas leía y normalizaba el mismo archivo tres veces: la vista
# previa (`read_data_preview()`), el alta de la base "default"
# (`estudio_init_default_base()`) y la revisión que el front pide justo después
# (`.carga_normalized_data_for_export()`). Reemplazar el formulario con
# respuestas ya cargadas repetía el alta entera.
#
# Esta memoria guarda, en el proceso del backend y fuera del estado de sesión
# (no viaja al `.pulso`), el resultado de tres cálculos puros:
#
# - el formulario leído con `reporte_instrumento(path)`, por ruta y contenido
#   del archivo;
# - las respuestas leídas, por ruta, contenido del archivo y lector (el CSV de la
#   vista previa y el del alta no usan la misma codificación, así que no se
#   comparten);
# - las respuestas normalizadas, por lo anterior más `survey`, `choices`, los
#   mapas de códigos y las banderas de `normalize_data_for_xlsform()`, que es
#   todo lo que esa función lee.
#
# Solo se reutiliza lo que es el mismo cálculo: la vista previa normaliza contra
# el formulario de sesión (`leer_instrumento_xlsform`) y el alta contra
# `reporte_instrumento()`; si sus `survey`/`choices` difieren, las claves
# difieren y cada uno calcula el suyo. El retiro de preguntas que faltan
# (`base_variables_carga_retiradas`) ocurre después y no entra aquí.
#
# Cualquier cambio del archivo, del formulario o de los mapas cambia la clave.
# Un cálculo que falla no se guarda. Un acierto devuelve también el
# `normalized_at` del cálculo original; nadie lee esa marca.
#
# Retención: solo la sesión que usó la memoria por última vez, hasta 6 valores y
# 128 MB en total; un valor que por sí solo pasa de 64 MB no se guarda. Una
# entrada cuyo archivo ya no existe (`session_delete()` borra la carpeta) se
# descarta en el siguiente uso.

.carga_memo_env <- new.env(parent = emptyenv())
.CARGA_MEMO_MAX <- 6L
.CARGA_MEMO_BYTES_VALOR <- 64 * 1024^2
.CARGA_MEMO_BYTES_TOTAL <- 128 * 1024^2

# Ruta y contenido: `reporte_instrumento()` guarda la ruta en `$path`, así que
# el mismo contenido subido otra vez (otra ruta) no puede devolver el anterior.
.carga_memo_huella_archivo <- function(path) {
  path <- as.character(path %||% "")[1]
  if (is.na(path) || !nzchar(path) || !file.exists(path)) return(NULL)
  paste0(normalizePath(path, mustWork = FALSE), "|", unname(tools::md5sum(path)))
}

# Carpeta de la sesión dueña del archivo (`<tmp>/prosecnur/<sid>/...`).
.carga_memo_sesion <- function(path) {
  path <- gsub("\\", "/", normalizePath(path, mustWork = FALSE), fixed = TRUE)
  m <- regmatches(path, regexpr("^.*/prosecnur/[^/]+/", path))
  if (length(m)) m else dirname(path)
}

#' Vacía la memoria de lecturas de Carga.
#' @keywords internal
.carga_memo_vaciar <- function() {
  .carga_memo_env$entradas <- list()
  invisible(TRUE)
}

.carga_memo_bytes <- function(entradas) sum(vapply(entradas, `[[`, numeric(1), "bytes"))

#' Devuelve el valor guardado para `key` o lo calcula y lo guarda si cabe.
#' @param path archivo del que sale el valor; su sesión es la que se retiene.
#' @keywords internal
.carga_memo_obtener <- function(key, path, calcular) {
  if (is.null(key) || !isTRUE(getOption("prosecnur.carga_memo", TRUE))) return(calcular())
  sesion <- .carga_memo_sesion(path)
  vigentes <- Filter(function(e) identical(e$sesion, sesion) && file.exists(e$path),
                     .carga_memo_env$entradas %||% list())
  # El orden de la lista es el de uso: la primera es la menos reciente.
  if (key %in% names(vigentes)) vigentes <- vigentes[c(setdiff(names(vigentes), key), key)]
  .carga_memo_env$entradas <- vigentes
  if (key %in% names(vigentes)) return(vigentes[[key]]$valor)

  valor <- calcular()
  bytes <- as.numeric(utils::object.size(valor))
  if (bytes > .CARGA_MEMO_BYTES_VALOR) return(valor)
  # `calcular()` puede haber guardado otra entrada (la lectura dentro de la
  # normalización): se parte del estado actual.
  entradas <- .carga_memo_env$entradas
  entradas[[key]] <- list(valor = valor, bytes = bytes, path = path, sesion = sesion)
  while (length(entradas) > .CARGA_MEMO_MAX ||
         .carga_memo_bytes(entradas) > .CARGA_MEMO_BYTES_TOTAL) {
    entradas <- entradas[-1L]
  }
  .carga_memo_env$entradas <- entradas
  valor
}

#' `reporte_instrumento(path)` con memoria por contenido del archivo.
#' @keywords internal
.carga_reporte_instrumento <- function(path) {
  huella <- .carga_memo_huella_archivo(path)
  key <- if (is.null(huella)) NULL else paste0("inst:", huella)
  .carga_memo_obtener(key, path, function() reporte_instrumento(path = path))
}

# Los dos lectores que ya existían, sin cambios. `vista_previa` es el de
# `read_data_preview()` y `alta` el de `.read_data_any_path()`; solo el CSV los
# distingue (el alta fuerza `fileEncoding = "UTF-8"`).
.carga_lector_respuestas <- function(ext, lector) {
  ext <- tolower(as.character(ext %||% "")[1])
  if (identical(ext, "csv")) paste0("csv_", lector) else ext
}

.carga_leer_respuestas_sin_memoria <- function(path, ext, lector) {
  if (identical(lector, "alta")) return(.read_data_any_path(path, ext))
  if (ext %in% c("xlsx", "xls")) archivo_respuestas_no_es_cuestionario(path)
  # Un archivo dañado es un 400 con la causa, no un error interno (carga_archivo_ilegible.R).
  .carga_leer_o_avisar(ext, switch(
    ext,
    xlsx = suppressWarnings(.read_excel_data(path)),
    xls  = suppressWarnings(.read_excel_data(path)),
    csv  = .read_csv_data(path),
    sav  = haven::read_sav(path),
    stop_api(400, "E_UNSUPPORTED_EXT", sprintf("Extensión de datos no soportada: %s. Usa CSV, XLSX, XLS o SAV.", ext))
  ))
}

#' Respuestas leídas del archivo, con memoria por contenido y lector.
#' @param lector "vista_previa" o "alta".
#' @keywords internal
.carga_leer_respuestas <- function(path, ext, lector = c("vista_previa", "alta")) {
  lector <- match.arg(lector)
  huella <- .carga_memo_huella_archivo(path)
  key <- if (is.null(huella)) NULL else {
    paste0("leida:", huella, ":", .carga_lector_respuestas(ext, lector))
  }
  .carga_memo_obtener(key, path, function() .carga_leer_respuestas_sin_memoria(path, ext, lector))
}

#' Respuestas leídas y normalizadas contra el formulario, con memoria.
#'
#' La clave junta el contenido del archivo, el lector, `survey`, `choices` y los
#' mapas de códigos: lo único que `normalize_data_for_xlsform()` consulta.
#' @keywords internal
.carga_normalizar_respuestas <- function(path, ext, instrumento, choice_code_maps = NULL,
                                         lector = c("vista_previa", "alta")) {
  lector <- match.arg(lector)
  huella <- .carga_memo_huella_archivo(path)
  key <- if (is.null(huella)) NULL else {
    paste0(
      "normalizada:", huella, ":", .carga_lector_respuestas(ext, lector), ":",
      digest::digest(list(instrumento$survey, instrumento$choices, choice_code_maps))
    )
  }
  .carga_memo_obtener(key, path, function() {
    normalize_data_for_xlsform(
      .carga_leer_respuestas(path, ext, lector),
      instrumento,
      choice_code_maps = choice_code_maps
    )
  })
}
