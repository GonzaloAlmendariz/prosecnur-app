# =============================================================================
# Monitoreo › Correo: lectura de Mailchimp (solo GET)
#
# Trae, para cada campaña enviada a la audiencia del estudio, lo que Monitoreo
# necesita para seguir el campo por correo: el reporte agregado, el estado de
# entrega de cada destinatario, quién abrió y quién hizo clic en el enlace de la
# encuesta, las bajas y las quejas; y de la audiencia, los correos que Mailchimp
# ya dio por inválidos (`cleaned`).
#
# La persona se identifica por el token de su enlace personal (`?t=`, o la
# variable que declare la campaña: collection_mail_enlace.R), que viaja en un
# campo de combinación: es la misma llave con la que Monitoreo
# cruza SurveyMonkey contra el universo. Los correos se usan solo en memoria
# para unir la actividad con el destinatario (por `email_id`) y no se guardan
# ni salen de aquí (ADR 0005, ADR 0112).
#
# Usa `.mc_call` y `.mc_job_submit` de `collection_mail_mailchimp.R` (con sus
# reintentos) sin tocarlos. Diseño y contrato:
# `docs/qa/checklist-monitoreo-mailchimp-t3-2026-10-22.md`.
# =============================================================================

.MCM_PAGINA <- 1000L

# Token del enlace personal en cualquier texto. Manda el valor con la forma de
# los tokens que genera la app (10 letras o dígitos), en la variable que sea
# (`t`, `id`…): así una `t` ajena del recopilador (`?t=1&id=<token>`) o otro
# parámetro (`lang=es`) no se toma por la persona. Si no hay ninguno, vale la
# `t` tal cual (enlaces importados con otra forma). En un enlace de Kobo el
# token va en `d[/<raíz>/<campo>]=`, con o sin codificar (ADR 0150), y el
# nombre que cuenta es el del campo.
.mcm_token <- function(texto) {
  texto <- as.character(texto %||% "")[1L]
  if (is.na(texto)) texto <- ""
  pares <- regmatches(texto, gregexpr("[?&][A-Za-z][A-Za-z0-9_]{0,29}=[A-Za-z0-9_-]+", texto))[[1L]]
  nombres <- sub("^[?&]([^=]+)=.*$", "\\1", pares)
  valores <- sub("^[?&][^=]+=", "", pares)
  kobo <- regmatches(texto, gregexpr("[?&]d(\\[|%5[Bb])[^=&]*(\\]|%5[Dd])=[A-Za-z0-9_-]+", texto))[[1L]]
  if (length(kobo)) {
    nombres <- c(nombres, sub("^.*(/|%2[Ff])([A-Za-z0-9_]+)(\\]|%5[Dd])=.*$", "\\2", kobo))
    valores <- c(valores, sub("^[^=]+=", "", kobo))
  }
  if (!length(valores)) return("")
  propios <- valores[grepl("^[A-Za-z0-9]{10}$", valores)]
  if (length(propios)) return(propios[[1L]])
  if ("t" %in% nombres) valores[[match("t", nombres)]] else ""
}

.mcm_token_de_campos <- function(merge_fields) {
  if (!is.list(merge_fields) || !length(merge_fields)) return("")
  for (valor in merge_fields) {
    tk <- .mcm_token(paste(unlist(valor, use.names = FALSE), collapse = " "))
    if (nzchar(tk)) return(tk)
  }
  ""
}

# Un clic cuenta como clic en la encuesta si el enlace es el campo de
# combinación del enlace personal (Mailchimp lo registra como `*|HTML:ENLACE|*`)
# o una URL de SurveyMonkey, de Kobo (Enketo) o con `?t=` o el campo de Kobo
# `d[/…/…]=`; los demás enlaces del correo no.
.mcm_clic_en_encuesta <- function(url) {
  url <- as.character(url %||% "")
  grepl("^\\*\\|.*\\|\\*$", url) ||
    grepl("surveymonkey|kobotoolbox|enketo|[?&]t=|[?&]d(\\[|%5b)", url, ignore.case = TRUE)
}

.mcm_chr <- function(x, default = "") {
  x <- as.character(x %||% default)[1]
  if (is.na(x)) default else x
}

.mcm_int <- function(x) {
  x <- suppressWarnings(as.integer(x %||% 0L)[1])
  if (is.na(x)) 0L else x
}

# Páginas que se piden a la vez. Mailchimp tarda del lado suyo unos 11 ms por
# destinatario en `sent-to` (11 s por página de 1 000, medido el 29/10/2026), y
# las páginas iban una tras otra: 45 120 destinatarios eran ~12 minutos. Mailchimp
# admite 10 conexiones simultáneas por cuenta; se usan 4 para dejar margen.
.MCM_PARALELO <- 4L

# Todas las páginas de un recurso de Mailchimp. La primera dice el total; las
# demás se piden en lotes en paralelo y se juntan en el orden de su `offset`.
.mcm_paginas <- function(key, path, item, fields = NULL, query = list(), avance = NULL) {
  consulta <- function(offset) {
    q <- c(query, list(count = .MCM_PAGINA, offset = offset))
    if (!is.null(fields)) q$fields <- paste0(fields, ",total_items")
    q
  }
  primera <- .mc_call("GET", path, key, query = consulta(0L))
  out <- primera[[item]] %||% list()
  total <- .mcm_int(primera$total_items)
  if (is.function(avance)) avance(length(out), total)
  if (!length(out) || length(out) >= total) return(out)
  pendientes <- seq.int(length(out), total - 1L, by = .MCM_PAGINA)
  for (lote in split(pendientes, ceiling(seq_along(pendientes) / .MCM_PARALELO))) {
    cuerpos <- .mcm_pedir_varias(key, path, lapply(lote, consulta))
    for (k in seq_along(lote)) {
      items <- cuerpos[[k]][[item]] %||% list()
      # Una página corta o un total que cambió dejarían un hueco con pasos fijos:
      # entonces se relee el recurso entero una página tras otra, como antes.
      esperados <- min(.MCM_PAGINA, total - lote[[k]])
      if (length(items) != esperados || !identical(.mcm_int(cuerpos[[k]]$total_items), total)) {
        return(.mcm_paginas_en_serie(key, path, item, consulta, avance))
      }
      out <- c(out, items)
    }
    if (is.function(avance)) avance(length(out), total)
  }
  out
}

# La lectura de siempre: avanza por lo que trae cada página y relee el total.
.mcm_paginas_en_serie <- function(key, path, item, consulta, avance = NULL) {
  out <- list()
  offset <- 0L
  repeat {
    body <- .mc_call("GET", path, key, query = consulta(offset))
    items <- body[[item]] %||% list()
    out <- c(out, items)
    offset <- offset + length(items)
    total <- .mcm_int(body$total_items)
    if (is.function(avance)) avance(offset, total)
    if (!length(items) || offset >= total) break
  }
  out
}

# Varias peticiones GET a la vez. Lo que no vuelve con 200 —error de red, 429,
# 5xx, clave rechazada— se repite con `.mc_call`, que trae los reintentos y el
# error de siempre.
.mcm_pedir_varias <- function(key, path, consultas) {
  if (length(consultas) <= 1L) return(lapply(consultas, function(q) .mc_call("GET", path, key, query = q)))
  respuestas <- .mcm_http_varias(vapply(consultas, function(q) .mcm_url(key, path, q), character(1)), key)
  Map(function(res, q) {
    if (is.list(res) && identical(as.integer(res$status %||% 0L), 200L)) return(res$body)
    .mc_call("GET", path, key, query = q)
  }, respuestas, consultas)
}

# La URL que arma `.mc_call` para un GET.
.mcm_url <- function(key, path, query = list()) {
  url <- sprintf("https://%s.api.mailchimp.com/3.0%s", .mc_dc(key), path)
  if (!length(query)) return(url)
  paste0(url, "?", paste(names(query), vapply(query, function(v) utils::URLencode(as.character(v), reserved = TRUE), ""),
                         sep = "=", collapse = "&"))
}

# GET simultáneos con `curl` (sin fork). Devuelve, por URL y en su orden,
# `list(status, body)` o `NULL` si la red falló.
.mcm_http_varias <- function(urls, key) {
  pool <- curl::new_pool(total_con = length(urls), host_con = length(urls))
  out <- vector("list", length(urls))
  for (i in seq_along(urls)) {
    local({
      j <- i
      h <- curl::new_handle()
      curl::handle_setopt(h, userpwd = paste0("prosecnur:", key), httpauth = 1L, timeout = 60L, connecttimeout = 15L)
      curl::curl_fetch_multi(urls[[j]], handle = h, pool = pool,
        done = function(res) {
          cuerpo <- tryCatch({
            txt <- rawToChar(res$content); Encoding(txt) <- "UTF-8"
            if (nzchar(txt)) jsonlite::fromJSON(txt, simplifyVector = FALSE) else list()
          }, error = function(e) NULL)
          out[j] <<- list(if (is.null(cuerpo)) NULL else list(status = res$status_code, body = cuerpo))
        },
        fail = function(msg) out[j] <<- list(NULL))
    })
  }
  curl::multi_run(pool = pool)
  out
}

# Campañas enviadas a la audiencia, de la más antigua a la más nueva.
.mcm_campanas_enviadas <- function(key, list_id) {
  campos <- paste(
    "campaigns.id", "campaigns.status", "campaigns.send_time", "campaigns.emails_sent",
    "campaigns.settings.title", "campaigns.settings.subject_line",
    "campaigns.recipients.list_id", "campaigns.recipients.segment_opts",
    sep = ","
  )
  todas <- .mcm_paginas(key, "/campaigns", "campaigns", fields = campos,
                        query = list(status = "sent", list_id = list_id, sort_field = "send_time", sort_dir = "ASC"))
  Filter(function(c) identical(.mcm_chr(c$recipients$list_id), list_id), todas)
}

.mcm_etiquetas <- function(key, list_id) {
  segs <- .mcm_paginas(key, sprintf("/lists/%s/segments", list_id), "segments",
                       fields = "segments.id,segments.name", query = list(type = "static"))
  stats::setNames(vapply(segs, function(s) .mcm_chr(s$name), character(1)),
                  vapply(segs, function(s) .mcm_chr(s$id), character(1)))
}

# Etiqueta del público y la excluida, desde las condiciones del segmento.
.mcm_segmento <- function(campana, etiquetas) {
  conds <- campana$recipients$segment_opts$conditions %||% list()
  incluye <- character(0)
  excluye <- character(0)
  for (cond in conds) {
    if (!identical(.mcm_chr(cond$condition_type), "StaticSegment")) next
    nombre <- unname(etiquetas[.mcm_chr(cond$value)])
    nombre <- if (length(nombre) && !is.na(nombre)) nombre else .mcm_chr(cond$value)
    if (identical(.mcm_chr(cond$op), "static_not")) excluye <- c(excluye, nombre) else incluye <- c(incluye, nombre)
  }
  list(etiqueta = paste(incluye, collapse = ", "), excluye = paste(excluye, collapse = ", "))
}

# Firma de un envío: si no cambió desde la última lectura, no se vuelve a leer
# destinatario por destinatario (un envío viejo deja de moverse en pocos días).
.mcm_firma <- function(reporte) {
  paste(
    .mcm_int(reporte$emails_sent), .mcm_int(reporte$bounces$hard_bounces), .mcm_int(reporte$bounces$soft_bounces),
    .mcm_int(reporte$unsubscribed), .mcm_int(reporte$abuse_reports),
    .mcm_int(reporte$opens$opens_total), .mcm_int(reporte$clicks$clicks_total),
    sep = "|"
  )
}

.mcm_resumen_reporte <- function(reporte) {
  list(
    enviados = .mcm_int(reporte$emails_sent),
    rebotes_duros = .mcm_int(reporte$bounces$hard_bounces),
    rebotes_blandos = .mcm_int(reporte$bounces$soft_bounces),
    bajas = .mcm_int(reporte$unsubscribed),
    quejas = .mcm_int(reporte$abuse_reports),
    aperturas_unicas = .mcm_int(reporte$opens$unique_opens),
    aperturas_sin_proxy = .mcm_int(reporte$opens$proxy_excluded_unique_opens %||% reporte$opens$unique_opens),
    clics_unicos = .mcm_int(reporte$clicks$unique_subscriber_clicks %||% reporte$clicks$unique_clicks)
  )
}

.mcm_df <- function(cols) as.data.frame(cols, stringsAsFactors = FALSE)

.mcm_personas_vacias <- function() {
  .mcm_df(list(campaign_id = character(0), token = character(0), entrega = character(0),
               abrio = logical(0), clic = logical(0), clic_at = character(0)))
}

# Destinatarios de un envío con su token, entrega, apertura y clic.
# `tokens_por_correo` (email_id de Mailchimp -> token del estudio, monitoreo_mailchimp_estudio.R): si el correo
# está en una lista del estudio, manda ese token y no el que la ficha tiene hoy (otro estudio pudo reescribirlo).
# El email_id solo se usa aquí: no se guarda.
.mcm_leer_personas <- function(key, campaign_id, avance = NULL, tokens_por_correo = character(0)) {
  destinatarios <- .mcm_paginas(
    key, sprintf("/reports/%s/sent-to", campaign_id), "sent_to",
    fields = "sent_to.email_id,sent_to.status,sent_to.open_count,sent_to.merge_fields",
    avance = avance
  )
  if (!length(destinatarios)) return(.mcm_personas_vacias())
  email_id <- vapply(destinatarios, function(d) .mcm_chr(d$email_id), character(1))
  token <- vapply(destinatarios, function(d) .mcm_token_de_campos(d$merge_fields), character(1))
  del_estudio <- unname(tokens_por_correo[email_id])
  # Un token que ya es del estudio se respeta: el mismo correo puede estar en dos campañas con tokens distintos.
  hay <- !is.na(del_estudio) & nzchar(email_id) & !(token %in% tokens_por_correo)
  token[hay] <- del_estudio[hay]
  personas <- .mcm_df(list(
    campaign_id = rep(campaign_id, length(destinatarios)),
    token = token,
    entrega = vapply(destinatarios, function(d) .mcm_chr(d$status, "sent"), character(1)),
    abrio = vapply(destinatarios, function(d) .mcm_int(d$open_count) > 0L, logical(1)),
    clic = rep(FALSE, length(destinatarios)),
    clic_at = rep("", length(destinatarios))
  ))
  actividad <- .mcm_paginas(key, sprintf("/reports/%s/email-activity", campaign_id), "emails",
                            fields = "emails.email_id,emails.activity")
  for (persona in actividad) {
    clics <- Filter(function(a) identical(.mcm_chr(a$action), "click") && .mcm_clic_en_encuesta(a$url), persona$activity %||% list())
    if (!length(clics)) next
    i <- match(.mcm_chr(persona$email_id), email_id)
    if (is.na(i)) next
    personas$clic[[i]] <- TRUE
    personas$clic_at[[i]] <- min(vapply(clics, function(a) .mcm_chr(a$timestamp), character(1)))
  }
  personas
}

.mcm_leer_bajas <- function(key, campaign_id) {
  filas <- .mcm_paginas(key, sprintf("/reports/%s/unsubscribed", campaign_id), "unsubscribes",
                        fields = "unsubscribes.merge_fields,unsubscribes.timestamp,unsubscribes.reason")
  .mcm_df(list(
    campaign_id = rep(campaign_id, length(filas)),
    token = vapply(filas, function(f) .mcm_token_de_campos(f$merge_fields), character(1)),
    fecha = vapply(filas, function(f) .mcm_chr(f$timestamp), character(1)),
    motivo = vapply(filas, function(f) .mcm_chr(f$reason), character(1))
  ))
}

.mcm_leer_quejas <- function(key, campaign_id) {
  filas <- .mcm_paginas(key, sprintf("/reports/%s/abuse-reports", campaign_id), "abuse_reports",
                        fields = "abuse_reports.merge_fields,abuse_reports.date")
  .mcm_df(list(
    campaign_id = rep(campaign_id, length(filas)),
    token = vapply(filas, function(f) .mcm_token_de_campos(f$merge_fields), character(1)),
    fecha = vapply(filas, function(f) .mcm_chr(f$date), character(1))
  ))
}

.mcm_leer_limpiados <- function(key, list_id) {
  filas <- .mcm_paginas(key, sprintf("/lists/%s/members", list_id), "members",
                        fields = "members.merge_fields,members.last_changed",
                        query = list(status = "cleaned"))
  .mcm_df(list(
    token = vapply(filas, function(f) .mcm_token_de_campos(f$merge_fields), character(1)),
    fecha = vapply(filas, function(f) .mcm_chr(f$last_changed), character(1)),
    motivo = rep("limpiado", length(filas))
  ))
}

#' Lectura completa (worker, sin sesión). `previo` es el snapshot guardado: los
#' envíos cuya firma no cambió se reutilizan tal cual.
#' @keywords internal
#' Si la relectura de un envío ya leído trae otros tokens (menos del 90 % coincide con los guardados),
#' se conservan las filas guardadas: sus tokens son los del momento del envío. La actividad nueva de
#' quienes sí coinciden se suma. Marca el resultado con el atributo `tokens_cambiaron`.
.mcm_conservar_tokens <- function(nuevas, previas, umbral = 0.9) {
  if (!is.data.frame(previas) || !nrow(previas) || !is.data.frame(nuevas) || !nrow(nuevas)) return(nuevas)
  coinciden <- mean(nuevas$token %in% previas$token)
  if (coinciden >= umbral) return(nuevas)
  out <- previas
  i <- match(out$token, nuevas$token)
  hay <- !is.na(i)
  out$abrio[hay] <- out$abrio[hay] | nuevas$abrio[i[hay]]
  out$clic[hay] <- out$clic[hay] | nuevas$clic[i[hay]]
  attr(out, "tokens_cambiaron") <- TRUE
  out
}

.mcm_leer <- function(key, list_id, previo = list(), report = function(...) invisible(NULL),
                      tokens_por_correo = character(0), llaves_del_estudio = character(0), medicion = list()) {
  report("campaigns", percent = 3, message = "Mailchimp: buscando los envíos de la audiencia...")
  campanas <- .mcm_campanas_enviadas(key, list_id)
  etiquetas <- .mcm_etiquetas(key, list_id)
  previos <- previo$envios %||% list()
  previas_personas <- previo$personas %||% .mcm_personas_vacias()
  firma_mapa <- .mcm_firma_mapa(tokens_por_correo)
  llaves <- unique(setdiff(c(llaves_del_estudio, .mcm_llave(unname(tokens_por_correo))), ""))
  envios <- list()
  personas <- list()
  bajas <- list()
  quejas <- list()
  n <- length(campanas)
  for (i in seq_along(campanas)) {
    campana <- campanas[[i]]
    id <- .mcm_chr(campana$id)
    titulo <- .mcm_chr(campana$settings$title)
    base_pct <- 5 + round(85 * (i - 1) / max(1L, n))
    report("campaign", current = i, total = n, percent = base_pct,
           message = sprintf("Mailchimp: envío %d de %d · %s", i, n, titulo))
    reporte <- .mc_call("GET", sprintf("/reports/%s", id), key)
    firma <- .mcm_firma(reporte)
    seg <- .mcm_segmento(campana, etiquetas)
    anterior <- previos[[id]]
    # Lo guardado de un envío cuyos tokens no son los del estudio (otro estudio reescribió la audiencia antes de
    # esa lectura) no se reutiliza: se relee con los tokens por correo.
    # Se relee una sola vez por mapa: un envío de otro estudio ya revisado con este mapa se reutiliza.
    tiene_previas <- !is.null(anterior) && any(previas_personas$campaign_id == id) &&
      (identical(.mcm_chr(anterior$tokens_revisados_con), firma_mapa) ||
         .mcm_tokens_son_del_estudio(previas_personas$token[previas_personas$campaign_id == id], llaves))
    reutiliza <- tiene_previas && identical(.mcm_chr(anterior$firma), firma)
    # Entrega igual y sólo se movieron aperturas o clics: se suma la actividad nueva
    # sin volver a bajar a todos los destinatarios (monitoreo_mailchimp_incremental.R).
    desde <- .mcm_desde(previo$leido_at)
    incremental <- !reutiliza && tiene_previas && nzchar(desde) &&
      identical(.mcm_firma_entrega_guardada(anterior), .mcm_firma_entrega(reporte))
    envios[[id]] <- c(
      list(
        campaign_id = id, titulo = titulo, asunto = .mcm_chr(campana$settings$subject_line),
        enviado_at = .mcm_chr(campana$send_time), etiqueta = seg$etiqueta, excluye = seg$excluye,
        tipo = if (nzchar(seg$excluye)) "recordatorio" else "invitacion",
        firma = firma, firma_entrega = .mcm_firma_entrega(reporte),
        # Con qué mapa correo -> token quedaron revisados sus tokens ("" sin mapa).
        tokens_revisados_con = firma_mapa
      ),
      .mcm_resumen_reporte(reporte)
    )
    # Un envío cuyos destinatarios vinieron de la medición los conserva al reutilizarse (sigue sin aperturas por persona).
    if (reutiliza || incremental) {
      envios[[id]]$destinatarios_de <- anterior$destinatarios_de
      envios[[id]]$medicion_leida_en <- anterior$medicion_leida_en
    }
    if (reutiliza) {
      personas[[id]] <- previas_personas[previas_personas$campaign_id == id, , drop = FALSE]
      bajas[[id]] <- (previo$bajas %||% data.frame())[(previo$bajas$campaign_id %||% character(0)) == id, , drop = FALSE]
      quejas[[id]] <- (previo$quejas %||% data.frame())[(previo$quejas$campaign_id %||% character(0)) == id, , drop = FALSE]
      next
    }
    if (incremental) {
      personas[[id]] <- .mcm_actualizar_personas(key, list_id, id, previas_personas[previas_personas$campaign_id == id, , drop = FALSE], desde,
        tokens_por_correo = tokens_por_correo,
        avance = function(hecho, total) report("campaign", current = i, total = n, percent = base_pct,
          message = sprintf("Mailchimp: envío %d de %d · actividad nueva de %s personas", i, n, format(total, big.mark = ","))))
      bajas[[id]] <- if (.mcm_int(reporte$unsubscribed) > 0L) .mcm_leer_bajas(key, id) else NULL
      quejas[[id]] <- if (.mcm_int(reporte$abuse_reports) > 0L) .mcm_leer_quejas(key, id) else NULL
      next
    }
    personas[[id]] <- .mcm_leer_personas(key, id, tokens_por_correo = tokens_por_correo, avance = function(hecho, total) {
      report("campaign", current = i, total = n, percent = base_pct,
             message = sprintf("Mailchimp: envío %d de %d · %s de %s destinatarios", i, n,
                               format(hecho, big.mark = ","), format(total, big.mark = ",")))
    })
    bajas[[id]] <- if (.mcm_int(reporte$unsubscribed) > 0L) .mcm_leer_bajas(key, id) else NULL
    quejas[[id]] <- if (.mcm_int(reporte$abuse_reports) > 0L) .mcm_leer_quejas(key, id) else NULL
  }
  # El token que se lee hoy es el que tiene la ficha ahora, no el del envío: si otro estudio cargó la
  # misma audiencia con tokens nuevos, releer un envío ya leído lo dejaba fuera del universo
  # (Acredita, dic. 2026: 54,667 destinatarios perdidos). Un envío ya leído conserva sus tokens.
  # Con el mapa de correos del estudio (`tokens_por_correo`) la atribución ya es por correo y manda ella.
  for (id in if (length(tokens_por_correo)) character(0) else names(personas)) {
    previas_del_envio <- previas_personas[previas_personas$campaign_id == id, , drop = FALSE]
    personas[[id]] <- .mcm_conservar_tokens(personas[[id]], previas_del_envio)
    if (isTRUE(attr(personas[[id]], "tokens_cambiaron"))) envios[[id]]$tokens_cambiaron <- TRUE
  }
  # Envíos medidos en Material de campo con los tokens de entonces: si lo leído hoy no es del estudio (otro estudio
  # reescribió las fichas), mandan los destinatarios de la medición (monitoreo_mailchimp_estudio.R).
  for (id in intersect(names(personas), names(medicion %||% list()))) {
    leidas <- personas[[id]]
    if (is.data.frame(leidas) && nrow(leidas) && .mcm_tokens_son_del_estudio(leidas$token, llaves) && length(llaves)) next
    de_medicion <- .mcm_personas_de_medicion(medicion[[id]], id)
    if (is.null(de_medicion)) next
    if (is.data.frame(leidas) && nrow(leidas) && !length(llaves) && mean(leidas$token %in% de_medicion$token) >= 0.5) next
    personas[[id]] <- de_medicion
    envios[[id]]$destinatarios_de <- "medicion"
    envios[[id]]$medicion_leida_en <- .mcm_chr(medicion[[id]]$leido_en)
  }
  report("cleaned", percent = 92, message = "Mailchimp: correos que la audiencia ya dio por inválidos...")
  limpiados <- .mcm_leer_limpiados(key, list_id)
  unir <- function(partes, vacio) {
    partes <- Filter(function(p) is.data.frame(p) && nrow(p), partes)
    if (!length(partes)) return(vacio)
    out <- do.call(rbind, unname(partes))
    rownames(out) <- NULL
    out
  }
  list(
    ok = TRUE,
    schema = "monitoreo_mailchimp_v1",
    list_id = list_id,
    leido_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z"),
    envios = envios,
    personas = unir(personas, .mcm_personas_vacias()),
    bajas = unir(bajas, .mcm_df(list(campaign_id = character(0), token = character(0), fecha = character(0), motivo = character(0)))),
    quejas = unir(quejas, .mcm_df(list(campaign_id = character(0), token = character(0), fecha = character(0)))),
    limpiados = limpiados
  )
}

#' Worker del job «Actualizar desde Mailchimp» (corre en callr).
#' @param sid sesión (solo para trazabilidad: el worker no lee la sesión).
#' @param input_path RDS con la clave, la audiencia y el snapshot previo.
#' @keywords internal
monitoreo_mailchimp_sync_job <- function(sid, input_path, progress_path = NULL) {
  .mc_job_run(input_path, progress_path, function(input, report) {
    .mcm_leer(input$mc_key, input$list_id, previo = input$previo %||% list(), report = report,
              tokens_por_correo = input$tokens_por_correo %||% character(0),
              llaves_del_estudio = input$llaves_del_estudio %||% character(0), medicion = input$medicion %||% list())
  })
}
