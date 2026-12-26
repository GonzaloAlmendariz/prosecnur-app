# errors_internos.R — Qué mensajes del motor no le sirven a quien usa la app.
#
# Un pedido mal armado por la pantalla ("Body vacío.", "Falta 'file_id'") no lo causó la persona ni lo puede
# corregir. Esos mensajes comparten uno solo, con una referencia, y el texto original viaja en `tecnico` para que la
# app lo entregue a soporte. El código E_* no cambia: la pantalla sigue distinguiendo por él.
#
# CONTRATO: un mensaje que nombra un campo interno se reescribe para la persona o su campo entra a
# `.campos_internos`. Lo vigila tests/testthat/test-errors-internos.R.

# El mismo texto para todo error que la persona no puede corregir. La app reconoce "(ref. XXXXXXXX)".
mensaje_error_interno <- function(error_id) {
  sprintf("La app no pudo completar esta acción (ref. %s). Reintenta y, si se repite, envía el detalle a soporte.",
          error_id)
}

# Campos de los pedidos entre la pantalla y el motor. Ninguno es un nombre de variable probable en una base.
.campos_internos <- c(
  "access_refs", "action_type", "active_route_phase", "actor_key", "adapter_id", "armonizacion_periodos",
  "asset_uid", "base_a", "base_b", "base_label", "base_nombre", "bootstrap_n", "campaign_id", "candidate_id",
  "case_rollup", "child_col", "coherencia_2v", "content_base64", "cruzar_dos", "data_base64", "data_file_id",
  "email_column", "entry_id", "exclusion_rules", "expected_content_sha256", "expected_definition_sha256",
  "expected_input_fingerprint", "expected_revision", "expected_translation_profile", "expected_umps",
  "file_id", "from_values", "id_regla", "import_id", "incomplete_blocks", "instrument_revision_id",
  "key_values", "key_variable", "label_overrides", "lineas_nivel", "mapa_periodos", "missing_key_policy",
  "missing_policy", "missing_required_policy", "mostrar_casos", "name_column", "nombre_nuevo",
  "notas_generales", "notas_pregunta", "op_x", "op_y", "operational_config", "overrides_reusables",
  "package_file_id", "pattern_key", "por_base", "preset_id", "preview_quality", "processing_intake",
  "recipient_index", "resolved_access", "sheet_name", "slide_id", "source_id", "source_kind", "source_type",
  "spreadsheet_id", "survey_id", "target_path", "target_variable", "tolerancia_pts", "unassigned_policy",
  "unit_refs", "universe_filter", "var_x", "var_y", "variables_motivo", "varias_opciones", "xlsform_file_id",
  "ya_codificada"
)

.frases_internas <- c(
  "(?i)\\bbody\\b", "query param", "multipart", "\\bendpoint\\b", "cuerpo de la petición", "objeto JSON",
  "no es JSON válido", "^El cuerpo debe", "debe ser un objeto\\b", "\\bun array de\\b",
  "debe ser (true|verdadero) o (false|falso)", "\\bmust (be|have|include)\\b",
  "^(Missing|Unknown|Expected|Session|Job has|Frontend)\\b", "\\bload_all\\b", "[a-z_]+/v[0-9]+\\b",
  "\\b(schema|deployment|payload|scope)\\b", "\\bkind=", "\\.source_id\\b", "case_rollup", "paquete R '",
  "preset_[a-z_]+\\.json", "['`]plantillas/", "^(mapping|audience|action|formato|fuente|kind|Operador select_multiple) ",
  "matching_method", "params\\$",
  # El campo del pedido va entre comillas simples o acentos graves, al inicio o como aclaración.
  "^['`][a-z_.*]+['`] ", "\\(['`][a-z_.]+['`]\\)", "^Falta (el parámetro |el campo |la )?['`][a-z_]+['`]",
  "(necesita|debe traer|indica|sin|envía|lleva|con) (al menos un código en |su |la )?['`][a-z_]+['`]",
  "El parámetro '", "va con (el criterio|la medida) '", "^Con (salto|tramos)", "^El criterio de los tramos",
  "^La fuente debe ser '", "^La receta del marco solo admite", "en el lado 'a'", "libro de códigos inválido",
  "solo aplica a campañas de correo", "no aplica a una campaña de supervisión", "sin su JSON", "medida 'tramos'",
  "no es un tipo de ayuda", "curso_horario", "^['`][^'`]+['`] debe ser un entero"
)

mensaje_es_interno <- function(mensaje) {
  if (!is.character(mensaje) || length(mensaje) != 1L || is.na(mensaje)) return(FALSE)
  # Lo que va entre comillas dobles o angulares lo escribió la persona o sale de su archivo.
  propio <- gsub("\"[^\"]*\"|\u00ab[^\u00bb]*\u00bb", " ", mensaje)
  campos <- sprintf("(?<![A-Za-z0-9_.])(%s)(?![A-Za-z0-9_])", paste(.campos_internos, collapse = "|"))
  grepl(campos, propio, perl = TRUE) ||
    any(vapply(.frases_internas, grepl, logical(1), x = propio, perl = TRUE))
}
