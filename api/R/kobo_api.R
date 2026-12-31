# Cliente minimo para KoboToolbox API v2 usado por Monitoreo.

kobo_api_default_base_url <- function() {
  "https://kf.kobotoolbox.org"
}

.kobo_api_trim_base_url <- function(base_url = NULL) {
  base <- as.character(base_url %||% kobo_api_default_base_url())[1]
  if (!nzchar(base)) base <- kobo_api_default_base_url()
  sub("/+$", "", base)
}

# Timeouts del transporte Kobo (unidad 3.8): antes el handle iba sin timeout
# y un socket colgado dejaba el sync infinito. Overridables por env.
.kobo_api_timeout_seconds <- function(value = Sys.getenv("PROSECNUR_KOBO_TIMEOUT_SECONDS", unset = ""),
                                      default = 120,
                                      min_seconds = 5,
                                      max_seconds = 600) {
  seconds <- suppressWarnings(as.numeric(value %||% default))
  if (!is.finite(seconds) || seconds <= 0) seconds <- default
  min(max_seconds, max(min_seconds, seconds))
}

.kobo_api_connect_timeout_seconds <- function(timeout_seconds = .kobo_api_timeout_seconds(),
                                              value = Sys.getenv("PROSECNUR_KOBO_CONNECT_TIMEOUT_SECONDS", unset = "")) {
  timeout_seconds <- .kobo_api_timeout_seconds(timeout_seconds)
  seconds <- suppressWarnings(as.numeric(value %||% min(10, timeout_seconds)))
  if (!is.finite(seconds) || seconds <= 0) seconds <- min(10, timeout_seconds)
  min(timeout_seconds, max(1, seconds))
}

.kobo_api_new_handle <- function() {
  h <- curl::new_handle()
  timeout <- .kobo_api_timeout_seconds()
  curl::handle_setopt(
    h,
    timeout = timeout,
    connecttimeout = .kobo_api_connect_timeout_seconds(timeout)
  )
  h
}

.kobo_api_auth_handle <- function(token) {
  h <- .kobo_api_new_handle()
  curl::handle_setheaders(h,
    "Authorization" = paste("Token", token),
    "Accept" = "application/json"
  )
  h
}

# Seam de transporte GET (mockeable en tests, sin red).
.kobo_api_http_fetch <- function(url, handle) {
  curl::curl_fetch_memory(url, handle = handle)
}

# Seam de espera entre reintentos (mockeable en tests).
.kobo_api_retry_sleep <- function(seconds) {
  seconds <- suppressWarnings(as.numeric(seconds)[1])
  if (is.finite(seconds) && seconds > 0) Sys.sleep(min(seconds, 30))
  invisible(NULL)
}

# GET con reintento simple (max 2 reintentos) para la paginacion de datos:
# reintenta errores de transporte (socket/timeout) y HTTP 429/5xx; los 4xx
# de auth/no-encontrado no se reintentan. Los POST/PATCH (import/deploy) no
# pasan por aca: no son idempotentes.
.kobo_api_fetch_with_retry <- function(url, build_handle, max_retries = 2L) {
  attempt <- 0L
  repeat {
    res <- tryCatch(.kobo_api_http_fetch(url, build_handle()), error = function(e) e)
    transient <- inherits(res, "error") ||
      as.integer(res$status_code) %in% c(429L, 500L, 502L, 503L, 504L)
    if (!isTRUE(transient)) return(res)
    if (attempt >= max_retries) {
      if (inherits(res, "error")) stop(res)
      return(res)
    }
    attempt <- attempt + 1L
    .kobo_api_retry_sleep(attempt)
  }
}

.kobo_api_fetch_json <- function(url, token) {
  if (!nzchar(token)) stop_api(400, "E_KOBO_TOKEN", "Falta el token de KoboToolbox.")
  if (!requireNamespace("curl", quietly = TRUE)) {
    stop("El paquete R 'curl' no está instalado.", call. = FALSE)
  }
  if (!requireNamespace("jsonlite", quietly = TRUE)) {
    stop("El paquete R 'jsonlite' no está instalado.", call. = FALSE)
  }

  res <- .kobo_api_fetch_with_retry(url, function() .kobo_api_auth_handle(token))
  body <- rawToChar(res$content)
  Encoding(body) <- "UTF-8"

  # Tipados, y no por prolijidad: un `stop()` crudo aquí llega al cliente como
  # E_INTERNAL con una referencia hexadecimal, porque `handle_api_error` se
  # traga a propósito el mensaje de los errores sin tipo —puede filtrar rutas
  # del sistema—. Medido el 2026-07-30 en telefónico: el catálogo de Kobo
  # respondía «Error interno del servidor (ref. 286B7740)» cuando lo que
  # pasaba era que el token no tenía permiso para listar. El diagnóstico
  # existía y se perdía en el camino. Es el mismo patrón que SurveyMonkey ya
  # aplica en `.sm_mb_stop_catalog_api_error`.
  if (res$status_code == 401L || res$status_code == 403L) {
    stop_api(401, "E_KOBO_TOKEN_REJECTED", "Token rechazado por KoboToolbox. Verifica permisos y servidor.")
  }
  if (res$status_code == 404L) {
    stop_api(404, "E_KOBO_NOT_FOUND", "Proyecto Kobo no encontrado. Verifica el asset UID.")
  }
  if (res$status_code >= 400L) {
    stop(sprintf("KoboToolbox devolvió HTTP %d: %s", res$status_code, body), call. = FALSE)
  }

  # **El ultimo escalon del mismo patron, y estaba sin cubrir.** Este archivo ya
  # tipa el 401, el 403 y el 404 porque un `stop()` crudo llega al cliente como
  # «Error interno del servidor (ref. …)». El parseo quedaba fuera: un 200 con
  # HTML —un portal cautivo, un proxy corporativo— reventaba aqui y salia con
  # esa misma referencia hexadecimal, sin decir que lo que llego no era JSON.
  #
  # Y un cuerpo vacio no es un fallo: es un 204 o un DELETE, y devuelve lista.
  if (!nzchar(trimws(body))) return(list())
  tryCatch(
    jsonlite::fromJSON(body, simplifyVector = FALSE),
    error = function(e) {
      stop_api(502, "E_KOBO_RESPUESTA_ILEGIBLE",
               paste0("KoboToolbox respondió algo que la app no pudo leer. ",
                      "Suele deberse a la red: un portal de acceso o un filtro de la institución. ",
                      "Detalle: ", conditionMessage(e)))
    }
  )
}

.kobo_api_request_json <- function(url,
                                   token,
                                   method = "GET",
                                   form = NULL,
                                   json_body = NULL,
                                   fail = TRUE) {
  if (!nzchar(token)) stop_api(400, "E_KOBO_TOKEN", "Falta el token de KoboToolbox.")
  if (!requireNamespace("curl", quietly = TRUE)) {
    stop("El paquete R 'curl' no está instalado.", call. = FALSE)
  }
  if (!requireNamespace("jsonlite", quietly = TRUE)) {
    stop("El paquete R 'jsonlite' no está instalado.", call. = FALSE)
  }

  h <- .kobo_api_auth_handle(token)
  method <- toupper(as.character(method %||% "GET")[1])
  if (!identical(method, "GET")) curl::handle_setopt(h, customrequest = method)
  if (!is.null(form)) {
    curl::handle_setform(h, .list = form)
  } else if (!is.null(json_body)) {
    body <- jsonlite::toJSON(json_body, auto_unbox = TRUE, null = "null")
    curl::handle_setheaders(h,
      "Authorization" = paste("Token", token),
      "Accept" = "application/json",
      "Content-Type" = "application/json"
    )
    curl::handle_setopt(h, postfields = body)
  }
  # Por el MISMO wrapper que el resto del cliente: `curl::curl_fetch_memory`
  # directo aqui dejaba esta puerta fuera del mock de las pruebas, asi que su
  # manejo de errores no lo cubria nadie.
  res <- .kobo_api_http_fetch(url, h)
  body <- rawToChar(res$content)
  Encoding(body) <- "UTF-8"
  # **Un 200 con cuerpo ILEGIBLE no es una respuesta vacia.** El `NULL` del
  # parseo se leia aguas abajo como «Kobo no devolvio envios», o sea CERO
  # respuestas — y eso, en mitad de una jornada de campo, es la cifra mas cara
  # que esta app puede dar por buena. Pasa de verdad: un portal cautivo o un
  # proxy corporativo contestan 200 con HTML.
  #
  # El cuerpo vacio SI es legitimo (un DELETE, un 204) y sigue dando `NULL` sin
  # ruido. Lo que se separa es «no habia nada» de «habia algo y no se entiende».
  ilegible <- ""
  parsed <- if (nzchar(body)) {
    tryCatch(jsonlite::fromJSON(body, simplifyVector = FALSE),
             error = function(e) { ilegible <<- conditionMessage(e); NULL })
  } else {
    NULL
  }
  ok <- res$status_code < 400L
  if (ok && nzchar(ilegible) && isTRUE(fail)) {
    stop_api(502, "E_KOBO_RESPUESTA_ILEGIBLE",
             paste0("KoboToolbox respondió algo que la app no pudo leer. ",
                    "Suele deberse a la red: un portal de acceso o un filtro de la institución. ",
                    "Detalle: ", ilegible))
  }
  if (!ok && isTRUE(fail)) {
    # Mismo motivo que en `.kobo_api_fetch_json`: si no se tipa, el diagnóstico
    # se pierde y al cliente le llega E_INTERNAL.
    if (res$status_code == 401L || res$status_code == 403L) {
      stop_api(401, "E_KOBO_TOKEN_REJECTED", "Token rechazado por KoboToolbox. Verifica permisos y servidor.")
    }
    if (res$status_code == 404L) {
      stop_api(404, "E_KOBO_NOT_FOUND", "El formulario no existe en KoboToolbox o tu cuenta no tiene acceso. Revisa el servidor y la cuenta en Ajustes.")
    }
    stop(sprintf("KoboToolbox devolvió HTTP %d: %s", res$status_code, body), call. = FALSE)
  }
  list(ok = ok, status_code = as.integer(res$status_code), body = body, parsed = parsed, url = url)
}

.kobo_api_absolute_url <- function(url, base_url = kobo_api_default_base_url()) {
  value <- as.character(url %||% "")[1]
  if (!nzchar(value)) return("")
  if (grepl("^https?://", value, ignore.case = TRUE)) return(value)
  paste0(.kobo_api_trim_base_url(base_url), "/", sub("^/+", "", value))
}

.kobo_api_query_json <- function(query = NULL) {
  if (is.null(query)) return("")
  if (is.character(query)) {
    value <- trimws(as.character(query)[1])
    return(ifelse(is.na(value), "", value))
  }
  if (!is.list(query)) return("")
  if (!requireNamespace("jsonlite", quietly = TRUE)) {
    stop("El paquete R 'jsonlite' no está instalado.", call. = FALSE)
  }
  as.character(jsonlite::toJSON(query, auto_unbox = TRUE, null = "null"))
}

kobo_api_asset_data_url <- function(asset_uid,
                                    base_url = kobo_api_default_base_url(),
                                    page = 1L,
                                    page_size = 1000L,
                                    query = NULL,
                                    fields = NULL) {
  uid <- trimws(as.character(asset_uid %||% "")[1])
  if (!nzchar(uid)) stop("Falta el asset UID de Kobo.", call. = FALSE)
  page <- suppressWarnings(as.integer(page %||% 1L))
  page_size <- suppressWarnings(as.integer(page_size %||% 1000L))
  if (!is.finite(page) || page < 1L) page <- 1L
  if (!is.finite(page_size) || page_size < 1L) page_size <- 1000L
  page_size <- min(page_size, 1000L)
  start <- as.integer((page - 1L) * page_size)
  query_json <- .kobo_api_query_json(query)
  query_part <- if (nzchar(query_json)) {
    paste0("&query=", utils::URLencode(query_json, reserved = TRUE))
  } else {
    ""
  }
  # Solo esas columnas, como lista JSON: `fields=["_id","_uuid"]`.
  if (length(fields)) {
    query_part <- paste0(query_part, "&fields=", utils::URLencode(as.character(jsonlite::toJSON(as.character(fields))), reserved = TRUE))
  }
  sprintf(
    "%s/api/v2/assets/%s/data/?format=json&start=%d&limit=%d%s",
    .kobo_api_trim_base_url(base_url),
    utils::URLencode(uid, reserved = TRUE),
    start,
    page_size,
    query_part
  )
}

kobo_api_validate_import_response <- function(payload, stage = c("accepted", "completed")) {
  stage <- match.arg(stage)
  errors <- character(0)
  if (!is.list(payload)) {
    return(list(ok = FALSE, stage = stage, errors = "response_not_object", asset_uid = "", status_url = ""))
  }
  status <- tolower(trimws(as.character(payload$status %||% payload$state %||% "")[1]))
  status_url <- .kobo_api_absolute_url(
    payload$url %||% payload$detail_url %||% payload$status_url,
    kobo_api_default_base_url()
  )
  asset_uid <- kobo_api_import_asset_uid(payload)
  failed <- status %in% c("error", "failed", "failure")
  if (failed) errors <- c(errors, "provider_reported_failure")
  if (identical(stage, "accepted") && !nzchar(status_url) && !nzchar(asset_uid)) {
    errors <- c(errors, "missing_status_or_asset_reference")
  }
  if (identical(stage, "completed") && !failed && !nzchar(asset_uid)) {
    errors <- c(errors, "missing_created_asset_uid")
  }
  list(
    ok = !length(errors),
    stage = stage,
    status = status,
    status_url = status_url,
    asset_uid = asset_uid,
    errors = unname(errors)
  )
}

kobo_api_validate_deploy_response <- function(payload, asset_uid = "") {
  errors <- character(0)
  if (!is.list(payload)) {
    return(list(ok = FALSE, errors = "response_not_object", active = NA, asset_uid = ""))
  }
  observed_uid <- trimws(as.character(
    payload$uid %||% payload$asset_uid %||% payload$asset$uid %||% ""
  )[1])
  expected_uid <- trimws(as.character(asset_uid %||% "")[1])
  if (nzchar(expected_uid) && nzchar(observed_uid) && !identical(expected_uid, observed_uid)) {
    errors <- c(errors, "asset_uid_mismatch")
  }
  active_raw <- payload$active %||% payload$deployment__active %||%
    (payload$deployment %||% list())$active
  active <- if (is.null(active_raw) || !length(active_raw)) {
    NA
  } else if (is.logical(active_raw)) {
    isTRUE(active_raw[[1]])
  } else {
    tolower(trimws(as.character(active_raw[[1]]))) %in% c("true", "1", "active", "deployed")
  }
  if (identical(active, FALSE)) errors <- c(errors, "deployment_not_active")
  list(ok = !length(errors), errors = unname(errors), active = active, asset_uid = observed_uid)
}

kobo_api_import_xlsform <- function(path,
                                    token,
                                    base_url = kobo_api_default_base_url(),
                                    destination = "",
                                    library = FALSE) {
  if (!file.exists(path)) stop("No existe el XLSForm a subir a Kobo.", call. = FALSE)
  endpoints <- c("/api/v2/imports/", "/imports/")
  errors <- character(0)
  for (endpoint in endpoints) {
    form <- list(
      file = curl::form_file(path),
      library = if (isTRUE(library)) "true" else "false"
    )
    destination <- trimws(as.character(destination %||% "")[1])
    if (nzchar(destination)) form$destination <- destination
    url <- paste0(.kobo_api_trim_base_url(base_url), endpoint)
    res <- .kobo_api_request_json(url, token, method = "POST", form = form, fail = FALSE)
    if (isTRUE(res$ok)) {
      parsed <- res$parsed %||% list()
      validation <- kobo_api_validate_import_response(parsed, stage = "accepted")
      if (!isTRUE(validation$ok)) {
        stop(
          paste("Kobo devolvió una respuesta de importación no valida:", paste(validation$errors, collapse = ", ")),
          call. = FALSE
        )
      }
      parsed$endpoint_url <- url
      return(parsed)
    }
    errors <- c(errors, sprintf("%s HTTP %s: %s", endpoint, res$status_code, res$body))
    if (!res$status_code %in% c(404L, 405L)) break
  }
  stop(paste("Kobo no aceptó la importación XLSForm.", paste(errors, collapse = " | ")), call. = FALSE)
}

kobo_api_poll_import <- function(import_payload,
                                 token,
                                 base_url = kobo_api_default_base_url(),
                                 max_tries = 20L,
                                 delay_sec = 1) {
  payload <- import_payload %||% list()
  status_url <- .kobo_api_absolute_url(
    payload$url %||% payload$detail_url %||% payload$status_url %||% payload$uid %||% payload$id,
    base_url
  )
  if (!nzchar(status_url)) return(payload)
  max_tries <- max(1L, suppressWarnings(as.integer(max_tries %||% 20L)))
  for (i in seq_len(max_tries)) {
    res <- .kobo_api_request_json(status_url, token, method = "GET", fail = FALSE)
    if (isTRUE(res$ok) && is.list(res$parsed)) {
      payload <- res$parsed
      payload$status_url <- status_url
      status <- tolower(as.character(payload$status %||% payload$state %||% "")[1])
      asset_uid <- kobo_api_import_asset_uid(payload)
      if (nzchar(asset_uid) || status %in% c("complete", "completed", "success", "successful", "done", "error", "failed", "failure")) {
        validation <- kobo_api_validate_import_response(payload, stage = "completed")
        if (!isTRUE(validation$ok)) {
          stop(
            paste("Kobo devolvió un resultado de importación no válido:", paste(validation$errors, collapse = ", ")),
            call. = FALSE
          )
        }
        return(payload)
      }
    }
    if (i < max_tries) Sys.sleep(delay_sec)
  }
  payload
}

kobo_api_import_asset_uid <- function(payload) {
  if (is.null(payload) || !is.list(payload)) return("")
  first_uid <- function(x) {
    if (!is.list(x) || !length(x) || !is.list(x[[1]])) return(NULL)
    x[[1]]$uid %||% x[[1]]$asset_uid %||% NULL
  }
  candidates <- c(
    payload$asset_uid,
    payload$assetUid,
    payload$asset$uid,
    first_uid(payload$messages$created %||% list()),
    first_uid(payload$messages$updated %||% list())
  )
  out <- trimws(as.character(unlist(candidates, use.names = FALSE)))
  out <- out[!is.na(out) & nzchar(out)]
  if (length(out)) out[[1]] else ""
}

kobo_api_deploy_asset <- function(asset_uid,
                                  token,
                                  base_url = kobo_api_default_base_url(),
                                  version_id = "") {
  uid <- trimws(as.character(asset_uid %||% "")[1])
  if (!nzchar(uid)) stop("Falta asset UID para desplegar en Kobo.", call. = FALSE)
  url <- sprintf(
    "%s/api/v2/assets/%s/deployment/",
    .kobo_api_trim_base_url(base_url),
    utils::URLencode(uid, reserved = TRUE)
  )
  form <- list(active = "true")
  version_id <- trimws(as.character(version_id %||% "")[1])
  if (nzchar(version_id)) form$version_id <- version_id
  res <- .kobo_api_request_json(url, token, method = "POST", form = form, fail = FALSE)
  if (!isTRUE(res$ok) && res$status_code == 405L) {
    res <- .kobo_api_request_json(url, token, method = "PATCH", form = form, fail = TRUE)
  } else if (!isTRUE(res$ok)) {
    res <- .kobo_api_request_json(url, token, method = "POST", form = form, fail = TRUE)
  }
  payload <- res$parsed %||% list(ok = TRUE)
  validation <- kobo_api_validate_deploy_response(payload, asset_uid = uid)
  if (!isTRUE(validation$ok)) {
    stop(
      paste("Kobo devolvió una respuesta de despliegue no valida:", paste(validation$errors, collapse = ", ")),
      call. = FALSE
    )
  }
  payload
}

#' URL administrativa del proyecto en Kobo.
#'
#' Es la pantalla de gestión del asset, no un formulario de captura: sirve para
#' "abrir el proyecto en Kobo" y nunca debe viajar como `survey_url` ni recibir
#' parámetros `d[]`. Ver [capture_url_issue()].
kobo_api_asset_url <- function(asset_uid,
                               base_url = kobo_api_default_base_url()) {
  uid <- trimws(as.character(asset_uid %||% "")[1])
  if (!nzchar(uid)) return("")
  sprintf(
    "%s/#/forms/%s/landing",
    .kobo_api_trim_base_url(base_url),
    utils::URLencode(uid, reserved = TRUE)
  )
}

kobo_api_survey_url <- function(asset_uid,
                                base_url = kobo_api_default_base_url(),
                                detail = list(),
                                deployment = list()) {
  collect_urls <- function(x, path = "") {
    if (is.null(x)) return(list())
    if (is.character(x) && length(x)) {
      values <- trimws(as.character(x))
      values <- values[!is.na(values) & nzchar(values)]
      values <- values[grepl("^(https?://|/)", values, ignore.case = TRUE)]
      return(lapply(values, function(value) list(path = path, url = value)))
    }
    if (!is.list(x) || !length(x)) return(list())
    out <- list()
    nms <- names(x)
    if (is.null(nms)) nms <- rep("", length(x))
    for (i in seq_along(x)) {
      key <- nms[[i]]
      child_path <- if (nzchar(path) && nzchar(key)) paste(path, key, sep = ".") else key
      out <- c(out, collect_urls(x[[i]], child_path))
    }
    out
  }
  candidates <- c(collect_urls(deployment, "deployment"), collect_urls(detail, "detail"))
  if (!length(candidates)) return("")
  df <- do.call(rbind, lapply(candidates, function(item) {
    data.frame(path = item$path, url = .kobo_api_absolute_url(item$url, base_url), stringsAsFactors = FALSE)
  }))
  df <- df[nzchar(df$url), , drop = FALSE]
  df <- df[!duplicated(df$url), , drop = FALSE]
  # Una candidata con fragmento no puede recibir `d[]`: se descarta antes de
  # puntuar para que nunca gane por ausencia de rivales.
  df <- df[vapply(df$url, capture_url_ok, logical(1), USE.NAMES = FALSE), , drop = FALSE]
  if (!nrow(df)) return("")

  path <- tolower(df$path)
  url <- tolower(df$url)
  score <- rep(0L, nrow(df))
  score <- score + ifelse(grepl("single|enketo|iframe|form_url|survey", path), 80L, 0L)
  score <- score + ifelse(grepl("enketo|ee\\.|/x/|/single", url), 60L, 0L)
  score <- score - ifelse(grepl("preview|api/v2|submission|data", path) | grepl("preview|api/v2|submission|data", url), 50L, 0L)
  df <- df[order(score, decreasing = TRUE), , drop = FALSE]
  if (nrow(df) && score[order(score, decreasing = TRUE)][[1]] > 0L) return(df$url[[1]])
  # Sin candidata reconocible se devuelve vacío: la landing administrativa no es
  # un sustituto, y decir "no resuelto" es lo único honesto que se puede decir.
  ""
}

kobo_api_fetch_assets <- function(token,
                                  base_url = kobo_api_default_base_url(),
                                  limit = 100L,
                                  max_pages = Inf) {
  limit <- suppressWarnings(as.integer(limit %||% 100L))
  if (!is.finite(limit) || limit < 1L) limit <- 100L
  limit <- min(limit, 500L)
  max_pages <- suppressWarnings(as.numeric(max_pages %||% Inf))
  if (is.na(max_pages) || max_pages < 1) max_pages <- Inf
  next_url <- sprintf(
    "%s/api/v2/assets/?format=json&asset_type=survey&limit=%d",
    .kobo_api_trim_base_url(base_url),
    limit
  )
  assets <- list()
  page <- 0L
  total <- NA_integer_
  repeat {
    page <- page + 1L
    payload <- .kobo_api_fetch_json(next_url, token)
    rows <- payload$results %||% list()
    total <- suppressWarnings(as.integer(payload$count %||% total))
    for (i in seq_along(rows)) {
      item <- rows[[i]]
      if (!is.list(item)) next
      asset_type <- tolower(trimws(as.character(item$asset_type %||% item$assetType %||% "")[1]))
      if (nzchar(asset_type) && !identical(asset_type, "survey")) next
      uid <- as.character(item$uid %||% item$asset_uid %||% item$id %||% "")[1]
      name <- as.character(item$name %||% item$label %||% item$title %||% uid)[1]
      if (!nzchar(uid)) next
      assets[[length(assets) + 1L]] <- list(
        uid = uid,
        name = if (nzchar(name)) name else uid,
        asset_type = if (nzchar(asset_type)) asset_type else "survey",
        version_id = as.character(
          item$version_id %||%
            item$deployed_version_id %||%
            item$deployment__version_id %||%
            item$latest_deployed_version_id %||%
            ""
        )[1],
        date_modified = as.character(item$date_modified %||% item$dateModified %||% "")[1],
        deployment_active = isTRUE(item$deployment__active %||% item$deployment_active %||% FALSE),
        # Envíos y último envío: la lista de Kobo ya los trae, y son lo que distingue el formulario en campo de
        # sus copias de prueba al elegirlo por primera vez. NA y "" cuando la cuenta no los publica.
        submission_count = suppressWarnings(as.integer(
          (item$deployment__submission_count %||% item$submission_count %||% NA_integer_)[1]
        )),
        last_submission_time = {
          ultimo <- as.character((item$deployment__last_submission_time %||% item$last_submission_time %||% "")[1])
          if (is.na(ultimo)) "" else ultimo
        }
      )
    }
    next_value <- trimws(as.character(payload[["next"]] %||% "")[1])
    if (!nzchar(next_value)) break
    if (is.finite(max_pages) && page >= max_pages) {
      stop("Se alcanzó el límite de páginas configurado para los assets Kobo.", call. = FALSE)
    }
    next_url <- .kobo_api_absolute_url(next_value, base_url)
  }
  list(
    ok = TRUE,
    count = as.integer(length(assets)),
    total = if (is.finite(total)) as.integer(total) else as.integer(length(assets)),
    assets = assets
  )
}

#' Descargar una pagina de submissions Kobo v2
#'
#' @param asset_uid UID del proyecto Kobo.
#' @param token Token API de Kobo.
#' @param base_url Host KPI, por defecto `https://kf.kobotoolbox.org`.
#' @param page Pagina a descargar.
#' @param page_size Tamano de pagina.
#' @return Lista JSON de Kobo con `count`, `next`, `previous`, `results`.
#' @export
kobo_api_fetch_asset_data <- function(asset_uid,
                                      token,
                                      base_url = kobo_api_default_base_url(),
                                      page = 1L,
                                      page_size = 1000L,
                                      query = NULL,
                                      fields = NULL) {
  url <- kobo_api_asset_data_url(asset_uid, base_url, page, page_size, query, fields)
  .kobo_api_fetch_json(url, token)
}

#' Descargar todas las submissions Kobo v2 siguiendo paginacion
#'
#' @param progress Funcion opcional `function(current,total,message)`.
#' @export
kobo_api_fetch_all_asset_data <- function(asset_uid,
                                          token,
                                          base_url = kobo_api_default_base_url(),
                                          page_size = 1000L,
                                          max_pages = 500L,
                                          query = NULL,
                                          min_id = NULL,
                                          progress = NULL,
                                          fields = NULL) {
  page <- 1L
  out <- list()
  total <- NA_integer_
  next_url <- NULL
  min_id <- suppressWarnings(as.numeric(min_id %||% NA_real_))
  if (is.finite(min_id)) {
    query <- list(`_id` = list(`$gt` = min_id))
  }
  if (!is.null(progress)) {
    msg <- if (is.finite(min_id)) {
      "Kobo: consultando respuestas nuevas"
    } else {
      "Kobo: consultando respuestas"
    }
    progress(0L, NA_integer_, msg)
  }

  repeat {
    payload <- if (is.null(next_url)) {
      kobo_api_fetch_asset_data(asset_uid, token, base_url, page = page, page_size = page_size, query = query, fields = fields)
    } else {
      .kobo_api_fetch_json(next_url, token)
    }
    rows <- payload$results %||% list()
    if (length(rows)) out <- c(out, rows)
    total <- suppressWarnings(as.integer(payload$count %||% total))
    if (!is.null(progress)) {
      progress(length(out), if (is.finite(total)) total else NA_integer_,
               sprintf("Kobo: página %d, %d registros recibidos", page, length(out)))
    }
    next_url <- payload[["next"]] %||% NULL
    if (is.null(next_url) || !nzchar(as.character(next_url))) break
    page <- page + 1L
    if (page > max_pages) {
      stop("Se alcanzó el límite de páginas configurado para Kobo.", call. = FALSE)
    }
  }

  list(
    ok = TRUE,
    count = as.integer(length(out)),
    total = if (is.finite(total)) as.integer(total) else as.integer(length(out)),
    results = out
  )
}

kobo_api_flatten_results <- function(results) {
  if (is.null(results) || !length(results)) return(data.frame())
  if (!requireNamespace("jsonlite", quietly = TRUE)) {
    stop("El paquete R 'jsonlite' no está instalado.", call. = FALSE)
  }
  df <- tryCatch(
    jsonlite::fromJSON(
      jsonlite::toJSON(results, auto_unbox = TRUE, null = "null"),
      flatten = TRUE
    ),
    error = function(e) {
      json <- jsonlite::toJSON(results, auto_unbox = TRUE, null = "null")
      jsonlite::fromJSON(json, flatten = TRUE)
    }
  )
  df <- as.data.frame(df, stringsAsFactors = FALSE, optional = TRUE)
  for (nm in names(df)) {
    if (is.list(df[[nm]]) && !is.data.frame(df[[nm]])) {
      df[[nm]] <- vapply(df[[nm]], function(x) {
        if (is.null(x)) return(NA_character_)
        jsonlite::toJSON(x, auto_unbox = TRUE, null = "null")
      }, character(1))
    }
  }
  df
}

# --- Adjuntos de una respuesta (audit.csv) ------------------------------------
#
# Verificado contra el código de kpi (2026-12-04, `kpi/deployment_backends/base_backend.py`,
# `_rewrite_json_attachment_urls`): cada respuesta de `/api/v2/assets/{uid}/data/` trae `_attachments`, una
# lista de objetos con `download_url` (que apunta a
# `/api/v2/assets/{uid}/data/{_id}/attachments/{uid_adjunto}/`), `mimetype`, `filename`,
# `media_file_basename`, `uid`, `question_xpath` e `is_deleted`. El registro de auditoría siempre se llama
# `audit.csv` (`kobo/apps/openrosa/libs/utils/logger_tools.py`), y no responde a ninguna pregunta.

#' Mismo servidor que el de la conexión (esquema, host y puerto): el token solo viaja ahí.
#' @noRd
.kobo_api_mismo_host <- function(url, base_url) {
  origen <- function(x) {
    x <- as.character(x %||% "")[1]
    if (is.na(x) || !grepl("^https?://", x, ignore.case = TRUE)) return("")
    tolower(sub("^(https?://[^/?#]+).*$", "\\1", x, ignore.case = TRUE))
  }
  o <- origen(url)
  nzchar(o) && identical(o, origen(.kobo_api_trim_base_url(base_url)))
}

# Seam de transporte de varias descargas a la vez (mockeable en tests, sin red). Devuelve, por URL y en su
# orden, `list(status, texto)` o `NULL` si la red falló.
.kobo_api_http_fetch_varios <- function(urls, token, concurrencia = 6L) {
  out <- vector("list", length(urls))
  if (!length(urls)) return(out)
  pool <- curl::new_pool(total_con = concurrencia, host_con = concurrencia)
  for (i in seq_along(urls)) {
    local({
      j <- i
      h <- .kobo_api_new_handle()
      curl::handle_setheaders(h, "Authorization" = paste("Token", token))
      curl::curl_fetch_multi(urls[[j]], handle = h, pool = pool,
        done = function(res) {
          txt <- rawToChar(res$content); Encoding(txt) <- "UTF-8"
          out[j] <<- list(list(status = as.integer(res$status_code), texto = txt))
        },
        fail = function(msg) out[j] <<- list(NULL))
    })
  }
  curl::multi_run(pool = pool)
  out
}

#' Descargar el texto de varios adjuntos de Kobo
#'
#' @param urls `download_url` de cada adjunto (absolutas o relativas al servidor).
#' @param token Token de la conexión Kobo.
#' @param base_url Servidor de la conexión; las URL de otro host no se piden.
#' @return Lista, en el orden de `urls`, de `list(ok, status, texto, causa)`.
#' @noRd
kobo_api_fetch_adjuntos_texto <- function(urls, token, base_url = kobo_api_default_base_url()) {
  if (!nzchar(as.character(token %||% "")[1])) stop_api(400, "E_KOBO_TOKEN", "Falta el token de KoboToolbox.")
  urls <- vapply(as.character(urls %||% character(0)), .kobo_api_absolute_url, character(1), base_url = base_url, USE.NAMES = FALSE)
  propio <- vapply(urls, .kobo_api_mismo_host, logical(1), base_url = base_url, USE.NAMES = FALSE)
  out <- lapply(seq_along(urls), function(i) list(ok = FALSE, status = NA_integer_, texto = "", causa = "otro_servidor"))
  if (!any(propio)) return(out)
  res <- .kobo_api_http_fetch_varios(urls[propio], token)
  out[propio] <- lapply(res, function(r) {
    if (is.null(r)) return(list(ok = FALSE, status = NA_integer_, texto = "", causa = "red"))
    if (r$status %in% c(401L, 403L)) return(list(ok = FALSE, status = r$status, texto = "", causa = "sin_permiso"))
    if (r$status >= 400L) return(list(ok = FALSE, status = r$status, texto = "", causa = "http"))
    list(ok = TRUE, status = r$status, texto = r$texto, causa = "")
  })
  out
}
