# collection_campaigns_conjunto.R — Material de campo › Campañas: el plan del estudio por público.
#
# La lista de campañas muestra una tarjeta por campaña; esta lectura junta todas las del estudio por público para
# ver de un vistazo, en una sola línea de tiempo, qué salió, qué está listo y qué sigue. Se calcula; no guarda nada.
#
# Grano: un envío del plan de una campaña de correo (`campaign.sends`, collection_mail_sends.R) por fila, y aparte
# las campañas de los otros canales (telefónica, aulas, territorial, supervisión) del mismo público.
#
# Público: el `actor` de la campaña de correo; en acreditación, la `relacion$publico` de la telefónica y de las
# rondas. Una campaña sin público (aulas, territorial) va a "Todo el estudio".
#
# Estado de cada envío del plan, de lo más firme a lo menos:
#   - "enviado": Mailchimp lo envió. Sale de la última lectura de Monitoreo (`s$monitoreo_mailchimp$envios`, con
#     `send_time` y `emails_sent`) cruzada por id con el registro envío <-> campaña de Mailchimp
#     (collection_mail_mailchimp_envios.R). Varias campañas de Mailchimp para el mismo envío (grupos A y B de la
#     prueba de horarios) se suman: la fecha es la primera y los enviados, la suma. La lista de prueba no cuenta.
#   - "borrador": tiene borrador en Mailchimp creado desde Entrega (sin enviar, o sin lectura que lo diga).
#   - "exportado": salió el archivo para otra plataforma.
#   - "previsto": sólo el plan, con o sin fecha.
# Un envío de Mailchimp que la lectura trae y el registro no conoce (se armó fuera de la app) NO se empareja por
# orden ni por rótulo con un envío del plan: se muestra en su público como "enviado en Mailchimp" con su título y su
# fecha, si su etiqueta es la de una campaña del estudio; si no, va a `sin_publico_mailchimp`.

.MCAMP_CONJ_ESTUDIO <- "Todo el estudio"

.mcamp_conj_txt <- function(x) {
  v <- .cmail_one(x)
  if (is.null(v) || is.na(v)) "" else trimws(as.character(v))
}

.mcamp_conj_llave <- function(x) tolower(trimws(as.character(x)))

.mcamp_conj_int <- function(x) {
  v <- suppressWarnings(as.integer(unlist(x)[1]))
  if (length(v) && !is.na(v)) v else NA_integer_
}

# Etiqueta del público en Mailchimp: la de la última carga de la ruta; si no hubo carga, la que usaría
# (actor o nombre de la campaña).
.mcamp_conj_etiqueta <- function(cfg, campaign) {
  ruta <- if (is.list(cfg)) .mruta_de(cfg, .mcamp_conj_txt(campaign$campaign_id)) else list()
  carga <- .mcamp_conj_txt((ruta$carga %||% list())$tag)
  if (nzchar(carga)) return(carga)
  tryCatch(.mc_audience_tag(campaign), error = function(e) "")
}

# Los envíos de Mailchimp ya leídos por Monitoreo, sin los de la lista de prueba.
.mcamp_conj_leidos <- function(session, registro) {
  snap <- session$monitoreo_mailchimp
  envios <- if (is.list(snap) && is.list(snap$envios)) snap$envios else list()
  de_prueba <- names(Filter(function(r) identical(r$uso, "prueba"), registro))
  envios <- envios[setdiff(names(envios), de_prueba)]
  list(envios = envios, leido_at = if (is.list(snap)) .mcamp_conj_txt(snap$leido_at) else "")
}

.mcamp_conj_estado_envio <- function(send, detalle, enviados_mc) {
  if (length(enviados_mc)) return("enviado")
  if (nzchar(.mcamp_conj_txt(detalle$borrador_at))) return("borrador")
  if (nzchar(.mcamp_conj_txt(detalle$last_export_at))) return("exportado")
  "previsto"
}

# Cada envío leído de Mailchimp con su envío del plan (por id, vía el registro) o, sin registro, suelto.
.mcamp_conj_cruce <- function(registro, leidos) {
  por_envio <- list()
  sueltos <- list()
  for (mc_id in names(leidos$envios)) {
    e <- leidos$envios[[mc_id]]
    r <- registro[[mc_id]]
    fila <- list(mc_id = mc_id, titulo = .mcamp_conj_txt(e$titulo), enviado_at = .mcamp_conj_txt(e$enviado_at),
                 enviados = .mcamp_conj_int(e$enviados), grupo = .mcamp_conj_txt(r$grupo))
    if (!is.null(r) && nzchar(.mcamp_conj_txt(r$send_id))) {
      k <- paste(.mcamp_conj_txt(r$campaign_id), .mcamp_conj_txt(r$send_id), sep = "\r")
      por_envio[[k]] <- c(por_envio[[k]] %||% list(), list(fila))
    } else {
      fila$etiqueta <- .mcamp_conj_txt(e$etiqueta)
      sueltos[[length(sueltos) + 1L]] <- fila
    }
  }
  list(por_envio = por_envio, sueltos = sueltos)
}

#' Cuándo salió cada envío de una campaña de correo según la última lectura de Mailchimp (la primera de sus
#' campañas de Mailchimp, si fueron varias): `send_id` -> ISO. Vacío sin lectura o sin registro. Lo usa la tarjeta.
#' @keywords internal
.mcamp_correo_enviados <- function(session, campaign_id) {
  registro <- tryCatch(.mc_envios_registro(session), error = function(e) list())
  if (!length(registro)) return(list())
  por_envio <- .mcamp_conj_cruce(registro, .mcamp_conj_leidos(session, registro))$por_envio
  pref <- paste0(campaign_id, "\r")
  out <- list()
  for (k in names(por_envio)) {
    if (!startsWith(k, pref)) next
    fechas <- sort(Filter(nzchar, vapply(por_envio[[k]], function(m) m$enviado_at, "")))
    if (length(fechas)) out[[substring(k, nchar(pref) + 1L)]] <- fechas[[1]]
  }
  out
}

#' Plan del estudio por público: GET /api/recopiladores/campaigns/conjunto.
#' @keywords internal
collection_campaigns_conjunto <- function(sid) {
  s <- session_get(sid)
  .collection_campaigns_conjunto(s)
}

#' @keywords internal
.collection_campaigns_conjunto <- function(s) {
  l <- .mcamp_list(s)
  cfg <- s$mail_seguimiento
  registro <- tryCatch(.mc_envios_registro(s), error = function(e) list())
  leidos <- .mcamp_conj_leidos(s, registro)
  correos <- l$correo$campaigns

  publicos <- list()
  orden <- character(0)
  agregar <- function(publico) {
    p <- if (nzchar(publico)) publico else .MCAMP_CONJ_ESTUDIO
    k <- .mcamp_conj_llave(p)
    if (is.null(publicos[[k]])) {
      publicos[[k]] <<- list(publico = p, envios = list(), otras = list(), fuera_del_plan = list())
      orden <<- c(orden, k)
    }
    k
  }

  # Qué campaña de correo y qué envío es cada envío leído, por id (registro) y, si no, por etiqueta.
  etiqueta_de <- list()
  for (c in correos) {
    etiqueta_de[[.mcamp_conj_txt(c$campaign_id)]] <- .mcamp_conj_etiqueta(cfg, c)
  }
  cruce <- .mcamp_conj_cruce(registro, leidos)
  por_envio <- cruce$por_envio
  sueltos <- cruce$sueltos

  for (c in correos) {
    cid <- .mcamp_conj_txt(c$campaign_id)
    k <- agregar(.mcamp_conj_txt(c$actor) %||% "")
    detalles <- .mcamp_correo_estado(s, c)$envios_detalle
    sends <- .cmail_sends_of(c)
    for (i in seq_along(sends)) {
      x <- sends[[i]]
      sid_envio <- .mcamp_conj_txt(x$send_id)
      mc <- por_envio[[paste(cid, sid_envio, sep = "\r")]] %||% list()
      fechas <- sort(Filter(nzchar, vapply(mc, function(m) m$enviado_at, "")))
      n <- vapply(mc, function(m) m$enviados, integer(1))
      publicos[[k]]$envios[[length(publicos[[k]]$envios) + 1L]] <- list(
        campana_id = paste0("correo.", cid), campana = .mcamp_conj_txt(c$name), send_id = sid_envio,
        label = .mcamp_conj_txt(x$label), kind = .mcamp_conj_txt(x$kind), posicion = i,
        fecha = .mcamp_conj_txt(x$date), audiencia = .mcamp_conj_txt(x$audience),
        estado = .mcamp_conj_estado_envio(x, detalles[[i]], mc),
        enviado_at = if (length(fechas)) fechas[[1]] else NA_character_,
        enviados = if (length(n) && !all(is.na(n))) sum(n, na.rm = TRUE) else NA_integer_,
        grupos = length(mc),
        borrador_at = .mcamp_conj_txt(detalles[[i]]$borrador_at),
        exportado_at = .mcamp_conj_txt(detalles[[i]]$last_export_at)
      )
    }
  }

  # Envíos leídos sin registro: a su público si la etiqueta es la de una campaña del estudio.
  sin_publico <- list()
  for (f in sueltos) {
    partes <- .mcamp_conj_llave(strsplit(f$etiqueta, ",", fixed = TRUE)[[1]])
    cid <- names(Filter(function(t) nzchar(t) && .mcamp_conj_llave(t) %in% partes, etiqueta_de))
    if (length(cid)) {
      camp <- Filter(function(c) identical(.mcamp_conj_txt(c$campaign_id), cid[[1]]), correos)[[1]]
      k <- agregar(.mcamp_conj_txt(camp$actor))
      f$campana_id <- paste0("correo.", cid[[1]])
      publicos[[k]]$fuera_del_plan[[length(publicos[[k]]$fuera_del_plan) + 1L]] <- f
    } else {
      sin_publico[[length(sin_publico) + 1L]] <- f
    }
  }

  # Los otros canales, en el público que declaran.
  for (c in l$campaigns) {
    if (identical(c$tipo, "correo") || isTRUE(c$archived)) next
    pub <- .mcamp_conj_txt((c$relacion %||% list())$publico)
    if (!nzchar(pub)) {
      actor <- .mcamp_conj_txt(c$actor)
      pub <- if (nzchar(actor) && !is.null(publicos[[.mcamp_conj_llave(actor)]])) actor else ""
    }
    k <- agregar(pub)
    publicos[[k]]$otras[[length(publicos[[k]]$otras) + 1L]] <- list(
      id = c$id, tipo = c$tipo, name = .mcamp_conj_txt(c$name),
      ronda = .mcamp_conj_int((c$relacion %||% list())$ronda)
    )
  }

  # "Todo el estudio" al final.
  estudio <- .mcamp_conj_llave(.MCAMP_CONJ_ESTUDIO)
  orden <- c(setdiff(orden, estudio), intersect(orden, estudio))
  list(ok = TRUE, hoy = format(Sys.Date()), lectura_mailchimp_at = leidos$leido_at,
       publicos = unname(publicos[orden]), sin_publico_mailchimp = sin_publico)
}
