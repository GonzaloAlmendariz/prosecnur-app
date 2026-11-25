# =============================================================================
# Material de campo › Correo › Seguimiento: lectura para la medición de envíos.
#
# Solo GET. Trae de Mailchimp, para cada campaña pedida:
#   - el reporte "sent-to": quién la recibió, identificado por el token de su
#     enlace personal (campo de combinación, como en Monitoreo) y por qué
#     dirección (institucional o personal, por el dominio del correo);
#   - la actividad de correo: la hora de cada clic en el enlace de la encuesta.
# Y de SurveyMonkey, la hora de cada completa con el token del enlace.
#
# Los correos se usan solo en memoria para unir la actividad con el destinatario
# y para clasificar la dirección; no se guardan ni salen de aquí (ADR 0005,
# ADR 0112). El worker corre en callr y devuelve tablas por token.
# =============================================================================

.MMED_RELEER_DIAS <- 10

# ISO 8601 de Mailchimp o SurveyMonkey, vectorizado.
.mmed_tiempos <- function(x) {
  x <- as.character(x)
  x[is.na(x)] <- ""
  x <- sub("Z$", "+0000", sub("([+-][0-9]{2}):([0-9]{2})$", "\\1\\2", x))
  as.POSIXct(x, format = "%Y-%m-%dT%H:%M:%S%z", tz = "UTC")
}

.mmed_dominio <- function(correo) tolower(sub("^.*@", "", as.character(correo)))

#' Dominios institucionales: los pedidos o, sin ellos, el más frecuente entre
#' los destinatarios y los que comparten su nombre (pucp.edu.pe y pucp.pe).
#' @keywords internal
.mmed_dominios_inferir <- function(dominios_vistos, pedidos = character(0)) {
  pedidos <- tolower(trimws(as.character(unlist(pedidos))))
  pedidos <- pedidos[nzchar(pedidos)]
  if (length(pedidos)) return(pedidos)
  d <- dominios_vistos[nzchar(dominios_vistos)]
  if (!length(d)) return(character(0))
  top <- names(sort(table(d), decreasing = TRUE))[1]
  raiz <- strsplit(top, ".", fixed = TRUE)[[1]][1]
  unique(c(top, unique(d[startsWith(d, paste0(raiz, "."))])))
}

# Una campaña: destinatarios y clics en la encuesta, por token.
.mmed_leer_campana <- function(key, id, avance = NULL) {
  dest <- .mcm_paginas(key, sprintf("/reports/%s/sent-to", id), "sent_to",
                       fields = "sent_to.email_id,sent_to.email_address,sent_to.merge_fields", avance = avance)
  email_id <- vapply(dest, function(d) .mcm_chr(d$email_id), character(1))
  token <- vapply(dest, function(d) .mcm_token_de_campos(d$merge_fields), character(1))
  dominio <- .mmed_dominio(vapply(dest, function(d) .mcm_chr(d$email_address), character(1)))
  act <- .mcm_paginas(key, sprintf("/reports/%s/email-activity", id), "emails", fields = "emails.email_id,emails.activity")
  ct <- character(0); cid <- character(0)
  for (persona in act) {
    clics <- Filter(function(a) identical(.mcm_chr(a$action), "click") && .mcm_clic_en_encuesta(a$url), persona$activity %||% list())
    if (!length(clics)) next
    ct <- c(ct, vapply(clics, function(a) .mcm_chr(a$timestamp), character(1)))
    cid <- c(cid, rep(.mcm_chr(persona$email_id), length(clics)))
  }
  i <- match(cid, email_id)
  list(
    recibidos = data.frame(token = token, dominio = dominio, stringsAsFactors = FALSE),
    clics = data.frame(token = token[i], dominio = dominio[i], t = as.numeric(.mmed_tiempos(ct)), stringsAsFactors = FALSE)
  )
}

# Completas de SurveyMonkey: la primera de cada token.
.mmed_leer_completas_sm <- function(token_sm, encuestas, variable) {
  filas <- lapply(encuestas, function(sid) {
    rs <- tryCatch(sm_api_fetch_all_responses_bulk(sid, token_sm)$data,
                   error = function(e) stop_api(502, "E_MAIL_MEDICION_SURVEYMONKEY",
                                                paste("No se pudieron leer las respuestas de SurveyMonkey:", conditionMessage(e))))
    if (!length(rs)) return(NULL)
    st <- vapply(rs, function(r) .mcm_chr(r$response_status), character(1))
    tk <- vapply(rs, function(r) .mcm_token(paste0("?", variable, "=", .mcm_chr(r$custom_variables[[variable]]))), character(1))
    fin <- vapply(rs, function(r) .mcm_chr(r$date_modified %||% r$date_created), character(1))
    data.frame(token = tk, fin = as.numeric(.mmed_tiempos(fin)), estado = st, stringsAsFactors = FALSE)
  })
  d <- do.call(rbind, Filter(Negate(is.null), filas))
  if (is.null(d) || !nrow(d)) return(data.frame(token = character(0), fin = numeric(0)))
  d <- d[d$estado == "completed" & nzchar(d$token) & !is.na(d$fin), , drop = FALSE]
  d <- d[order(d$fin), , drop = FALSE]
  d[!duplicated(d$token), c("token", "fin"), drop = FALSE]
}

#' Lectura completa (worker). `input`: key, list_id, campanas (ids a leer),
#' sm_token, encuestas, variable.
#' @keywords internal
.mmed_leer_run <- function(input, report = function(...) invisible(NULL)) {
  key <- input$key
  report("catalogo", percent = 2, message = "Leyendo las campañas enviadas en Mailchimp...")
  cat_raw <- .mcm_campanas_enviadas(key, input$list_id)
  catalogo <- lapply(cat_raw, function(c) list(
    id = .mcm_chr(c$id), titulo = .mcm_chr(c$settings$title), asunto = .mcm_chr(c$settings$subject_line),
    enviado = .mcm_chr(c$send_time), enviados = .mcm_int(c$emails_sent)))
  ids_cat <- vapply(catalogo, function(c) c$id, "")
  # Además de las pedidas, todo envío del catálogo (invitación o recordatorio, por su título) que no se
  # leyó o que salió hace poco: así un recordatorio nuevo entra al rendimiento sin configurarlo.
  envio <- .mmed_es_envio(vapply(catalogo, function(c) c$titulo, ""))
  reciente <- vapply(catalogo, function(c) {
    t <- .mmed_tiempos(c$enviado); !is.na(t) && difftime(Sys.time(), t, units = "days") < .MMED_RELEER_DIAS
  }, TRUE)
  extra <- ids_cat[envio & (isTRUE(input$todas) | reciente | !ids_cat %in% unlist(input$leidas))]
  ids <- intersect(unique(c(unlist(input$campanas), extra)), ids_cat)
  campanas <- list()
  for (k in seq_along(ids)) {
    id <- ids[[k]]
    report("campanas", percent = 5 + round(80 * (k - 1) / max(1, length(ids))),
           message = sprintf("Destinatarios y clics de la campaña %d de %d...", k, length(ids)))
    campanas[[id]] <- .mmed_leer_campana(key, id)
  }
  completas <- NULL
  if (length(input$encuestas) && nzchar(input$sm_token %||% "")) {
    report("completas", percent = 88, message = "Leyendo las completas de SurveyMonkey...")
    completas <- .mmed_leer_completas_sm(input$sm_token, unlist(input$encuestas), input$variable %||% .CMAIL_ENLACE_VARIABLE_DEFAULT)
  }
  list(ok = TRUE, catalogo = catalogo, campanas = campanas, completas = completas,
       leido_en = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))
}

#' Worker del job "Leer envíos y completas" (callr). @keywords internal
collection_mail_medicion_leer_job <- function(sid, input_path, progress_path = NULL) {
  .mc_job_run(input_path, progress_path, .mmed_leer_run)
}
