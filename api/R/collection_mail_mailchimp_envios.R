# =============================================================================
# Material de campo › Correo: qué envío del plan es cada campaña de Mailchimp
#
# Una campaña de correo agrupa la invitación y sus recordatorios
# (`campaign.sends`, collection_mail_sends.R). En Mailchimp cada uno de esos
# envíos es una campaña aparte, y puede haber más de una por envío:
#
#   - "Crear otro borrador" en Envío por Mailchimp deja dos para el mismo envío;
#   - la prueba de horarios parte un recordatorio en dos (grupo A y grupo B);
#   - la lista de prueba crea una más, sólo para el equipo.
#
# Monitoreo › Control › Correo y Avance leían el orden por fecha dentro de cada
# público, así que el grupo B de un recordatorio salía como el recordatorio
# siguiente y una prueba como un envío más. Este registro guarda, por id de
# campaña de Mailchimp, a qué campaña y a qué envío del plan pertenece, y
# Monitoreo lo usa para nombrar cada envío como en Material de campo.
#
# Vive en `s$mail_seguimiento$envios_mc` (viaja en el .pulso; sin correos):
#   envios_mc[[mc_id]] = {campaign_id, send_id, kind, label, uso, grupo?, etiqueta?, excluye?, at}
#   uso: "envio" (borrador del envío), "grupo" (prueba de horarios), "prueba"
#   (lista de prueba, no cuenta en Monitoreo) o "fuera" (envío armado en
#   Mailchimp que la persona declaró fuera del plan, collection_campaigns_conciliar.R).
# Un proyecto anterior a este registro se lee igual: los borradores de Envío
# por Mailchimp y el plan de la prueba de horarios ya guardaban sus ids.
# =============================================================================

.MC_ENVIOS_USOS <- c("envio", "grupo", "prueba")
.MC_ENVIOS_MAX <- 500L

#' Anota la campaña de Mailchimp recién creada para un envío del plan.
#' @keywords internal
.mc_envios_registrar <- function(sid, mc_id, campaign, send, uso = "envio", grupo = NULL,
                                 etiqueta = NULL, excluye = NULL, ingresos = FALSE) {
  mc_id <- .mseg_chr(mc_id)
  if (!nzchar(mc_id) || !(uso %in% .MC_ENVIOS_USOS)) return(invisible(NULL))
  cfg <- .mseg_get(sid)
  reg <- if (is.list(cfg$envios_mc)) cfg$envios_mc else list()
  reg[[mc_id]] <- .cmc_drop_nulls_deep(list(
    campaign_id = .mseg_chr(campaign$campaign_id), send_id = .mseg_chr(send$send_id),
    kind = .mseg_chr(send$kind, "invitacion"), label = .mseg_chr(send$label), uso = uso,
    grupo = if (nzchar(.mseg_chr(grupo))) .mseg_chr(grupo) else NULL,
    # A quién se dirige y a quién deja fuera (collection_mail_etiquetas.R).
    etiqueta = if (nzchar(.mseg_chr(etiqueta))) .mseg_chr(etiqueta) else NULL,
    excluye = if (nzchar(.mseg_chr(excluye))) .mseg_chr(excluye) else NULL,
    # La misma invitación para quienes entraron después: no es otro borrador que sobre.
    ingresos = if (isTRUE(ingresos)) TRUE else NULL,
    at = format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z")
  ))
  # Tope: se quedan los más recientes (cada borrador suma uno).
  if (length(reg) > .MC_ENVIOS_MAX) reg <- utils::tail(reg, .MC_ENVIOS_MAX)
  cfg$envios_mc <- reg
  .mseg_put(sid, cfg)
  invisible(reg[[mc_id]])
}

# Entradas guardadas antes del registro: borradores de Envío por Mailchimp
# (`ruta[[cid]]$borradores`) y plan de la prueba de horarios (`horario$plan`).
.mc_envios_heredados <- function(cfg, campanas) {
  out <- list()
  for (cid in names(cfg$ruta %||% list())) {
    borr <- cfg$ruta[[cid]]$borradores %||% list()
    for (send_id in names(borr)) {
      id <- .mseg_chr(borr[[send_id]]$mailchimp_campaign_id)
      if (nzchar(id)) out[[id]] <- list(campaign_id = cid, send_id = send_id, uso = "envio")
    }
  }
  plan <- (cfg$horario %||% list())$plan %||% list()
  for (f in plan) {
    id <- .mseg_chr(f$mailchimp_id)
    cid <- .mseg_chr(f$campaign_id)
    ronda <- suppressWarnings(as.integer(unlist(f$ronda)[1]))
    camp <- campanas[[cid]]
    if (!nzchar(id) || is.null(camp) || is.na(ronda)) next
    recs <- Filter(function(s) identical(s$kind, "recordatorio"), .cmail_sends_of(camp))
    if (ronda < 1L || ronda > length(recs)) next
    out[[id]] <- list(campaign_id = cid, send_id = recs[[ronda]]$send_id, uso = "grupo", grupo = .mseg_chr(f$grupo))
  }
  out
}

#' Registro completo, con el rótulo y la posición ACTUALES de cada envío en su
#' campaña (1 = invitación). Un envío que ya no está en el plan conserva el
#' rótulo con que se creó y queda sin posición.
#' @return lista con nombre (id de Mailchimp) de {campaign_id, campana, send_id,
#'   kind, label, posicion, uso, grupo}.
#' @keywords internal
.mc_envios_registro <- function(session) {
  cfg <- session$mail_seguimiento
  if (!is.list(cfg)) return(list())
  state <- tryCatch(.collection_current(session), error = function(e) NULL)
  campanas <- if (is.null(state)) list() else .cmail_campaigns_of(state)$campaigns
  campanas <- stats::setNames(campanas, vapply(campanas, function(c) .mseg_chr(c$campaign_id), ""))
  reg <- .mc_envios_heredados(cfg, campanas)
  propios <- if (is.list(cfg$envios_mc)) cfg$envios_mc else list()
  for (id in names(propios)) reg[[id]] <- propios[[id]]
  out <- list()
  for (id in names(reg)) {
    r <- reg[[id]]
    cid <- .mseg_chr(r$campaign_id)
    camp <- campanas[[cid]]
    sends <- if (is.null(camp)) list() else .cmail_sends_of(camp)
    ids <- vapply(sends, function(s) .mseg_chr(s$send_id), "")
    pos <- match(.mseg_chr(r$send_id), ids)
    actual <- if (is.na(pos)) NULL else sends[[pos]]
    out[[id]] <- list(
      campaign_id = cid,
      campana = if (is.null(camp)) "" else .mseg_chr(camp$name, cid),
      send_id = .mseg_chr(r$send_id),
      kind = .mseg_chr(actual$kind %||% r$kind, "invitacion"),
      label = .mseg_chr(actual$label %||% r$label),
      posicion = if (is.na(pos)) NA_integer_ else as.integer(pos),
      uso = .mseg_chr(r$uso, "envio"),
      grupo = .mseg_chr(r$grupo)
    )
  }
  out
}
