# collection_mail_llega_a.R: a cuántas personas llega hoy cada envío de una campaña de correo (propuesta R4 del
# diagnóstico del correo, 2026-12-10). Lo lee Envío por Mailchimp (`collection_mail_ruta_estado`) y la tabla de
# envíos de Preparación. Solo conteos, sin correos.
#
# Con la lista de la campaña y lo último que se leyó de quién respondió:
#   - la invitación llega a los contactos efectivos menos el grupo de control y, en Mailchimp, menos quienes no se
#     cargan (collection_mail_etiquetas.R) y quienes ya respondieron en una ronda anterior;
#   - un recordatorio de Mailchimp llega, además, sin quien ya completó la encuesta (la etiqueta "Respondió"), salvo
#     quien está en "Siempre reciben", que nunca la lleva. Mailchimp no sabe quién la dejó a medias: le llega igual
#     (decisión de Gonzalo del 2026-12-10, un solo grupo);
#   - un recordatorio de SurveyMonkey sigue su opción: sin respuesta, a medias o ambos.
# Sin una lectura de quién respondió, un recordatorio no tiene cifra: se dice que falta leer.

#' @param fuera correos de la lista que no se cargan en la audiencia.
#' @param previas correos que ya respondieron en una ronda anterior del público.
#' @keywords internal
.cmail_llega_a <- function(store, reglas_cfg, send, plataforma, fuera = character(0), previas = character(0)) {
  if (is.null(store)) return(list(personas = NULL, segun = "sin_lista"))
  fr <- .cmail_contact_frame(store)
  control <- if (isTRUE(reglas_cfg$control_activo)) .mreg_control_claves(store) else character(0)
  siempre <- if (isTRUE(reglas_cfg$siempre_activo)) .mreg_siempre_claves(store) else character(0)
  base <- fr$efectivo & !(fr$key %in% c(control, fuera, setdiff(previas, siempre)))
  if (!identical(.cmail_one(send$kind), "recordatorio")) {
    return(list(personas = as.integer(sum(base)), segun = "lista"))
  }
  if (!isTRUE(fr$leidas)) return(list(personas = NULL, segun = "sin_lectura"))
  completo <- fr$respondio %in% TRUE & !(fr$key %in% siempre)
  audiencia <- if (identical(plataforma, "mailchimp")) "ambos" else (.cmail_one(send$audience) %||% "sin_respuesta")
  va <- switch(audiencia,
    parcial = base & fr$parcial,
    ambos = base & !completo,
    base & !completo & !fr$parcial)
  list(personas = as.integer(sum(va)), segun = "lectura")
}

# ---- lo que Mailchimp revisa antes de enviar (M1) -----------------------------------------------------------------

#' La revisión que Mailchimp hace de un borrador antes de enviarlo (`GET /campaigns/{id}/send-checklist`): si está
#' listo y lo que observa (avisos y errores; lo que pasa no se repite). Los textos vienen de Mailchimp, en su idioma.
#' `NULL` si no se pudo leer: no se afirma nada.
#' @keywords internal
.mc_send_checklist <- function(key, id) {
  tryCatch({
    x <- .mc_call("GET", sprintf("/campaigns/%s/send-checklist", id), key)
    items <- Filter(function(i) .cmail_one(i$type) %in% c("warning", "error"), x$items %||% list())
    list(
      listo = isTRUE(x$is_ready),
      observaciones = lapply(items, function(i) list(
        tipo = .cmail_one(i$type) %||% "warning",
        titulo = as.character(.cmail_one(i$heading) %||% ""),
        detalle = as.character(.cmail_one(i$details) %||% "")
      ))
    )
  }, error = function(e) NULL)
}
