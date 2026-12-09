# Abrir un `.pulso` dañado o incompleto (medido 2026-12-09 con copias rotas del
# proyecto de auditoría canónico):
# - un archivo que no es zip, uno cortado a la mitad (copia interrumpida, USB
#   retirado) o uno de 0 bytes respondían "Error interno del servidor", y la
#   pantalla decía que era un error de la app;
# - un `state.rds` ilegible decía "error reading from connection";
# - un `.pulso` al que le faltaba la carpeta `files/` se abría como si nada: la
#   sesión creía tener formulario y respuestas, y cada etapa fallaba después sin
#   decir por qué. Ahora el estado del proyecto lista los archivos que faltan.

#' Descomprime el `.pulso` en `stage_dir`; si no es un paquete legible, 400.
#' @keywords internal
.pulso_descomprimir <- function(src_path, stage_dir) {
  if (isTRUE(file.size(src_path) == 0)) {
    stop_api(400, "E_PULSO_CORRUPT",
             "El archivo del proyecto está vacío (0 bytes): la copia o el guardado no terminó. Si tienes una copia anterior del .pulso, ábrela.")
  }
  tryCatch(
    zip::unzip(src_path, exdir = stage_dir),
    error = function(e) {
      message(sprintf("[prosecnur-app] E_PULSO_CORRUPT al descomprimir: %s", conditionMessage(e)))
      stop_api(400, "E_PULSO_CORRUPT", paste0(
        "El archivo no se pudo abrir como proyecto .pulso: está dañado o incompleto (por ejemplo, una copia ",
        "interrumpida), o no es un proyecto. Si tienes una copia anterior del .pulso, ábrela."
      ))
    }
  )
  invisible(stage_dir)
}

#' El estado guardado del proyecto; si no se puede leer o no tiene forma de estado, 400.
#' @keywords internal
.pulso_leer_estado <- function(state_path) {
  s <- tryCatch(readRDS(state_path), error = function(e) {
    message(sprintf("[prosecnur-app] E_PULSO_READ_FAILED: %s", conditionMessage(e)))
    stop_api(400, "E_PULSO_READ_FAILED", paste0(
      "El proyecto está dañado: su estado guardado no se pudo leer. ",
      "Si tienes una copia anterior del .pulso, ábrela."
    ))
  })
  if (!is.list(s) || is.data.frame(s)) {
    stop_api(400, "E_PULSO_CORRUPT", paste0(
      "El proyecto está dañado: su estado guardado no tiene la forma de un proyecto de la app. ",
      "Si tienes una copia anterior del .pulso, ábrela."
    ))
  }
  s
}

#' Los archivos que el proyecto declara y no están en disco (nombre original).
#' Se calcula en vivo: si se vuelve a subir el archivo o se cierra el proyecto,
#' la lista cambia sola.
#' @keywords internal
.pulso_archivos_faltantes <- function(s) {
  files <- s$files %||% list()
  if (!is.list(files) || !length(files)) return(character(0))
  falta <- vapply(files, function(m) {
    p <- if (is.list(m)) as.character(m$path %||% "")[1] else ""
    is.na(p) || !nzchar(p) || !file.exists(p)
  }, logical(1))
  if (!any(falta)) return(character(0))
  nombres <- vapply(files[falta], function(m) {
    n <- if (is.list(m)) as.character(m$original_name %||% m$filename %||% "")[1] else ""
    if (is.na(n) || !nzchar(n)) as.character((if (is.list(m)) m$kind else NULL) %||% "archivo")[1] else n
  }, character(1))
  unique(unname(nombres))
}
