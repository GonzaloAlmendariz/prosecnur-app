# xlsform_version_anterior.R — la versión que un cuestionario tenía antes de actualizarse con otro archivo.
#
# Se guarda una sola, en la entrada del formulario (`version_anterior`), y viaja en el .pulso. Volver a ella guarda la
# actual en su lugar, así que el paso también se puede deshacer. El vínculo con Kobo, el uso y el impreso son del
# formulario y no de la versión: no se tocan.

#' Resumen para la biblioteca: archivo y fecha, sin el cuestionario. NULL si no hay.
#' @keywords internal
.xlsform_version_anterior_resumen <- function(entry) {
  v <- entry$version_anterior
  if (!is.list(v) || is.null(v$workbook)) return(NULL)
  list(archivo = .xkv_txt(v$archivo), guardada_en = .xkv_txt(v$guardada_en))
}

#' @keywords internal
xlsform_version_anterior_guardar <- function(sid, form_id, workbook, archivo = "") {
  .xkv_entry(session_get(sid), form_id)
  if (!is.list(workbook) || !length((workbook$survey %||% list())$columns)) {
    stop_api(400, "E_FORM_MISSING_WORKBOOK", "Falta el cuestionario que se guarda como versión anterior.")
  }
  .xkv_guardar(sid, form_id, "version_anterior", list(
    workbook = workbook, archivo = .xkv_txt(archivo), guardada_en = .xlsform_forms_now()
  ))
  list(ok = TRUE)
}

#' @keywords internal
xlsform_version_anterior_leer <- function(sid, form_id) {
  v <- .xkv_entry(session_get(sid), form_id)$version_anterior
  if (is.null(v$workbook)) stop_api(404, "E_FORM_SIN_VERSION_ANTERIOR", "El cuestionario no tiene una versión anterior guardada.")
  list(ok = TRUE, workbook = v$workbook, archivo = .xkv_txt(v$archivo), guardada_en = .xkv_txt(v$guardada_en))
}

mount_xlsform_version_anterior <- function(pr) {
  pr |>
    plumber::pr_get("/api/xlsform-editor/forms/<id>/version-anterior", wrap_endpoint(function(req, res, id = "", ...) {
      xlsform_version_anterior_leer(.rfc_sid(req), id)
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/version-anterior", wrap_endpoint(function(req, res, id = "", ...) {
      parsed <- .xlsform_editor_parse_body(req)
      xlsform_version_anterior_guardar(.rfc_sid(req), id, parsed$workbook, parsed$archivo)
    }))
}
