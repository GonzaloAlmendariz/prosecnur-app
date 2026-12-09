# monitoreo_universo_desde_material.R — Monitoreo telefónico toma el universo de la base del cliente de Material.
#
# Decisión de Gonzalo (2026-12-09, recorrido entre módulos, hallazgo H10): "Ambas, Material por defecto". La base del
# cliente que se sube en Material de campo (collection_telefonica_base_cliente.R, ADR 0156) ya trae a quién hay que
# llamar; pedir además un Google Sheet de universo en Monitoreo cargaba la misma lista dos veces y la dejaba
# desalinearse. Reglas:
#   - En un estudio telefónico sin fuente de universo conectada a mano, el universo es la base del cliente de la
#     primera campaña telefónica de Material, en su ronda en curso.
#   - Una fuente con rol `universo` conectada a mano (un Google Sheet) gana: es la opción de cambiar a Sheets cuando el
#     universo vive fuera de la app. No se suman las dos.
#   - Al universo van la llave, el Origen (muestra o respaldo) y los estratos. Nombre, teléfonos y las columnas extra
#     del cliente no salen de Material: el universo cuenta casos, no los llama.
#
# Cómo llega: como una fuente virtual de solo lectura (`kind = "material"`, `origen = "material"`, `role = "universo"`)
# en la lista de fuentes que muestra Monitoreo, y como filas del snapshot con las columnas de fuente de siempre
# (`.source_id`, `.source_kind`, `.source_label`, `.source_role`), que se ponen al unir cada sincronización
# (monitoreo_sync_apply_deferred). El sincronizador de plataformas no la lee: monitoreo_normalize_sources descarta un
# `kind` que no conoce, así que nunca se intenta "bajar" de una API.

.MUM_SOURCE_ID <- "material_base_cliente"
.MUM_KIND <- "material"
.MUM_LABEL <- "Base del cliente (Material de campo)"
# La llave del caso también con un nombre que el emparejador de Monitoreo reconoce sin configurar nada.
.MUM_LLAVE_ALIAS <- "Código"

# ¿Hay una fuente de universo conectada a mano y activa?
.mum_universo_manual <- function(fuentes) {
  any(vapply(fuentes %||% list(), function(f) {
    is.list(f) && identical(.monitoreo_scalar(f$role, ""), "universo") &&
      !identical(.monitoreo_scalar(f$kind, ""), .MUM_KIND) && .monitoreo_bool(f$enabled, TRUE)
  }, logical(1)))
}

# La base del cliente de la primera campaña telefónica, en su ronda en curso, o NULL si no hay.
# Los tryCatch devuelven NULL a propósito: una base que Material no puede leer ya la reporta Material con su causa
# (E_COLLECTION_BARRIDO_BASE_CLIENTE_*), y Monitoreo no debe caerse por eso; sin base, se pide el universo a mano.
.mum_base_cliente <- function(s) {
  hits <- tryCatch(.mcamp_telefonica_entries(.mcamp_registry(s)), error = function(e) list())
  if (!length(hits)) return(NULL)
  campaign_id <- as.character(hits[[1]]$entry$id)
  rondas <- tryCatch(.mtbc_rondas(s, campaign_id), error = function(e) NULL)
  if (!length(rondas)) return(NULL)
  ronda <- .mtbc_ronda_actual(rondas)
  store <- tryCatch(.mtbc_store_leer(s, campaign_id, ronda), error = function(e) NULL)
  if (is.null(store) || !is.data.frame(store$filas) || !nrow(store$filas)) return(NULL)
  cfg <- tryCatch(.mtel_config(s, campaign_id), error = function(e) list(llave = "Código", estratos = list()))
  list(campaign_id = campaign_id, ronda = as.integer(ronda), filas = store$filas, cfg = cfg)
}

#' La fuente virtual de universo que Monitoreo muestra, o NULL si no aplica.
#' @keywords internal
monitoreo_universo_material_fuente <- function(s, fuentes = NULL) {
  # El perfil guardado de Monitoreo y, sin él, el tipo de la Ficha del estudio. No se usa monitoreo_config_family()
  # sobre una configuración vacía: su perfil por defecto es acreditación.
  cfg <- (s %||% list())$monitoreo_config %||% list()
  familia <- .monitoreo_scalar((cfg$monitoreo_profile %||% list())$family %||% cfg$family, "")
  if (!nzchar(familia)) familia <- tryCatch(.monitoreo_scalar(.planner_modos(s)$monitoreo$familia, ""), error = function(e) "")
  if (!identical(familia, "telefonico")) return(NULL)
  fuentes <- fuentes %||% monitoreo_normalize_sources((s %||% list())$monitoreo_sources %||% list())
  if (.mum_universo_manual(fuentes)) return(NULL)
  base <- .mum_base_cliente(s)
  if (is.null(base)) return(NULL)
  list(id = .MUM_SOURCE_ID, kind = .MUM_KIND, role = "universo", label = .MUM_LABEL, enabled = TRUE,
       origen = "material", solo_lectura = TRUE, campaign_id = base$campaign_id, ronda = base$ronda,
       casos = nrow(base$filas))
}

#' Las filas del universo desde Material: llave, Origen y estratos, con las columnas de fuente del snapshot.
#' @keywords internal
monitoreo_universo_material_filas <- function(s) {
  base <- .mum_base_cliente(s)
  if (is.null(base)) return(NULL)
  df <- base$filas
  llave <- .mbb_columna_marco(names(df), base$cfg$llave %||% "Código")
  origen <- .mbb_columna_marco(names(df), .MTBC_ORIGEN)
  if (is.na(llave)) return(NULL)
  estratos <- vapply(.mbp_textos(base$cfg$estratos), function(e) .mbb_columna_marco(names(df), e), "")
  columnas <- unique(c(llave, if (!is.na(origen)) origen, estratos[!is.na(estratos) & nzchar(estratos)]))
  out <- df[, columnas, drop = FALSE]
  for (k in names(out)) out[[k]] <- as.character(out[[k]])
  if (!identical(.monitoreo_text_key(llave), .monitoreo_text_key(.MUM_LLAVE_ALIAS))) out[[.MUM_LLAVE_ALIAS]] <- out[[llave]]
  out$.source_id <- .MUM_SOURCE_ID
  out$.source_kind <- .MUM_KIND
  out$.source_label <- .MUM_LABEL
  out$.source_role <- "universo"
  rownames(out) <- NULL
  out
}

# Une dos marcos con columnas distintas: lo que falta en uno queda NA.
.mum_unir <- function(a, b) {
  cols <- union(names(a), names(b))
  for (k in setdiff(cols, names(a))) a[[k]] <- if (nrow(a)) NA else character(0)
  for (k in setdiff(cols, names(b))) b[[k]] <- if (nrow(b)) NA else character(0)
  rbind(a[, cols, drop = FALSE], b[, cols, drop = FALSE])
}

#' El snapshot con el universo de Material al día: quita el de la lectura anterior y, si aplica, pone el de ahora.
#'
#' @param s la sesión (para leer Material y las fuentes).
#' @param data las filas unidas de la sincronización.
#' @keywords internal
monitoreo_datos_con_universo_material <- function(s, data) {
  if (!is.data.frame(data)) return(data)
  if (".source_id" %in% names(data)) data <- data[!as.character(data$.source_id) %in% .MUM_SOURCE_ID, , drop = FALSE]
  if (is.null(monitoreo_universo_material_fuente(s))) return(data)
  filas <- tryCatch(monitoreo_universo_material_filas(s), error = function(e) NULL)
  if (!is.data.frame(filas) || !nrow(filas)) return(data)
  if (!nrow(data) && !ncol(data)) return(filas)
  .mum_unir(data, filas)
}
