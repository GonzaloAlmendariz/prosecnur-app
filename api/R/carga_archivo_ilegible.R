# Un archivo de respuestas que no se puede abrir es un problema del archivo, no
# de la app. Antes, un .xlsx dañado o con otra extensión, un .sav cortado o un
# libro sin hojas llegaban al usuario como "Error interno del servidor (ref. …)"
# y la pantalla decía "Es un error inesperado de la app, no de tus datos", que
# es justo lo contrario (medido 2026-12-09).

#' Lo que se le dice a quien subió un archivo que no se pudo abrir.
#' @keywords internal
.carga_mensaje_archivo_ilegible <- function(ext) {
  ext <- tolower(as.character(ext %||% "")[1])
  switch(
    ext,
    xlsx = ,
    xls = paste0(
      "El archivo no se pudo abrir como Excel: puede estar dañado, protegido con contraseña o ser ",
      "de otro formato con la extensión cambiada. Ábrelo en Excel, guárdalo de nuevo como .xlsx y vuelve a subirlo."
    ),
    sav = paste0(
      "El archivo no se pudo abrir como base de SPSS (.sav): puede estar dañado o incompleto, o ser de ",
      "otro formato con la extensión cambiada. Exporta la base de nuevo y vuelve a subirla."
    ),
    csv = paste0(
      "El CSV no se pudo leer como tabla: revisa que todas las filas usen el mismo separador ",
      "(coma o punto y coma) y que las comillas estén cerradas."
    ),
    "El archivo no se pudo abrir. Revisa que sea CSV, XLSX, XLS o SAV y vuelve a subirlo."
  )
}

#' Evalúa la lectura de un archivo de respuestas; si falla por el archivo,
#' responde 400 `E_DATA_ILEGIBLE` con la causa. Los errores de la API ya
#' formados (`stop_api`) pasan tal cual.
#' @keywords internal
.carga_leer_o_avisar <- function(ext, lectura) {
  # Un solo manejador: con dos, el `stop(e)` del de api_error lo atrapaba el de error
  # (tryCatch anida sus manejadores) y el mensaje propio del lector se perdía.
  # La segunda fila de encabezado de SurveyMonkey se rechaza con su causa
  # (carga_doble_encabezado.R).
  tryCatch(
    .carga_sin_doble_encabezado(lectura),
    error = function(e) {
      if (inherits(e, "api_error")) stop(e)
      message(sprintf("[prosecnur-app] E_DATA_ILEGIBLE (%s): %s", ext %||% "?", conditionMessage(e)))
      stop_api(400, "E_DATA_ILEGIBLE", .carga_mensaje_archivo_ilegible(ext))
    }
  )
}
