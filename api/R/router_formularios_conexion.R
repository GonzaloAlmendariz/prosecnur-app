# router_formularios_conexion.R — uso del formulario, contrato de control, vínculo con Kobo y formularios de control
# de Material de campo. Router delgado: la lógica vive en xlsform_control_contrato.R, xlsform_kobo_vinculo.R y
# collection_formularios_control.R.

.rfc_sid <- function(req) {
  sid <- session_header(req)
  if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
    stop_api(404, "E_FORM_NOT_FOUND", "No hay sesión con formularios.")
  }
  sid
}

.rfc_txt <- function(x) {
  v <- as.character(x %||% "")[1]
  if (is.na(v)) "" else trimws(v)
}

mount_formularios_conexion <- function(pr) {
  pr |>
    plumber::pr_get("/api/xlsform-editor/forms/<id>/conexion", wrap_endpoint(function(req, res, id = "", ...) {
      xlsform_conexion_de(.rfc_sid(req), id)
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/uso", wrap_endpoint(function(req, res, id = "", ...) {
      parsed <- .xlsform_editor_parse_body(req)
      xlsform_uso_declarar(.rfc_sid(req), id, parsed$uso)
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/kobo/publicar", wrap_endpoint(function(req, res, id = "", ...) {
      parsed <- .xlsform_editor_parse_body(req)
      profile <- .rfc_txt(parsed$connection_profile_id)
      xlsform_kobo_publicar(.rfc_sid(req), id, profile_id = if (nzchar(profile)) profile else NULL,
                            base_url = .rfc_txt(parsed$base_url))
    })) |>
    plumber::pr_get("/api/xlsform-editor/forms/<id>/kobo/comparar", wrap_endpoint(function(req, res, id = "", ...) {
      xlsform_kobo_comparar(.rfc_sid(req), id)
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/kobo/vincular", wrap_endpoint(function(req, res, id = "", ...) {
      parsed <- .xlsform_editor_parse_body(req)
      profile <- .rfc_txt(parsed$connection_profile_id)
      xlsform_kobo_vincular(.rfc_sid(req), id, parsed$url, profile_id = if (nzchar(profile)) profile else NULL)
    })) |>
    plumber::pr_delete("/api/xlsform-editor/forms/<id>/kobo", wrap_endpoint(function(req, res, id = "", ...) {
      xlsform_kobo_desvincular(.rfc_sid(req), id)
    })) |>
    plumber::pr_get("/api/monitoreo/fuentes/formularios", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      s <- if (is.null(sid)) NULL else session_get(sid, required = FALSE)
      if (is.null(s)) return(list(ok = TRUE, familia = "", formularios = list()))
      formularios <- lapply(monitoreo_formularios_del_estudio(s), function(f) {
        f$campanas <- material_formularios_control_campanas_de(s, f$id)
        f
      })
      list(ok = TRUE, familia = xlsform_familia_del_estudio(s), formularios = formularios,
           contrato = xlsform_contrato_control(xlsform_familia_del_estudio(s), s))
    })) |>
    plumber::pr_get("/api/recopiladores/formularios-control", wrap_endpoint(function(req, res, ...) {
      material_formularios_control_get(.rfc_sid(req))
    })) |>
    plumber::pr_post("/api/recopiladores/formularios-control", wrap_endpoint(function(req, res, ...) {
      parsed <- .xlsform_editor_parse_body(req)
      material_formularios_control_asignar(.rfc_sid(req), parsed$campaign_id, parsed$form_id,
                                           asignado = !identical(parsed$asignado, FALSE))
    }))
}
