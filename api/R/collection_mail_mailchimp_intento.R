# =============================================================================
# Material de campo › Correo: crear una campaña en Mailchimp una sola vez.
#
# Si la conexión se corta mientras se crea un borrador, Mailchimp puede haberlo creado sin que la app lo sepa. Repetir
# el pedido dejaba dos borradores y uno se podía enviar por error. Aquí el intento se anota antes de crear:
#
#   - con un intento anterior sin cerrar, o si se corta la respuesta, se busca en Mailchimp un borrador con el mismo
#     título, creado desde ese intento y que la app no tenga registrado, y se usa ese;
#   - si no se puede buscar, no se crea otro: se dice que hay que revisar los borradores en Mailchimp;
#   - si Mailchimp rechaza el contenido, el borrador vacío que se acaba de crear se borra.
#
# Vive en `s$mail_seguimiento$intentos_mc[[titulo]] = {campaign_id, list_id, at}`, sin correos, y se quita al
# registrar el borrador.
# =============================================================================

.MCINT_HOLGURA_S <- 900  # el reloj del equipo puede ir adelantado al de Mailchimp

.mcint_anotar <- function(sid, titulo, campaign_id, list_id) {
  cfg <- .mseg_get(sid)
  if (!is.list(cfg$intentos_mc)) cfg$intentos_mc <- list()
  previo <- cfg$intentos_mc[[titulo]]
  if (is.null(previo) || !identical(.mseg_chr(previo$list_id), list_id)) {
    cfg$intentos_mc[[titulo]] <- list(campaign_id = campaign_id, list_id = list_id,
                                      at = format(Sys.time(), "%Y-%m-%dT%H:%M:%S+0000", tz = "UTC"))
    .mseg_put(sid, cfg)
    return(NULL)
  }
  previo
}

.mcint_cerrar <- function(sid, titulo) {
  cfg <- .mseg_get(sid)
  if (is.null(cfg$intentos_mc[[titulo]])) return(invisible(NULL))
  cfg$intentos_mc[[titulo]] <- NULL
  .mseg_put(sid, cfg)
  invisible(TRUE)
}

# Borrador sin registrar con ese título, creado desde `desde`. NULL si no hay.
.mcint_buscar <- function(sid, key, list_id, titulo, desde) {
  body <- .mc_call("GET", "/campaigns", key, query = list(
    status = "save", list_id = list_id, count = 100, sort_field = "create_time", sort_dir = "DESC",
    fields = "campaigns.id,campaigns.web_id,campaigns.create_time,campaigns.settings.title"))
  conocidos <- names(.mc_envios_registro(session_get(sid)))
  minimo <- as.numeric(.mc_parse_time(desde)) - .MCINT_HOLGURA_S
  for (c in body$campaigns %||% list()) {
    id <- .mseg_chr(c$id)
    if (!nzchar(id) || id %in% conocidos || !identical(.mseg_chr(c$settings$title), titulo)) next
    creada <- as.numeric(.mc_parse_time(c$create_time))
    if (is.na(creada) || is.na(minimo) || creada >= minimo) return(list(id = id, web_id = .mseg_chr(c$web_id)))
  }
  NULL
}

.mcint_no_se_sabe <- function(key) {
  stop_api(502, "E_MAILCHIMP_SIN_RESPUESTA",
           paste("Se cortó la conexión con Mailchimp y no se sabe si el borrador se creó, así que no se creó otro.",
                 "Vuelve a pulsar cuando haya conexión: la app busca primero si ya existe."),
           details = list(borradores_url = sprintf("https://%s.admin.mailchimp.com/campaigns/", .mc_dc(key))))
}

#' Crea la campaña con su contenido, o recupera la que quedó de un intento cortado.
#' @return list(id, web_id, recuperado).
#' @keywords internal
.mcint_crear <- function(sid, key, campaign_id, list_id, titulo, body, html) {
  previo <- .mcint_anotar(sid, titulo, campaign_id, list_id)
  desde <- .mseg_chr(previo$at, format(Sys.time(), "%Y-%m-%dT%H:%M:%S+0000", tz = "UTC"))
  hallada <- NULL
  if (!is.null(previo)) hallada <- tryCatch(.mcint_buscar(sid, key, list_id, titulo, desde), api_error = function(e) .mcint_no_se_sabe(key))
  recuperado <- !is.null(hallada)
  if (is.null(hallada)) {
    creada <- tryCatch(.mc_call("POST", "/campaigns", key, body = body, crear = TRUE), api_error = function(e) e)
    if (inherits(creada, "api_error")) {
      if (!identical(creada$code, "E_MAILCHIMP_SIN_RESPUESTA")) { .mcint_cerrar(sid, titulo); stop(creada) }
      hallada <- tryCatch(.mcint_buscar(sid, key, list_id, titulo, desde), api_error = function(e) .mcint_no_se_sabe(key))
      if (is.null(hallada)) .mcint_no_se_sabe(key)
      recuperado <- TRUE
    } else hallada <- list(id = .mseg_chr(creada$id), web_id = .mseg_chr(creada$web_id))
  }
  # El recuperado puede ser de un intento con otro asunto o destinatarios: queda con los de ahora.
  if (recuperado) .mc_call("PATCH", sprintf("/campaigns/%s", hallada$id), key, body = body[c("recipients", "settings")])
  tryCatch(.mc_call("PUT", sprintf("/campaigns/%s/content", hallada$id), key, body = list(html = html)), api_error = function(e) {
    # Un borrador sin contenido no sirve y se podría enviar. Si tampoco se puede borrar, el intento queda anotado y el
    # próximo lo completa.
    borrada <- tryCatch({ .mc_call("DELETE", sprintf("/campaigns/%s", hallada$id), key); TRUE }, error = function(x) FALSE)
    if (borrada) .mcint_cerrar(sid, titulo)
    stop(e)
  })
  list(id = hallada$id, web_id = hallada$web_id, recuperado = recuperado)
}
