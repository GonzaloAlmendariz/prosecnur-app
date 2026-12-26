# =============================================================================
# Material de campo › Correo › Envío por Mailchimp: quienes entraron a la lista después de la invitación.
#
# El cliente manda más personas, o corrige un correo, cuando la invitación ya salió. Mailchimp resuelve los
# destinatarios al enviar: esas personas nunca la reciben, y su primer correo es un recordatorio de algo que no vieron.
# Aquí se decide quiénes son y se arma para ellas otro borrador de la misma invitación.
#
#   - `store$primera_carga` (correo -> ISO) dice desde cuándo está cada correo en la etiqueta del público. Una carga
#     anterior a este archivo no lo guardó: a esos correos se les supone la invitación y nunca salen como nuevos;
#   - el borrador lleva la etiqueta del público y además una propia ("... / ingreso 1"), así que nadie más lo recibe;
#   - pertenece al mismo envío del plan: Monitoreo lo suma a la invitación (collection_mail_mailchimp_envios.R);
#   - `store$ingresos[[id de Mailchimp]]` guarda a quiénes va. Si no salió y entra más gente, se suman a ese borrador.
#
# La app no envía: el borrador se abre en Mailchimp, como los demás. Los correos viven en el almacén de contactos.
# =============================================================================

.ming_hora <- function(x) {
  x <- sub("Z$", "+0000", sub("([+-][0-9]{2}):([0-9]{2})$", "\\1\\2", as.character(x)))
  as.POSIXct(x, format = "%Y-%m-%dT%H:%M:%S%z", tz = "UTC")
}

#' Primera vez que cada correo se cargó en la etiqueta del público, con los de la carga que termina.
#' @keywords internal
.ming_primera_carga <- function(store, emails, ahora = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")) {
  previa <- store$primera_carga %||% stats::setNames(character(0), character(0))
  viejos <- setdiff(tolower(as.character(unlist((store$cargado %||% list())$emails))), names(previa))
  previa[viejos] <- ""
  nuevos <- setdiff(tolower(emails), names(previa))
  previa[nuevos] <- ahora
  previa
}

#' De quienes hoy deben recibir, los que no estaban en la etiqueta cuando salió la invitación. Puro.
#' @param reciben correos que hoy reciben la invitación.
#' @return correos; NULL si nunca se cargó la lista desde la app y no se puede saber.
#' @keywords internal
.ming_nuevos <- function(store, salio_en, reciben) {
  salio <- .ming_hora(salio_en)
  if (is.na(salio) || is.null(store$cargado)) return(NULL)
  primera <- .ming_primera_carga(store, character(0))
  hora <- .ming_hora(primera)
  # Un correo que se cargó y después salió de la lista también la recibió, si estaba ese día.
  la_recibieron <- names(primera)[!nzchar(primera) | (!is.na(hora) & hora <= salio)]
  setdiff(tolower(reciben), la_recibieron)
}

# Quienes hoy reciben la invitación: los de la carga, sin el grupo de control ni quien ya respondió.
.ming_reciben <- function(session, campaign, store, reglas_cfg, fuera, previas) {
  fr <- .cmail_contact_frame(store)
  control <- if (isTRUE(reglas_cfg$control_activo)) .mreg_control_claves(store) else character(0)
  claves <- setdiff(fr$key[fr$efectivo], c(unlist(fuera, use.names = FALSE), control, previas))
  setdiff(claves, .metq_ya_respondieron(session, campaign, store, claves))
}

#' Situación de los ingresos de una campaña.
#' @param salio_en ISO de la salida de la invitación; vacío si no ha salido.
#' @param key clave de Mailchimp para leer los borradores ya creados; NULL no consulta.
#' @return NULL si la invitación no ha salido, no se puede saber o no hay ingresos por invitar. Si no,
#'   list(personas, por_cargar, borrador, sin_borrador, correos): `borrador` es el que todavía no sale.
#' @keywords internal
.ming_estado <- function(session, campaign, store, reglas_cfg, fuera, previas, salio_en, key = NULL) {
  if (is.null(store) || !nzchar(.mruta_txt(salio_en))) return(NULL)
  nuevos <- .ming_nuevos(store, salio_en, .ming_reciben(session, campaign, store, reglas_cfg, fuera, previas))
  borrador <- NULL
  en_borrador <- character(0)
  for (id in names(store$ingresos)) {
    if (!length(nuevos)) break
    tanda <- store$ingresos[[id]]
    mc <- if (is.null(key)) NULL else .mruta_estado_borrador(key, list(mailchimp_campaign_id = id))
    estado <- .mruta_txt(mc$estado %||% "desconocido")
    if (identical(estado, "borrado")) next
    if (estado %in% c("sent", "sending")) { nuevos <- setdiff(nuevos, tanda$correos); next }
    en_borrador <- intersect(tanda$correos, nuevos)
    borrador <- list(mailchimp_campaign_id = id, edit_url = .mruta_txt(tanda$edit_url), estado = estado,
                     send_time = .mruta_txt(mc$send_time), at = .mruta_txt(tanda$at), personas = length(en_borrador))
  }
  if (!length(nuevos)) return(NULL)
  list(personas = length(nuevos), por_cargar = length(setdiff(nuevos, tolower(unlist(store$cargado$emails)))),
       borrador = borrador, sin_borrador = length(setdiff(nuevos, en_borrador)), correos = nuevos)
}

.ming_publico <- function(x) if (is.null(x)) NULL else .cmc_drop_nulls_deep(x[setdiff(names(x), "correos")])

#' `POST /api/recopiladores/mail-sync/ingresos`: crea el borrador de la invitación para quienes entraron después, o
#' suma a quienes falten al que todavía no sale.
#' @return list(ok, personas, mailchimp_campaign_id, edit_url, creado).
#' @keywords internal
collection_mail_ingresos_invitar <- function(sid, campaign_id = NULL, list_id = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, campaign_id)
  cid <- campaign$campaign_id
  cfg <- .mseg_get(sid)
  list_id <- .mc_text_arg(list_id %||% cfg$list_id)
  remitente <- .mruta_remitente(cfg)
  ruta <- collection_mail_ruta_estado(sid, cid)
  store <- .cmail_recipients_load(session, cid)
  key <- .connections_token_require("mailchimp", sid)
  invitacion <- ruta$envios[[1L]]
  salio <- .ming_salio_en(invitacion)
  fuera <- .cmail_fuera(session, campaign, store)
  previas <- as.character(.cmail_respondieron_en_otras_rondas(session, cid, store))
  x <- .ming_estado(session, campaign, store, .mreg_cfg(cfg, cid), fuera, previas, salio, key)
  if (is.null(x)) stop_api(409, "E_COLLECTION_MAIL_INGRESOS", "Nadie entró a la lista después de la invitación.")
  if (x$por_cargar > 0L) {
    stop_api(409, "E_COLLECTION_MAIL_INGRESOS", "Carga primero la lista en Mailchimp: hay personas nuevas que todavía no están.")
  }
  b <- x$borrador
  if (!is.null(b) && identical(b$estado, "desconocido")) {
    stop_api(409, "E_COLLECTION_MAIL_INGRESOS", "No se pudo leer en Mailchimp el borrador anterior de esta invitación. Vuelve a intentarlo.")
  }
  id <- .mruta_txt(b$mailchimp_campaign_id)
  creado <- !nzchar(id)
  tanda <- if (creado) list(etiqueta = .metq_recortar(paste(.metq_publico(session, campaign), sprintf("ingreso %d", length(store$ingresos) + 1L), sep = .METQ_SEPARADOR)))
           else store$ingresos[[id]]
  .metq_igualar(key, list_id, .mc_tag_id(key, list_id, tanda$etiqueta), x$correos)
  if (creado) {
    d <- collection_mail_mailchimp_campaign_draft(sid, cid, invitacion$send_id, list_id, remitente$from_name, remitente$reply_to,
                                                  group_tag = tanda$etiqueta, title_suffix = ", personas nuevas", ingresos = TRUE)
    id <- d$mailchimp_campaign_id
    tanda$edit_url <- d$edit_url
    tanda$at <- .mruta_ahora()
  }
  tanda$correos <- x$correos
  session <- session_get(sid)
  store <- .cmail_recipients_load(session, cid)
  if (!is.list(store$ingresos)) store$ingresos <- list()
  store$ingresos[[id]] <- tanda
  .cmail_recipients_save(session, cid, store)
  .cmail_contactos_touch(sid)
  list(ok = TRUE, personas = length(x$correos), mailchimp_campaign_id = id, edit_url = .mruta_txt(tanda$edit_url), creado = creado)
}

# Cuándo salió la invitación: la hora de Mailchimp o la de la última lectura de Monitoreo.
.ming_salio_en <- function(envio) {
  mc <- (envio$borrador %||% list())[["mailchimp"]]
  if (.mruta_txt(mc$estado) %in% c("sent", "sending") && nzchar(.mruta_txt(mc$send_time))) return(.mruta_txt(mc$send_time))
  .mruta_txt(envio$enviado_at)
}
