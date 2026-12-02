# collection_campaigns_secciones.R — Material de campo: secciones cerradas por campaña.
#
# El analista marca una sección de una campaña como cerrada ("Marcar como cerrada" / "Reabrir"); la lista de
# campañas la devuelve en `secciones_cerradas` y la tarjeta pinta el check con ese dato. Grano: campaña (id de
# `collection_campaigns_get`, p. ej. "correo.pregrado") y clave de sección. No se deduce de ningún cálculo.
#
# Clave de sesión `material_secciones_cerradas` (persistible, sin datos personales):
#   list(schema = "material_secciones_cerradas/v1", por_campana = list(<id de campaña> = c(<clave de sección>)))
# La clave de sección es un slug que define la UI (`^[a-z0-9][a-z0-9_-]{0,39}$`); el motor no la enumera.

MATERIAL_SECCIONES_CERRADAS_SCHEMA <- "material_secciones_cerradas/v1"
.MSC_SECCION_RE <- "^[a-z0-9][a-z0-9_-]{0,39}$"

.msc_almacen <- function(s) {
  x <- s$material_secciones_cerradas
  por <- if (is.list(x) && is.list(x$por_campana)) x$por_campana else list()
  list(schema = MATERIAL_SECCIONES_CERRADAS_SCHEMA, por_campana = por)
}

# Las secciones cerradas de una campaña, ordenadas y sin repetir (character(0) si ninguna).
.msc_de <- function(s, campaign_id) {
  v <- unlist(.msc_almacen(s)$por_campana[[campaign_id]])
  sort(unique(as.character(v[!is.na(v) & grepl(.MSC_SECCION_RE, v)])))
}

# Agrega `secciones_cerradas` a cada campaña proyectada. Función pura sobre la sesión y la lista.
.msc_anotar <- function(s, campaigns) {
  lapply(campaigns, function(c) {
    c$secciones_cerradas <- as.list(.msc_de(s, c$id))
    c
  })
}

#' Marca o reabre una sección de una campaña (PUT).
#'
#' @param id id de la campaña tal como la lista `collection_campaigns_get` (404 si no existe).
#' @param seccion clave de sección (slug).
#' @param cerrada TRUE cierra, FALSE reabre.
#' @return list(ok, id, secciones_cerradas).
#' @keywords internal
collection_campaign_seccion_cerrada <- function(sid, id, seccion, cerrada) {
  s <- session_get(sid)
  id <- .cmail_one(id)
  seccion <- .cmail_one(seccion)
  cerrada <- unlist(cerrada)
  if (is.null(seccion) || !grepl(.MSC_SECCION_RE, seccion)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_SECCION", "La sección debe ser una clave en minúsculas, sin espacios.",
             details = list(seccion = seccion))
  }
  if (!is.logical(cerrada) || length(cerrada) != 1L || is.na(cerrada)) {
    stop_api(422, "E_COLLECTION_CAMPAIGN_SECCION", "cerrada es verdadero o falso.", details = list(seccion = seccion))
  }
  ids <- vapply(.mcamp_list(s)$campaigns, function(c) as.character(c$id), "")
  if (is.null(id) || !(id %in% ids)) {
    stop_api(404, "E_COLLECTION_CAMPAIGN_NOT_FOUND", "La campaña no existe en este proyecto.", details = list(id = id))
  }
  alm <- .msc_almacen(s)
  nuevas <- .msc_de(s, id)
  nuevas <- if (cerrada) union(nuevas, seccion) else setdiff(nuevas, seccion)
  nuevas <- sort(nuevas)
  alm$por_campana[[id]] <- if (length(nuevas)) as.list(nuevas) else NULL
  session_set(sid, "material_secciones_cerradas", alm)
  list(ok = TRUE, id = id, secciones_cerradas = as.list(nuevas))
}

# ---- HTTP ---------------------------------------------------------------------------------------------------------

#' Mount de las secciones cerradas por campaña (fuera del modo público).
#'
#'   PUT /api/recopiladores/campaigns/secciones-cerradas   {id, seccion, cerrada}
#' @keywords internal
mount_campaigns_secciones <- function(pr) {
  plumber::pr_put(pr, "/api/recopiladores/campaigns/secciones-cerradas", wrap_endpoint(function(req, res, ...) {
    b <- .collection_parse_body(req)
    collection_campaign_seccion_cerrada(session_header(req), b$id, b$seccion, b$cerrada)
  }))
}
