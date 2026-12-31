# =============================================================================
# Material de campo › Correos › «Actualizar quién respondió» (Mailchimp)
#
# Mailchimp no sabe quién terminó la encuesta: el enlace es un recopilador web
# de SurveyMonkey con una variable personalizada (`t` por defecto, o la que la
# campaña declare: collection_mail_enlace.R) que lleva un token aleatorio por
# persona. Para que un recordatorio llegue solo a quien no respondió, esta pieza:
#
#   1. comprueba que la encuesta declare esa variable: si no, SurveyMonkey
#      descarta el token del enlace y nadie podría quedar como «Respondió»;
#   2. lee las respuestas de la encuesta (`custom_variables`) y reconoce el
#      token por su valor, cualquiera sea el nombre de la variable;
#   3. cruza cada token con los destinatarios de la campaña (el token va dentro
#      del enlace personal, `?t=...`, en alguno de sus campos);
#   4. pone una etiqueta («Respondió» por defecto) a esos correos en la
#      audiencia de Mailchimp, por su API, sólo a los suscriptores activos;
#   5. si se pide, los archiva en Mailchimp con su segundo correo
#      (collection_mail_mailchimp_archivo.R).
#
# En Mailchimp, el recordatorio se envía al segmento «no tiene la etiqueta
# Respondió». La etiqueta de Mailchimp es un segmento estático: se agrega en
# lotes de 500 correos con `members_to_add`, sin una llamada por persona.
#
# La clave de Mailchimp vive en el almacén de secretos (`mailchimp_key`), fuera
# del .pulso, como las de SurveyMonkey y Kobo. Nada de esto devuelve correos a
# la UI: solo conteos.
# =============================================================================

.MC_TAG_DEFAULT <- "Respondió"
.MC_BATCH <- 500L
.MC_KEY_RE <- "^[0-9a-f]{32}-[a-z]{2,4}[0-9]{1,3}$"

# Datacenter de la clave: «…-us21» → «us21». La API vive en ese subdominio.
.mc_dc <- function(key) {
  key <- trimws(as.character(key %||% "")[1])
  if (!grepl(.MC_KEY_RE, key)) {
    stop_api(400, "E_MAILCHIMP_TOKEN",
             "La clave de Mailchimp no tiene la forma esperada (32 caracteres, un guion y el servidor, por ejemplo \"…-us21\").")
  }
  sub("^.*-", "", key)
}

#' Una llamada HTTP a la API de Mailchimp. Aislada para poder reemplazarla en
#' los tests (sin red). Devuelve `list(status, body, headers)`; `headers` lleva
#' los nombres en minúscula (basta con `retry-after`).
#' @keywords internal
.mc_http <- function(method, url, key, body = NULL) {
  h <- curl::new_handle()
  curl::handle_setopt(h, customrequest = method, userpwd = paste0("prosecnur:", key), httpauth = 1L,
                      timeout = 60L, connecttimeout = 15L)
  if (!is.null(body)) {
    curl::handle_setheaders(h, "Content-Type" = "application/json")
    curl::handle_setopt(h, copypostfields = jsonlite::toJSON(body, auto_unbox = TRUE))
  }
  res <- curl::curl_fetch_memory(url, handle = h)
  txt <- rawToChar(res$content); Encoding(txt) <- "UTF-8"
  headers <- tryCatch(curl::parse_headers_list(res$headers), error = function(e) list())
  if (length(headers)) names(headers) <- tolower(names(headers))
  list(status = res$status_code,
       body = if (nzchar(txt)) jsonlite::fromJSON(txt, simplifyVector = FALSE) else list(),
       headers = headers)
}

# Pausa entre reintentos. Aislada para que los tests no esperen.
.mc_sleep <- function(seconds) Sys.sleep(seconds)

# Reintentos (1.1): hasta 4 intentos en total ante un error de red, 429 y
# 500/502/503/504. Espera `retry-after` si Mailchimp lo manda (con tope, para
# no colgar un job por un encabezado raro) y si no 1 s, 2 s y 4 s. Los 4xx de
# contenido (400, 401, 403, 404, 422) no se reintentan: repetirlos da lo mismo.
.MC_ATTEMPTS <- 4L
.MC_RETRY_STATUS <- c(429L, 500L, 502L, 503L, 504L)
.MC_BACKOFF <- c(1, 2, 4)
.MC_RETRY_AFTER_MAX <- 60

.mc_retry_wait <- function(res, attempt) {
  ra <- suppressWarnings(as.numeric(as.character((res$headers %||% list())[["retry-after"]] %||% NA)[1]))
  if (!is.na(ra) && ra >= 0) return(min(ra, .MC_RETRY_AFTER_MAX))
  .MC_BACKOFF[[min(attempt, length(.MC_BACKOFF))]]
}

# `raw_errors = TRUE` devuelve `list(status, body)`, también la de un 4xx,
# para que quien llama diga el error con su arreglo (crear una audiencia:
# collection_mail_mailchimp_ruta.R). Los errores de red y los 5xx agotados
# siguen como error.
# `crear = TRUE` es para lo que no se puede repetir (crear una campaña o una
# audiencia): si se corta la respuesta, Mailchimp puede haberla creado y otro
# intento la duplicaría. Solo se repite ante un 429, que Mailchimp rechaza antes
# de procesar; un corte sale como E_MAILCHIMP_SIN_RESPUESTA para que quien llama
# busque si ya existe.
.mc_call <- function(method, path, key, body = NULL, query = list(), raw_errors = FALSE, crear = FALSE) {
  url <- sprintf("https://%s.api.mailchimp.com/3.0%s", .mc_dc(key), path)
  if (length(query)) {
    url <- paste0(url, "?", paste(names(query), vapply(query, function(v) utils::URLencode(as.character(v), reserved = TRUE), ""),
                                  sep = "=", collapse = "&"))
  }
  res <- NULL
  for (attempt in seq_len(.MC_ATTEMPTS)) {
    res <- tryCatch(.mc_http(method, url, key, body), error = function(e) e)
    if (isTRUE(crear) && (inherits(res, "error") || as.integer(res$status) %in% setdiff(.MC_RETRY_STATUS, 429L))) {
      stop_api(502, "E_MAILCHIMP_SIN_RESPUESTA", "Se cortó la conexión con Mailchimp y no se sabe si alcanzó a crearse.")
    }
    last <- attempt == .MC_ATTEMPTS
    if (inherits(res, "error")) {
      # Una página HTML en lugar de JSON: Mailchimp frenó las consultas por un rato (visto el
      # 2026-12-10 tras una lectura larga, con HTTP 503). El texto del parser no le sirve a nadie.
      if (last && grepl("<!DOCTYPE|<html", conditionMessage(res), ignore.case = TRUE)) {
        stop_api(502, "E_MAILCHIMP_API",
                 "Mailchimp frenó las consultas por un rato y respondió con una página en lugar de datos. Vuelve a leer en unos minutos.")
      }
      if (last) {
        stop_api(502, "E_MAILCHIMP_API", paste("No se pudo conectar con Mailchimp:",
                                               gsub("[^[:space:]]+@[^[:space:]]+", "[correo]", conditionMessage(res))))
      }
      .mc_sleep(.MC_BACKOFF[[attempt]])
      next
    }
    if (!last && as.integer(res$status) %in% .MC_RETRY_STATUS) {
      .mc_sleep(.mc_retry_wait(res, attempt))
      next
    }
    break
  }
  if (isTRUE(raw_errors) && res$status < 500L) return(list(status = as.integer(res$status), body = res$body))
  if (res$status %in% c(401L, 403L)) {
    stop_api(400, "E_MAILCHIMP_TOKEN", "Mailchimp rechazó la clave: revisa que esté vigente y completa.")
  }
  if (res$status >= 400L) {
    detalle <- as.character(res$body$detail %||% res$body$title %||% "")[1]
    detalle <- gsub("[^[:space:]]+@[^[:space:]]+", "[correo]", detalle)  # nunca un correo hacia la UI
    stop_api(502, "E_MAILCHIMP_API", sprintf("Mailchimp respondió con un error (HTTP %d). %s", res$status, detalle))
  }
  res$body
}

#' Comprueba la clave contra Mailchimp. @keywords internal
mailchimp_api_ping <- function(key) {
  .mc_call("GET", "/ping", key)
  list(ok = TRUE, provider = "mailchimp", status_code = 200L)
}

#' Audiencias de la cuenta: id, nombre y contactos. @keywords internal
mailchimp_api_lists <- function(key) {
  body <- .mc_call("GET", "/lists", key, query = list(count = 100, fields = "lists.id,lists.name,lists.stats.member_count"))
  lapply(body$lists %||% list(), function(l) list(
    id = as.character(l$id), name = as.character(l$name %||% ""),
    member_count = as.integer(l$stats$member_count %||% NA_integer_)
  ))
}

# Id de la etiqueta (segmento estático) por nombre. Con `create = TRUE` la crea
# si no existe; con `create = FALSE` devuelve NULL.
.mc_tag_id <- function(key, list_id, tag, create = TRUE) {
  body <- .mc_call("GET", sprintf("/lists/%s/segments", list_id), key,
                   query = list(type = "static", count = 1000, fields = "segments.id,segments.name"))
  for (s in body$segments %||% list()) if (identical(as.character(s$name), tag)) return(as.character(s$id))
  if (!isTRUE(create)) return(NULL)
  created <- .mc_call("POST", sprintf("/lists/%s/segments", list_id), key, body = list(name = tag, static_segment = list()))
  as.character(created$id)
}

# «1,500 de 45,078»: el avance de un lote, con separador de miles.
.mc_progress_label <- function(done, total) {
  fmt <- function(x) formatC(as.integer(x), big.mark = ",", format = "d")
  sprintf("Mailchimp: %s de %s", fmt(done), fmt(total))
}

# Agrega correos a la etiqueta en lotes. Devuelve cuántos quedaron etiquetados y
# cuántos no están en la audiencia (Mailchimp no los crea por esta vía).
# `report(done, total)` recibe el avance por lote.
.mc_tag_emails <- function(key, list_id, tag_id, emails, report = NULL) {
  added <- 0L; not_found <- 0L; done <- 0L
  if (!length(emails)) return(list(added = 0L, not_in_audience = 0L))
  for (chunk in split(emails, ceiling(seq_along(emails) / .MC_BATCH))) {
    body <- .mc_call("POST", sprintf("/lists/%s/segments/%s", list_id, tag_id), key,
                     body = list(members_to_add = as.list(unname(chunk))))
    added <- added + as.integer(body$total_added %||% 0L)
    not_found <- not_found + length(body$errors %||% list()) + length(body$members_not_found %||% list())
    done <- done + length(chunk)
    if (is.function(report)) report(done, length(emails))
  }
  list(added = added, not_in_audience = not_found)
}

# Token de la variable (`t` por defecto) dentro de un texto con un enlace
# («…/r/ABC?t=xyz»).
.mc_token_of <- function(x, variable = .CMAIL_ENLACE_VARIABLE_DEFAULT) {
  x <- as.character(x %||% "")
  m <- regmatches(x, regexpr(sprintf("[?&]%s=[A-Za-z0-9_-]{4,}", variable), x))
  # Enlace de Kobo: el campo del formulario en `d[/<raíz>/<variable>]=` (ADR 0150).
  if (!length(m)) return(.cmail_kobo_token_of(x, variable))
  sub(sprintf("^[?&]%s=", variable), "", m[[1]])
}

# Token de una respuesta de SurveyMonkey: el valor de la variable de la campaña
# si es un token de la campaña; si no, el de cualquier otra variable que lo sea
# (la lectura no depende del nombre); si ninguno, el de la variable de la
# campaña tal cual (cuenta como «de otra campaña»), o NA si no trae ninguno.
.mc_response_token <- function(custom_variables, variable, known) {
  cv <- custom_variables %||% list()
  values <- vapply(cv, function(v) .mc_token_of(paste0("?t=", as.character(v %||% "")[1])), "")
  if (!length(values)) return(NA_character_)
  own <- if (variable %in% names(values)) values[[variable]] else NA_character_
  if (!is.na(own) && own %in% known) return(own)
  hit <- values[!is.na(values) & values %in% known]
  if (length(hit)) return(unname(hit[[1]]))
  own
}

# token → correo, a partir de los destinatarios importados en la campaña. El
# token generado por la app (`store$tokens`, collection_mail_enlace.R) manda; sin
# él, el que traiga un enlace de la lista en una columna asociada a un campo.
.mc_token_index <- function(store, template) {
  resolved <- .cmail_recipients_resolve(store, template)
  cols <- unlist(store$mapping$fields %||% list(), use.names = FALSE)
  generated <- store$tokens %||% character(0)
  variable <- .cmail_enlace_variable_of(store)
  idx <- character()
  for (i in resolved$rows) {
    key <- tolower(resolved$email[[i]])
    if (key %in% names(generated)) { idx[[generated[[key]]]] <- key; next }
    for (col in cols) {
      t <- .mc_token_of(store$rows[[col]][[i]], variable)
      if (!is.na(t)) { idx[[t]] <- tolower(resolved$email[[i]]); break }
    }
  }
  list(index = idx, recipients = length(resolved$rows))
}

# ---- «Actualizar quién respondió» -------------------------------------------
# Se parte en dos para el job (1.2): `.mc_sync_prepare` corre en el proceso de
# la API (lee la sesión, valida y resuelve las claves; los errores de entrada
# salen como HTTP 4xx en el acto) y `.mc_sync_run` hace la red (SurveyMonkey y
# Mailchimp) sin tocar la sesión, que el worker callr no tiene.

.mc_sync_prepare <- function(sid, campaign_id = NULL, survey_id = NULL, list_id, tag = .MC_TAG_DEFAULT, dry_run = FALSE,
                             archive = FALSE, mc_key = TRUE) {
  session <- session_get(sid)
  ct <- .cmail_campaign_template_for_session(session, campaign_id)
  store <- .cmail_recipients_load(session, ct$campaign_id)
  plataforma <- .cmail_enlace_plataforma_of(store)
  kobo <- .cmail_enlace_kobo_of(store)
  survey_id <- .mc_survey_id_of(survey_id, plataforma, kobo)
  list_id <- trimws(as.character(list_id %||% "")[1])
  tag <- trimws(as.character(tag %||% .MC_TAG_DEFAULT)[1]); if (is.na(tag) || !nzchar(tag)) tag <- .MC_TAG_DEFAULT
  if (!isTRUE(dry_run) && (is.na(list_id) || !nzchar(list_id))) stop_api(422, "E_COLLECTION_MAIL_SYNC_INPUT", "Elige la audiencia de Mailchimp.")

  if (is.null(store)) {
    stop_api(409, "E_COLLECTION_MAIL_SYNC_NO_RECIPIENTS",
             "Importa primero los destinatarios de la campaña: de ahí sale el enlace personal de cada uno.")
  }
  ti <- .mc_token_index(store, ct$template)
  variable <- .cmail_enlace_variable_of(store)
  if (!length(ti$index)) {
    stop_api(409, "E_COLLECTION_MAIL_SYNC_NO_TOKENS",
             "Ningún destinatario tiene su enlace personal a la encuesta. Genéralo en Contactos › Enlace personal o asocia a un campo la columna con el enlace de cada persona.")
  }
  campaign <- .cmail_campaign_for(session, .collection_current(session), ct$campaign_id)$campaign
  base_tag <- tag
  tag <- .metq_respondio(session, campaign, base_tag)
  # ADR 0161: quien ya respondió en otra ronda del público; "aviso" si una fuente no se pudo leer.
  otras <- .cmail_respondieron_en_otras_rondas(session, ct$campaign_id, store)
  list(
    campaign_id = ct$campaign_id, survey_id = survey_id, list_id = list_id, tag = tag, dry_run = isTRUE(dry_run),
    # Las que excluyen los borradores creados antes: también se ponen, para que un recordatorio ya armado no le
    # llegue a quien respondió (collection_mail_etiquetas.R).
    tags_previas = .metq_respondio_previas(.mseg_get(sid), ct$campaign_id, base_tag, tag),
    # Quien también espera la encuesta de otro público no se archiva: dejaría de recibirla.
    no_archivar = if (isTRUE(archive)) .metq_pendientes_en_otro_publico(session, campaign, store) else character(0),
    archive = isTRUE(archive) && !isTRUE(dry_run),
    variable = variable, plataforma = plataforma,
    index = ti$index, recipients = ti$recipients,
    # Segundo correo de cada persona (correo personal): se archiva con el primero.
    linked = .mc_linked_emails(store),
    # "Siempre reciben" (collection_mail_reglas.R): ni "Respondió" ni archivo.
    siempre = .mreg_siempre_claves(store),
    # ADR 0161: quien ya respondió en otra ronda del público (correo anterior o cualquier canal en Monitoreo).
    otras_rondas = as.character(otras),
    otras_rondas_aviso = attr(otras, "aviso"),
    sm_token = if (identical(plataforma, "surveymonkey")) .connections_token_require("surveymonkey", sid),
    kobo = if (identical(plataforma, "kobo")) .mc_kobo_input(sid, kobo),
    mc_key = if (!isTRUE(dry_run) && isTRUE(mc_key)) .connections_token_require("mailchimp", sid)
  )
}

# Encuesta de la que se leen las respuestas: la pedida o, con Kobo, el
# formulario con que se generaron los enlaces de la campaña.
.mc_survey_id_of <- function(survey_id, plataforma, kobo = NULL) {
  v <- trimws(as.character(survey_id %||% "")[1]); if (is.na(v)) v <- ""
  if (identical(plataforma, "kobo")) {
    if (!nzchar(v)) v <- as.character(kobo$formulario %||% "")[1]
    if (is.na(v) || !nzchar(v)) stop_api(422, "E_COLLECTION_MAIL_SYNC_INPUT", "Elige el formulario de Kobo.")
    return(v)
  }
  if (!nzchar(v)) stop_api(422, "E_COLLECTION_MAIL_SYNC_INPUT", "Elige la encuesta de SurveyMonkey.")
  v
}

# Lo que el worker necesita para leer Kobo: token, servidor y raíz del XForm.
.mc_kobo_input <- function(sid, kobo) {
  conn <- .cmail_kobo_conexion(sid, kobo$perfil, kobo$base_url)
  list(token = conn$token, base_url = conn$base_url, raiz = kobo$raiz %||% "")
}

#' Respuestas de SurveyMonkey en la tabla común de "quién respondió".
#' @return data.frame(token, estado, fecha).
#' @keywords internal
.mc_respuestas_sm <- function(input, report = function(...) invisible(NULL)) {
  variable <- input$variable %||% .CMAIL_ENLACE_VARIABLE_DEFAULT
  report("surveymonkey", percent = 2, message = "Revisando la encuesta en SurveyMonkey...")
  verdict <- .mc_variable_verdict(variable, .mc_survey_variables(input$survey_id, input$sm_token))
  if (!verdict$ok) stop_api(409, "E_COLLECTION_MAIL_SYNC_VARIABLE", verdict$mensaje)
  report("surveymonkey", percent = 5, message = "Leyendo las respuestas de SurveyMonkey...")
  responses <- tryCatch(sm_api_fetch_all_responses_bulk(input$survey_id, input$sm_token)$data,
                        error = function(e) stop_api(502, "E_MAILCHIMP_SYNC_SURVEYMONKEY", paste("No se pudieron leer las respuestas de SurveyMonkey:", conditionMessage(e))))
  known <- names(input$index)
  data.frame(
    token = vapply(responses, function(r) .mc_response_token(r$custom_variables, variable, known), "", USE.NAMES = FALSE),
    estado = vapply(responses, function(r) as.character(r$response_status %||% "")[1], "", USE.NAMES = FALSE),
    fecha = vapply(responses, function(r) as.character(r$date_modified %||% r$date_created %||% "")[1], "", USE.NAMES = FALSE),
    stringsAsFactors = FALSE
  )
}

.mc_sync_run <- function(input, report = function(...) invisible(NULL), activos = NULL) {
  force(input)
  kobo <- identical(input$plataforma, "kobo")
  tab <- if (kobo) .cmail_kobo_respuestas(input, report) else .mc_respuestas_sm(input, report)
  st <- tab$estado
  tk <- tab$token
  completed <- st == "completed"
  has_token <- !is.na(tk)
  in_campaign <- has_token & tk %in% names(input$index)
  emails <- unique(unname(input$index[tk[completed & in_campaign]]))
  # Hora de la primera respuesta completa de cada token (para la prueba de
  # horarios) y quién la dejó a medias sin completarla (no cuenta como respondió).
  fechas <- tab$fecha
  ok_t <- completed & in_campaign & nzchar(fechas)
  # Se compara la hora, no el texto: con Kobo puede venir con zona local (`end`)
  # o en UTC (`_submission_time`). Lo que no se lee como hora queda al final.
  times <- if (any(ok_t)) {
    f <- fechas[ok_t]; k <- tk[ok_t]
    n <- vapply(f, function(x) as.numeric(.mc_parse_time(x)), 0, USE.NAMES = FALSE)
    o <- order(k, is.na(n), n, f)
    primero <- !duplicated(k[o])
    stats::setNames(f[o][primero], k[o][primero])
  } else character(0)
  partial_tokens <- setdiff(unique(tk[st == "partial" & in_campaign]), unique(tk[completed & in_campaign]))
  # ADR 0161: quien respondió en otra ronda del mismo público también cuenta como que respondió: así el correo de
  # esta ronda no le llega. Se marca con su token, como los demás.
  index_min <- tolower(unname(input$index))
  previas <- setdiff(intersect(tolower(input$otras_rondas %||% character(0)), index_min), tolower(emails))
  tokens_previas <- names(input$index)[index_min %in% previas]
  emails <- unique(c(emails, unname(input$index[tokens_previas])))

  out <- list(
    ok = TRUE, campaign_id = input$campaign_id, survey_id = input$survey_id, list_id = input$list_id, tag = input$tag,
    recipients = input$recipients, recipients_with_token = length(input$index),
    plataforma = if (kobo) "kobo" else "surveymonkey",
    # Kobo guarda solo envíos terminados: no hay parciales que contar (ADR 0150).
    registra_parciales = !kobo,
    responses = nrow(tab), completed = sum(completed), partial = sum(st == "partial"),
    # Varias completas del mismo token cuentan una persona; se informan aparte.
    repetidas = sum(completed & in_campaign) - length(unique(tk[completed & in_campaign])),
    without_token = sum(!has_token), from_other_campaign = sum(has_token & !in_campaign),
    respondents = length(emails), pending = length(input$index) - length(emails),
    tagged = 0L, not_in_audience = 0L, dry_run = isTRUE(input$dry_run),
    synced_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z"),
    # Para la marca por contacto (ADR 0112 §3): la aplica el proceso de la API
    # (`.mc_sync_mark`) y la quita antes de responder. Tokens, no correos.
    respondent_tokens = unique(c(tk[completed & in_campaign], tokens_previas)),
    respondieron_otra_ronda = length(previas),
    aviso_otras_rondas = input$otras_rondas_aviso %||% "",
    respondent_times = as.list(stats::setNames(as.character(times), names(times))),
    partial_tokens = partial_tokens,
    partial_people = length(partial_tokens),
    archive = isTRUE(input$archive), archived = 0L, archived_second = 0L, archive_errors = 0L, inactive = 0L
  )
  if (isTRUE(input$dry_run)) return(out)
  linked <- input$linked %||% character(0)
  # Quien "siempre recibe" se marca como que respondió, pero en Mailchimp no se
  # etiqueta ni se archiva: así le llegan los recordatorios.
  siempre <- tolower(input$siempre %||% character(0))
  if (length(siempre)) {
    tk_siempre <- names(input$index)[input$index %in% siempre]
    linked <- linked[!(names(linked) %in% tk_siempre)]
    out$siempre_reciben <- sum(emails %in% siempre)
    emails <- setdiff(emails, siempre)
  }
  linked <- unname(linked[names(linked) %in% tk[completed & in_campaign]])
  res <- .mc_tag_and_archive(input, emails, linked, report, activos = activos)
  out[names(res)] <- res
  # Quien pasó a "Siempre reciben" después de una sincronización conserva la
  # etiqueta de antes, y los recordatorios la excluyen: se la quita.
  if (length(siempre)) {
    out$siempre_desmarcados <- .mreg_untag_emails(input$mc_key, input$list_id,
                                                  .mc_tag_id(input$mc_key, input$list_id, input$tag), siempre)
    for (t in input$tags_previas) .mreg_untag_emails(input$mc_key, input$list_id, .mc_tag_id(input$mc_key, input$list_id, t), siempre)
  }
  out
}

#' Cruza las respuestas de SurveyMonkey con la campaña y etiqueta en Mailchimp a
#' quien respondió (síncrono; la ruta usa el job `collection_mail_mailchimp_sync_submit`).
#'
#' @param survey_id encuesta de SurveyMonkey cuyas respuestas traen la variable `t`.
#' @param list_id audiencia de Mailchimp donde están los destinatarios.
#' @param dry_run TRUE = solo marcar: cuenta y guarda quién respondió en los
#'   contactos, sin tocar Mailchimp ni pedir su clave.
#' @keywords internal
collection_mail_mailchimp_sync <- function(sid, campaign_id = NULL, survey_id = NULL, list_id, tag = .MC_TAG_DEFAULT,
                                           dry_run = FALSE, archive = FALSE) {
  # Se evalúa antes: dentro de `.mc_sync_run` la promesa se forzaría dentro del
  # tryCatch de SurveyMonkey y un error de entrada saldría disfrazado de él.
  input <- .mc_sync_prepare(sid, campaign_id, survey_id, list_id, tag, dry_run, archive = archive)
  .mc_sync_mark(sid, input, .mc_sync_run(input))
}

# Guarda «quién respondió» en el store de la campaña y deja la respuesta sin
# tokens. También con `dry_run` (= solo marcar: lee SurveyMonkey, no toca
# Mailchimp ni pide su clave). Un resultado de error del job pasa tal cual.
.mc_sync_mark <- function(sid, input, out) {
  if (!isTRUE(out$ok)) return(out)
  tokens <- out$respondent_tokens %||% character(0)
  times <- unlist(out$respondent_times %||% list())
  partial <- out$partial_tokens %||% character(0)
  out$respondent_tokens <- NULL; out$respondent_times <- NULL; out$partial_tokens <- NULL
  marked <- .cmail_respuestas_apply(sid, input$campaign_id, tokens, survey_id = input$survey_id,
                                    completo_en = times, parciales = partial, archivados = isTRUE(out$archive))
  out$marcados <- as.integer(marked %||% 0L)
  out
}

# ---- jobs (1.2, 1.3) ---------------------------------------------------------

# Error de dominio dentro de `result_data` (patrón `jobResultDomainError()`): un
# stop_api conserva código y mensaje; cualquier otro error sale como E_INTERNAL
# con su `error_id`, sin el mensaje técnico.
.mc_job_error <- function(e) {
  if (inherits(e, "api_error")) {
    return(list(ok = FALSE, error = list(code = e$code, status = as.integer(e$status %||% 500L),
                                         message = conditionMessage(e), details = e$details)))
  }
  error_id <- .api_error_id()
  message(sprintf("[prosecnur-app] E_INTERNAL %s (mailchimp): %s", error_id, conditionMessage(e)))
  list(ok = FALSE, error = list(code = "E_INTERNAL", status = 500L,
                                message = sprintf("Falló el trabajo con Mailchimp (ref. %s).", error_id),
                                details = list(error_id = error_id)))
}

# Corre un paso de red del worker leyendo su insumo del RDS.
.mc_job_run <- function(input_path, progress_path, run) {
  report <- if (!is.null(progress_path)) job_progress_writer(progress_path) else function(...) invisible(NULL)
  out <- tryCatch(run(readRDS(input_path), report), error = .mc_job_error)
  if (isTRUE(out$ok)) report("done", percent = 100, message = "Listo.")
  out
}

# Lanza el job: el insumo (con las claves y los correos) va a un RDS en
# jobs/inputs que se borra al terminar, en cualquier final. El worker es una
# función top-level con nombre: el bootstrap de jobs.R la vuelve a resolver
# en el namespace fresco. Nunca se serializa la sesión.
.mc_job_submit <- function(sid, kind, runner_name, input, on_complete = NULL) {
  input_path <- job_save_rds(sid, gsub("[^a-z_]", "_", kind), input)
  runner <- get(runner_name, envir = asNamespace("prosecnurapp"), inherits = FALSE)
  attr(runner, "prosecnur_job_function_name") <- runner_name
  # Si el job no llega a existir, nadie correría `on_cleanup`: el insumo (con
  # las claves y los correos) se borra aquí mismo.
  job_id <- tryCatch(
    job_submit(
      sid = sid, kind = kind, func = runner,
      args = list(sid = sid, input_path = input_path),
      on_complete = on_complete,
      on_cleanup = function(j) job_unlink_inputs(input_path)
    ),
    error = function(e) { job_unlink_inputs(input_path); stop(e) }
  )
  list(ok = TRUE, job_id = job_id)
}

#' Worker del job «Actualizar quién respondió» (corre en callr).
#' @param sid sesión (solo para trazabilidad: el worker no lee la sesión).
#' @param input_path RDS de `.mc_sync_prepare`.
#' @keywords internal
collection_mail_mailchimp_sync_job <- function(sid, input_path, progress_path = NULL) {
  .mc_job_run(input_path, progress_path, .mc_sync_run)
}

#' `POST /api/recopiladores/mail-sync`: valida en el acto y lanza el job.
#' @return list(ok, job_id).
#' @keywords internal
collection_mail_mailchimp_sync_submit <- function(sid, campaign_id = NULL, survey_id = NULL, list_id,
                                                  tag = .MC_TAG_DEFAULT, dry_run = FALSE, archive = FALSE) {
  input <- .mc_sync_prepare(sid, campaign_id, survey_id, list_id, tag, dry_run, archive = archive)
  .mc_job_submit(sid, "recopiladores.mail_sync", "collection_mail_mailchimp_sync_job", input,
                 on_complete = .mc_sync_mark_hook(sid, input$campaign_id, input$survey_id))
}

# La marca por contacto se aplica al cosechar, en el proceso de la API. La
# fábrica deja en el closure solo sid, campaña y encuesta: ni las claves ni el
# índice de correos del insumo (que nunca viaja con él al worker).
.mc_sync_mark_hook <- function(sid, campaign_id, survey_id) {
  ctx <- list(campaign_id = campaign_id, survey_id = survey_id)
  function(j) .mc_sync_mark(sid, ctx, j$result_data)
}

# ---- ¿La encuesta recibe la variable de la campaña? ---------------------------

# Nombres de las variables personalizadas que declara la encuesta.
.mc_survey_variables <- function(survey_id, token) {
  details <- tryCatch(sm_api_fetch_survey_details(survey_id, token),
                      error = function(e) stop_api(502, "E_MAILCHIMP_SYNC_SURVEYMONKEY",
                                                   paste("No se pudo leer la encuesta en SurveyMonkey:", conditionMessage(e))))
  names(details$custom_variables %||% list()) %||% character(0)
}

# Veredicto puro: la variable de la campaña contra las de la encuesta. El
# mensaje dice la causa y el arreglo, en las dos direcciones posibles.
.mc_variable_verdict <- function(variable, survey_variables) {
  survey_variables <- as.character(survey_variables %||% character(0))
  if (variable %in% survey_variables) {
    return(list(ok = TRUE, mensaje = sprintf("La encuesta usa la variable \"%s\": se sabrá quién respondió.", variable)))
  }
  quote <- function(x) paste0("\"", x, "\"")
  mensaje <- if (!length(survey_variables)) {
    sprintf(paste("La encuesta no tiene la variable \"%s\", así que SurveyMonkey no guardaría a quién corresponde cada",
                  "respuesta y nadie quedaría como \"Respondió\". En SurveyMonkey, agrégale una variable con el nombre \"%s\"."),
            variable, variable)
  } else {
    otras <- if (length(survey_variables) == 1L) sprintf("la variable %s", quote(survey_variables))
             else paste("las variables", paste(quote(survey_variables), collapse = " y "))
    sprintf(paste("La encuesta usa %s, no \"%s\", así que SurveyMonkey no guardaría a quién corresponde cada respuesta.",
                  "Escribe %s en Contactos › Enlace personal y genera de nuevo los enlaces, o cambia el nombre en",
                  "SurveyMonkey a \"%s\"."),
            otras, variable, quote(survey_variables[[1]]), variable)
  }
  list(ok = FALSE, mensaje = mensaje)
}

#' `GET /api/recopiladores/mail-sync/check`: ¿la encuesta elegida recibe la
#' variable con que la campaña genera los enlaces? Se pregunta antes de enviar.
#' @return list(ok, campaign_id, survey_id, variable, variables_encuesta, coincide, mensaje).
#' @keywords internal
collection_mail_mailchimp_check <- function(sid, campaign_id = NULL, survey_id = NULL) {
  session <- session_get(sid)
  ct <- .cmail_campaign_template_for_session(session, campaign_id)
  store <- .cmail_recipients_load(session, ct$campaign_id)
  plataforma <- .cmail_enlace_plataforma_of(store)
  kobo <- .cmail_enlace_kobo_of(store)
  survey_id <- .mc_survey_id_of(survey_id, plataforma, kobo)
  variable <- .cmail_enlace_variable_of(store)
  if (identical(plataforma, "kobo")) {
    k <- .mc_kobo_input(sid, kobo)
    info <- tryCatch(.cmail_kobo_formulario(survey_id, k$token, k$base_url),
                     error = .cmail_kobo_error("E_MAILCHIMP_SYNC_KOBO", 502, "No se pudo leer el formulario en Kobo:"))
    verdict <- .cmail_kobo_veredicto(variable, info, k$raiz)
    return(list(ok = TRUE, campaign_id = ct$campaign_id, survey_id = survey_id, plataforma = plataforma,
                variable = variable, variables_encuesta = I(info$campos$nombre), anonimo = isTRUE(info$anonimo),
                coincide = verdict$ok, mensaje = verdict$mensaje))
  }
  survey_variables <- .mc_survey_variables(survey_id, .connections_token_require("surveymonkey", sid))
  verdict <- .mc_variable_verdict(variable, survey_variables)
  list(ok = TRUE, campaign_id = ct$campaign_id, survey_id = survey_id, plataforma = plataforma, variable = variable,
       variables_encuesta = I(survey_variables), coincide = verdict$ok, mensaje = verdict$mensaje)
}

#' Lo que la UI necesita para elegir: encuestas de SurveyMonkey y audiencias de
#' Mailchimp, con el estado de cada conexión. Con `campaign_id`, también la
#' encuesta de esa campaña (plataforma y, con Kobo, su formulario: ADR 0150).
#' Los formularios de Kobo se listan aparte (`collection_mail_kobo_forms`),
#' porque cuestan una consulta por perfil. @keywords internal
collection_mail_mailchimp_options <- function(sid, campaign_id = NULL) {
  sm_state <- .connections_token_state("surveymonkey", sid)
  mc_state <- .connections_token_state("mailchimp", sid)
  surveys <- if (nzchar(sm_state$token)) tryCatch(sm_api_list_surveys(sm_state$token, per_page = 50L), error = function(e) NULL) else NULL
  audiences <- if (nzchar(mc_state$token)) tryCatch(mailchimp_api_lists(mc_state$token), error = function(e) NULL) else NULL
  list(
    ok = TRUE,
    surveymonkey = list(connected = nzchar(sm_state$token), error = nzchar(sm_state$token) && is.null(surveys),
                        surveys = lapply(surveys %||% list(), function(s) s[c("id", "title", "response_count")])),
    campana = .mc_options_campana(sid, campaign_id),
    mailchimp = list(connected = nzchar(mc_state$token), masked = mc_state$status$masked_token,
                     error = nzchar(mc_state$token) && is.null(audiences), audiences = audiences %||% list())
  )
}

# Encuesta de la campaña pedida, o NULL sin campaña.
.mc_options_campana <- function(sid, campaign_id) {
  id <- trimws(as.character(campaign_id %||% "")[1])
  if (is.na(id) || !nzchar(id)) return(NULL)
  session <- session_get(sid)
  ct <- .cmail_campaign_template_for_session(session, id)
  c(list(campaign_id = ct$campaign_id), .cmail_enlace_publico(.cmail_recipients_load(session, ct$campaign_id)))
}
