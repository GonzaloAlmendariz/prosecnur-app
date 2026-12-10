# collection_campaigns_conciliar.R — Plan del estudio: decir a qué envío del plan corresponde cada envío de Mailchimp.
#
# Para estudios cuyos envíos se armaron directamente en Mailchimp, fuera de la app (lo normal es que la app cree los
# borradores y los registre sola). Por cada campaña de Mailchimp que la lectura de Monitoreo trae, la persona dice si
# es un envío del plan (entero o un grupo de él, A o B) o un envío fuera del plan, o devuelve la decisión al
# emparejamiento automático. Se guarda en el mismo registro que llenan los borradores de la app
# (`s$mail_seguimiento$envios_mc`, collection_mail_mailchimp_envios.R), por id de campaña de Mailchimp: desde ahí
# el envío cuenta como conciliado por registro y el emparejamiento por orden ya no toca ese público.

.MCAMP_CONC_USOS <- c("envio", "grupo", "fuera", "automatico")

#' Guarda la conciliación de varias campañas de Mailchimp con el plan.
#' @param asignaciones lista de {mc_id, campaign_id, send_id, uso, grupo}. `uso`: "envio", "grupo" (con `grupo`,
#'   una letra), "fuera" (envío fuera del plan de la campaña `campaign_id`) o "automatico" (borra la decisión).
#' @return el plan del estudio recalculado.
#' @keywords internal
collection_campaigns_conciliar <- function(sid, asignaciones) {
  s <- session_get(sid)
  if (!is.list(asignaciones) || !length(asignaciones)) {
    stop_api(422, "E_CAMPAIGNS_CONCILIAR_INPUT", "No llegó ninguna conciliación para guardar.")
  }
  leidos <- names((s$monitoreo_mailchimp %||% list())$envios %||% list())
  state <- tryCatch(.collection_current(s), error = function(e) NULL)
  correos <- if (is.null(state)) list() else .cmail_campaigns_of(state)$campaigns
  correos <- stats::setNames(correos, vapply(correos, function(c) .mcamp_conj_txt(c$campaign_id), ""))
  cfg <- .mseg_get(sid)
  reg <- if (is.list(cfg$envios_mc)) cfg$envios_mc else list()
  ahora <- format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z")
  for (a in asignaciones) {
    mc_id <- .mcamp_conj_txt(a$mc_id)
    uso <- .mcamp_conj_txt(a$uso)
    if (!nzchar(mc_id) || !(mc_id %in% leidos)) {
      stop_api(422, "E_CAMPAIGNS_CONCILIAR_INPUT", "Un envío no está en la última lectura de Mailchimp: vuelve a leer en Monitoreo.")
    }
    if (!(uso %in% .MCAMP_CONC_USOS)) {
      stop_api(422, "E_CAMPAIGNS_CONCILIAR_INPUT", sprintf("No se reconoce la asignación \"%s\".", uso))
    }
    if (identical(.mcamp_conj_txt(reg[[mc_id]]$uso), "prueba")) next
    if (identical(uso, "automatico")) {
      reg[[mc_id]] <- NULL
      next
    }
    cid <- .mcamp_conj_txt(a$campaign_id)
    camp <- correos[[cid]]
    if (is.null(camp)) stop_api(422, "E_CAMPAIGNS_CONCILIAR_INPUT", "La campaña de correo elegida ya no existe.")
    if (identical(uso, "fuera")) {
      reg[[mc_id]] <- list(campaign_id = cid, send_id = "", kind = "recordatorio", label = "Fuera del plan",
                           uso = "fuera", at = ahora)
      next
    }
    sends <- .cmail_sends_of(camp)
    send <- Filter(function(x) identical(.mcamp_conj_txt(x$send_id), .mcamp_conj_txt(a$send_id)), sends)
    if (!length(send)) stop_api(422, "E_CAMPAIGNS_CONCILIAR_INPUT", "El envío elegido ya no está en el plan de la campaña.")
    send <- send[[1]]
    grupo <- toupper(.mcamp_conj_txt(a$grupo))
    if (identical(uso, "grupo") && !grepl("^[A-Z]$", grupo)) {
      stop_api(422, "E_CAMPAIGNS_CONCILIAR_INPUT", "El grupo de un envío es una letra (A, B, ...).")
    }
    reg[[mc_id]] <- .cmc_drop_nulls_deep(list(
      campaign_id = cid, send_id = .mcamp_conj_txt(send$send_id), kind = .mcamp_conj_txt(send$kind) %||% "invitacion",
      label = .mcamp_conj_txt(send$label), uso = uso, grupo = if (identical(uso, "grupo")) grupo else NULL, at = ahora
    ))
  }
  cfg$envios_mc <- reg
  .mseg_put(sid, cfg)
  collection_campaigns_conjunto(sid)
}

#' Las campañas de Mailchimp de un público, con lo que hoy dice el plan de cada una: para el diálogo de conciliación.
#' `por`: "registro" (lo dice el registro, sea un borrador de la app o una conciliación), "orden" (emparejada por
#' fecha) o "sin_asignar" (ronda fuera del plan sin decisión).
#' @keywords internal
.mcamp_conj_de_mailchimp <- function(p, leidos, registro) {
  fila <- function(id, campana_id, send_id, uso, grupo, por) {
    e <- leidos$envios[[id]] %||% list()
    list(mc_id = id, titulo = .mcamp_conj_txt(e$titulo), enviado_at = .mcamp_conj_txt(e$enviado_at),
         enviados = .mcamp_conj_int(e$enviados), campana_id = campana_id, send_id = send_id, uso = uso,
         grupo = grupo, por = por)
  }
  out <- list()
  for (e in p$envios %||% list()) {
    for (id in as.character(unlist(e$mc_ids))) {
      r <- registro[[id]]
      por <- if (identical(e$conciliado_por, "orden")) "orden" else "registro"
      uso <- .mcamp_conj_txt(r$uso)
      out[[length(out) + 1L]] <- fila(id, e$campana_id, e$send_id, if (nzchar(uso)) uso else "envio",
                                       .mcamp_conj_txt(r$grupo), por)
    }
  }
  for (r in p$fuera_del_plan %||% list()) {
    for (id in as.character(unlist(r$mc_ids))) {
      reg <- registro[[id]]
      decidido <- identical(.mcamp_conj_txt(reg$uso), "fuera")
      out[[length(out) + 1L]] <- fila(id, if (decidido) paste0("correo.", .mcamp_conj_txt(reg$campaign_id)) else r$campana_id,
                                       "", "fuera", "", if (decidido) "registro" else "sin_asignar")
    }
  }
  if (length(out)) out <- out[order(vapply(out, `[[`, "", "enviado_at"))]
  out
}
