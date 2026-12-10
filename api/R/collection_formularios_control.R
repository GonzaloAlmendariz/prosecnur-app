# collection_formularios_control.R — Material de campo › Formularios de control de cada campaña.
#
# Decisión de Gonzalo (9 dic 2026): el uso de un formulario se declara en Formularios ("encuesta" o "control",
# xlsform_control_contrato.R) y Material de campo asigna los de control a sus campañas. Es la otra mitad del
# material que lleva el equipo: junto a la hoja de consolidados impresa de cada UMP va el formulario de Kobo
# donde el encuestador la consolida; junto al guion de llamada, el formulario donde el supervisor verifica.
#
# Material sólo guarda la asignación. El formulario (y su contrato y su vínculo con Kobo) es de Formularios; lo
# que se levanta con él lo lee Monitoreo, que lo muestra en Insumos como fuente de control con su campaña
# (`monitoreo_formularios_del_estudio` + `material_formularios_control_campanas_de`).
#
# Clave de sesión `material_formularios_control` (persistible, sin datos personales):
#   list(schema = "material_formularios_control/v1", por_campana = list(<campaign_id> = list(<form_id>, ...)))

MATERIAL_FORMULARIOS_CONTROL_SCHEMA <- "material_formularios_control/v1"

.mfc_leer <- function(s) {
  x <- (s %||% list())$material_formularios_control
  if (!is.list(x) || !identical(as.character(x$schema %||% "")[1], MATERIAL_FORMULARIOS_CONTROL_SCHEMA)) {
    return(list(schema = MATERIAL_FORMULARIOS_CONTROL_SCHEMA, por_campana = list()))
  }
  por <- x$por_campana %||% list()
  por <- lapply(por, function(ids) unique(as.character(unlist(ids, use.names = FALSE))))
  list(schema = MATERIAL_FORMULARIOS_CONTROL_SCHEMA, por_campana = por)
}

# Las campañas de Material a las que se les puede asignar un formulario de control: todas salvo las de correo
# (un correo no lleva formulario de campo) y las archivadas.
.mfc_campanas <- function(s) {
  todas <- tryCatch(.mcamp_list(s)$campaigns, error = function(e) list())
  todas <- Filter(function(c) {
    tipo <- as.character(c$tipo %||% "")[1]
    !is.na(tipo) && tipo %in% c("territorial", "telefonica", "aulas", "supervision") && !isTRUE(c$archived)
  }, todas)
  lapply(todas, function(c) list(
    id = as.character(c$id %||% "")[1],
    tipo = as.character(c$tipo %||% "")[1],
    nombre = as.character(c$name %||% c$nombre %||% c$id %||% "")[1]
  ))
}

#' Las campañas de Material a las que está asignado un formulario (id y nombre).
#' @keywords internal
material_formularios_control_campanas_de <- function(s, form_id) {
  asignados <- .mfc_leer(s)$por_campana
  campanas <- .mfc_campanas(s)
  form_id <- as.character(form_id %||% "")[1]
  Filter(Negate(is.null), lapply(campanas, function(c) {
    if (form_id %in% (asignados[[c$id]] %||% character(0))) c else NULL
  }))
}

#' Material › Formularios de control: campañas, formularios de control del estudio y qué va en cada una.
#' @keywords internal
material_formularios_control_get <- function(sid) {
  s <- session_get(sid)
  formularios <- Filter(function(f) identical(f$uso, "control"), monitoreo_formularios_del_estudio(s))
  asignados <- .mfc_leer(s)$por_campana
  campanas <- lapply(.mfc_campanas(s), function(c) {
    ids <- asignados[[c$id]] %||% character(0)
    c$formularios <- as.list(ids[ids %in% vapply(formularios, function(f) f$id, "")])
    c
  })
  list(ok = TRUE, schema = MATERIAL_FORMULARIOS_CONTROL_SCHEMA, campanas = campanas, formularios = formularios,
       contrato = xlsform_contrato_control(xlsform_familia_del_estudio(s), s))
}

#' Asigna o quita un formulario de control de una campaña de Material.
#' @keywords internal
material_formularios_control_asignar <- function(sid, campaign_id, form_id, asignado = TRUE) {
  s <- session_get(sid)
  campaign_id <- trimws(as.character(campaign_id %||% "")[1])
  form_id <- trimws(as.character(form_id %||% "")[1])
  if (!campaign_id %in% vapply(.mfc_campanas(s), function(c) c$id, "")) {
    stop_api(404, "E_MATERIAL_CAMPANA", "No existe esa campaña de Material de campo, o no lleva formularios de control.")
  }
  entry <- .xlsform_forms_get(.xlsform_forms_seed_from_legacy(s), form_id)
  if (is.null(entry)) stop_api(404, "E_FORM_NOT_FOUND", sprintf("No existe el formulario '%s'.", form_id))
  if (isTRUE(asignado) && !identical(xlsform_uso_de(entry), "control")) {
    stop_api(409, "E_FORM_NO_ES_CONTROL", "Ese formulario es una encuesta. Márcalo como formulario de control en Formularios para asignarlo a una campaña.")
  }
  x <- .mfc_leer(s)
  ids <- x$por_campana[[campaign_id]] %||% character(0)
  ids <- if (isTRUE(asignado)) unique(c(ids, form_id)) else setdiff(ids, form_id)
  x$por_campana[[campaign_id]] <- if (length(ids)) as.list(ids) else NULL
  session_set(sid, "material_formularios_control", x)
  material_formularios_control_get(sid)
}
