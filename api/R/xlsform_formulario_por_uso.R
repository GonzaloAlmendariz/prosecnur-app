# xlsform_formulario_por_uso.R — arma en el editor el formulario de control o de registro del estudio.
#
# Pedido de Gonzalo (9 dic 2026): desde Monitoreo se pide "Armar formulario de control"; si el proyecto todavía no
# tiene uno, se crea en Formularios con los campos que exige su contrato (xlsform_control_contrato.R para control,
# xlsform_registro_contrato.R para registro), queda declarado con ese uso y el editor lo abre para personalizarlo
# y publicarlo en Kobo. Si ya hay uno con ese uso, se abre ese: no se duplica.
#
# El formulario nace con los obligatorios del contrato (marcados obligatorios) y las observaciones si el contrato
# las ofrece. Los demás opcionales se agregan después en el editor.

# Listas para los campos de elección que no dependen del estudio. Un campo de elección sin lista aquí (supervisor,
# operador, actor) entra como texto si su contrato lo admite.
.XFPU_LISTAS <- list(
  veredicto = list(c("1", "Confirmado"), c("2", "No confirmado")),
  application_status = list(c("1", "Aplicada"), c("2", "Reprogramada"), c("3", "No aplicada")),
  estatus_llamada = list(c("1", "Contestó"), c("2", "No contestó"), c("3", "Número equivocado"))
)

.xfpu_slug <- function(x) {
  x <- tolower(iconv(as.character(x %||% ""), from = "UTF-8", to = "ASCII//TRANSLIT", sub = ""))
  x <- gsub("[^a-z0-9]+", "_", x)
  gsub("^_+|_+$", "", x)
}

# Tipo de la fila para un campo del contrato.
.xfpu_tipo <- function(campo) {
  tipos <- campo$tipos
  if ("select_one" %in% tipos && !is.null(.XFPU_LISTAS[[campo$nombre]])) return(sprintf("select_one %s", campo$nombre))
  for (t in c("date", "geopoint", "text", "integer")) if (t %in% tipos) return(t)
  tipos[[1]]
}

#' Workbook de un formulario nuevo a partir del contrato de su uso.
#' @return list(workbook, titulo).
#' @keywords internal
xlsform_formulario_desde_contrato <- function(contrato) {
  campos <- contrato$obligatorios
  observaciones <- Filter(function(c) identical(c$nombre, "observaciones"), contrato$opcionales %||% list())
  filas <- list()
  elecciones <- list()
  for (campo in campos) {
    tipo <- .xfpu_tipo(campo)
    fila <- list(tipo, campo$nombre, campo$rotulo, "yes", "")
    if (identical(tipo, "date")) fila[[5]] <- "today()"
    filas[[length(filas) + 1L]] <- fila
    if (startsWith(tipo, "select_one ")) {
      for (op in .XFPU_LISTAS[[campo$nombre]]) elecciones[[length(elecciones) + 1L]] <- list(campo$nombre, op[1], op[2])
    }
  }
  for (campo in observaciones) filas[[length(filas) + 1L]] <- list("text", campo$nombre, campo$rotulo, "", "")
  titulo <- contrato$titulo
  list(
    titulo = titulo,
    workbook = list(
      survey = list(columns = list("type", "name", "label", "required", "default"), rows = filas),
      choices = list(columns = list("list_name", "name", "label"), rows = elecciones),
      settings = list(columns = list("form_title", "form_id", "version"),
                      rows = list(list(titulo, .xfpu_slug(titulo), "1")))
    )
  )
}

#' Abre o crea el formulario del estudio con un uso que exige campos (control o registro).
#'
#' @return list(ok, form_id, creado, nombre, uso).
#' @keywords internal
xlsform_formulario_por_uso <- function(sid, uso) {
  uso <- trimws(as.character(uso %||% "")[1])
  if (is.na(uso) || !uso %in% setdiff(XLSFORM_USOS, "encuesta")) {
    stop_api(400, "E_FORM_USO", "Solo se arma así un formulario de control o de registro.")
  }
  s <- .xlsform_forms_seed_from_legacy(session_get(sid))
  forms <- s$xlsform_forms %||% list()
  existentes <- Filter(function(e) identical(xlsform_uso_de(e), uso), forms)
  if (length(existentes)) {
    e <- existentes[[1]]
    return(list(ok = TRUE, form_id = e$id, creado = FALSE, nombre = e$name, uso = uso))
  }
  contrato <- xlsform_contrato_del_uso(uso, xlsform_familia_del_estudio(s), s)
  armado <- xlsform_formulario_desde_contrato(contrato)
  .xlsform_forms_guard_limit(s, NULL)
  entry <- .xlsform_forms_as_entry(
    list(workbook = armado$workbook, source = list(kind = "pulso_contrato_uso", original_name = armado$titulo)),
    name = armado$titulo
  )
  entry$uso <- uso
  s <- .xlsform_forms_upsert(s, entry)
  s <- .mark_project_dirty(s, "xlsform_forms")
  .session_env[[sid]] <- s
  list(ok = TRUE, form_id = entry$id, creado = TRUE, nombre = entry$name, uso = uso)
}

mount_xlsform_formulario_por_uso <- function(pr) {
  pr |>
    plumber::pr_post("/api/xlsform-editor/forms/por-uso", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        stop_api(404, "E_FORM_NOT_FOUND", "No hay un proyecto abierto.")
      }
      parsed <- .xlsform_editor_parse_body(req)
      xlsform_formulario_por_uso(sid, parsed$uso)
    }))
}
