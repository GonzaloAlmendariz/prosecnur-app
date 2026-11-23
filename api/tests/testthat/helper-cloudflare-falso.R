# Cloudflare falso para los tests de publicación del tablero (sin red).
#
# Reemplaza `.cf_http` y `.cf_sleep` (publicar_cloudflare_api.R). Registra cada
# llamada (método, ruta, consulta, autorización, cuerpo JSON tal como lo vería el
# servidor y partes del multipart con su contenido) y responde por etapa del flujo:
#   subdominio, sesion, lote, desplegar, activar, listar, borrar, comprobar.
# Una etapa se configura con una respuesta, una lista de respuestas (se consumen en
# orden y la última se repite) o una función `function(llamada, n)`. Una respuesta
# de clase "error" (`simpleError`) se lanza como un fallo de red.
#
# Todo lo que circula es falso a la vista: el token, la cuenta y los JWT.

.cff_token <- "token-de-prueba-no-real"
.cff_cuenta <- "0123456789abcdef0123456789abcdef"
.cff_sub <- "cuenta-de-prueba"
.cff_jwt_subida <- "eyJhbGciOiJub25lIn0.eyJzdWJpZGEiOiJwcnVlYmEifQ.firmaDeSubidaFalsa"
.cff_jwt_completado <- "eyJhbGciOiJub25lIn0.eyJjb21wbGV0byI6InBydWViYSJ9.firmaDeCompletadoFalsa"

.cff_ok <- function(result = list(), status = 200L, headers = list(), ...) {
  list(status = as.integer(status), body = c(list(success = TRUE, errors = list(), messages = list(), result = result),
                                             list(...)),
       headers = headers)
}

.cff_fallo <- function(status, code = 10000L, message = "error de prueba", headers = list()) {
  list(status = as.integer(status),
       body = list(success = FALSE, errors = list(list(code = as.integer(code), message = message)), messages = list(),
                   result = NULL),
       headers = headers)
}

# Etapa del flujo de una llamada, por método y ruta.
.cff_etapa <- function(method, url) {
  ruta <- sub("\\?.*$", "", url)
  if (grepl("\\.workers\\.dev/", ruta)) return("comprobar")
  if (method == "GET" && grepl("/workers/subdomain$", ruta)) return("subdominio")
  if (method == "POST" && grepl("/assets-upload-session$", ruta)) return("sesion")
  if (method == "POST" && grepl("/workers/assets/upload$", ruta)) return("lote")
  if (method == "POST" && grepl("/workers/scripts/[^/]+/subdomain$", ruta)) return("activar")
  if (method == "PUT" && grepl("/workers/scripts/[^/]+$", ruta)) return("desplegar")
  if (method == "DELETE" && grepl("/workers/scripts/[^/]+$", ruta)) return("borrar")
  if (method == "GET" && grepl("/workers/scripts$", ruta)) return("listar")
  "otra"
}

# Partes de un multipart tal como llegan: tipo, nombre de archivo y contenido.
.cff_partes <- function(form) {
  if (is.null(form)) return(NULL)
  lapply(form, function(p) {
    if (inherits(p, "form_file")) {
      list(tipo = p$type, archivo = p$name,
           contenido = rawToChar(readBin(p$path, "raw", n = file.size(p$path))))
    } else {
      list(tipo = p$type, archivo = NA_character_, contenido = rawToChar(p$value))
    }
  })
}

#' Un Cloudflare falso. `etapas` sobrescribe las respuestas por defecto.
.cff_nuevo <- function(etapas = list()) {
  env <- new.env(parent = emptyenv())
  env$llamadas <- list()
  env$esperas <- numeric(0)
  env$cuentas <- list()
  env$pendientes <- NULL   # hashes de la sesión que faltan subir
  defecto <- list(
    subdominio = function(ll, n) .cff_ok(list(subdomain = .cff_sub)),
    sesion = function(ll, n) {
      hashes <- unique(vapply(ll$body$manifest, function(x) x$hash, ""))
      env$pendientes <- hashes
      lotes <- if (length(hashes)) split(hashes, ceiling(seq_along(hashes) / 3)) else list()
      .cff_ok(list(jwt = .cff_jwt_subida, buckets = unname(lapply(lotes, as.list))))
    },
    lote = function(ll, n) {
      env$pendientes <- setdiff(env$pendientes, names(ll$partes))
      if (length(env$pendientes)) .cff_ok(list(), status = 202L) else .cff_ok(list(jwt = .cff_jwt_completado), status = 201L)
    },
    desplegar = function(ll, n) .cff_ok(list(id = "w")),
    activar = function(ll, n) .cff_ok(list(enabled = TRUE, previews_enabled = FALSE)),
    listar = function(ll, n) .cff_ok(list()),
    borrar = function(ll, n) .cff_ok(NULL),
    comprobar = function(ll, n) list(status = 200L, body = list(), headers = list()),
    otra = function(ll, n) .cff_fallo(404L)
  )
  env$etapas <- utils::modifyList(defecto, etapas)
  env$http <- function(method, url, token, body = NULL, form = NULL) {
    etapa <- .cff_etapa(method, url)
    llamada <- list(
      etapa = etapa, method = method, url = url,
      query = if (grepl("?", url, fixed = TRUE)) sub("^[^?]*\\?", "", url) else "",
      token = token,
      body = if (is.null(body)) NULL else jsonlite::fromJSON(as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null")),
                                                             simplifyVector = FALSE),
      partes = .cff_partes(form))
    env$llamadas[[length(env$llamadas) + 1L]] <- llamada
    n <- (env$cuentas[[etapa]] %||% 0L) + 1L
    env$cuentas[[etapa]] <- n
    h <- env$etapas[[etapa]]
    resp <- if (is.function(h)) h(llamada, n) else if (!is.null(h$status) || inherits(h, "error")) h else h[[min(n, length(h))]]
    if (inherits(resp, "error")) stop(resp)
    resp
  }
  env
}

#' Instala el falso en lugar del transporte, con un HOME temporal para los secretos
.cff_instalar <- function(falso, envir = parent.frame(), credencial = TRUE) {
  home <- withr::local_tempdir(.local_envir = envir)
  withr::local_envvar(HOME = home, .local_envir = envir)
  testthat::local_mocked_bindings(
    .cf_http = falso$http,
    .cf_sleep = function(seconds) falso$esperas <- c(falso$esperas, seconds),
    .env = envir)
  if (isTRUE(credencial)) .cf_credencial_guardar(.cff_token, .cff_cuenta)
  invisible(falso)
}

.cff_etapas_llamadas <- function(falso) vapply(falso$llamadas, `[[`, "", "etapa")

# Carpeta con la forma del paquete: visor, índice, documento, datos con "=", "+" y "~",
# un recurso, sus copias .js y un `_headers` que no se sube.
.cff_carpeta <- function(dir = withr::local_tempdir(.local_envir = parent.frame())) {
  escribir <- function(ruta, txt) {
    dir.create(dirname(file.path(dir, ruta)), recursive = TRUE, showWarnings = FALSE)
    writeBin(charToRaw(txt), file.path(dir, ruta))
  }
  escribir("index.html", "<!doctype html>")
  escribir("visor.js", "console.log('visor');")
  escribir("visor.css", "body{}")
  for (ruta in c("indice.json", "tablero.json", "datos/p1/todos.json", "datos/p1/E2_sex=1.json",
                 "datos/p1/M5_district=sjl+E2_sex=1.json", "datos/_recorridos/r1/escena~e13.json")) {
    escribir(ruta, sprintf("{\"ruta\":\"%s\"}", ruta))
    escribir(sub("\\.json$", ".js", ruta), sprintf("window.__TABLERO_DATOS['%s']={};", ruta))
  }
  escribir("recursos/logo.png", "\x89PNG")
  escribir("_headers", "/*\n  X-Otra: si\n")
  dir
}
