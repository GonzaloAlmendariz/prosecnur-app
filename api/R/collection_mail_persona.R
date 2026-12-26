# collection_mail_persona.R: la ficha de una persona de la lista. Responde a quien escribe "no me llegó el correo":
# si recibe y por qué no, su enlace personal para reenviarlo, si ya respondió y qué pasó con cada envío.
#
#   GET /api/recopiladores/mail-contacts/persona?campaign_id=&fila=
#
# `fila` es la de la lista (la misma que trae cada renglón de Contactos): la dirección de la vista no lleva el correo.
#
# Los envíos salen de la última lectura de Mailchimp que hizo Monitoreo (`session$monitoreo_mailchimp`), por el código
# personal; sin esa lectura la ficha lo dice (`envios_leidos_en` vacío) y no afirma que no se le envió nada. Trae el correo y
# el enlace de la persona: solo en la app local.

# Entrega de un envío a una persona, de lo leído en Mailchimp.
.CPER_ENTREGA <- c(hard = "rebote", soft = "rebote_temporal")

# Envíos del estudio a un código personal, del primero al último.
.cper_envios <- function(session, codigo) {
  mc <- session$monitoreo_mailchimp
  personas <- if (is.list(mc)) mc$personas else NULL
  if (!nzchar(codigo) || !is.data.frame(personas) || !nrow(personas)) return(list())
  suyas <- personas[.mcm_llave(personas$token) == .mcm_llave(codigo), , drop = FALSE]
  registro <- .mc_envios_registro(session)
  bajas <- if (is.data.frame(mc$bajas)) mc$bajas$campaign_id[.mcm_llave(mc$bajas$token) == .mcm_llave(codigo)] else character(0)
  filas <- lapply(seq_len(nrow(suyas)), function(i) {
    id <- suyas$campaign_id[[i]]
    plan <- registro[[id]]
    if (identical(plan$uso, "prueba")) return(NULL)
    e <- mc$envios[[id]]
    entrega <- unname(.CPER_ENTREGA[.mcm_chr(suyas$entrega[[i]])])
    list(envio = .mcm_chr(plan$label, .mcm_chr(e$titulo)), campana = .mcm_chr(plan$campana), enviado_at = .mcm_chr(e$enviado_at),
         entrega = if (is.na(entrega)) "entregado" else entrega, abrio = isTRUE(suyas$abrio[[i]]), clic = isTRUE(suyas$clic[[i]]),
         baja = id %in% bajas)
  })
  filas <- Filter(Negate(is.null), filas)
  filas[order(vapply(filas, `[[`, "", "enviado_at"))]
}

#' `GET /api/recopiladores/mail-contacts/persona`.
#' @keywords internal
collection_mail_persona <- function(sid, campaign_id = NULL, fila = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .cmail_campaign_for(session, .collection_current(session), campaign_id)$campaign
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  fila <- suppressWarnings(as.integer(.mseg_chr(fila)))
  fr <- if (is.null(store)) NULL else .cmail_contact_frame(store)
  i <- if (is.null(fr)) integer(0) else which(fr$efectivo & fr$fila == fila)
  if (!length(i)) stop_api(404, "E_COLLECTION_MAIL_PERSONA", "Esa persona ya no está en la lista de la campaña.")
  i <- i[[1L]]
  correo <- fr$key[[i]]
  renglon <- .cmail_renglones_de(session, campaign, store)[[i]]
  marca <- .mnoc_de(store)
  marca <- marca[marca$correo == correo, , drop = FALSE]
  enlace <- if (.CMAIL_ENLACE_COLUMN %in% names(store$rows)) .cmail_value(store$rows[[.CMAIL_ENLACE_COLUMN]])[[i]] else ""
  mc <- session$monitoreo_mailchimp
  leido <- if (is.list(mc)) .mcm_chr(mc$leido_at) else ""
  list(
    ok = TRUE, campaign_id = campaign$campaign_id, fila = fr$fila[[i]], correo = fr$email[[i]], nombre = fr$nombre[[i]],
    renglon = renglon,
    no_contactar = if (nrow(marca)) list(motivo = marca$motivo[[1L]], en = marca$en[[1L]]) else NULL,
    codigo = fr$codigo[[i]], enlace = if (isTRUE(fr$tiene_enlace[[i]])) enlace else "",
    respondio = if (fr$leidas) fr$respondio[[i]] else NA, a_medias = isTRUE(fr$parcial[[i]]),
    respondio_en = .mseg_chr(unname((store$completo_en %||% store$respondio_en %||% character(0))[correo])),
    envios = .cper_envios(session, fr$codigo[[i]]), envios_leidos_en = leido
  )
}
