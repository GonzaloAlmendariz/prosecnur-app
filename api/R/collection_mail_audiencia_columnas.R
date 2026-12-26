# =============================================================================
# Material de campo › Correo › Entrega › Audiencia: qué se sube a Mailchimp.
#
# Vista previa de la carga de la audiencia (collection_mail_mailchimp_audiencia.R) sin red ni clave: los
# campos de combinación que se crean o llenan, con su nombre visible y el valor de la primera persona, y las
# etiquetas que se ponen (público, grupo de control). Sale de la misma `.mc_audience_build` que la carga, así
# que lo que se ve es lo que se sube. Si la revisión frena la carga, se devuelve el motivo en `bloqueo` en vez
# de un error: la pestaña lo muestra en su sitio.
# =============================================================================

#' Campos y etiquetas que la carga de la audiencia llevaría a Mailchimp.
#' @keywords internal
collection_mail_audiencia_columnas <- function(sid, campaign_id = NULL) {
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, campaign_id)
  base <- list(campaign_id = campaign$campaign_id, personas = 0L, campos = list(), etiquetas = list(), bloqueo = NULL)
  if (is.null(.cmail_recipients_load(session, campaign$campaign_id))) {
    base$bloqueo <- "Importa primero los destinatarios de la campaña."
    return(base)
  }
  aud <- tryCatch(.metq_filtrar(session, campaign, .mc_audience_build(session, campaign)), api_error = function(e) e)
  if (inherits(aud, "api_error")) {
    base$bloqueo <- aud$message
    return(base)
  }
  ejemplo <- function(v) { x <- as.character(v[1] %||% ""); if (is.na(x)) "" else substr(x, 1L, 120L) }
  campos <- c(
    list(list(tag = "EMAIL", nombre = "Email Address", ejemplo = ejemplo(aud$emails))),
    lapply(seq_along(aud$merge), function(i) {
      list(tag = names(aud$merge)[i], nombre = aud$merge_names[i], ejemplo = ejemplo(aud$merge[[i]]))
    })
  )
  etiquetas <- list(list(nombre = .mc_audience_tag(session, campaign), personas = as.integer(aud$n), que = "publico"))
  control <- .mreg_insumo_audiencia(sid, session, campaign)
  if (!is.null(control) && length(control$poner)) {
    etiquetas[[2]] <- list(nombre = control$etiqueta, personas = length(control$poner), que = "control")
  }
  base$personas <- as.integer(aud$n)
  base$campos <- campos
  base$etiquetas <- etiquetas
  base
}
