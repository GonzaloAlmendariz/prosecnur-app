# collection_mail_cronograma_filas.R: las filas del cronograma de envíos.
#
# Un envío guardado es de una campaña, y con rondas (ADR 0161) un público tiene varias campañas. Al cliente le
# importa el envío: "Recordatorio 1, ronda 1, a los 4 públicos, el jueves 3". Los envíos con la misma fecha, ronda,
# tipo y nombre son esa fila; sus públicos se cuentan una vez, tengan las campañas que tengan.
#
# "Sin envío registrado": la fecha prevista ya pasó y no consta que saliera. Consta lo que Monitoreo o el
# seguimiento leyeron de Mailchimp y, en SurveyMonkey, el paquete exportado. No afirma que no se envió.

# El envío por su campaña y su id.
.cmail_crono_clave_envio <- function(campaign_id, send_id) paste(campaign_id, send_id, sep = "\r")

#' Filas del cronograma y alcance de cada envío.
#'
#' @param por_campana campañas ya leídas por `.cmail_crono_modelo()`.
#' @param hoy fecha contra la que un envío previsto está pasado.
#' @return `list(filas, publicos, alcance_de)`: `publicos` es el denominador del alcance y
#'   `alcance_de(campaign_id, send_id)` el de la fila de ese envío.
#' @keywords internal
.cmail_crono_filas <- function(por_campana, hoy = Sys.Date()) {
  envios <- list()
  for (cp in por_campana) for (e in cp$envios) {
    envios[[length(envios) + 1L]] <- c(e, list(
      campaign_id = cp$campaign_id, publico = cp$publico, publico_rotulo = cp$publico_rotulo, ronda = cp$ronda,
      registrado = e$send_id %in% cp$registrados))
  }
  if (!length(envios)) return(list(filas = list(), publicos = 0L, alcance_de = function(...) NULL))

  fechado <- vapply(envios, function(e) !is.na(e$fecha), NA)
  publico <- vapply(envios, `[[`, "", "publico")
  de <- length(unique(publico[fechado]))
  ronda <- vapply(envios, function(e) as.integer(e$ronda), 1L)
  # Con una sola ronda en el estudio, decir "ronda 1" no distingue nada.
  con_rondas <- any(ronda > 1L, na.rm = TRUE)
  orden_tipo <- ifelse(vapply(envios, `[[`, "", "kind") == "invitacion", 0L, 1L)
  fecha <- vapply(envios, function(e) if (is.na(e$fecha)) "9999" else format(e$fecha, "%Y-%m-%d"), "")
  etiqueta <- vapply(envios, `[[`, "", "label")
  etiqueta[!nzchar(etiqueta)] <- ifelse(orden_tipo[!nzchar(etiqueta)] == 0L, "Invitación", "Recordatorio")
  clave <- paste(fecha, orden_tipo, ronda, tolower(etiqueta), sep = "\r")
  orden <- order(fecha, orden_tipo, ronda, seq_along(envios))
  grupos <- split(orden, factor(clave[orden], levels = unique(clave[orden])))

  alcances <- list()
  filas <- lapply(unname(grupos), function(ii) {
    i1 <- ii[[1L]]
    unicos <- ii[!duplicated(publico[ii])]
    nombres <- vapply(envios[unicos], `[[`, "", "publico_rotulo")
    sin_fecha <- !fechado[[i1]]
    alcance <- NULL
    if (!sin_fecha) {
      tipo <- if (length(unicos) >= de) "todos_los_publicos" else "algunos_publicos"
      alcance <- list(tipo = tipo, rotulo = unname(.CMAIL_CRONO_ALCANCES[[tipo]]), publicos = as.list(nombres),
                      n_publicos = length(unicos), de_publicos = de)
      for (e in envios[ii]) alcances[[.cmail_crono_clave_envio(e$campaign_id, e$send_id)]] <<- alcance
    }
    pasado <- !sin_fecha && envios[[i1]]$fecha < hoy
    faltan <- if (pasado) Filter(function(e) !isTRUE(e$registrado), envios[ii]) else list()
    faltan <- unique(vapply(faltan, `[[`, "", "publico_rotulo"))
    .cmc_drop_nulls_deep(list(
      nombre = if (con_rondas && !is.na(ronda[[i1]])) sprintf("%s, ronda %d", etiqueta[[i1]], ronda[[i1]]) else etiqueta[[i1]],
      kind = envios[[i1]]$kind,
      fecha = if (sin_fecha) NULL else fecha[[i1]],
      sin_fecha = sin_fecha,
      publicos = as.list(nombres),
      publicos_rotulo = if (length(unicos) >= de && de > 1L) sprintf("%d de %d públicos", length(unicos), de)
                        else paste(nombres, collapse = ", "),
      alcance = alcance,
      sin_registro = as.list(faltan)
    ))
  })
  list(filas = filas, publicos = de,
       alcance_de = function(campaign_id, send_id) alcances[[.cmail_crono_clave_envio(campaign_id, send_id)]])
}

# Los envíos que constan como hechos, por campaña: lo que Monitoreo leyó de Mailchimp, los borradores de la app que
# el seguimiento leyó como enviados y los paquetes exportados para SurveyMonkey. No llama a Mailchimp.
.cmail_crono_registrados <- function(session, campanas) {
  leidas <- tryCatch({
    m <- .mmed_cfg(session$mail_seguimiento)
    vapply(m$catalogo %||% list(), function(c) .mruta_txt(c$id), "")
  }, error = function(e) character(0))
  cfg <- session$mail_seguimiento
  out <- list()
  for (cp in campanas) {
    id <- .cmail_one(cp$campaign_id) %||% ""
    borradores <- if (is.list(cfg)) .mruta_de(cfg, id)$borradores %||% list() else list()
    por_seguimiento <- names(Filter(function(b) .mruta_txt(b$mailchimp_campaign_id) %in% leidas, borradores))
    exportados <- if (identical(.cmail_platform_of(cp), "surveymonkey")) {
      vapply(Filter(function(s) !is.null(.cmail_one(s$last_export_at)), .cmail_sends_of(cp)), function(s) .cmail_one(s$send_id) %||% "", "")
    }
    out[[id]] <- unique(c(names(.mcamp_correo_enviados(session, id)), por_seguimiento, exportados))
  }
  out
}
