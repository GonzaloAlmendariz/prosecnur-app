# =============================================================================
# Monitoreo › Correo: qué destinatario de Mailchimp es qué persona del estudio
#
# El token que la lectura saca de los campos de la ficha es el que la ficha
# tiene HOY, no el del envío. Si otro estudio comparte la audiencia y la
# recarga con sus propios tokens, la relectura deja a las personas de este
# estudio "fuera del universo" (Acredita, dic. 2026: 54,667 destinatarios).
#
# El identificador estable es el correo. Mailchimp no lo entrega en el reporte
# sino su `email_id` (MD5 del correo en minúsculas), y las listas de contactos
# de las campañas de correo del estudio (Material de campo) guardan correo ->
# token generado por la app. El job de lectura recibe ese mapa (MD5 -> token)
# y asigna a cada destinatario el token del estudio; ni el correo ni su
# `email_id` se guardan en el snapshot.
#
# Un destinatario cuyo correo no está en ninguna lista del estudio conserva el
# token leído (estudios sin listas en la app, o contactos cargados por fuera).
# =============================================================================

#' Correo (MD5 en minúsculas, como el `email_id` de Mailchimp) -> token del estudio, de todas las listas de
#' contactos de las campañas de correo. Vacío si no hay listas con enlace.
#' @keywords internal
.mcm_tokens_por_correo <- function(session) {
  state <- tryCatch(.collection_current(session), error = function(e) NULL)
  if (is.null(state)) return(character(0))
  campanas <- tryCatch(.cmail_campaigns_of(state)$campaigns, error = function(e) list())
  out <- character(0)
  for (c in campanas) {
    store <- tryCatch(.cmail_recipients_load(session, .cmail_one(c$campaign_id)), error = function(e) NULL)
    tk <- if (is.list(store)) store$tokens %||% character(0) else character(0)
    tk <- tk[nzchar(names(tk)) & !is.na(tk) & nzchar(tk)]
    if (!length(tk)) next
    hash <- as.character(openssl::md5(tolower(trimws(names(tk)))))
    out <- c(out, stats::setNames(unname(tk), hash))
  }
  out[!duplicated(names(out))]
}

#' ¿Los tokens guardados de un envío son los del estudio? Sin listas en la app no se puede saber: sí. Con listas,
#' basta que la mitad de los destinatarios con token tenga uno del estudio.
#' @keywords internal
.mcm_tokens_son_del_estudio <- function(tokens, tokens_por_correo) {
  tokens <- tokens[!is.na(tokens) & nzchar(tokens)]
  if (!length(tokens_por_correo) || !length(tokens)) return(TRUE)
  mean(tokens %in% tokens_por_correo) >= 0.5
}

#' Envíos de Mailchimp que no son de este estudio: sin registro de la app, con destinatarios leídos, y con la
#' mayoría fuera del universo (otro estudio en la misma audiencia, o una prueba a correos del equipo). No depende
#' del título ni de la etiqueta: un público puede llamarse igual en dos estudios.
#' @param actor_de_persona chr, el actor de cada fila de `personas` (".MCM_FUERA" si no es del universo).
#' @keywords internal
.mcm_envios_ajenos <- function(personas, actor_de_persona, registro = list(), hay_universo = TRUE) {
  if (!isTRUE(hay_universo) || !is.data.frame(personas) || !nrow(personas)) return(character(0))
  propios <- names(Filter(function(r) .mcm_chr(r$uso) %in% c("envio", "grupo"), registro %||% list()))
  # Solo cuentan los destinatarios con enlace personal: uno sin token no es de otro estudio, es uno sin cruzar.
  con_token <- nzchar(personas$llave %||% .mcm_llave(personas$token))
  if (!any(con_token)) return(character(0))
  fuera <- tapply(actor_de_persona[con_token] == .MCM_FUERA, personas$campaign_id[con_token], mean)
  ajenos <- names(fuera)[fuera > 0.5]
  setdiff(ajenos, propios)
}
