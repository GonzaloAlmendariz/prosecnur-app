# Guardar el `.pulso` cuando el destino no deja escribir (medido 2026-12-09).
#
# - Una carpeta sin permiso, un disco lleno o una ruta de solo lectura daban
#   "No se pudo crear el .pulso: zip error: Cannot open zip file ... zip.c:309".
# - El paso final (`file.rename` del `.tmp` al `.pulso`) no se revisaba: si el
#   archivo estaba abierto en otro programa o sincronizándose (OneDrive,
#   Dropbox), el rename fallaba con un warning, la respuesta decía ok y el
#   proyecto quedaba marcado como guardado sin haberse escrito.

.PULSO_MENSAJE_SIN_ESCRITURA <- paste0(
  "No se pudo escribir el proyecto en esa carpeta: no hay permiso de escritura, el disco está lleno ",
  "o el archivo está abierto en otro programa. El proyecto sigue sin guardar; usa Guardar como para ",
  "elegir otra carpeta."
)

#' Error al comprimir el `.pulso` en el `.tmp` del destino.
#' @keywords internal
.pulso_error_al_escribir <- function(e, tmp_out) {
  unlink(tmp_out, force = TRUE)
  message(sprintf("[prosecnur-app] E_PULSO_ZIP_FAILED: %s", conditionMessage(e)))
  stop_api(500, "E_PULSO_ZIP_FAILED", .PULSO_MENSAJE_SIN_ESCRITURA)
}

#' Reemplaza `dest_path` por `tmp_out`. Si el rename falla (archivo bloqueado),
#' prueba copiar encima; si tampoco se puede, borra el `.tmp`, deja el `.pulso`
#' anterior intacto y responde 409 para que la sesión siga "sin guardar".
#' @keywords internal
.pulso_reemplazar_destino <- function(tmp_out, dest_path) {
  ok <- .pulso_renombrar(tmp_out, dest_path)
  if (!isTRUE(ok)) {
    ok <- .pulso_copiar_encima(tmp_out, dest_path)
    unlink(tmp_out, force = TRUE)
  }
  if (!isTRUE(ok)) {
    stop_api(409, "E_PULSO_WRITE_FAILED", paste0(
      "No se pudo reemplazar el archivo del proyecto: puede estar abierto en otro programa o ",
      "sincronizándose. El proyecto sigue sin guardar y el archivo anterior no cambió; ",
      "prueba de nuevo en un momento o usa Guardar como."
    ))
  }
  invisible(dest_path)
}

# Envoltorios para poder simular en los tests un archivo bloqueado.
.pulso_renombrar <- function(de, a) suppressWarnings(file.rename(de, a))
.pulso_copiar_encima <- function(de, a) {
  if (dir.exists(a)) return(FALSE)
  suppressWarnings(file.copy(de, a, overwrite = TRUE))
}
