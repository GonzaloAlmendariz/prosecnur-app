# collection_mail_aprobacion.R — Material de campo › Correo › Revisión › Aprobación del cliente (ADR 0155 §5,
# ítem 13 del checklist de construcción del 2026-12-01).
#
# El historial de la aprobación del correo de una campaña: qué se mandó al cliente, cuándo aprobó y si el correo
# cambió después. La app no envía nada al cliente: el analista anota cada hito y la app guarda, al aprobar, la huella
# del correo para avisar si cambió desde entonces.
#
# Clave de sesión `material_correo_aprobacion` (persistible, sin datos personales):
#   list(schema = "material_correo_aprobacion/v1",
#        campanas = list(<campaign_id> = list(eventos = list(list(id, tipo, fecha, detalle, version?)))))
#   tipo   ∈ html_enviado | prueba_cliente | aprobado | observado
#   fecha  AAAA-MM-DDTHH:MM (hora local del analista); detalle ≤ 200 caracteres, sin correos.
#   version (solo en `aprobado`): la foto del correo aprobado, `.cmail_apr_version()`: la huella de la plantilla
#     (`template_sha256` y `revision`), el asunto y el preheader de cada envío, y el tipo y la huella de cada bloque.
#     Nada de destinatarios.
#
# Lectura: los eventos en orden de fecha y el estado. "Cambios después de aprobar" compara la versión actual con la
# del último `aprobado`, bloque por bloque y envío por envío, y nombra lo que cambió ("El asunto de la invitación",
# "El párrafo 3"). Sin aprobación no hay comparación: el estado es "sin_aprobar".

MATERIAL_CORREO_APROBACION_SCHEMA <- "material_correo_aprobacion/v1"
.CMAIL_APR_TIPOS <- c(html_enviado = "HTML enviado al cliente", prueba_cliente = "Correo de prueba al cliente",
                      aprobado = "Aprobado", observado = "Observaciones del cliente")
.CMAIL_APR_DETALLE_MAX <- 200L
.CMAIL_APR_EVENTOS_MAX <- 100L
.CMAIL_APR_FECHA_RE <- "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$"

# Nombre de cada bloque en el oficio (lo que ve el analista en el editor).
.CMAIL_APR_BLOQUES <- c(image = "La imagen", greeting = "El saludo", paragraph = "El párrafo", feature = "El destacado",
                        benefits = "Los beneficios", signature = "La firma", footer_legal = "El pie",
                        button = "El botón", list = "La lista", divider = "El separador", columns = "Las columnas")

.cmail_apr_hash <- function(x) {
  substr(digest::digest(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", digits = NA), algo = "sha256",
                        serialize = FALSE), 1L, 16L)
}

#' La foto de la versión del correo: huellas, sin texto completo ni destinatarios.
#' @keywords internal
.cmail_apr_version <- function(campaign) {
  tpl <- campaign$template %||% list()
  bloques <- lapply(unname(tpl$blocks %||% list()), function(b) {
    list(tipo = .cmail_one(b$type) %||% "", huella = .cmail_apr_hash(b))
  })
  envios <- lapply(.cmail_sends_of(campaign), function(s) {
    list(send_id = .cmail_one(s$send_id) %||% "", label = .cmail_one(s$label) %||% "",
         asunto = .cmail_apr_hash(list(s$subject %||% tpl$subject, s$preheader %||% tpl$preheader, s$opening)))
  })
  list(template_sha256 = .cmail_one(tpl$template_sha256) %||% .cmail_apr_hash(tpl),
       revision = suppressWarnings(as.integer(.cmail_one(tpl$revision) %||% NA_integer_)),
       general = .cmail_apr_hash(tpl[setdiff(names(tpl), c("blocks", "revision", "template_sha256"))]),
       bloques = bloques, envios = envios)
}

#' Qué cambió entre dos versiones, nombrado como lo ve el analista. Vacío si nada cambió.
#' @keywords internal
.cmail_apr_cambios <- function(antes, ahora) {
  if (is.null(antes)) return(character(0))
  out <- character(0)
  if (!identical(antes$general, ahora$general)) out <- c(out, "El encabezado, el estilo o los datos generales del correo")
  nb_a <- length(antes$bloques); nb_h <- length(ahora$bloques)
  for (i in seq_len(max(nb_a, nb_h))) {
    a <- if (i <= nb_a) antes$bloques[[i]] else NULL
    h <- if (i <= nb_h) ahora$bloques[[i]] else NULL
    if (!is.null(a) && !is.null(h) && identical(a$huella, h$huella)) next
    tipo <- (h %||% a)$tipo
    nombre <- unname(.CMAIL_APR_BLOQUES[tipo])
    if (is.na(nombre) || !length(nombre)) nombre <- "El bloque"
    out <- c(out, if (is.null(a)) sprintf("%s %d (nuevo)", nombre, i)
                  else if (is.null(h)) sprintf("%s %d (quitado)", nombre, i)
                  else sprintf("%s %d", nombre, i))
  }
  ea <- setNames(antes$envios, vapply(antes$envios, function(e) e$send_id %||% "", ""))
  for (e in ahora$envios) {
    previo <- ea[[e$send_id]]
    rotulo <- if (nzchar(e$label)) e$label else e$send_id
    if (is.null(previo)) out <- c(out, sprintf("%s (envío nuevo)", rotulo))
    else if (!identical(previo$asunto, e$asunto)) out <- c(out, sprintf("El asunto o la apertura de %s", rotulo))
  }
  unique(out)
}

.cmail_apr_almacen <- function(s) {
  x <- s$material_correo_aprobacion
  campanas <- if (is.list(x) && is.list(x$campanas)) x$campanas else list()
  list(schema = MATERIAL_CORREO_APROBACION_SCHEMA, campanas = campanas)
}

.cmail_apr_eventos <- function(alm, campaign_id) {
  ev <- alm$campanas[[campaign_id]]$eventos %||% list()
  ev <- Filter(function(e) is.list(e) && .cmail_one(e$tipo) %in% names(.CMAIL_APR_TIPOS) &&
                 grepl(.CMAIL_APR_FECHA_RE, .cmail_one(e$fecha) %||% ""), unname(ev))
  ev[order(vapply(ev, function(e) .cmail_one(e$fecha), ""))]
}

.cmail_apr_modelo <- function(campaign, eventos) {
  ahora <- .cmail_apr_version(campaign)
  aprobados <- Filter(function(e) identical(.cmail_one(e$tipo), "aprobado"), eventos)
  ultimo <- if (length(aprobados)) aprobados[[length(aprobados)]] else NULL
  cambios <- if (is.null(ultimo)) character(0) else .cmail_apr_cambios(ultimo$version, ahora)
  estado <- if (is.null(ultimo)) "sin_aprobar" else if (length(cambios)) "cambio_despues" else "aprobado"
  list(
    schema = MATERIAL_CORREO_APROBACION_SCHEMA,
    campaign_id = campaign$campaign_id,
    estado = estado,
    aprobado_en = if (is.null(ultimo)) NULL else ultimo$fecha,
    cambios = as.list(cambios),
    eventos = lapply(eventos, function(e) list(id = e$id, tipo = e$tipo, rotulo = unname(.CMAIL_APR_TIPOS[[e$tipo]]),
                                               fecha = e$fecha, detalle = .cmail_one(e$detalle) %||% "")),
    tipos = lapply(names(.CMAIL_APR_TIPOS), function(k) list(id = k, rotulo = unname(.CMAIL_APR_TIPOS[[k]])))
  )
}

.cmail_apr_campana <- function(s, campaign_id) {
  pick <- .cmail_campaign_pick(.cmail_state_light(s), campaign_id)
  if (isTRUE(pick$virtual)) {
    stop_api(404, "E_COLLECTION_MAIL_CAMPAIGN_NOT_FOUND", "La campaña de correo no existe en este proyecto.")
  }
  pick$campaign
}

#' Historial de aprobación del correo de una campaña (GET).
#' @keywords internal
collection_mail_aprobacion_get <- function(sid, campaign_id) {
  s <- session_get(sid)
  campaign <- .cmail_apr_campana(s, campaign_id)
  .cmail_apr_modelo(campaign, .cmail_apr_eventos(.cmail_apr_almacen(s), campaign$campaign_id))
}

.cmail_apr_bad <- function(path, message) {
  stop_api(422, "E_MAIL_APROBACION_EVENTO", message, details = list(problemas = list(list(path = path, message = message))))
}

#' Anota un hito de la aprobación (POST). En `aprobado` guarda la foto de la versión actual del correo.
#' @param fecha AAAA-MM-DDTHH:MM, la hora local del analista.
#' @keywords internal
collection_mail_aprobacion_agregar <- function(sid, campaign_id, tipo, fecha, detalle = NULL) {
  s <- session_get(sid)
  campaign <- .cmail_apr_campana(s, campaign_id)
  tipo <- .cmail_one(tipo) %||% ""
  if (!tipo %in% names(.CMAIL_APR_TIPOS)) .cmail_apr_bad("tipo", "El hito no es uno de los que registra la aprobación.")
  fecha <- .cmail_one(fecha) %||% ""
  if (!grepl(.CMAIL_APR_FECHA_RE, fecha) || is.na(as.POSIXct(fecha, format = "%Y-%m-%dT%H:%M", tz = "UTC"))) {
    .cmail_apr_bad("fecha", "La fecha debe tener día y hora (AAAA-MM-DD HH:MM).")
  }
  detalle <- trimws(gsub("[[:cntrl:]]+", " ", .cmail_one(detalle) %||% ""))
  if (nchar(detalle) > .CMAIL_APR_DETALLE_MAX) .cmail_apr_bad("detalle", sprintf("El detalle supera %d caracteres.", .CMAIL_APR_DETALLE_MAX))
  if (grepl(.CMAIL_EMAIL_LIKE_RE, detalle, perl = TRUE)) {
    .cmail_apr_bad("detalle", "El detalle no lleva correos: se nombra a quien aprueba por su cargo u oficina.")
  }
  alm <- .cmail_apr_almacen(s)
  id <- campaign$campaign_id
  eventos <- alm$campanas[[id]]$eventos %||% list()
  if (length(eventos) >= .CMAIL_APR_EVENTOS_MAX) .cmail_apr_bad("eventos", "La campaña llegó al tope de hitos de aprobación.")
  usados <- vapply(eventos, function(e) .cmail_one(e$id) %||% "", "")
  k <- length(eventos) + 1L
  while (sprintf("hito-%d", k) %in% usados) k <- k + 1L
  nuevo <- list(id = sprintf("hito-%d", k), tipo = tipo, fecha = fecha, detalle = detalle)
  if (identical(tipo, "aprobado")) nuevo$version <- .cmail_apr_version(campaign)
  alm$campanas[[id]] <- list(eventos = c(unname(eventos), list(nuevo)))
  session_set(sid, "material_correo_aprobacion", alm)
  .cmail_apr_modelo(campaign, .cmail_apr_eventos(alm, id))
}

#' Quita un hito anotado por error (DELETE).
#' @keywords internal
collection_mail_aprobacion_quitar <- function(sid, campaign_id, evento_id) {
  s <- session_get(sid)
  campaign <- .cmail_apr_campana(s, campaign_id)
  alm <- .cmail_apr_almacen(s)
  id <- campaign$campaign_id
  eventos <- alm$campanas[[id]]$eventos %||% list()
  evento_id <- .cmail_one(evento_id) %||% ""
  quedan <- Filter(function(e) !identical(.cmail_one(e$id), evento_id), eventos)
  if (length(quedan) == length(eventos)) {
    stop_api(404, "E_MAIL_APROBACION_EVENTO_NO_EXISTE", "Ese hito de aprobación ya no existe.", details = list(id = evento_id))
  }
  alm$campanas[[id]] <- list(eventos = unname(quedan))
  session_set(sid, "material_correo_aprobacion", alm)
  .cmail_apr_modelo(campaign, .cmail_apr_eventos(alm, id))
}
