# =============================================================================
# Material de campo › Correo: quién rechazó participar por otro canal.
#
# Una persona que rechaza la encuesta en la llamada no debe recibir otra invitación por correo. Dos fuentes, las dos
# de Monitoreo y cruzadas por las llaves del universo, como en collection_mail_otras_rondas.R:
#   - el libro de llamadas: filas del público con el estado "Rechazo";
#   - la encuesta: casos que quedaron como rechazo o sin consentimiento.
# Quien después respondió no cuenta como rechazo. Quedan fuera de la carga por defecto y la persona puede incluirlos:
# el libro tiene un solo estado de rechazo y no distingue el definitivo del temporal.
# =============================================================================

.metq_incluye_rechazos <- function(sid, campaign_id) isTRUE(.mruta_de(.mseg_get(sid), campaign_id)$incluir_rechazos)

#' Correos de la campaña con rechazo registrado, o ninguno si la persona decidió incluirlos.
#' @keywords internal
.metq_rechazos <- function(session, campaign) {
  if (.metq_incluye_rechazos(session$id, campaign$campaign_id)) return(character(0))
  .cmail_rechazaron_segun_monitoreo(session, campaign)
}

# Cruce ya hecho por campaña: se repite solo si cambian los datos de Monitoreo o la lista.
.cmail_rechazos_cache <- new.env(parent = emptyenv())

.cmail_rechazaron_segun_monitoreo <- function(session, campaign, store = NULL) {
  publico <- .mseg_chr(campaign$actor)
  data <- if (is.null(session$monitoreo_snapshot)) NULL else session$monitoreo_snapshot$data
  if (!nzchar(publico) || !is.data.frame(data) || !nrow(data)) return(character(0))
  store <- store %||% .cmail_recipients_load(session, campaign$campaign_id)
  if (is.null(store)) return(character(0))
  fr <- .cmail_contact_frame(store)
  if (!any(fr$efectivo)) return(character(0))
  profile <- (session$monitoreo_config %||% list())$monitoreo_profile %||% list()
  sello <- digest::digest(list(data, profile, publico, store$rows, store$mapping), algo = "xxhash64")
  clave <- paste(session$id, campaign$campaign_id)
  previo <- .cmail_rechazos_cache[[clave]]
  if (is.list(previo) && identical(previo$sello, sello)) return(previo$correos)
  # Sin poder leer Monitoreo no se afirma ningún rechazo; la carga sigue con la lista entera y queda en el registro.
  out <- tryCatch({
    data <- .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(session$monitoreo_sources %||% list()))
    clave_publico <- .monitoreo_actor_key(publico)
    rollup <- .monitoreo_acreditacion_case_rollup_df(data, profile)
    llaves <- character(0); cuentan <- character(0)
    if (is.data.frame(rollup) && nrow(rollup)) {
      propio <- vapply(as.character(rollup$actor), .monitoreo_actor_key, "") == clave_publico
      llaves <- as.character(rollup$case_key[propio & as.character(rollup$advancement) == "refusal"])
      cuentan <- as.character(rollup$case_key[propio & vapply(rollup$counts_in_advance, .monitoreo_bool, NA, default = FALSE)])
    }
    llamadas <- data[.monitoreo_report_role_mask(data, "barrido"), , drop = FALSE]
    if (nrow(llamadas)) {
      estados <- .monitoreo_report_states(llamadas, profile)
      actores <- vapply(as.character(.monitoreo_report_trace_actor_values(llamadas, profile)), .monitoreo_actor_key, "")
      de_llamadas <- .cmail_llaves_de_filas(llamadas[estados == "Rechazo" & actores == clave_publico, , drop = FALSE], profile)
      # El código antes que el teléfono, que dos personas pueden compartir.
      llaves <- c(llaves, unlist(lapply(de_llamadas, function(k) {
        sin_fono <- k[!startsWith(k, "telefono:")]
        if (length(sin_fono)) sin_fono else k
      })))
    }
    llaves <- unique(llaves[nzchar(llaves)])
    if (length(llaves)) {
      universo <- .cmail_universo_del_publico(data, publico, profile)
      filas <- store$rows[fr$efectivo, , drop = FALSE]; correos <- fr$key[fr$efectivo]
      rechazan <- .cmail_correos_por_llave(filas, correos, llaves, profile, universo)
      if (length(rechazan) && length(cuentan)) {
        rechazan <- setdiff(rechazan, .cmail_correos_por_llave(filas[correos %in% rechazan, , drop = FALSE],
                                                               correos[correos %in% rechazan], cuentan, profile, universo))
      }
      rechazan
    } else character(0)
  }, error = function(e) {
    message(sprintf("[correo] rechazos: no se leyó Monitoreo (%s)", conditionMessage(e)))
    character(0)
  })
  assign(clave, list(sello = sello, correos = out), envir = .cmail_rechazos_cache)
  out
}

#' `PUT /api/recopiladores/mail-sync/audience/rechazos`: incluir o dejar fuera a quienes rechazaron.
#' @keywords internal
collection_mail_rechazos_put <- function(sid, campaign_id, incluir) {
  .cmail_contactos_assert_local()
  campaign <- .mc_mailchimp_campaign(session_get(sid), campaign_id)
  .mruta_guardar(sid, campaign$campaign_id, list(incluir_rechazos = isTRUE(incluir)))
  collection_mail_audiencia_cambios(sid, campaign$campaign_id, red = FALSE)
}
