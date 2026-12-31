stop_api <- function(status, code, message, details = NULL) {
  err <- structure(
    list(status = status, code = code, message = message, details = details),
    class = c("api_error", "error", "condition")
  )
  stop(err)
}

# Id corto de correlación para errores internos. Derivado del timestamp con
# resolución de microsegundos (hex, 8 chars): único en la práctica dentro de
# una sesión de server y sin tocar el estado del RNG global.
.api_error_id <- function() {
  micros <- as.numeric(Sys.time()) * 1e6
  sprintf("%08X", as.integer(micros %% (.Machine$integer.max + 1)))
}

# E_INTERNAL emitido a propósito desde un motor, para invariantes que el
# usuario no puede provocar ni corregir (un artefacto que el propio motor
# acaba de escribir y no está donde lo dejó). Mismo contrato que el handler
# central: al cliente va el mensaje genérico y el detalle queda en stderr,
# correlacionable por error_id. El detalle nunca viaja al wire porque suele
# traer paths absolutos del usuario.
stop_internal <- function(detail) {
  error_id <- .api_error_id()
  message(sprintf("[prosecnur-app] E_INTERNAL %s: %s", error_id, detail))
  stop_api(
    500,
    "E_INTERNAL",
    mensaje_error_interno(error_id),
    details = list(error_id = error_id)
  )
}

handle_api_error <- function(req, res, err) {
  if (inherits(err, "api_error")) {
    res$status <- err$status
    mensaje <- conditionMessage(err)
    if (!identical(err$code, "E_INTERNAL") && mensaje_es_interno(mensaje)) {
      error_id <- .api_error_id()
      message(sprintf("[prosecnur-app] %s %s: %s", err$code, error_id, mensaje))
      return(list(error = list(
        code = err$code,
        message = mensaje_error_interno(error_id),
        details = err$details,
        error_id = error_id,
        tecnico = mensaje
      )))
    }
    list(error = list(code = err$code, message = mensaje, details = err$details))
  } else {
    # E_INTERNAL nunca expone el conditionMessage crudo al cliente: puede
    # filtrar paths absolutos del usuario u otros detalles del sistema. Al
    # wire va un mensaje genérico + error_id; el detalle completo queda en
    # stderr del server, correlacionable por ese mismo id.
    res$status <- 500
    error_id <- .api_error_id()
    message(sprintf("[prosecnur-app] E_INTERNAL %s: %s", error_id, conditionMessage(err)))
    list(error = list(
      code = "E_INTERNAL",
      message = mensaje_error_interno(error_id),
      error_id = error_id
    ))
  }
}

wrap_endpoint <- function(fn) {
  # Plumber pasa cada parámetro de consulta y cada campo del cuerpo JSON como argumento con
  # nombre. Un handler escrito `function(req, res)` (sin `...`) reventaba con "unused argument"
  # en cuanto llegaban (500 en /instrumento/estado?base_nombre= y en las rutas de actualizar una
  # fuente, 2026-11-12). Si el handler no declara `...`, los extras no se le pasan: los lee de req.
  # Los que el handler SÍ declara por nombre (el `<file_id>` de la ruta, `sid` de la descarga) se le
  # siguen pasando: quitarlos dejó /api/files/<file_id>/download en 404 (2026-11-12).
  formales <- names(formals(fn))
  acepta_extras <- "..." %in% formales
  declarados <- setdiff(formales, c("req", "res"))
  function(req, res, ...) {
    tryCatch(
      if (acepta_extras) {
        fn(req, res, ...)
      } else {
        extras <- list(...)
        extras <- extras[names(extras) %in% declarados]
        do.call(fn, c(list(req, res), extras))
      },
      error = function(e) handle_api_error(req, res, e)
    )
  }
}
