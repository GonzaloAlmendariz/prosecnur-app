# collection_mail_momento.R: respuestas por día desde el último envío, junto al envío siguiente de la campaña.
#
#   GET /api/recopiladores/mail-campaign/momento?campaign_id=
#
# Cuenta las efectivas que Monitoreo atribuye a ese envío (`.mcm_atribuir`, la misma atribución de Control, Correo): una
# respuesta por teléfono o por QR no dice nada del correo. Los días son los de Lima, porque Mailchimp y la encuesta
# escriben la hora en UTC. Solo informa: ninguna fecha se mueve desde aquí.
#
# Con menos de `.CMOM_MINIMO` respuestas, o sin dos días completos entre el envío y el corte, no hay cifra: el reparto
# por día todavía depende de cuándo se leyó.

.CMOM_MINIMO <- 30L
.CMOM_DIAS <- 7L

.cmom_dia <- function(x) {
  x <- as.character(x)
  t <- as.POSIXct(substr(x, 1L, 19L), format = "%Y-%m-%dT%H:%M:%S", tz = "UTC")
  out <- as.Date(format(t, "%Y-%m-%d", tz = .MMED_TZ))
  # Una respuesta con solo la fecha ya viene en el día local.
  corta <- !is.na(x) & nchar(x) == 10L
  out[corta] <- as.Date(x[corta], optional = TRUE)
  out
}

# Primeros días en los que llegó al menos el 90 % de las respuestas.
.cmom_primeros <- function(n) which(cumsum(n) >= 0.9 * sum(n))[[1L]]

# Efectivas por correo de cada campaña de Mailchimp, con su día.
.cmom_respuestas <- function(session, rollup) {
  universo <- .mcm_universo(rollup)
  por_campana <- attr(monitoreo_mailchimp_modelo(session$monitoreo_mailchimp, rollup, registro = .mc_envios_registro(session)),
                      "atribucion")
  data.frame(mc_id = unname(por_campana), dia = .cmom_dia(universo$respuesta_at[match(names(por_campana), universo$llave)]))
}

#' Respuestas por día al último envío que salió, con el envío siguiente del plan.
#' @keywords internal
collection_mail_momento <- function(sid, campaign_id = NULL) {
  session <- session_get(sid)
  nada <- list(ok = TRUE, disponible = FALSE)
  campaign <- .cmail_campaign_pick(.collection_current(session), campaign_id)$campaign
  campaign_id <- campaign$campaign_id
  rollup <- .mcm_rollup_de_sesion(session)
  corte <- .cmom_dia(.monitoreo_scalar(session$monitoreo_snapshot$synced_at, ""))
  if (is.null(rollup) || !is.list(session$monitoreo_mailchimp) || is.na(corte)) return(nada)

  envios <- .cmail_crono_envios_de(campaign)
  ids <- vapply(envios, `[[`, "", "send_id")
  registro <- .mc_envios_registro(session)
  leidos <- session$monitoreo_mailchimp$envios %||% list()
  mios <- Filter(function(id) identical(registro[[id]]$campaign_id, campaign_id) && !identical(registro[[id]]$uso, "prueba"), names(leidos))
  if (!length(mios)) return(nada)
  pos <- match(vapply(mios, function(id) registro[[id]]$send_id, ""), ids)
  ultimo <- suppressWarnings(max(pos, na.rm = TRUE))
  if (!is.finite(ultimo) || ultimo >= length(envios)) return(nada)
  mc <- mios[!is.na(pos) & pos == ultimo]
  salida <- min(.cmom_dia(vapply(mc, function(id) .mcm_chr(leidos[[id]]$enviado_at), "")))
  if (is.na(salida) || as.integer(corte - salida) < 2L) return(nada)

  r <- .cmom_respuestas(session, rollup)
  d <- as.integer(r$dia[r$mc_id %in% mc] - salida) + 1L
  d <- d[!is.na(d) & d >= 1L]
  if (length(d) < .CMOM_MINIMO) return(nada)
  n <- tabulate(d, nbins = max(max(d), 2L))
  primeros <- .cmom_primeros(n)
  # Repartidas en más de una semana no señalan ningún momento.
  if (primeros > .CMOM_DIAS) return(nada)
  siguiente <- envios[[ultimo + 1L]]
  ver <- seq_len(min(max(primeros + 1L, 3L), as.integer(corte - salida) + 1L))
  list(ok = TRUE, disponible = TRUE, envio = envios[[ultimo]]$label, salida = format(salida),
       corte = .monitoreo_scalar(session$monitoreo_snapshot$synced_at, ""), total = sum(n),
       primeros = primeros, en_primeros = sum(n[seq_len(primeros)]),
       dias = lapply(ver, function(i) list(fecha = format(salida + i - 1L), n = if (i <= length(n)) n[[i]] else 0L)),
       siguiente = list(label = siguiente$label, fecha = if (is.na(siguiente$fecha)) NULL else format(siguiente$fecha)))
}
