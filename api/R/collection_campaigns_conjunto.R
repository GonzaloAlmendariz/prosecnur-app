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
#   - "enviado": Mailchimp lo envió. Sale de la lectura de Envío por Mailchimp y de la última de Monitoreo (`s$monitoreo_mailchimp$envios`, con
#     `send_time` y `emails_sent`) cruzada por id con el registro envío <-> campaña de Mailchimp
#     (collection_mail_mailchimp_envios.R). Varias campañas de Mailchimp para el mismo envío (grupos A y B de la
#     prueba de horarios) se suman: la fecha es la primera y los enviados, la suma. La lista de prueba no cuenta.
#   - "borrador": tiene borrador en Mailchimp creado desde Entrega (sin enviar, o sin lectura que lo diga).
#   - "exportado": salió el archivo para otra plataforma.
#   - "previsto": sólo el plan, con o sin fecha.
# Un envío de Mailchimp que la lectura trae y el registro no conoce (se armó fuera de la app, o salió del plan) no se
# empareja por rótulo con un envío del plan: va a su público, si su etiqueta es la de una campaña del estudio; si no,
# a `sin_publico_mailchimp`. En su público, las rondas ocupan por orden de fecha los envíos del plan sin registro, y
# el envío lo declara (`conciliado_por = "orden"`, collection_campaigns_por_orden.R); las que sobran quedan fuera del
# plan. Los de un mismo día se juntan en una ronda (los
# grupos mañana y tarde, A y B, correo institucional y personal salen el mismo día).
# La audiencia de Mailchimp puede ser compartida con otros estudios: un envío sin registro anterior a la primera
# fecha prevista del plan (`inicio`) no se cuenta, y la respuesta dice cuántos quedaron fuera (`anteriores_al_inicio`).
# Si Monitoreo ya cruzó el universo y la lectura trae los destinatarios, un envío sin registro cuya mayoría de
# destinatarios no es del universo del estudio es de otro estudio, aunque su etiqueta se llame igual que un público
# de este (`de_otro_estudio`, collection_campaigns_efectividad.R).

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
# (estudio, público y ronda) y la que ponían las versiones anteriores (el público solo).
.mcamp_conj_etiqueta <- function(session, cfg, campaign) {
  ruta <- if (is.list(cfg)) .mruta_de(cfg, .mcamp_conj_txt(campaign$campaign_id)) else list()
  carga <- .mcamp_conj_txt((ruta$carga %||% list())$tag)
  if (nzchar(carga)) return(carga)
  tryCatch(unique(c(.mc_audience_tag(session, campaign), .mseg_publico(campaign))), error = function(e) "")
}

# Los envíos de Mailchimp que ya salieron, por la lectura de Monitoreo o la de Envío por Mailchimp, sin los de prueba.
.mcamp_conj_leidos <- function(session, registro) {
  snap <- session$monitoreo_mailchimp
  envios <- if (is.list(snap) && is.list(snap$envios)) snap$envios else list()
  # Lo que Envío por Mailchimp ya vio salir y Monitoreo todavía no leyó (`.mruta_registrar_salidas`).
  for (r in session$mail_seguimiento$ruta %||% list()) {
    salidas <- if (is.list(r)) r$salidas %||% list() else list()
    for (id in setdiff(intersect(names(salidas), names(registro)), names(envios))) envios[[id]] <- salidas[[id]]
  }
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
    # Solo un envío que sigue en el plan (posición conocida) se cuenta en su envío; uno retirado del plan o de una
    # campaña borrada conserva su evidencia como envío fuera del plan.
    en_plan <- !is.null(r) && nzchar(.mcamp_conj_txt(r$send_id)) && !is.na(.mcamp_conj_int(r$posicion))
    if (en_plan) {
      k <- paste(.mcamp_conj_txt(r$campaign_id), .mcamp_conj_txt(r$send_id), sep = "\r")
      por_envio[[k]] <- c(por_envio[[k]] %||% list(), list(fila))
    } else {
      fila$etiqueta <- .mcamp_conj_txt(e$etiqueta)
      fila$campaign_id <- if (is.null(r)) "" else .mcamp_conj_txt(r$campaign_id)
      sueltos[[length(sueltos) + 1L]] <- fila
    }
  }
  list(por_envio = por_envio, sueltos = sueltos)
}

# Día local (AAAA-MM-DD) de un ISO de Mailchimp ("2026-12-10T13:00:00+00:00"); "" si no se lee.
.mcamp_conj_dia_local <- function(iso) {
  x <- sub("([+-][0-9]{2}):?([0-9]{2})$", "\\1\\2", sub("Z$", "+0000", .mcamp_conj_txt(iso)))
  t <- suppressWarnings(as.POSIXct(x, format = "%Y-%m-%dT%H:%M:%S%z", tz = "UTC"))
  if (is.na(t)) return(substr(.mcamp_conj_txt(iso), 1L, 10L))
  format(t, "%Y-%m-%d", tz = "")
}

# Junta en rondas los envíos de Mailchimp de un mismo día: los grupos de una ronda (mañana y tarde, A y B, correo
# institucional y personal) salen el mismo día y se cuentan como una sola.
.mcamp_conj_rondas <- function(filas) {
  if (!length(filas)) return(list())
  dias <- vapply(filas, function(f) .mcamp_conj_dia_local(f$enviado_at), "")
  out <- list()
  for (d in sort(unique(dias))) {
    grupo <- filas[dias == d]
    n <- vapply(grupo, function(f) f$enviados, integer(1))
    out[[length(out) + 1L]] <- list(
      dia = d, campanas = length(grupo),
      enviados = if (all(is.na(n))) NA_integer_ else sum(n, na.rm = TRUE),
      titulos = as.list(vapply(grupo, function(f) f$titulo, "")),
      mc_ids = as.list(vapply(grupo, function(f) f$mc_id, "")),
      # Enviados de cada campaña de Mailchimp, en el orden de `mc_ids`: para juntar rondas sin contar dos veces.
      enviados_por_id = as.list(n)
    )
  }
  out
}

# Inicio del estudio para leer una audiencia compartida: la primera fecha prevista de los planes de correo. Antes de
# ella, un envío sin registro de la app no se cuenta (puede ser de otro estudio o una prueba); se informa cuántos.
.mcamp_conj_inicio <- function(correos) {
  fechas <- unlist(lapply(correos, function(c) vapply(.cmail_sends_of(c), function(x) .mcamp_conj_txt(x$date), "")))
  fechas <- sort(fechas[grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", fechas)])
  if (length(fechas)) fechas[[1]] else ""
}

# Envíos de Mailchimp sin envío del plan: por campaña (registro o etiqueta del público), en rondas por día.
#' @keywords internal
.mcamp_conj_fuera <- function(session, cfg, correos, sueltos, ajenos = character(0)) {
  inicio <- .mcamp_conj_inicio(correos)
  etiqueta_de <- list()
  for (c in correos) etiqueta_de[[.mcamp_conj_txt(c$campaign_id)]] <- .mcamp_conj_etiqueta(session, cfg, c)
  por_campana <- list()
  sin_publico <- list()
  anteriores <- 0L
  de_otro_estudio <- 0L
  for (f in sueltos) {
    registrado <- nzchar(f$campaign_id) && f$campaign_id %in% names(etiqueta_de)
    if (!registrado && f$mc_id %in% ajenos) {
      de_otro_estudio <- de_otro_estudio + 1L
      next
    }
    if (!registrado && nzchar(inicio) && .mcamp_conj_dia_local(f$enviado_at) < inicio) {
      anteriores <- anteriores + 1L
      next
    }
    partes <- .mcamp_conj_llave(strsplit(f$etiqueta %||% "", ",", fixed = TRUE)[[1]])
    cid <- if (registrado) f$campaign_id
           else names(Filter(function(t) any(nzchar(t) & .mcamp_conj_llave(t) %in% partes), etiqueta_de))
    # Un envío con etiquetas de varios públicos (un recordatorio a profesores y administrativos) va a cada uno.
    if (length(cid)) {
      for (x in cid) por_campana[[x]] <- c(por_campana[[x]] %||% list(), list(f))
    } else {
      sin_publico[[length(sin_publico) + 1L]] <- f
    }
  }
  list(inicio = inicio, anteriores = anteriores, de_otro_estudio = de_otro_estudio,
       por_campana = lapply(por_campana, .mcamp_conj_rondas), sin_publico = .mcamp_conj_rondas(sin_publico))
}

#' Rondas que Mailchimp envió fuera del plan de la app, por `campaign_id` (la portada lo dice en su campaña).
#' @keywords internal
.mcamp_correo_fuera <- function(session) {
  registro <- tryCatch(.mc_envios_registro(session), error = function(e) list())
  leidos <- .mcamp_conj_leidos(session, registro)
  if (!length(leidos$envios)) return(list())
  state <- tryCatch(.collection_current(session), error = function(e) NULL)
  correos <- if (is.null(state)) list() else .cmail_campaigns_of(state)$campaigns
  sueltos <- .mcamp_conj_cruce(registro, leidos)$sueltos
  ajenos <- .mcamp_conj_ajenos(session, lapply(sueltos, `[[`, "mc_id"))
  .mcamp_conj_fuera(session, session$mail_seguimiento, correos, sueltos, ajenos)$por_campana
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
.collection_campaigns_conjunto <- function(s, l = .mcamp_list(s)) {
  cfg <- s$mail_seguimiento
  registro <- tryCatch(.mc_envios_registro(s), error = function(e) list())
  leidos <- .mcamp_conj_leidos(s, registro)
  correos <- l$correo$campaigns
  estado_de <- lapply(stats::setNames(l$campaigns, vapply(l$campaigns, `[[`, "", "id")), `[[`, "estado")
  # En acreditación, la ronda del público a la que pertenece cada correo.
  ronda_de <- lapply(stats::setNames(l$campaigns, vapply(l$campaigns, `[[`, "", "id")), function(c) (c$relacion %||% list())$ronda)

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

  cruce <- .mcamp_conj_cruce(registro, leidos)
  por_envio <- cruce$por_envio
  fuera <- .mcamp_conj_fuera(s, cfg, correos, cruce$sueltos, .mcamp_conj_ajenos(s, lapply(cruce$sueltos, `[[`, "mc_id")))

  for (c in correos) {
    cid <- .mcamp_conj_txt(c$campaign_id)
    k <- agregar(.mcamp_conj_txt(c$actor) %||% "")
    detalles <- estado_de[[paste0("correo.", cid)]]$envios_detalle
    sends <- .cmail_sends_of(c)
    for (i in seq_along(sends)) {
      x <- sends[[i]]
      sid_envio <- .mcamp_conj_txt(x$send_id)
      mc <- por_envio[[paste(cid, sid_envio, sep = "\r")]] %||% list()
      fechas <- sort(Filter(nzchar, vapply(mc, function(m) m$enviado_at, "")))
      n <- vapply(mc, function(m) m$enviados, integer(1))
      publicos[[k]]$envios[[length(publicos[[k]]$envios) + 1L]] <- list(
        campana_id = paste0("correo.", cid), campana = .mcamp_conj_txt(c$name),
        plataforma = .cmail_platform_of(c),
        ronda = .mcamp_conj_int(ronda_de[[paste0("correo.", cid)]]), send_id = sid_envio,
        label = .mcamp_conj_txt(x$label), kind = .mcamp_conj_txt(x$kind), posicion = i,
        fecha = .mcamp_conj_txt(x$date), audiencia = .mcamp_conj_txt(x$audience),
        estado = .mcamp_conj_estado_envio(x, detalles[[i]], mc),
        enviado_at = if (length(fechas)) fechas[[1]] else NA_character_,
        enviados = if (length(n) && !all(is.na(n))) sum(n, na.rm = TRUE) else NA_integer_,
        grupos = length(mc),
        mc_ids = as.list(vapply(mc, function(m) m$mc_id, "")),
        borrador_at = .mcamp_conj_txt(detalles[[i]]$borrador_at),
        exportado_at = .mcamp_conj_txt(detalles[[i]]$last_export_at)
      )
    }
  }

  # Envíos de Mailchimp fuera del plan, en rondas por día, en el público de su campaña.
  for (c in correos) {
    cid <- .mcamp_conj_txt(c$campaign_id)
    rondas <- fuera$por_campana[[cid]] %||% list()
    if (!length(rondas)) next
    k <- agregar(.mcamp_conj_txt(c$actor))
    for (r in rondas) {
      r$campana_id <- paste0("correo.", cid)
      publicos[[k]]$fuera_del_plan[[length(publicos[[k]]$fuera_del_plan) + 1L]] <- r
    }
  }
  # Dos campañas del mismo público con rondas el mismo día: se juntan en una.
  for (k in names(publicos)) {
    fp <- publicos[[k]]$fuera_del_plan
    if (length(fp) < 2L) next
    dias <- vapply(fp, `[[`, "", "dia")
    # Dos campañas con la misma etiqueta reciben el mismo envío de Mailchimp: se cuenta una vez, por su id.
    publicos[[k]]$fuera_del_plan <- lapply(sort(unique(dias)), function(d) {
      g <- fp[dias == d]
      ids <- unlist(lapply(g, function(r) unlist(r$mc_ids)))
      n <- unlist(lapply(g, function(r) as.integer(unlist(r$enviados_por_id))))
      tit <- unlist(lapply(g, function(r) unlist(r$titulos)))
      unico <- !duplicated(ids)
      n <- n[unico]
      list(dia = d, campanas = sum(unico),
           enviados = if (all(is.na(n))) NA_integer_ else sum(n, na.rm = TRUE),
           titulos = as.list(tit[unico]), mc_ids = as.list(ids[unico]), enviados_por_id = as.list(n),
           campana_id = g[[1]]$campana_id)
    })
  }

  # Sin registro de la app, las rondas ocupan por orden de fecha los envíos del plan (collection_campaigns_por_orden.R).
  fecha_de <- function(id) .mcamp_conj_txt((leidos$envios[[id]] %||% list())$enviado_at)
  registrados <- names(Filter(function(r) .mcamp_conj_txt(r$uso) %in% c("envio", "grupo", "fuera"), registro))
  publicos <- lapply(publicos, .mcamp_conj_por_orden, fecha_de = fecha_de, registrados = registrados)
  # Cada campaña de Mailchimp del público con lo que dice el plan, para conciliarla a mano (collection_campaigns_conciliar.R).
  publicos <- lapply(publicos, function(p) {
    p$mailchimp <- .mcamp_conj_de_mailchimp(p, leidos, registro)
    p
  })

  # Los otros canales, en el público que declaran. Una supervisión por lote de antes se ve como corte de su
  # telefónica y no se lista aquí (decisión de Gonzalo, 2026-12-11).
  for (c in l$campaigns) {
    if (c$tipo %in% c("correo", "supervision") || isTRUE(c$archived)) next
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
  conjunto <- list(ok = TRUE, hoy = format(Sys.Date()), lectura_mailchimp_at = leidos$leido_at,
                   inicio = fuera$inicio, anteriores_al_inicio = fuera$anteriores,
                   de_otro_estudio = fuera$de_otro_estudio,
                   publicos = unname(publicos[orden]), sin_publico_mailchimp = fuera$sin_publico)
  # Qué rindió cada envío y ronda, con las cifras de Monitoreo › Correo (collection_campaigns_efectividad.R).
  .mcamp_efe_aplicar(conjunto, s, registro)
}
