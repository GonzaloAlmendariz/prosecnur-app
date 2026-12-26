# Cliente de la API de Cloudflare para publicar el tablero (Workers con Static Assets).
#
# Tres capas, separadas a propósito:
#   1. Transporte: `.cf_http` (una llamada, reemplazable en los tests, sin lógica)
#      y `.cf_sleep` (las esperas entre reintentos).
#   2. Traducción del proveedor: `.cf_llamar` (reintentos) y `.cf_fallar`, que
#      convierte una respuesta de Cloudflare en un `E_CLOUDFLARE_*` según la etapa.
#   3. Una función por llamada del flujo (`cf_subdominio`, `cf_sesion_assets`,
#      `cf_subir_lote`, `cf_desplegar_assets`, `cf_activar_workers_dev`,
#      `cf_listar_tableros`, `cf_borrar_worker`, `cf_comprobar_url`) y la
#      orquestación de una publicación (`.cf_publicar_carpeta`).
#
# La credencial (token e identificador de cuenta) vive en los secretos de
# Conexiones (secrets.R, ADR 0005), fuera del `.pulso`. El token nunca entra en
# un mensaje, un error, el progreso de un job ni su resultado: los textos que
# vienen de Cloudflare pasan por `.cf_sanear` antes de salir.
#
# Lo que la documentación no confirma está detrás de una constante o una función
# única con el comentario "Sin confirmar con cuenta real", para corregirlo en un
# solo sitio después de la primera prueba con la cuenta del dueño.

CF_API_BASE <- "https://api.cloudflare.com/client/v4"

# Etiqueta con la que se reconocen los tableros en la cuenta (filtro del listado).
CF_ETIQUETA <- "prosecnur-tablero"
# Sin confirmar con cuenta real: que el despliegue de un Worker solo de assets
# acepte `tags` (Wrangler no las manda en esa rama). Si los rechaza, se apaga aquí
# y los tableros se reconocen por el registro del proyecto.
CF_ENVIAR_ETIQUETAS <- TRUE
# Fecha de compatibilidad fija del Worker. Sin script no cambia cómo se sirven los assets.
CF_COMPATIBILITY_DATE <- "2026-11-01"
# Sin confirmar con cuenta real: que el PUT acepte un Worker sin ningún módulo.
# TRUE activa el plan B del contrato: un script mínimo que responde 404.
CF_PLAN_B_MODULO <- FALSE
CF_PLAN_B_NOMBRE <- "tablero.mjs"
CF_PLAN_B_SCRIPT <- 'export default { fetch() { return new Response("No encontrado", { status: 404 }); } };'

# Reintentos: los de Mailchimp (collection_mail_mailchimp.R). Hasta 4 intentos ante
# un error de red, 429 y 500/502/503/504; espera `retry-after` si viene (con tope)
# y si no 1, 2 y 4 s. Los 4xx de contenido no se reintentan.
CF_INTENTOS <- 4L
CF_REINTENTAR_STATUS <- c(429L, 500L, 502L, 503L, 504L)
CF_ESPERAS <- c(1, 2, 4)
CF_RETRY_AFTER_MAX <- 60
# Comprobación de la dirección pública: hasta 6 intentos en unos 30 s.
CF_COMPROBAR_INTENTOS <- 6L
CF_COMPROBAR_ESPERA <- 5

# Textos para el usuario (contrato, sección 3.3).
CF_TEXTO_SIN_CREDENCIAL <- "Falta conectar Cloudflare en Ajustes, Cuentas conectadas."
CF_TEXTO_TOKEN <- "Cloudflare rechazó el token: revisa que siga activo y que tenga el permiso Workers Scripts: Edit sobre la cuenta."
CF_TEXTO_CUENTA <- "El identificador de cuenta no corresponde a una cuenta que este token pueda usar."
CF_TEXTO_SIN_SUBDOMINIO <- "La cuenta de Cloudflare todavía no tiene subdominio: elígelo en Workers y Pages antes de publicar."
CF_TEXTO_SUBIDA <- "No se pudo subir el tablero; el enlace anterior sigue igual."
CF_TEXTO_ACTIVACION <- "El tablero se subió pero el enlace no quedó activo."
CF_TEXTO_RED <- "No hubo respuesta de Cloudflare: revisa la conexión a internet y vuelve a intentarlo."
CF_TEXTO_NO_RESPONDE <- "El enlace puede tardar unos minutos en responder."

# --- Transporte ------------------------------------------------------------------

# "Prosecnur/<versión>": `workers.dev` pasa por Browser Integrity Check y algunos
# agentes por defecto reciben el error 1010.
.cf_user_agent <- function() {
  version <- tryCatch(as.character(utils::packageVersion("prosecnurapp")), error = function(e) "dev")
  paste0("Prosecnur/", version)
}

#' Una llamada HTTP a Cloudflare. Aislada para reemplazarla en los tests (sin red)
#'
#' Devuelve `list(status, body, headers)`: `body` es el JSON leído (o `list()` si
#' no hay cuerpo o no es JSON) y `headers` lleva los nombres en minúscula. Con
#' `token` NULL no manda `Authorization` (la comprobación de la dirección pública).
#' `form` es una lista nombrada de partes de `curl::form_file`/`curl::form_data`
#' para un cuerpo multipart; `body`, una lista que viaja como JSON.
#' @keywords internal
.cf_http <- function(method, url, token, body = NULL, form = NULL) {
  h <- curl::new_handle()
  curl::handle_setopt(h, customrequest = method, timeout = 120L, connecttimeout = 15L,
                      useragent = .cf_user_agent())
  cabeceras <- list()
  if (!is.null(token)) cabeceras$Authorization <- paste("Bearer", token)
  if (!is.null(form)) {
    curl::handle_setform(h, .list = form)
  } else if (!is.null(body)) {
    cabeceras$`Content-Type` <- "application/json"
    curl::handle_setopt(h, copypostfields = as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null")))
  }
  if (length(cabeceras)) do.call(curl::handle_setheaders, c(list(h), cabeceras))
  res <- curl::curl_fetch_memory(url, handle = h)
  txt <- rawToChar(res$content); Encoding(txt) <- "UTF-8"
  headers <- tryCatch(curl::parse_headers_list(res$headers), error = function(e) list())
  if (length(headers)) names(headers) <- tolower(names(headers))
  cuerpo <- if (nzchar(txt)) tryCatch(jsonlite::fromJSON(txt, simplifyVector = FALSE), error = function(e) list()) else list()
  list(status = as.integer(res$status_code), body = if (is.list(cuerpo)) cuerpo else list(), headers = headers)
}

# Pausa entre reintentos. Aislada para que los tests no esperen.
.cf_sleep <- function(seconds) Sys.sleep(seconds)

# --- Traducción del proveedor ------------------------------------------------------

#' Quita de un texto el token y cualquier JWT antes de que salga a un mensaje o error
#' @keywords internal
.cf_sanear <- function(texto, secretos = character(0)) {
  texto <- paste(as.character(texto %||% ""), collapse = " ")
  for (s in secretos[!is.na(secretos) & nchar(secretos) >= 6L]) texto <- gsub(s, "[oculto]", texto, fixed = TRUE)
  # Forma de un JWT (tres partes base64url separadas por punto) y de una cabecera Bearer.
  texto <- gsub("[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}", "[oculto]", texto)
  gsub("(?i)bearer\\s+[^[:space:]]+", "Bearer [oculto]", texto, perl = TRUE)
}

# Primer error de la respuesta de Cloudflare (`errors: [{code, message}]`).
.cf_primer_error <- function(res, secretos = character(0)) {
  e <- (res$body$errors %||% list())
  e <- if (length(e) && is.list(e[[1]])) e[[1]] else list()
  list(code = if (is.null(e$code)) NA_integer_ else suppressWarnings(as.integer(e$code)),
       message = if (is.null(e$message)) NA_character_ else .cf_sanear(e$message, secretos))
}

#' La respuesta dice que la cuenta no tiene subdominio `workers.dev`
#'
#' Sin confirmar con cuenta real: la referencia de `GET /workers/subdomain` solo
#' documenta la respuesta 200. Se toma como "sin subdominio" un 200 con
#' `result.subdomain` vacío o un error cuyo mensaje hable del subdominio. El
#' resto de los 404 se lee como cuenta equivocada.
#' @keywords internal
.cf_es_sin_subdominio <- function(res) {
  if (as.integer(res$status) < 300L) {
    sub <- res$body$result$subdomain
    return(is.null(sub) || !nzchar(as.character(sub)[1]))
  }
  mensajes <- vapply(res$body$errors %||% list(), function(e) as.character(e$message %||% "")[1], character(1))
  any(grepl("subdomain", mensajes, ignore.case = TRUE))
}

#' Falla con el E_CLOUDFLARE_* que corresponde a una respuesta, según la etapa
#'
#' Etapas: "credencial" (subdominio y comprobar conexión), "subida" (sesión de
#' subida), "lote" (subida con el token de subida), "activacion" (PUT del Worker y
#' `workers.dev`), "lista" y "borrar". `details` lleva el status HTTP y el primer
#' error de Cloudflare, ya saneado; nunca cabeceras ni el token.
#' @keywords internal
.cf_fallar <- function(res, etapa, secretos = character(0)) {
  status <- as.integer(res$status)
  err <- .cf_primer_error(res, secretos)
  details <- list(http_status = status, cloudflare_code = err$code, cloudflare_message = err$message)
  # En la subida por lotes la autorización es el token de subida (vence a la hora), no el de la cuenta.
  if (status %in% c(401L, 403L) && !identical(etapa, "lote")) {
    stop_api(401, "E_CLOUDFLARE_TOKEN", CF_TEXTO_TOKEN, details = details)
  }
  if (identical(etapa, "credencial") && .cf_es_sin_subdominio(res)) {
    stop_api(409, "E_CLOUDFLARE_SIN_SUBDOMINIO", CF_TEXTO_SIN_SUBDOMINIO, details = details)
  }
  if (etapa %in% c("credencial", "subida", "lista") && .cf_es_cuenta_equivocada(res)) {
    stop_api(404, "E_CLOUDFLARE_CUENTA", CF_TEXTO_CUENTA, details = details)
  }
  if (etapa %in% c("subida", "lote")) stop_api(502, "E_CLOUDFLARE_SUBIDA", CF_TEXTO_SUBIDA, details = details)
  if (identical(etapa, "activacion")) stop_api(502, "E_CLOUDFLARE_ACTIVACION", CF_TEXTO_ACTIVACION, details = details)
  if (status >= 500L) {
    stop_api(503, "E_CLOUDFLARE_RED",
             sprintf("Cloudflare no respondió (HTTP %d) después de %d intentos; vuelve a intentarlo en unos minutos.",
                     status, CF_INTENTOS), details = details)
  }
  # Otro 4xx al comprobar, listar o borrar: se dice el status y el error de Cloudflare (ya saneado).
  detalle <- if (is.na(err$message)) "" else paste0(" ", err$message)
  stop_api(502, "E_TABLERO_ENLACE_FALLO", sprintf("Cloudflare respondió con un error (HTTP %d).%s", status, detalle),
           details = details)
}

#' La respuesta dice que el identificador de cuenta no sirve
#'
#' Sin confirmar con cuenta real: el código exacto de "cuenta inexistente". Se toma
#' un 404, o un 400 con el código 7003 ("Could not route to ..., perhaps your object
#' identifier is invalid?"), que es como la API general responde a un
#' identificador que no existe.
#' @keywords internal
.cf_es_cuenta_equivocada <- function(res) {
  status <- as.integer(res$status)
  codigos <- vapply(res$body$errors %||% list(), function(e) suppressWarnings(as.integer(e$code %||% NA)), integer(1))
  status == 404L || (status == 400L && any(codigos %in% c(7003L), na.rm = TRUE))
}

.cf_espera_reintento <- function(res, intento) {
  ra <- suppressWarnings(as.numeric(as.character((res$headers %||% list())[["retry-after"]] %||% NA)[1]))
  if (!is.na(ra) && ra >= 0) return(min(ra, CF_RETRY_AFTER_MAX))
  CF_ESPERAS[[min(intento, length(CF_ESPERAS))]]
}

#' Una llamada con reintentos; devuelve la respuesta o falla con su E_CLOUDFLARE_*
#'
#' Un error de red en el último intento es E_CLOUDFLARE_RED. Una respuesta con
#' status en `aceptar` se devuelve; cualquier otra pasa por `.cf_fallar`.
#' @keywords internal
.cf_llamar <- function(method, url, token, etapa, body = NULL, form = NULL, aceptar = 200:299,
                       secretos = token) {
  res <- NULL
  for (intento in seq_len(CF_INTENTOS)) {
    res <- tryCatch(.cf_http(method, url, token, body = body, form = form), error = function(e) e)
    ultimo <- intento == CF_INTENTOS
    if (inherits(res, "error")) {
      if (ultimo) {
        stop_api(503, "E_CLOUDFLARE_RED", CF_TEXTO_RED,
                 details = list(causa = .cf_sanear(conditionMessage(res), secretos)))
      }
      .cf_sleep(CF_ESPERAS[[intento]])
      next
    }
    if (!ultimo && as.integer(res$status) %in% CF_REINTENTAR_STATUS) {
      .cf_sleep(.cf_espera_reintento(res, intento))
      next
    }
    break
  }
  if (as.integer(res$status) %in% aceptar) return(res)
  .cf_fallar(res, etapa, secretos)
}

.cf_url_cuenta <- function(cuenta, ...) {
  paste0(CF_API_BASE, "/accounts/", cuenta, paste0(c(...), collapse = ""))
}

# Un nombre de Worker va en la ruta de la API; la regla del nombre ya lo deja en [a-z0-9-].
.cf_segmento <- function(x) utils::URLencode(as.character(x), reserved = TRUE)

# --- Una función por llamada ----------------------------------------------------------

#' Paso 1: subdominio `workers.dev` de la cuenta (prueba token, permiso y cuenta a la vez)
#' @return El subdominio tal como lo devuelve Cloudflare.
#' @keywords internal
cf_subdominio <- function(token, cuenta) {
  res <- .cf_llamar("GET", .cf_url_cuenta(cuenta, "/workers/subdomain"), token, "credencial")
  if (.cf_es_sin_subdominio(res)) {
    stop_api(409, "E_CLOUDFLARE_SIN_SUBDOMINIO", CF_TEXTO_SIN_SUBDOMINIO,
             details = list(http_status = as.integer(res$status)))
  }
  as.character(res$body$result$subdomain)[1]
}

#' Paso 2: sesión de subida con el manifiesto completo de la versión
#'
#' Sin confirmar con cuenta real: que la sesión se abra para un nombre que todavía
#' no existe (Wrangler lo hace así en su primer despliegue).
#' @return `list(jwt, buckets)`; `buckets` es una lista de vectores de hashes.
#' @keywords internal
cf_sesion_assets <- function(token, cuenta, nombre, manifest) {
  res <- .cf_llamar("POST", .cf_url_cuenta(cuenta, "/workers/scripts/", .cf_segmento(nombre), "/assets-upload-session"),
                    token, "subida", body = list(manifest = manifest))
  jwt <- as.character(res$body$result$jwt %||% "")[1]
  if (is.na(jwt) || !nzchar(jwt)) {
    stop_api(502, "E_CLOUDFLARE_SUBIDA", CF_TEXTO_SUBIDA,
             details = list(http_status = as.integer(res$status), causa = "la sesión de subida no devolvió su token"))
  }
  buckets <- lapply(res$body$result$buckets %||% list(), function(b) as.character(unlist(b)))
  list(jwt = jwt, buckets = Filter(length, buckets))
}

#' Partes del multipart de un lote: una por hash, con el contenido en base64
#'
#' Sin confirmar con cuenta real: el nombre de cada parte. La referencia solo dice
#' `map[string]`; se toma el de Wrangler, el hash como nombre del campo y como
#' nombre del archivo. El base64 de cada archivo se escribe a `dir_tmp`.
#' @param archivos data.frame del manifiesto (columnas `hash`, `path`, `tipo`).
#' @keywords internal
.cf_lote_partes <- function(hashes, archivos, dir_tmp) {
  dir.create(dir_tmp, recursive = TRUE, showWarnings = FALSE)
  partes <- lapply(hashes, function(hash) {
    i <- match(hash, archivos$hash)
    if (is.na(i)) {
      stop_api(502, "E_CLOUDFLARE_SUBIDA", CF_TEXTO_SUBIDA,
               details = list(causa = "Cloudflare pidió un archivo que no está en el manifiesto"))
    }
    tmp <- file.path(dir_tmp, hash)
    writeLines(openssl::base64_encode(readBin(archivos$path[[i]], "raw", n = archivos$bytes[[i]])), tmp,
               sep = "", useBytes = TRUE)
    curl::form_file(tmp, type = archivos$tipo[[i]], name = hash)
  })
  stats::setNames(partes, hashes)
}

#' Token de completado de la respuesta de un lote, o NULL
#'
#' Sin confirmar con cuenta real: el código de los lotes intermedios (200 o 202).
#' Se acepta cualquier 2xx; el último, documentado como 201, trae `result.jwt`.
#' @keywords internal
.cf_lote_jwt_completado <- function(res) {
  jwt <- as.character(res$body$result$jwt %||% "")[1]
  if (is.na(jwt) || !nzchar(jwt)) NULL else jwt
}

#' Paso 3: sube un lote con el token de subida
#' @return El token de completado si esta respuesta lo trae, o NULL.
#' @keywords internal
cf_subir_lote <- function(jwt_subida, cuenta, hashes, archivos, dir_tmp) {
  partes <- .cf_lote_partes(hashes, archivos, dir_tmp)
  on.exit(unlink(file.path(dir_tmp, hashes), force = TRUE), add = TRUE)
  res <- .cf_llamar("POST", .cf_url_cuenta(cuenta, "/workers/assets/upload?base64=true"), jwt_subida, "lote",
                    form = partes)
  .cf_lote_jwt_completado(res)
}

#' Metadata del despliegue del Worker solo de assets
#'
#' `not_found_handling: "none"` es obligatorio: un archivo que no existe responde
#' 404, que el visor lee como archivo ausente.
#' @keywords internal
.cf_metadata_despliegue <- function(jwt_completado, plan_b = CF_PLAN_B_MODULO) {
  meta <- list(
    assets = list(
      jwt = jwt_completado,
      config = list(html_handling = "auto-trailing-slash", not_found_handling = "none", `_headers` = CF_HEADERS_TEXTO)
    ),
    compatibility_date = CF_COMPATIBILITY_DATE
  )
  if (isTRUE(CF_ENVIAR_ETIQUETAS)) meta$tags <- list(CF_ETIQUETA)
  if (isTRUE(plan_b)) meta$main_module <- CF_PLAN_B_NOMBRE
  meta
}

#' Paso 5: crea o reemplaza el Worker solo de assets (crea una versión y la despliega)
#' @keywords internal
cf_desplegar_assets <- function(token, cuenta, nombre, jwt_completado, dir_tmp, plan_b = CF_PLAN_B_MODULO) {
  meta <- .cf_metadata_despliegue(jwt_completado, plan_b)
  form <- list(metadata = curl::form_data(as.character(jsonlite::toJSON(meta, auto_unbox = TRUE, null = "null")),
                                          type = "application/json"))
  if (isTRUE(plan_b)) {
    dir.create(dir_tmp, recursive = TRUE, showWarnings = FALSE)
    script <- file.path(dir_tmp, CF_PLAN_B_NOMBRE)
    writeLines(CF_PLAN_B_SCRIPT, script, useBytes = TRUE)
    on.exit(unlink(script, force = TRUE), add = TRUE)
    form[[CF_PLAN_B_NOMBRE]] <- curl::form_file(script, type = "application/javascript+module", name = CF_PLAN_B_NOMBRE)
  }
  .cf_llamar("PUT", .cf_url_cuenta(cuenta, "/workers/scripts/", .cf_segmento(nombre)), token, "activacion",
             form = form, secretos = c(token, jwt_completado))
  invisible(TRUE)
}

#' Paso 6: activa la dirección `workers.dev` del Worker y apaga las vistas previas
#' @keywords internal
cf_activar_workers_dev <- function(token, cuenta, nombre) {
  .cf_llamar("POST", .cf_url_cuenta(cuenta, "/workers/scripts/", .cf_segmento(nombre), "/subdomain"), token,
             "activacion", body = list(enabled = TRUE, previews_enabled = FALSE))
  invisible(TRUE)
}

#' Workers de la cuenta: los tableros (con la etiqueta) o todos (`etiqueta = NULL`)
#'
#' Sin confirmar con cuenta real: si el listado pagina. Se sigue `result_info`
#' (`page`, `total_pages`) cuando viene; si no viene, una sola página.
#' @return Lista de `{nombre, creado_en, modificado_en, has_assets, tags}`.
#' @keywords internal
cf_listar_tableros <- function(token, cuenta, etiqueta = CF_ETIQUETA) {
  out <- list()
  pagina <- 1L
  repeat {
    # La etiqueta es una constante en [a-z-]: el par `etiqueta:yes` va tal cual, como en la referencia.
    query <- c(if (!is.null(etiqueta)) paste0("tags=", etiqueta, ":yes"),
               if (pagina > 1L) paste0("page=", pagina))
    url <- paste0(.cf_url_cuenta(cuenta, "/workers/scripts"), if (length(query)) paste0("?", paste(query, collapse = "&")))
    res <- .cf_llamar("GET", url, token, "lista")
    for (w in res$body$result %||% list()) {
      out[[length(out) + 1L]] <- list(
        nombre = as.character(w$id %||% NA_character_),
        creado_en = as.character(w$created_on %||% NA_character_),
        modificado_en = as.character(w$modified_on %||% NA_character_),
        has_assets = isTRUE(w$has_assets),
        tags = as.character(unlist(w$tags %||% list())))
    }
    info <- res$body$result_info
    total <- suppressWarnings(as.integer(info$total_pages %||% NA))
    if (is.na(total) || pagina >= total || pagina >= 100L) break
    pagina <- pagina + 1L
  }
  out
}

#' Borra un Worker. Un 404 cuenta como ya retirado
#'
#' Sin confirmar con cuenta real: que el nombre (y con él la URL) quede libre.
#' @return `list(retirado = TRUE, ya_no_estaba)`.
#' @keywords internal
cf_borrar_worker <- function(token, cuenta, nombre) {
  res <- .cf_llamar("DELETE", .cf_url_cuenta(cuenta, "/workers/scripts/", .cf_segmento(nombre)), token, "borrar",
                    aceptar = c(200:299, 404L))
  list(retirado = TRUE, ya_no_estaba = identical(as.integer(res$status), 404L))
}

#' Paso 7: la dirección pública responde con el índice del paquete
#'
#' No falla: si no responde 200 en los intentos, la publicación termina igual con
#' el aviso de que el enlace puede tardar. Un error de red cuenta como "todavía no".
#' @keywords internal
cf_comprobar_url <- function(url) {
  for (intento in seq_len(CF_COMPROBAR_INTENTOS)) {
    res <- tryCatch(.cf_http("GET", paste0(url, "/indice.json"), NULL), error = function(e) NULL)
    if (!is.null(res) && identical(as.integer(res$status), 200L)) return(TRUE)
    if (intento < CF_COMPROBAR_INTENTOS) .cf_sleep(CF_COMPROBAR_ESPERA)
  }
  FALSE
}

#' Dirección pública de un tablero
#' @keywords internal
cf_url_tablero <- function(nombre, subdominio) {
  if (is.null(subdominio) || is.na(subdominio) || !nzchar(subdominio)) return(NA_character_)
  sprintf("https://%s.%s.workers.dev", nombre, subdominio)
}

# --- Orquestación de una publicación ------------------------------------------------

#' Sube una carpeta preparada y deja el Worker activo (pasos 1 a 7)
#'
#' @param m Manifiesto de `.cf_manifiesto_preparar`.
#' @param progreso Función de `job_progress_writer`.
#' @param al_desplegar Se llama con la URL en cuanto el PUT terminó: desde ahí el
#'   tablero ya está publicado aunque falle lo que sigue.
#' @return `list(url, subdominio, subidos, lotes, comprobado)`.
#' @keywords internal
.cf_publicar_carpeta <- function(token, cuenta, nombre, m, dir_tmp, progreso = function(...) NULL,
                                 al_desplegar = function(url, subdominio) NULL, subdominio = NULL) {
  if (is.null(subdominio)) subdominio <- cf_subdominio(token, cuenta)
  url <- cf_url_tablero(nombre, subdominio)
  sesion <- cf_sesion_assets(token, cuenta, nombre, m$manifest)
  jwt_completado <- if (length(sesion$buckets)) NULL else sesion$jwt
  total <- sum(lengths(sesion$buckets))
  lotes <- length(sesion$buckets)
  subidos <- 0L
  if (!lotes) progreso("subir", current = 0L, total = 0L, percent = 88,
                       message = "Subida: los archivos ya estaban en Cloudflare")
  for (j in seq_len(lotes)) {
    hashes <- sesion$buckets[[j]]
    completado <- cf_subir_lote(sesion$jwt, cuenta, hashes, m$archivos, dir_tmp)
    if (!is.null(completado)) jwt_completado <- completado
    subidos <- subidos + length(hashes)
    progreso("subir", current = subidos, total = total, step = j, steps = lotes,
             percent = 60 + round(28 * subidos / max(1L, total)),
             message = sprintf("Subida: %s de %s archivos", .cf_miles(subidos), .cf_miles(total)))
  }
  if (is.null(jwt_completado)) {
    stop_api(502, "E_CLOUDFLARE_SUBIDA", CF_TEXTO_SUBIDA,
             details = list(causa = "Cloudflare no devolvió el token de completado tras el último lote"))
  }
  progreso("activar", percent = 90, message = "Activación del enlace")
  cf_desplegar_assets(token, cuenta, nombre, jwt_completado, dir_tmp)
  al_desplegar(url, subdominio)
  cf_activar_workers_dev(token, cuenta, nombre)
  progreso("comprobar", percent = 95, message = "Comprobando el enlace")
  comprobado <- cf_comprobar_url(url)
  list(url = url, subdominio = subdominio, subidos = subidos, lotes = lotes, comprobado = comprobado)
}

# --- Credencial (secretos de Conexiones, ADR 0005) -------------------------------------

CF_SECRETO_TOKEN <- "cloudflare_token"
CF_SECRETO_CUENTA <- "cloudflare_cuenta"
CF_CUENTA_RE <- "^[0-9a-f]{32}$"

# Lee el JSON de la cuenta (`account_id` y el último `subdominio` leído).
.cf_cuenta_leer <- function() {
  raw <- prosecnur_secret_load(CF_SECRETO_CUENTA)
  if (is.na(raw) || !nzchar(raw)) return(list(account_id = NA_character_, subdominio = NA_character_))
  x <- tryCatch(jsonlite::fromJSON(raw, simplifyVector = FALSE), error = function(e) list())
  list(account_id = as.character(x$account_id %||% NA_character_)[1],
       subdominio = as.character(x$subdominio %||% NA_character_)[1])
}

.cf_cuenta_guardar <- function(account_id, subdominio = NA_character_) {
  prosecnur_secret_save(CF_SECRETO_CUENTA, as.character(jsonlite::toJSON(
    list(account_id = account_id, subdominio = if (is.na(subdominio)) NULL else subdominio),
    auto_unbox = TRUE, null = "null")))
}

#' Credencial guardada: `list(token, account_id, subdominio)` con NA lo que falte
#' @keywords internal
.cf_credencial_leer <- function() {
  token <- prosecnur_secret_load(CF_SECRETO_TOKEN)
  c(list(token = if (is.na(token) || !nzchar(token)) NA_character_ else token), .cf_cuenta_leer())
}

#' Token e identificador de cuenta, o E_CLOUDFLARE_SIN_CREDENCIAL
#' @keywords internal
.cf_credencial_exigir <- function() {
  cred <- .cf_credencial_leer()
  if (is.na(cred$token) || is.na(cred$account_id) || !nzchar(cred$account_id)) {
    stop_api(400, "E_CLOUDFLARE_SIN_CREDENCIAL", CF_TEXTO_SIN_CREDENCIAL)
  }
  cred
}

#' Estado enmascarado de la conexión con Cloudflare (nunca el token)
#' @keywords internal
.cf_credencial_estado <- function() {
  cred <- .cf_credencial_leer()
  tiene <- !is.na(cred$token)
  list(ok = TRUE, provider = "cloudflare", label = "Cloudflare", has_token = tiene,
       masked_token = if (tiene) .connections_mask_secret(cred$token) else "",
       account_id = if (is.na(cred$account_id)) NULL else cred$account_id,
       subdominio = if (is.na(cred$subdominio)) NULL else cred$subdominio,
       persisted = tiene)
}

#' Guarda token y cuenta, validando el formato sin red
#'
#' Un campo vacío conserva el que ya estaba guardado. Cambiar de cuenta olvida el
#' subdominio leído de la anterior.
#' @keywords internal
.cf_credencial_guardar <- function(token = NULL, account_id = NULL) {
  token <- trimws(as.character(token %||% "")[1])
  account_id <- tolower(trimws(as.character(account_id %||% "")[1]))
  if (is.na(token)) token <- ""
  if (is.na(account_id)) account_id <- ""
  actual <- .cf_credencial_leer()
  if (!nzchar(token) && is.na(actual$token)) stop_api(400, "E_TOKEN_EMPTY", "Pega el token de API de Cloudflare.")
  if (nzchar(token) && grepl("[[:space:]]", token)) {
    stop_api(400, "E_CLOUDFLARE_TOKEN", "El token de Cloudflare no puede tener espacios: revisa que lo hayas copiado entero.")
  }
  if (!nzchar(account_id)) account_id <- if (is.na(actual$account_id)) "" else actual$account_id
  if (!grepl(CF_CUENTA_RE, account_id)) {
    stop_api(400, "E_CLOUDFLARE_CUENTA",
             "El identificador de cuenta tiene 32 caracteres, solo números y letras de la a a la f: revisa que lo hayas copiado entero.")
  }
  if (nzchar(token)) prosecnur_secret_save(CF_SECRETO_TOKEN, token)
  misma <- identical(account_id, actual$account_id)
  .cf_cuenta_guardar(account_id, if (misma) actual$subdominio else NA_character_)
  .cf_credencial_estado()
}

#' Borra token y cuenta
#' @keywords internal
.cf_credencial_borrar <- function() {
  prosecnur_secret_clear(CF_SECRETO_TOKEN)
  prosecnur_secret_clear(CF_SECRETO_CUENTA)
  .cf_credencial_estado()
}

#' "Probar conexión": pasos 0 y 1. Guarda el subdominio leído
#' @return `{ok, provider, subdominio, ejemplo_url}` o `{ok: false, provider, error: {code, message}}`.
#' @keywords internal
.cf_conexion_probar <- function() {
  tryCatch({
    cred <- .cf_credencial_exigir()
    sub <- cf_subdominio(cred$token, cred$account_id)
    .cf_cuenta_guardar(cred$account_id, sub)
    list(ok = TRUE, provider = "cloudflare", subdominio = sub,
         ejemplo_url = cf_url_tablero("resultados-2026-k3f9qa", sub))
  }, api_error = function(e) {
    list(ok = FALSE, provider = "cloudflare", error = list(code = e$code, message = conditionMessage(e)))
  })
}
