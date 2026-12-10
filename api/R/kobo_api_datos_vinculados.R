# kobo_api_datos_vinculados.R — enlazar dos proyectos de Kobo (datos dinámicos, "Connect Projects").
#
# Un formulario de control puede leer las respuestas de la encuesta: el supervisor escribe el código y el
# formulario trae el punto GPS y las respuestas que eligió el analista (bloque "Ubicar la encuesta",
# frontend/src/features/xlsformEditor/state/ubicarEncuesta.ts). En Kobo eso exige dos pasos que la interfaz
# llama "Connect Projects":
#   1. la encuesta comparte sus datos (`data_sharing` del proyecto);
#   2. el formulario de control importa esos datos con el nombre de su fila `xml-external`
#      (`/api/v2/assets/<uid>/paired-data/`).
# Kobo actualiza los datos compartidos solo, con unos minutos de retraso.

#' Activa que un proyecto de Kobo comparta sus datos con otros proyectos.
#' @keywords internal
kobo_api_compartir_datos <- function(asset_uid, token, base_url = kobo_api_default_base_url()) {
  uid <- trimws(as.character(asset_uid %||% "")[1])
  if (!nzchar(uid)) stop("Falta el proyecto de Kobo que comparte sus datos.", call. = FALSE)
  url <- sprintf("%s/api/v2/assets/%s/", .kobo_api_trim_base_url(base_url), utils::URLencode(uid, reserved = TRUE))
  res <- .kobo_api_request_json(url, token, method = "PATCH",
                                json_body = list(data_sharing = list(enabled = TRUE, fields = list())))
  invisible(res$parsed)
}

#' Enlaza los datos de `fuente_uid` al proyecto `asset_uid` con el nombre de su fila `xml-external`.
#'
#' Si ya hay un enlace con ese nombre y esa fuente, no hace nada.
#' @return "creado" o "existente".
#' @keywords internal
kobo_api_enlazar_datos <- function(asset_uid, fuente_uid, nombre, token, base_url = kobo_api_default_base_url()) {
  base_url <- .kobo_api_trim_base_url(base_url)
  uid <- trimws(as.character(asset_uid %||% "")[1])
  fuente <- trimws(as.character(fuente_uid %||% "")[1])
  nombre <- trimws(as.character(nombre %||% "")[1])
  if (!nzchar(uid) || !nzchar(fuente) || !nzchar(nombre)) {
    stop("Faltan el proyecto, la fuente o el nombre para enlazar datos en Kobo.", call. = FALSE)
  }
  url <- sprintf("%s/api/v2/assets/%s/paired-data/", base_url, utils::URLencode(uid, reserved = TRUE))
  fuente_url <- sprintf("%s/api/v2/assets/%s/", base_url, utils::URLencode(fuente, reserved = TRUE))
  previos <- .kobo_api_request_json(paste0(url, "?format=json"), token, fail = FALSE)
  resultados <- (previos$parsed %||% list())$results %||% list()
  for (r in resultados) {
    mismo_nombre <- identical(trimws(as.character(r$filename %||% "")[1]), nombre)
    misma_fuente <- grepl(sprintf("/assets/%s/?$", fuente), as.character(r$source %||% "")[1])
    if (mismo_nombre && misma_fuente) return("existente")
  }
  .kobo_api_request_json(url, token, method = "POST",
                         json_body = list(source = fuente_url, filename = nombre, fields = list()))
  "creado"
}
