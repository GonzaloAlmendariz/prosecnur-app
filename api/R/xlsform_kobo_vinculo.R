# xlsform_kobo_vinculo.R — el formulario del editor y su proyecto en Kobo.
#
# Antes, para que Monitoreo leyera la encuesta que se armó en Formularios había que exportar el XLSForm, subirlo
# a mano a Kobo, desplegarlo, copiar la dirección del proyecto y pegarla en Monitoreo › Insumos. Ahora el
# formulario guarda a qué proyecto de Kobo corresponde y hay tres caminos, los tres desde Formularios:
#
#   - Publicar en Kobo: la app arma el mismo XLSForm limpio que "Exportar .xlsx" (sin hojas ni columnas propias
#     de la app), lo importa a la cuenta de Kobo conectada y lo despliega. Si el formulario ya tenía proyecto, se
#     reemplaza ese mismo proyecto (`destination`) en vez de crear otro: sus respuestas siguen en su sitio.
#   - Vincular un proyecto que ya existe: se pega la dirección y se guarda el vínculo (con el nombre, si la cuenta
#     conectada lo puede leer).
#   - Exportar el XLSForm y subirlo a mano, como hasta ahora: no cambia nada.
#
# Monitoreo lee el vínculo (`monitoreo_formularios_del_estudio`) y ofrece cada formulario publicado para
# conectarlo con un clic.
#
# Guardado: `s$xlsform_forms[[id]]$kobo` = list(base_url, asset_uid, url, nombre, publicado_en, vinculado_en,
# version_id, origen = "publicado" | "vinculado"). Sin token ni secreto: el token sigue en el perfil de conexión
# (ADR 0005). Lo preserva el upsert del autosave igual que `$impreso`.

.XKV_CAMPOS <- c("base_url", "asset_uid", "url", "nombre", "publicado_en", "vinculado_en", "version_id", "origen")

.xkv_enumerar <- function(x) {
  x <- as.character(x)
  if (length(x) <= 1L) return(paste(x, collapse = ""))
  paste(paste(x[-length(x)], collapse = ", "), "y", x[[length(x)]])
}

.xkv_txt <- function(x, default = "") {
  v <- as.character(x %||% default)[1]
  if (is.na(v)) default else trimws(v)
}

#' Lee una dirección de proyecto de Kobo: `<servidor>/#/forms/<uid>[/...]` o la de la API `/api/v2/assets/<uid>`.
#' @return `list(base_url, asset_uid)` o NULL si no se reconoce.
#' @keywords internal
xlsform_kobo_leer_direccion <- function(url) {
  url <- .xkv_txt(url)
  if (!nzchar(url) || !grepl("^https?://", url, ignore.case = TRUE)) return(NULL)
  m <- regmatches(url, regexec("^(https?://[^/#?]+)(?:/[^#]*)?#/forms/([A-Za-z0-9]+)", url, perl = TRUE))[[1]]
  if (!length(m)) m <- regmatches(url, regexec("^(https?://[^/#?]+)/api/v2/assets/([A-Za-z0-9]+)", url, perl = TRUE))[[1]]
  if (length(m) < 3L || !nzchar(m[[3]])) return(NULL)
  list(base_url = sub("/+$", "", m[[2]]), asset_uid = m[[3]])
}

#' El vínculo guardado de un formulario, o NULL.
#' @keywords internal
xlsform_kobo_de <- function(entry) {
  k <- (entry %||% list())$kobo
  if (!is.list(k) || !nzchar(.xkv_txt(k$asset_uid))) return(NULL)
  out <- lapply(stats::setNames(.XKV_CAMPOS, .XKV_CAMPOS), function(campo) .xkv_txt(k[[campo]]))
  if (!nzchar(out$url)) out$url <- kobo_api_asset_url(out$asset_uid, base_url = out$base_url)
  out
}

#' Las hojas survey, choices y settings tal como van a Kobo.
#' @keywords internal
xlsform_kobo_hojas <- function(workbook) {
  survey <- .xlsform_editor_payload_to_df(workbook$survey, "survey")
  choices <- .xlsform_editor_payload_to_df(workbook$choices, "choices")
  settings <- .xlsform_editor_payload_to_df(workbook$settings, "settings")
  expandido <- xlsform_orden_tabla_expandir(survey, choices)
  nombrado <- xlsform_nombrar_idioma_principal(
    .xlsform_editor_strip_app_columns(expandido$survey), .xlsform_editor_strip_app_columns(expandido$choices), settings
  )
  list(survey = nombrado$survey, choices = nombrado$choices, settings = settings)
}

#' Escribe el XLSForm de Kobo de un workbook del editor: survey, choices y settings sin las columnas de la app.
#'
#' Es el mismo archivo que "Exportar .xlsx" con destino Kobo / ODK (router_xlsform_editor.R): rankings expandidos,
#' sin relaciones a dibujos que openxlsx no escribe y con la dimensión de cada hoja corregida para pyxform.
#' @keywords internal
xlsform_kobo_escribir_xlsx <- function(workbook, path) {
  hojas <- xlsform_kobo_hojas(workbook)
  wb <- openxlsx::createWorkbook()
  for (hoja in list(list("survey", hojas$survey), list("choices", hojas$choices), list("settings", hojas$settings))) {
    openxlsx::addWorksheet(wb, hoja[[1]])
    openxlsx::writeData(wb, hoja[[1]], hoja[[2]])
  }
  .xlsform_editor_escribir_hojas_conservadas(wb, workbook)
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  xlsx_quitar_relaciones_huerfanas(path)
  xlsx_corregir_dimension(path)
  invisible(path)
}

.xkv_entry <- function(s, form_id) {
  entry <- .xlsform_forms_get(.xlsform_forms_seed_from_legacy(s), form_id)
  if (is.null(entry)) stop_api(404, "E_FORM_NOT_FOUND", sprintf("No existe el formulario '%s'.", form_id))
  entry
}

.xkv_guardar <- function(sid, form_id, campo, valor) {
  s <- .xlsform_forms_seed_from_legacy(session_get(sid))
  forms <- s$xlsform_forms %||% list()
  if (is.null(forms[[form_id]])) stop_api(404, "E_FORM_NOT_FOUND", sprintf("No existe el formulario '%s'.", form_id))
  forms[[form_id]][[campo]] <- valor
  s$xlsform_forms <- forms
  s <- .mark_project_dirty(s, paste0("xlsform_", campo))
  .session_env[[sid]] <- s
  invisible(s)
}

.xkv_base_url <- function(profile_id = NULL, base_url = "") {
  base_url <- .xkv_txt(base_url)
  if (!nzchar(base_url)) base_url <- .xkv_txt(tryCatch(.connections_profile_base_url("kobo", profile_id), error = function(e) ""))
  if (!nzchar(base_url)) base_url <- kobo_api_default_base_url()
  .kobo_api_trim_base_url(base_url)
}

#' Publica (o vuelve a publicar) el formulario del editor en Kobo y guarda el vínculo.
#'
#' Un formulario de control que no cumple su contrato no se publica: en campo se llenaría un formulario que
#' Monitoreo no puede cruzar.
#' @keywords internal
xlsform_kobo_publicar <- function(sid, form_id, profile_id = NULL, base_url = "") {
  s <- session_get(sid)
  entry <- .xkv_entry(s, form_id)
  uso <- xlsform_uso_de(entry)
  if (uso %in% c("control", "registro")) {
    revision <- xlsform_uso_revisar(entry$workbook, uso, xlsform_familia_del_estudio(s), s)
    if (!isTRUE(revision$cumple)) {
      stop_api(409, "E_FORM_CONTROL_INCOMPLETO", sprintf(
        "Este formulario de %s todavía no tiene %s. Agrégalos antes de publicarlo: sin ellos no se puede cruzar cada registro.",
        uso, .xkv_enumerar(tolower(revision$faltan))))
    }
  }
  previo <- xlsform_kobo_de(entry)
  base_url <- .xkv_base_url(profile_id, if (nzchar(.xkv_txt(base_url))) base_url else previo$base_url %||% "")
  # Las encuestas que lee el bloque "Ubicar la encuesta" tienen que estar publicadas antes (xlsform_datos_vinculados.R).
  enlaces <- xlsform_datos_vinculados_requeridos(s, entry, base_url)
  token <- .connections_token_require("kobo", sid, profile_id = profile_id, base_url = base_url)
  path <- tempfile("xlsform_kobo_", fileext = ".xlsx")
  on.exit(unlink(path, force = TRUE), add = TRUE)
  tryCatch(xlsform_kobo_escribir_xlsx(entry$workbook %||% list(), path),
           error = function(e) stop_api(400, "E_FORM_KOBO_XLSX", paste("No se pudo armar el XLSForm:", conditionMessage(e))))
  # Volver a publicar reemplaza el mismo proyecto: sus respuestas y su enlace no cambian.
  destino <- if (!is.null(previo) && identical(previo$base_url, base_url)) {
    sprintf("%s/api/v2/assets/%s/", base_url, previo$asset_uid)
  } else ""
  importado <- tryCatch(kobo_api_import_xlsform(path, token, base_url = base_url, destination = destino),
                        error = function(e) stop_api(502, "E_FORM_KOBO_IMPORT", conditionMessage(e)))
  # Un fallo de la importación (un XLSForm que Kobo rechaza) se informa: seguir con el uid previo desplegaría el
  # cuestionario viejo y diría que los cambios se publicaron.
  sondeado <- tryCatch(kobo_api_poll_import(importado, token, base_url = base_url),
                       error = function(e) stop_api(502, "E_FORM_KOBO_IMPORT", conditionMessage(e)))
  estado <- tolower(.xkv_txt((sondeado %||% list())$status %||% (sondeado %||% list())$state))
  if (estado %in% c("error", "failed", "failure")) {
    stop_api(502, "E_FORM_KOBO_IMPORT", "Kobo rechazó el XLSForm. Revisa los avisos del formulario y vuelve a publicarlo.")
  }
  uid <- kobo_api_import_asset_uid(sondeado)
  # Al reemplazar, Kobo puede no repetir el uid; se usa el previo solo si la importación terminó.
  terminada <- estado %in% c("complete", "completed", "success", "successful", "done")
  if (!nzchar(uid) && terminada && !is.null(previo) && nzchar(destino)) uid <- previo$asset_uid
  if (!nzchar(uid)) stop_api(502, "E_FORM_KOBO_IMPORT", "Kobo importó el XLSForm pero no devolvió el proyecto creado.")
  xlsform_kobo_enlazar_vinculados(enlaces, uid, token, base_url)
  despliegue <- tryCatch(kobo_api_deploy_asset(uid, token, base_url = base_url),
                         error = function(e) stop_api(502, "E_FORM_KOBO_DEPLOY", conditionMessage(e)))
  ahora <- .xlsform_forms_now()
  vinculo <- list(
    base_url = base_url, asset_uid = uid, url = kobo_api_asset_url(uid, base_url = base_url),
    nombre = .xkv_txt(entry$name), publicado_en = ahora, vinculado_en = .xkv_txt(previo$vinculado_en, ahora),
    version_id = .xkv_txt(despliegue$version_id %||% despliegue$uid), origen = "publicado"
  )
  .xkv_guardar(sid, form_id, "kobo", vinculo)
  list(ok = TRUE, kobo = xlsform_kobo_de(list(kobo = vinculo)), reemplazado = nzchar(destino))
}

#' Vincula el formulario a un proyecto de Kobo que ya existe, por su dirección.
#'
#' El nombre se lee del proyecto si la cuenta conectada puede; si no, se guarda el vínculo igual (pasa con una
#' cuenta distinta a la del proyecto) y Monitoreo dirá al leer si no tiene acceso.
#' @keywords internal
xlsform_kobo_vincular <- function(sid, form_id, url, profile_id = NULL) {
  s <- session_get(sid)
  entry <- .xkv_entry(s, form_id)
  dir <- xlsform_kobo_leer_direccion(url)
  if (is.null(dir)) {
    stop_api(400, "E_FORM_KOBO_DIRECCION", "No se reconoce la dirección: pega la del proyecto en Kobo (…/#/forms/<código>).")
  }
  nombre <- tryCatch({
    token <- .connections_token_require("kobo", sid, profile_id = profile_id, base_url = dir$base_url)
    detalle <- .kobo_api_fetch_json(sprintf("%s/api/v2/assets/%s/?format=json", dir$base_url, dir$asset_uid), token)
    .xkv_txt(detalle$name)
  }, error = function(e) "")
  vinculo <- list(
    base_url = dir$base_url, asset_uid = dir$asset_uid, url = kobo_api_asset_url(dir$asset_uid, base_url = dir$base_url),
    nombre = if (nzchar(nombre)) nombre else .xkv_txt(entry$name), publicado_en = "",
    vinculado_en = .xlsform_forms_now(), version_id = "", origen = "vinculado"
  )
  .xkv_guardar(sid, form_id, "kobo", vinculo)
  list(ok = TRUE, kobo = xlsform_kobo_de(list(kobo = vinculo)), nombre_leido = nzchar(nombre))
}

#' Quita el vínculo con Kobo. No toca el proyecto en Kobo ni las fuentes de Monitoreo ya conectadas.
#' @keywords internal
xlsform_kobo_desvincular <- function(sid, form_id) {
  .xkv_entry(session_get(sid), form_id)
  .xkv_guardar(sid, form_id, "kobo", NULL)
  list(ok = TRUE)
}

#' Declara el uso del formulario: "encuesta", "control" o "registro".
#' @keywords internal
xlsform_uso_declarar <- function(sid, form_id, uso) {
  uso <- .xkv_txt(uso)
  if (!uso %in% XLSFORM_USOS) {
    stop_api(400, "E_FORM_USO", sprintf("El uso debe ser uno de: %s.", paste(XLSFORM_USOS, collapse = ", ")))
  }
  .xkv_entry(session_get(sid), form_id)
  .xkv_guardar(sid, form_id, "uso", uso)
  xlsform_conexion_de(sid, form_id)
}

#' Uso, contrato de control y vínculo con Kobo de un formulario: lo que pinta el diálogo de Formularios.
#' @keywords internal
xlsform_conexion_de <- function(sid, form_id) {
  s <- session_get(sid)
  entry <- .xkv_entry(s, form_id)
  familia <- xlsform_familia_del_estudio(s)
  list(
    ok = TRUE,
    form_id = entry$id,
    nombre = .xkv_txt(entry$name),
    uso = xlsform_uso_de(entry),
    familia = familia,
    control = xlsform_control_revisar(entry$workbook %||% list(), familia, s),
    # El contrato del uso declarado (control o registro); NULL para la encuesta (xlsform_registro_contrato.R).
    contrato_uso = xlsform_uso_revisar(entry$workbook %||% list(), xlsform_uso_de(entry), familia, s),
    kobo = xlsform_kobo_de(entry),
    campanas = material_formularios_control_campanas_de(s, entry$id)
  )
}

#' Los formularios del estudio para Monitoreo: uso, vínculo con Kobo y si un formulario de control cumple.
#'
#' Sin workbooks: es lo que el panel de conectar fuente pinta como "Formularios del estudio".
#' @keywords internal
monitoreo_formularios_del_estudio <- function(s) {
  s <- .xlsform_forms_seed_from_legacy(s %||% list())
  forms <- s$xlsform_forms %||% list()
  familia <- xlsform_familia_del_estudio(s)
  fuentes <- s$monitoreo_sources %||% list()
  uids_conectados <- vapply(fuentes, function(f) .xkv_txt(f$asset_uid), "")
  lapply(unname(forms), function(entry) {
    uso <- xlsform_uso_de(entry)
    kobo <- xlsform_kobo_de(entry)
    # Control y registro se revisan contra su contrato; la encuesta no tiene (xlsform_registro_contrato.R).
    control <- xlsform_uso_revisar(entry$workbook %||% list(), uso, familia, s)
    list(
      id = .xkv_txt(entry$id),
      nombre = .xkv_txt(entry$name),
      uso = uso,
      kobo = kobo,
      conectado = !is.null(kobo) && kobo$asset_uid %in% uids_conectados,
      cumple_control = if (is.null(control)) NA else isTRUE(control$cumple),
      faltan = if (is.null(control)) list() else as.list(control$faltan),
      n_preguntas = .xlsform_forms_survey_counts(entry$workbook %||% list())$n_questions
    )
  })
}
