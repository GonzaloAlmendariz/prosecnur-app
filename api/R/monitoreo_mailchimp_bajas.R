# monitoreo_mailchimp_bajas.R: quién se dio de baja del correo, para anotarlo en las llamadas.
#
# Una baja en Mailchimp puede ser solo del correo: la persona no sale de la lista de llamadas, pero quien llama
# necesita saber que pidió no recibir más mensajes. Sale del snapshot leído (sin correos) y se entrega por código de
# caso. Se suman las personas que el equipo puso en "No contactar" porque lo pidieron o porque no quieren participar
# (collection_mail_no_contactar.R): sin eso, a quien escribió para salir del estudio se le seguía llamando sin saberlo.
# Un correo ajeno no dice nada de la persona del teléfono y no se anota. Cuando el token de Mailchimp no es el código
# del caso, la base los une por su fila, nunca por posición.

.MCM_BAJAS_CODIGO <- c("CodPulso", "Cod pulso", "Cod. Pulso", "Código Pulso", "Codigo Pulso")

#' Códigos de caso con baja del correo.
#'
#' @param snapshot `s$monitoreo_mailchimp`.
#' @param data datos del corte de Monitoreo; sin ellos el código es el token.
#' @param de_prueba campañas de la lista de prueba del equipo, que no son campo.
#' @return data.frame(codigo, fecha, motivo): una fila por código, con su primera baja. Una persona con código de caso y código
#'   personal ocupa dos filas, porque la hoja de llamadas puede llevar cualquiera.
#' @keywords internal
.mcm_bajas_por_caso <- function(snapshot, data = NULL, de_prueba = character(0)) {
  vacio <- .mcm_df(list(codigo = character(0), fecha = character(0), motivo = character(0)))
  b <- snapshot$bajas
  if (!is.data.frame(b) || !nrow(b)) return(vacio)
  b <- b[!(b$campaign_id %in% de_prueba), , drop = FALSE]
  llave <- .mcm_llave(b$token)
  fecha <- substr(as.character(b$fecha), 1L, 10L)
  # El motivo que Mailchimp guarda es texto libre de la persona: aquí solo importa si dejó el estudio o los correos.
  motivo <- ifelse(as.character(b$motivo %||% "") %in% "no_participa", "no_participa", "pidio_no_recibir")
  ok <- nzchar(llave)
  llave <- llave[ok]; fecha <- fecha[ok]; motivo <- motivo[ok]
  if (!length(llave)) return(vacio)
  codigo <- llave
  if (is.data.frame(data) && nrow(data)) {
    base <- data[.monitoreo_report_base_mask(data) %in% TRUE, , drop = FALSE]
    col_codigo <- .monitoreo_report_col(base, .MCM_BAJAS_CODIGO)
    # La columna del token se reconoce con todos los destinatarios leídos: las bajas solas pueden ser muy pocas.
    col_token <- .mcm_columna_token(base, setdiff(unique(.mcm_llave(c(snapshot$personas$token, b$token))), ""))
    if (nzchar(col_codigo) && nzchar(col_token)) {
      de_base <- .mcm_llave(base[[col_codigo]])[match(llave, .mcm_llave(base[[col_token]]))]
      con <- !is.na(de_base) & nzchar(de_base)
      # La hoja de llamadas puede llevar cualquiera de los dos códigos: se entregan ambos.
      codigo <- c(de_base[con], llave)
      fecha <- c(fecha[con], fecha)
      motivo <- c(motivo[con], motivo)
    }
  }
  # No querer participar pesa más que no querer correos.
  orden <- order(motivo != "no_participa", fecha)
  out <- .mcm_df(list(codigo = sub("^codigo:", "", codigo[orden]), fecha = fecha[orden], motivo = motivo[orden]))
  out[!duplicated(out$codigo), , drop = FALSE]
}

# Las personas en "No contactar" de las campañas de correo, como bajas: por su código personal y por el código de caso
# que traiga la lista.
.mcm_bajas_del_equipo <- function(session) {
  partes <- lapply(tryCatch(.mnoc_campanas(session), error = function(e) list()), function(c) {
    store <- .cmail_recipients_load(session, c$campaign_id)
    marcas <- if (is.null(store)) NULL else .mnoc_de(store)
    marcas <- marcas[marcas$motivo %in% c("pidio_no_recibir", "no_participa"), , drop = FALSE]
    if (is.null(marcas) || !nrow(marcas)) return(NULL)
    fila <- match(marcas$correo, .cmail_contact_frame(store)$key)
    col <- .monitoreo_report_col(store$rows, .MCM_BAJAS_CODIGO)
    codigo <- if (nzchar(col)) .cmail_value(store$rows[[col]][fila]) else rep("", nrow(marcas))
    token <- unname((store$tokens %||% character(0))[marcas$correo])
    .mcm_df(list(campaign_id = rep("", 2L * nrow(marcas)), token = c(token, codigo), fecha = rep(marcas$en, 2L), motivo = rep(marcas$motivo, 2L)))
  })
  out <- do.call(rbind, Filter(Negate(is.null), partes))
  if (is.null(out)) NULL else out[!is.na(out$token) & nzchar(out$token), , drop = FALSE]
}

#' `GET /api/monitoreo/mailchimp/bajas`.
#' @keywords internal
monitoreo_mailchimp_bajas <- function(sid) {
  s <- session_get(sid)
  registro <- tryCatch(.mc_envios_registro(s), error = function(e) list())
  de_prueba <- names(Filter(function(r) identical(r$uso, "prueba"), registro))
  snapshot <- .mcm_snapshot(sid) %||% list()
  del_equipo <- .mcm_bajas_del_equipo(s)
  if (!is.null(del_equipo)) {
    leidas <- if (is.data.frame(snapshot$bajas)) snapshot$bajas[names(del_equipo)] else NULL
    snapshot$bajas <- rbind(leidas, del_equipo)
  }
  b <- .mcm_bajas_por_caso(snapshot, (s$monitoreo_snapshot %||% list())$data, de_prueba)
  list(ok = TRUE, bajas = lapply(seq_len(nrow(b)), function(i) list(codigo = b$codigo[[i]], fecha = b$fecha[[i]], motivo = b$motivo[[i]])))
}
