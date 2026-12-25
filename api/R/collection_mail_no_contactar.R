# =============================================================================
# Material de campo › Correo: personas a las que no se escribe más.
#
# La decisión la toma una persona del equipo (alguien pidió no recibir correos, la dirección es de otro), con un
# motivo de lista cerrada y su fecha. Vale para todo el estudio: se guarda en la lista de cada campaña donde está el
# correo, y una lista que se importa después la toma de las demás (`.mnoc_heredar`).
#
# Quien está marcado sigue en la lista y en sus conteos de correos válidos, pero no recibe: queda fuera de la carga a
# Mailchimp (`.metq_fuera`), de los archivos que se exportan (`.cmail_resolved_reciben`) y de la cuenta de
# destinatarios (collection_mail_cuenta.R). Un borrador ya creado lo deja fuera al volver a cargar la audiencia,
# porque la carga retira la etiqueta de quien ya no va.
#
# Son datos de la persona: viven en el almacén de contactos (`store$no_contactar`), nunca en state.rds.
# =============================================================================

.MNOC_MOTIVOS <- c(pidio_no_recibir = "Pidió no recibir correos", no_participa = "No quiere participar",
                   correo_ajeno = "El correo es de otra persona", fuera_de_poblacion = "No pertenece a la población")
.MNOC_MAX <- 5000L

.mnoc_de <- function(store) {
  x <- store$no_contactar
  if (is.data.frame(x) && nrow(x)) x else data.frame(correo = character(0), motivo = character(0), en = character(0), stringsAsFactors = FALSE)
}

.mnoc_claves <- function(store) .mnoc_de(store)$correo

.mnoc_poner <- function(store, marcas) {
  previas <- .mnoc_de(store)
  store$no_contactar <- rbind(previas[!previas$correo %in% marcas$correo, , drop = FALSE], marcas)
  rownames(store$no_contactar) <- NULL
  store
}

.mnoc_quitar <- function(store, correos) {
  x <- .mnoc_de(store)
  x <- x[!x$correo %in% correos, , drop = FALSE]
  store$no_contactar <- if (nrow(x)) x else NULL
  store
}

.mnoc_campanas <- function(session) .cmail_campaigns_of(.collection_current(session))$campaigns

#' Una lista recién importada toma las marcas de su versión anterior y las de las demás campañas del estudio, solo de
#' los correos que trae.
#' @keywords internal
.mnoc_heredar <- function(session, campaign_id, store, previous = NULL) {
  store$no_contactar <- NULL
  claves <- unique(.cmail_contact_frame(store)$key)
  otras <- Filter(function(c) !identical(c$campaign_id, campaign_id), .mnoc_campanas(session))
  fuentes <- c(lapply(otras, function(c) .mnoc_de(.cmail_recipients_load(session, c$campaign_id))), list(.mnoc_de(previous)))
  for (marcas in fuentes) {
    marcas <- marcas[marcas$correo %in% claves, , drop = FALSE]
    if (nrow(marcas)) store <- .mnoc_poner(store, marcas)
  }
  store
}

#' `PUT /api/recopiladores/mail-contacts/no-contactar`: marca o desmarca personas en todas las listas del estudio.
#' @param motivo uno de `.MNOC_MOTIVOS`; vacío vuelve a permitir el correo.
#' @return list(ok, personas, campanas, previas): `previas` es lo que había, para deshacer.
#' @keywords internal
collection_mail_no_contactar_put <- function(sid, campaign_id, correos, motivo = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  correos <- unique(tolower(trimws(as.character(unlist(correos %||% list())))))
  correos <- correos[!is.na(correos) & nzchar(correos)]
  if (!length(correos) || length(correos) > .MNOC_MAX) {
    stop_api(422, "E_COLLECTION_MAIL_NO_CONTACTAR", sprintf("Elige entre 1 y %d personas.", .MNOC_MAX))
  }
  motivo <- .mseg_chr(motivo)
  if (nzchar(motivo) && !motivo %in% names(.MNOC_MOTIVOS)) {
    stop_api(422, "E_COLLECTION_MAIL_NO_CONTACTAR", "Ese motivo no existe.")
  }
  pick <- .cmail_campaign_for(session, .collection_current(session), campaign_id)
  propia <- .cmail_recipients_load(session, pick$campaign$campaign_id)
  if (is.null(propia)) stop_api(409, "E_COLLECTION_MAIL_NO_RECIPIENTS", "Primero importa los contactos.")
  fr <- .cmail_contact_frame(propia)
  ajenos <- setdiff(correos, fr$key[fr$efectivo])
  if (length(ajenos)) {
    stop_api(422, "E_COLLECTION_MAIL_NO_CONTACTAR", "Una de las personas no está en la lista o su correo no es válido.")
  }
  previas <- .mnoc_de(propia)
  previas <- previas[previas$correo %in% correos, , drop = FALSE]
  marcas <- data.frame(correo = correos, motivo = motivo, en = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
                       stringsAsFactors = FALSE)
  tocadas <- character(0)
  cargados <- character(0)
  ids <- unique(c(pick$campaign$campaign_id, vapply(.mnoc_campanas(session), function(c) as.character(c$campaign_id), "")))
  for (id in ids) {
    store <- .cmail_recipients_load(session, id)
    if (is.null(store)) next
    suyos <- if (nzchar(motivo)) unique(.cmail_contact_frame(store)$key) else .mnoc_claves(store)
    suyos <- intersect(correos, suyos)
    if (!length(suyos)) next
    store <- if (nzchar(motivo)) .mnoc_poner(store, marcas[marcas$correo %in% suyos, , drop = FALSE]) else .mnoc_quitar(store, suyos)
    .cmail_recipients_save(session, id, store)
    tocadas <- c(tocadas, id)
    cargados <- union(cargados, intersect(suyos, tolower(unlist((store$cargado %||% list())$emails))))
  }
  if (length(tocadas)) .cmail_contactos_touch(sid)
  list(ok = TRUE, personas = length(correos), campanas = length(tocadas),
       # Siguen con la etiqueta del público en Mailchimp hasta la carga siguiente.
       en_mailchimp = length(cargados),
       previas = lapply(seq_len(nrow(previas)), function(i) list(correo = previas$correo[[i]], motivo = previas$motivo[[i]])))
}

#' Destinatarios de un archivo de exportación: sin quienes quedan fuera del envío y sin el grupo de control. En un
#' archivo no hay etiqueta que excluir, así que nadie de ellos entra.
#' @return `resolved` con `rows` y `counts$valid` ajustados, `counts$control` y `counts$fuera`.
#' @keywords internal
.cmail_resolved_reciben <- function(sid, campaign, store, resolved) {
  session <- session_get(sid)
  fuera <- unlist(.cmail_fuera(session, campaign, store), use.names = FALSE)
  if (length(fuera)) {
    van <- !tolower(resolved$email[resolved$rows]) %in% fuera
    resolved$rows <- resolved$rows[van]
    resolved$counts$fuera <- sum(!van)
    resolved$counts$valid <- length(resolved$rows)
  }
  if (identical(.cmail_platform_of(campaign), "mailchimp")) .mreg_resolved_sin_control(sid, campaign, store, resolved) else resolved
}
