# estudio_llave_del_caso.R — la llave del caso se declara una vez, en Material de campo, y la heredan los demás.
#
# Decisión de Gonzalo (2026-12-09, recorrido entre módulos, hallazgo H11): "Llave de Material". La campaña telefónica
# de Material ya pide en su configuración con qué columna se identifica a cada persona de la base del cliente
# (`.mtel_config(...)$llave`, por defecto "Código"). Monitoreo la pedía otra vez en sus reglas de cruce y Formularios
# no la pedía: si el cuestionario no traía esa pregunta, Monitoreo no podía emparejar la respuesta con su caso y lo
# contaba como pendiente. Reglas:
#   - La llave del estudio es la de la primera campaña telefónica con configuración guardada. Sin campaña o sin
#     configuración no hay llave declarada (no se supone "Código").
#   - Monitoreo la suma al frente de sus campos de universo y de respuesta en cada sincronización; lo que el usuario
#     haya configurado a mano se conserva detrás.
#   - Formularios avisa cuando el cuestionario no tiene una pregunta con esa llave (el aviso vive en el editor:
#     frontend/src/features/xlsformEditor/shell/llaveDelCaso.ts).

# El nombre de pregunta que esa llave tendría en un XLSForm: minúsculas, sin tildes y con "_" entre palabras.
.estudio_llave_campo <- function(nombre) {
  x <- as.character(nombre %||% "")[1]
  if (is.na(x) || !nzchar(trimws(x))) return("")
  x <- iconv(x, from = "UTF-8", to = "ASCII//TRANSLIT", sub = "")
  x <- gsub("[^a-z0-9]+", "_", tolower(x %||% ""))
  x <- gsub("^_+|_+$", "", x)
  if (nzchar(x) && grepl("^[0-9]", x)) x <- paste0("c_", x)
  x
}

#' La llave del caso que declaró Material de campo, o `NULL`: `nombre` (la columna de la base del cliente), `campo`
#' (el nombre de pregunta sugerido) y la campaña de la que sale.
#' @keywords internal
estudio_llave_del_caso <- function(s) {
  if (!is.list(s)) return(NULL)
  # Sin registro o sin campañas, no hay llave: el registro que Material no puede leer ya lo reporta Material.
  hits <- tryCatch(.mcamp_telefonica_entries(.mcamp_registry(s)), error = function(e) list())
  for (hit in hits) {
    campaign_id <- as.character(hit$entry$id %||% "")[1]
    if (is.na(campaign_id) || !nzchar(campaign_id)) next
    if (is.null(.mtel_config_cruda(s$material_telefonica_config, campaign_id))) next
    nombre <- trimws(as.character(.mtel_config(s, campaign_id)$llave %||% "")[1])
    if (is.na(nombre) || !nzchar(nombre)) next
    return(list(nombre = nombre, campo = .estudio_llave_campo(nombre), campaign_id = campaign_id))
  }
  NULL
}

#' La configuración de Monitoreo con la llave de Material al frente de sus campos de cruce. Sin llave, igual.
#' @keywords internal
monitoreo_config_con_llave_del_caso <- function(config, s) {
  llave <- estudio_llave_del_caso(s)
  if (is.null(llave) || !is.list(config) || !is.list(config$monitoreo_profile)) return(config)
  propios <- unique(c(llave$nombre, llave$campo[nzchar(llave$campo)]))
  reglas <- config$monitoreo_profile$key_rules %||% list()
  for (k in c("universe_fields", "response_fields")) {
    reglas[[k]] <- as.list(unique(c(propios, as.character(unlist(reglas[[k]] %||% list())))))
  }
  config$monitoreo_profile$key_rules <- reglas
  config
}
