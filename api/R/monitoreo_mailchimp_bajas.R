# monitoreo_mailchimp_bajas.R: quién se dio de baja del correo, para anotarlo en las llamadas.
#
# Una baja en Mailchimp puede ser solo del correo: la persona no sale de la lista de llamadas, pero quien llama
# necesita saber que pidió no recibir más mensajes. Sale del snapshot leído (sin correos) y se entrega por código de
# caso. Cuando el token de Mailchimp no es el código del caso, la base los une por su fila, nunca por posición.

.MCM_BAJAS_CODIGO <- c("CodPulso", "Cod pulso", "Cod. Pulso", "Código Pulso", "Codigo Pulso")

#' Códigos de caso con baja del correo.
#'
#' @param snapshot `s$monitoreo_mailchimp`.
#' @param data datos del corte de Monitoreo; sin ellos el código es el token.
#' @param de_prueba campañas de la lista de prueba del equipo, que no son campo.
#' @return data.frame(codigo, fecha): una fila por código, con su primera baja. Una persona con código de caso y código
#'   personal ocupa dos filas, porque la hoja de llamadas puede llevar cualquiera.
#' @keywords internal
.mcm_bajas_por_caso <- function(snapshot, data = NULL, de_prueba = character(0)) {
  vacio <- .mcm_df(list(codigo = character(0), fecha = character(0)))
  b <- snapshot$bajas
  if (!is.data.frame(b) || !nrow(b)) return(vacio)
  b <- b[!(b$campaign_id %in% de_prueba), , drop = FALSE]
  llave <- .mcm_llave(b$token)
  fecha <- substr(as.character(b$fecha), 1L, 10L)
  ok <- nzchar(llave)
  llave <- llave[ok]; fecha <- fecha[ok]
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
    }
  }
  orden <- order(fecha)
  out <- .mcm_df(list(codigo = sub("^codigo:", "", codigo[orden]), fecha = fecha[orden]))
  out[!duplicated(out$codigo), , drop = FALSE]
}

#' `GET /api/monitoreo/mailchimp/bajas`.
#' @keywords internal
monitoreo_mailchimp_bajas <- function(sid) {
  s <- session_get(sid)
  registro <- tryCatch(.mc_envios_registro(s), error = function(e) list())
  de_prueba <- names(Filter(function(r) identical(r$uso, "prueba"), registro))
  b <- .mcm_bajas_por_caso(.mcm_snapshot(sid), (s$monitoreo_snapshot %||% list())$data, de_prueba)
  list(ok = TRUE, bajas = lapply(seq_len(nrow(b)), function(i) list(codigo = b$codigo[[i]], fecha = b$fecha[[i]])))
}
