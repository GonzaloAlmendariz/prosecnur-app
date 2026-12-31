# =============================================================================
# Material de campo › Correo: la cuenta de destinatarios, de las filas de la lista a quienes reciben la invitación.
#
# Una sola función para Contactos, Reglas, la carga y la tabla de envíos. Antes Contactos y Reglas decían que la
# invitación llegaba a todos los correos válidos y la carga subía menos, sin explicar la diferencia.
#
# Cada fila de la lista cae en un solo renglón, el primero que le corresponde:
#   sin_correo, correo_invalido, repetidos   no son un destinatario
#   no_contactar     una persona del equipo decidió no escribirle (collection_mail_no_contactar.R)
#   sin_decidir      está en la lista de otro público y falta elegir cuál recibe
#   otro_publico     recibe la encuesta de otro público
#   rechazo          rechazó participar por otro canal (collection_mail_rechazos.R)
#   ya_respondio     respondió en una ronda anterior y no está en "Siempre reciben"
#   control          grupo de control
#   reciben          los demás
# La suma de los renglones es `importados`. `reciben` es la misma cifra que `.cmail_llega_a()` da a la invitación.
# Solo conteos: no lleva correos.
# =============================================================================

.CMAIL_FUERA_VACIO <- list(no_contactar = character(0), sin_decidir = character(0), otro_publico = character(0), rechazo = character(0))

#' Correos de la lista que no se cargan ni reciben, por motivo y sin repetir a nadie. El cruce con los otros públicos
#' y con los rechazos es de las campañas de Mailchimp.
#' @keywords internal
.cmail_fuera <- function(session, campaign, store) {
  if (is.null(store)) return(.CMAIL_FUERA_VACIO)
  claves <- .metq_claves(store)
  if (identical(.cmail_platform_of(campaign), "mailchimp")) return(.metq_fuera(session, campaign, claves, store))
  utils::modifyList(.CMAIL_FUERA_VACIO, list(no_contactar = intersect(claves, .mnoc_claves(store))))
}

#' Renglón de cada fila de la lista: "reciben" o el motivo por el que no recibe la invitación. Puro.
#' @param fuera lo de `.cmail_fuera()`; `previas`, correos que respondieron en una ronda anterior.
#' @keywords internal
.cmail_renglones <- function(store, reglas_cfg, fuera = .CMAIL_FUERA_VACIO, previas = character(0)) {
  fr <- .cmail_contact_frame(store)
  siempre <- if (isTRUE(reglas_cfg$siempre_activo)) .mreg_siempre_claves(store) else character(0)
  control <- if (isTRUE(reglas_cfg$control_activo)) .mreg_control_claves(store) else character(0)
  out <- ifelse(fr$estado == "repetido", "repetidos", fr$estado)
  grupos <- c(fuera, list(ya_respondio = setdiff(previas, siempre), control = control))
  for (k in names(grupos)) out[out == "efectivo" & fr$key %in% grupos[[k]]] <- k
  out[out == "efectivo"] <- "reciben"
  out
}

#' La cuenta completa a partir de los renglones. Puro.
#' @keywords internal
.cmail_cuenta <- function(renglones) {
  ids <- c("sin_correo", "correo_invalido", "repetidos", names(.CMAIL_FUERA_VACIO), "ya_respondio", "control", "reciben")
  n <- as.list(stats::setNames(as.integer(table(factor(renglones, levels = ids))), ids))
  c(list(importados = length(renglones)), n)
}

#' Renglones de una campaña del proyecto. `fuera` y `previas` se pasan si ya se leyeron.
#' @keywords internal
.cmail_renglones_de <- function(session, campaign, store, reglas_cfg = NULL, fuera = NULL, previas = NULL) {
  reglas_cfg <- reglas_cfg %||% .mreg_cfg(.mseg_get(session$id), campaign$campaign_id)
  if (is.null(fuera)) fuera <- .cmail_fuera(session, campaign, store)
  if (is.null(previas)) {
    previas <- if (identical(.cmail_platform_of(campaign), "mailchimp")) {
      as.character(.cmail_respondieron_en_otras_rondas(session, campaign$campaign_id, store))
    } else character(0)
  }
  .cmail_renglones(store, reglas_cfg, fuera, previas)
}

.cmail_cuenta_de <- function(session, campaign, store, ...) {
  if (is.null(store)) NULL else .cmail_cuenta(.cmail_renglones_de(session, campaign, store, ...))
}

#' `GET /api/recopiladores/mail-contacts/cuenta`: de las filas de la lista a quienes reciben la invitación.
#' @keywords internal
collection_mail_cuenta <- function(sid, campaign_id = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .cmail_campaign_for(session, .collection_current(session), campaign_id)$campaign
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  list(ok = TRUE, campaign_id = campaign$campaign_id, cargados = !is.null(store),
       cuenta = .cmail_cuenta_de(session, campaign, store))
}
