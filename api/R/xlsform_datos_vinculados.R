# xlsform_datos_vinculados.R — qué encuestas lee un formulario y su enlace en Kobo al publicarlo.
#
# El bloque "Ubicar la encuesta" del editor (frontend: state/ubicarEncuesta.ts) agrega una fila `xml-external`
# con el nombre de los datos que lee y, en la columna propia `pulso_formulario`, el id del formulario del proyecto
# que los da (la encuesta). Esa columna no sale a Kobo (`.xlsform_editor_app_only_cols`). Al publicar el
# formulario de control en Kobo:
#   - antes de importar, se comprueba que cada encuesta leída ya esté publicada en el mismo servidor de Kobo: si no,
#     el formulario no podría leerla y en campo el supervisor no vería nada;
#   - después de importar y antes de desplegar, la encuesta comparte sus datos y el control los enlaza con el
#     nombre de su fila (kobo_api_datos_vinculados.R).

#' Las filas `xml-external` del formulario que leen otro formulario del proyecto.
#' @return lista de list(nombre, form_id).
#' @keywords internal
xlsform_datos_vinculados_de <- function(workbook) {
  survey <- (workbook %||% list())$survey %||% list()
  cols <- tolower(as.character(unlist(survey$columns %||% list(), use.names = FALSE)))
  i_type <- match("type", cols)
  i_name <- match("name", cols)
  i_form <- match("pulso_formulario", cols)
  if (is.na(i_type) || is.na(i_name) || is.na(i_form)) return(list())
  celda <- function(row, i) {
    v <- if (length(row) >= i) row[[i]] else ""
    v <- as.character(v %||% "")[1]
    if (is.na(v)) "" else trimws(v)
  }
  out <- list()
  for (row in survey$rows %||% list()) {
    if (!identical(tolower(celda(row, i_type)), "xml-external")) next
    form_id <- celda(row, i_form)
    nombre <- celda(row, i_name)
    if (nzchar(form_id) && nzchar(nombre)) out[[length(out) + 1L]] <- list(nombre = nombre, form_id = form_id)
  }
  out
}

#' Comprueba que cada encuesta leída esté publicada en Kobo, en el mismo servidor.
#' @return lista de list(nombre, fuente_uid, form_nombre).
#' @keywords internal
xlsform_datos_vinculados_requeridos <- function(s, entry, base_url) {
  vinculos <- xlsform_datos_vinculados_de(entry$workbook %||% list())
  lapply(vinculos, function(v) {
    fuente <- .xlsform_forms_get(.xlsform_forms_seed_from_legacy(s), v$form_id)
    if (is.null(fuente)) {
      stop_api(409, "E_FORM_KOBO_FUENTE", sprintf(
        "El bloque \"Ubicar la encuesta\" lee un formulario que ya no está en el proyecto (%s). Vuelve a armar el bloque.",
        v$nombre))
    }
    kobo <- xlsform_kobo_de(fuente)
    nombre <- as.character(fuente$name %||% v$form_id)[1]
    if (is.null(kobo) || !nzchar(as.character(kobo$asset_uid %||% "")[1])) {
      stop_api(409, "E_FORM_KOBO_FUENTE", sprintf(
        "Publica primero \"%s\" en Kobo: este formulario lee sus respuestas y sin ese proyecto no tendría de dónde.",
        nombre))
    }
    if (!identical(.kobo_api_trim_base_url(kobo$base_url), .kobo_api_trim_base_url(base_url))) {
      stop_api(409, "E_FORM_KOBO_FUENTE", sprintf(
        "\"%s\" está publicado en otro servidor de Kobo (%s). Los dos formularios tienen que estar en el mismo.",
        nombre, kobo$base_url))
    }
    list(nombre = v$nombre, fuente_uid = kobo$asset_uid, form_nombre = nombre)
  })
}

#' Comparte los datos de cada encuesta leída y los enlaza al proyecto del formulario de control.
#' @keywords internal
xlsform_kobo_enlazar_vinculados <- function(enlaces, asset_uid, token, base_url) {
  for (e in enlaces %||% list()) {
    tryCatch({
      kobo_api_compartir_datos(e$fuente_uid, token, base_url = base_url)
      kobo_api_enlazar_datos(asset_uid, e$fuente_uid, e$nombre, token, base_url = base_url)
    }, error = function(err) {
      # Un solo manejador: un `api_error = function(err) stop(err)` aparte lo atraparía este mismo `error` y el
      # código de Kobo (token vencido, sin permiso) se perdería (test-errors-api-error-reemision.R).
      if (inherits(err, "api_error")) stop(err)
      stop_api(502, "E_FORM_KOBO_ENLACE", sprintf(
        "Kobo no dejó enlazar las respuestas de \"%s\": %s", e$form_nombre, conditionMessage(err)))
    })
  }
  invisible(length(enlaces %||% list()))
}
