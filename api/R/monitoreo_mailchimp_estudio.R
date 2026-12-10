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
# Las listas valen aunque los contactos se hayan cargado directo en Mailchimp:
# si la lista importada en la campaña trae la columna del enlace o del token,
# de ahí sale el token de cada correo. Un destinatario cuyo correo no está en
# ninguna lista del estudio conserva el token leído.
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
    if (!is.list(store)) next
    # Primero los tokens que generó la app; después, los que trae la lista importada (la de los contactos que se
    # cargaron directo en Mailchimp, con su columna de enlace o de token).
    tk <- c(store$tokens %||% character(0), .mcm_tokens_de_la_lista(store))
    tk <- tk[!is.na(names(tk)) & nzchar(names(tk)) & !is.na(tk) & nzchar(tk)]
    tk <- tk[!duplicated(paste(tolower(trimws(names(tk))), tk))]
    if (!length(tk)) next
    hash <- as.character(openssl::md5(tolower(trimws(names(tk)))))
    out <- c(out, stats::setNames(unname(tk), hash))
  }
  # Un correo puede tener tokens distintos en dos campañas: se guardan todos (la búsqueda por nombre da el primero
  # y la lectura respeta cualquier token que ya sea del estudio).
  out[!duplicated(paste(names(out), out))]
}

#' Firma del mapa correo -> token: un envío revisado con este mismo mapa no se vuelve a releer.
#' @keywords internal
.mcm_firma_mapa <- function(tokens_por_correo) {
  if (!length(tokens_por_correo)) return("")
  o <- order(names(tokens_por_correo), tokens_por_correo)
  as.character(openssl::md5(paste(names(tokens_por_correo)[o], tokens_por_correo[o], sep = "=", collapse = "|")))
}

#' Correo -> token desde las columnas de la lista importada: la columna (que no sea la del correo) donde la mayoría
#' de las filas trae un enlace personal o un token con la forma de los de la app. Vacío si ninguna lo trae.
#' @keywords internal
.mcm_tokens_de_la_lista <- function(store) {
  filas <- store$rows
  if (!is.data.frame(filas) || !nrow(filas)) return(character(0))
  claves <- tryCatch(.cmail_contact_keys(store), error = function(e) NULL)
  if (is.null(claves) || !any(claves$valid)) return(character(0))
  token_de <- function(v) {
    v <- trimws(as.character(v))
    v[is.na(v)] <- ""
    ifelse(grepl("^[A-Za-z0-9]{10}$", v), v, vapply(v, .mcm_token, character(1), USE.NAMES = FALSE))
  }
  cols <- setdiff(names(filas), c(store$mapping$email_column, store$mapping$name_column))
  validas <- which(claves$valid)
  muestra <- utils::head(validas, 200L)
  mejor <- ""
  mejor_n <- 0
  for (col in cols) {
    n <- mean(nzchar(token_de(filas[[col]][muestra])))
    if (n >= 0.5 && n > mejor_n) { mejor <- col; mejor_n <- n }
  }
  if (!nzchar(mejor)) return(character(0))
  tk <- token_de(filas[[mejor]][validas])
  stats::setNames(tk, claves$key[validas])[nzchar(tk)]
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

#' Aviso cuando muchos destinatarios quedan fuera del universo y el estudio no tiene una lista con correo y token
#' de donde recuperar el token por correo. Dice qué hacer: importar la lista en Material de campo.
#' @keywords internal
.mcm_aviso_sin_lista <- function(modelo, session) {
  fuera <- grepl("no están? en el universo de Monitoreo", unlist(modelo$avisos %||% list()))
  if (!any(fuera)) return(list())
  if (length(tryCatch(.mcm_tokens_por_correo(session), error = function(e) character(0)))) return(list())
  list(paste(
    "Si otro estudio comparte la audiencia, su carga pudo reescribir el token de estas fichas.",
    "Para reconocer a cada destinatario por su correo, importa en Material de campo, en la campaña de correo de cada público,",
    "la lista de contactos que se cargó en Mailchimp con su columna de enlace o de token, y vuelve a actualizar desde Mailchimp."
  ))
}
