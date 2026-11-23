# Cliente de Cloudflare (publicar_cloudflare_api.R) contra un Cloudflare falso, sin red.
# Grupos 3 a 8 del contrato de publicación en Cloudflare: sesión y lotes, despliegue,
# workers.dev, errores y reintentos, secreto, listado y borrado. Y la credencial de
# Conexiones (router_connections.R).

source("setup-load-all.R")

.cfa_url <- function(...) paste0(CF_API_BASE, "/accounts/", .cff_cuenta, ...)

test_that("transporte: .cf_http sale con timeout y connecttimeout, el token en Authorization y nunca en la URL", {
  opts <- list(); cabeceras <- list(); urls <- character(0)
  testthat::local_mocked_bindings(
    handle_setopt = function(handle, ...) { opts <<- c(opts, list(list(...))); invisible(handle) },
    handle_setheaders = function(handle, ...) { cabeceras <<- c(cabeceras, list(...)); invisible(handle) },
    curl_fetch_memory = function(url, handle, ...) {
      urls <<- c(urls, url)
      list(status_code = 200L, content = charToRaw("{\"success\":true,\"result\":{\"subdomain\":\"x\"}}"),
           headers = charToRaw("HTTP/1.1 200 OK\r\nRetry-After: 3\r\n\r\n"))
    },
    .package = "curl"
  )
  res <- .cf_http("GET", .cfa_url("/workers/subdomain"), .cff_token)
  expect_identical(res$status, 200L)
  expect_identical(res$body$result$subdomain, "x")
  expect_identical(res$headers[["retry-after"]], "3")
  aplicados <- Filter(function(x) "timeout" %in% names(x), opts)
  expect_length(aplicados, 1L)
  expect_equal(aplicados[[1]]$timeout, 120L)
  expect_equal(aplicados[[1]]$connecttimeout, 15L)
  expect_match(aplicados[[1]]$useragent, "^Prosecnur/")
  expect_identical(cabeceras$Authorization, paste("Bearer", .cff_token))
  expect_false(any(grepl(.cff_token, urls, fixed = TRUE)))

  # Sin token (la comprobación de la dirección pública) no va Authorization.
  cabeceras <- list()
  .cf_http("GET", "https://a.b.workers.dev/indice.json", NULL)
  expect_null(cabeceras$Authorization)
})

test_that("sesión y lotes: solo se suben los hashes de buckets; cada parte es su hash, en base64 y con su tipo", {
  carpeta <- .cff_carpeta()
  m <- .cf_manifiesto_preparar(carpeta)
  h <- stats::setNames(m$archivos$hash, m$archivos$ruta)
  pedidos <- list(list(h[["/index.html"]], h[["/datos/p1/E2_sex=1.json"]]), list(h[["/recursos/logo.png"]]))
  falso <- .cff_nuevo(list(
    sesion = .cff_ok(list(jwt = .cff_jwt_subida, buckets = pedidos)),
    lote = list(.cff_ok(list(), status = 202L), .cff_ok(list(jwt = .cff_jwt_completado), status = 201L))
  ))
  .cff_instalar(falso)
  pub <- .cf_publicar_carpeta(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", m, file.path(tempdir(), "cfa_tmp"))
  expect_identical(.cff_etapas_llamadas(falso),
                   c("subdominio", "sesion", "lote", "lote", "desplegar", "activar", "comprobar"))
  sesion <- falso$llamadas[[2]]
  expect_identical(sesion$url, .cfa_url("/workers/scripts/resultados-2026-k3f9qa/assets-upload-session"))
  expect_identical(sort(names(sesion$body$manifest)), sort(names(m$manifest)))
  expect_identical(sesion$token, .cff_token)

  lote1 <- falso$llamadas[[3]]
  expect_identical(lote1$url, .cfa_url("/workers/assets/upload?base64=true"))
  # La subida usa el token de subida, no el de la cuenta.
  expect_identical(lote1$token, .cff_jwt_subida)
  expect_identical(names(lote1$partes), unlist(pedidos[[1]]))
  p <- lote1$partes[[h[["/datos/p1/E2_sex=1.json"]]]]
  expect_identical(p$archivo, h[["/datos/p1/E2_sex=1.json"]])
  expect_identical(p$tipo, "application/json")
  esperado <- openssl::base64_encode(readBin(file.path(carpeta, "datos/p1/E2_sex=1.json"), "raw", 1e4))
  expect_identical(p$contenido, esperado)
  expect_identical(lote1$partes[[h[["/index.html"]]]]$tipo, "text/html; charset=utf-8")
  expect_identical(names(falso$llamadas[[4]]$partes), unlist(pedidos[[2]]))
  expect_identical(falso$llamadas[[4]]$partes[[1]]$tipo, "image/png")
  # Ningún archivo fuera de buckets viaja.
  subidos <- unlist(lapply(falso$llamadas[3:4], function(l) names(l$partes)))
  expect_length(subidos, 3L)
  # El token de completado sale de la respuesta 201 y es el que va en el PUT.
  meta <- jsonlite::fromJSON(falso$llamadas[[5]]$partes$metadata$contenido, simplifyVector = FALSE)
  expect_identical(meta$assets$jwt, .cff_jwt_completado)
  expect_identical(pub$url, "https://resultados-2026-k3f9qa.cuenta-de-prueba.workers.dev")
  expect_identical(pub$subidos, 3L)
  expect_true(pub$comprobado)
  # Los temporales del base64 no quedan.
  expect_length(list.files(file.path(tempdir(), "cfa_tmp")), 0L)
})

test_that("sesión con buckets vacío: no hay subida y el PUT usa el JWT de la sesión", {
  m <- .cf_manifiesto_preparar(.cff_carpeta())
  falso <- .cff_nuevo(list(sesion = .cff_ok(list(jwt = .cff_jwt_subida, buckets = list()))))
  .cff_instalar(falso)
  pasos <- character(0)
  pub <- .cf_publicar_carpeta(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", m, tempfile(),
                              progreso = function(phase, ...) pasos <<- c(pasos, phase))
  expect_false("lote" %in% .cff_etapas_llamadas(falso))
  meta <- jsonlite::fromJSON(falso$llamadas[[3]]$partes$metadata$contenido, simplifyVector = FALSE)
  expect_identical(meta$assets$jwt, .cff_jwt_subida)
  expect_identical(pub$subidos, 0L)
  expect_identical(pasos, c("subir", "activar", "comprobar"))
})

test_that("si el último lote no trae el token de completado, la subida falla y no hay PUT", {
  m <- .cf_manifiesto_preparar(.cff_carpeta())
  falso <- .cff_nuevo(list(lote = .cff_ok(list(), status = 202L)))
  .cff_instalar(falso)
  err <- tryCatch(.cf_publicar_carpeta(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", m, tempfile()),
                  api_error = function(e) e)
  expect_identical(err$code, "E_CLOUDFLARE_SUBIDA")
  expect_false("desplegar" %in% .cff_etapas_llamadas(falso))
})

test_that("PUT: metadata con assets.jwt, not_found_handling none, html_handling, _headers y sin main_module", {
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  cf_desplegar_assets(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", .cff_jwt_completado, tempfile())
  ll <- falso$llamadas[[1]]
  expect_identical(ll$method, "PUT")
  expect_identical(ll$url, .cfa_url("/workers/scripts/resultados-2026-k3f9qa"))
  expect_identical(names(ll$partes), "metadata")
  expect_identical(ll$partes$metadata$tipo, "application/json")
  meta <- jsonlite::fromJSON(ll$partes$metadata$contenido, simplifyVector = FALSE)
  expect_identical(meta$assets$jwt, .cff_jwt_completado)
  expect_identical(meta$assets$config$not_found_handling, "none")
  expect_identical(meta$assets$config$html_handling, "auto-trailing-slash")
  expect_identical(meta$assets$config[["_headers"]], CF_HEADERS_TEXTO)
  expect_identical(meta$compatibility_date, CF_COMPATIBILITY_DATE)
  expect_identical(meta$tags, list("prosecnur-tablero"))
  expect_null(meta$main_module)
  expect_false(CF_PLAN_B_MODULO)
})

test_that("PUT con el plan B: módulo mínimo que responde 404, detrás de su constante", {
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  cf_desplegar_assets(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", .cff_jwt_completado, tempfile(), plan_b = TRUE)
  ll <- falso$llamadas[[1]]
  expect_identical(names(ll$partes), c("metadata", "tablero.mjs"))
  meta <- jsonlite::fromJSON(ll$partes$metadata$contenido, simplifyVector = FALSE)
  expect_identical(meta$main_module, "tablero.mjs")
  expect_identical(ll$partes[["tablero.mjs"]]$tipo, "application/javascript+module")
  expect_identical(ll$partes[["tablero.mjs"]]$archivo, "tablero.mjs")
  expect_match(ll$partes[["tablero.mjs"]]$contenido, "status: 404", fixed = TRUE)
})

test_that("workers.dev: enabled true y previews_enabled false", {
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  cf_activar_workers_dev(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa")
  ll <- falso$llamadas[[1]]
  expect_identical(ll$method, "POST")
  expect_identical(ll$url, .cfa_url("/workers/scripts/resultados-2026-k3f9qa/subdomain"))
  expect_identical(ll$body, list(enabled = TRUE, previews_enabled = FALSE))
})

# --- Errores y reintentos ---------------------------------------------------------------

.cfa_error <- function(expr) tryCatch(expr, api_error = function(e) e)

test_that("errores: 401 y 403 son E_CLOUDFLARE_TOKEN; 404 y el 7003 de un identificador inválido, E_CLOUDFLARE_CUENTA", {
  for (st in c(401L, 403L)) {
    falso <- .cff_nuevo(list(subdominio = .cff_fallo(st, 10000L, "Authentication error")))
    .cff_instalar(falso)
    err <- .cfa_error(cf_subdominio(.cff_token, .cff_cuenta))
    expect_identical(err$code, "E_CLOUDFLARE_TOKEN")
    expect_identical(err$status, 401)
    expect_identical(err$details$http_status, st)
    expect_identical(err$details$cloudflare_code, 10000L)
    expect_match(conditionMessage(err), "Workers Scripts: Edit")
    # Un 4xx de credencial no se reintenta.
    expect_length(falso$llamadas, 1L)
  }
  falso <- .cff_nuevo(list(subdominio = .cff_fallo(404L, 7000L, "No route for that URI")))
  .cff_instalar(falso)
  expect_identical(.cfa_error(cf_subdominio(.cff_token, .cff_cuenta))$code, "E_CLOUDFLARE_CUENTA")
  falso <- .cff_nuevo(list(subdominio = .cff_fallo(400L, 7003L, "Could not route to /accounts/x, perhaps your object identifier is invalid?")))
  .cff_instalar(falso)
  expect_identical(.cfa_error(cf_subdominio(.cff_token, .cff_cuenta))$code, "E_CLOUDFLARE_CUENTA")
})

test_that("errores: la cuenta sin subdominio es E_CLOUDFLARE_SIN_SUBDOMINIO", {
  falso <- .cff_nuevo(list(subdominio = .cff_ok(list(subdomain = NULL))))
  .cff_instalar(falso)
  err <- .cfa_error(cf_subdominio(.cff_token, .cff_cuenta))
  expect_identical(err$code, "E_CLOUDFLARE_SIN_SUBDOMINIO")
  expect_match(conditionMessage(err), "Workers y Pages")
  falso <- .cff_nuevo(list(subdominio = .cff_fallo(404L, 10007L, "This account does not have a workers.dev subdomain")))
  .cff_instalar(falso)
  expect_identical(.cfa_error(cf_subdominio(.cff_token, .cff_cuenta))$code, "E_CLOUDFLARE_SIN_SUBDOMINIO")
})

test_that("rate limit: un 429 con Retry-After espera lo que dice y reintenta", {
  falso <- .cff_nuevo(list(subdominio = list(.cff_fallo(429L, 971L, "Please wait", headers = list(`retry-after` = "7")),
                                             .cff_ok(list(subdomain = .cff_sub)))))
  .cff_instalar(falso)
  expect_identical(cf_subdominio(.cff_token, .cff_cuenta), .cff_sub)
  expect_identical(falso$esperas, 7)
  expect_length(falso$llamadas, 2L)
  # Un Retry-After absurdo se acota a 60 s.
  falso <- .cff_nuevo(list(subdominio = list(.cff_fallo(429L, headers = list(`retry-after` = "3600")),
                                             .cff_ok(list(subdomain = .cff_sub)))))
  .cff_instalar(falso)
  cf_subdominio(.cff_token, .cff_cuenta)
  expect_identical(falso$esperas, 60)
})

test_that("un lote que responde 503 cuatro veces da E_CLOUDFLARE_SUBIDA, con esperas de 1, 2 y 4 s", {
  m <- .cf_manifiesto_preparar(.cff_carpeta())
  falso <- .cff_nuevo(list(lote = .cff_fallo(503L, 10013L, "Service unavailable")))
  .cff_instalar(falso)
  err <- .cfa_error(.cf_publicar_carpeta(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", m, tempfile()))
  expect_identical(err$code, "E_CLOUDFLARE_SUBIDA")
  expect_identical(conditionMessage(err), "No se pudo subir el tablero; el enlace anterior sigue igual.")
  expect_identical(sum(.cff_etapas_llamadas(falso) == "lote"), 4L)
  expect_identical(falso$esperas, c(1, 2, 4))
  expect_false("desplegar" %in% .cff_etapas_llamadas(falso))
})

test_that("sin conexión o tiempo agotado: E_CLOUDFLARE_RED tras cuatro intentos, sin el token en el detalle", {
  falso <- .cff_nuevo(list(subdominio = simpleError(paste("Timeout was reached: Bearer", .cff_token))))
  .cff_instalar(falso)
  err <- .cfa_error(cf_subdominio(.cff_token, .cff_cuenta))
  expect_identical(err$code, "E_CLOUDFLARE_RED")
  expect_identical(err$status, 503)
  expect_length(falso$llamadas, 4L)
  expect_false(grepl(.cff_token, paste(unlist(err$details), conditionMessage(err)), fixed = TRUE))
  expect_match(err$details$causa, "Timeout was reached")
})

test_that("un 5xx persistente al comprobar la cuenta es E_CLOUDFLARE_RED; un error del PUT, E_CLOUDFLARE_ACTIVACION", {
  falso <- .cff_nuevo(list(subdominio = .cff_fallo(502L)))
  .cff_instalar(falso)
  expect_identical(.cfa_error(cf_subdominio(.cff_token, .cff_cuenta))$code, "E_CLOUDFLARE_RED")
  falso <- .cff_nuevo(list(desplegar = .cff_fallo(400L, 10021L, "Uncaught Error: No such module")))
  .cff_instalar(falso)
  err <- .cfa_error(cf_desplegar_assets(.cff_token, .cff_cuenta, "resultados-2026-k3f9qa", .cff_jwt_completado, tempfile()))
  expect_identical(err$code, "E_CLOUDFLARE_ACTIVACION")
  expect_identical(err$details$cloudflare_code, 10021L)
  falso <- .cff_nuevo(list(activar = .cff_fallo(500L)))
  .cff_instalar(falso)
  expect_identical(.cfa_error(cf_activar_workers_dev(.cff_token, .cff_cuenta, "a-b-c-k3f9qa"))$code,
                   "E_CLOUDFLARE_ACTIVACION")
})

test_that("comprobación: hasta 6 intentos con 5 s entre uno y otro; un fallo de red cuenta como todavía no", {
  falso <- .cff_nuevo(list(comprobar = list(simpleError("no resuelve"), list(status = 404L, body = list(), headers = list()),
                                            list(status = 200L, body = list(), headers = list()))))
  .cff_instalar(falso)
  expect_true(cf_comprobar_url("https://a-b-c-k3f9qa.cuenta-de-prueba.workers.dev"))
  expect_identical(falso$esperas, c(5, 5))
  expect_null(falso$llamadas[[1]]$token)
  expect_identical(falso$llamadas[[1]]$url, "https://a-b-c-k3f9qa.cuenta-de-prueba.workers.dev/indice.json")
  falso <- .cff_nuevo(list(comprobar = list(status = 522L, body = list(), headers = list())))
  .cff_instalar(falso)
  expect_false(cf_comprobar_url("https://a-b-c-k3f9qa.cuenta-de-prueba.workers.dev"))
  expect_length(falso$llamadas, 6L)
  expect_identical(falso$esperas, rep(5, 5))
})

test_that(".cf_sanear quita el token, los JWT y las cabeceras Bearer", {
  txt <- sprintf("fallo con %s y %s; Authorization: Bearer %s", .cff_token, .cff_jwt_subida, "otro-valor")
  limpio <- .cf_sanear(txt, .cff_token)
  expect_false(grepl(.cff_token, limpio, fixed = TRUE))
  expect_false(grepl(.cff_jwt_subida, limpio, fixed = TRUE))
  expect_false(grepl("otro-valor", limpio, fixed = TRUE))
})

# --- Listado y borrado ---------------------------------------------------------------

test_that("listado: filtro tags=prosecnur-tablero:yes y paginación por result_info", {
  w <- function(id) list(id = id, created_on = "2026-11-01T00:00:00Z", modified_on = "2026-11-02T00:00:00Z",
                         has_assets = TRUE, tags = list("prosecnur-tablero"))
  falso <- .cff_nuevo(list(listar = function(ll, n) {
    if (n == 1L) .cff_ok(list(w("uno-aaaaaa")), result_info = list(page = 1L, total_pages = 2L))
    else .cff_ok(list(w("dos-bbbbbb")), result_info = list(page = 2L, total_pages = 2L))
  }))
  .cff_instalar(falso)
  out <- cf_listar_tableros(.cff_token, .cff_cuenta)
  expect_identical(vapply(out, `[[`, "", "nombre"), c("uno-aaaaaa", "dos-bbbbbb"))
  expect_identical(falso$llamadas[[1]]$query, "tags=prosecnur-tablero:yes")
  expect_identical(falso$llamadas[[2]]$query, "tags=prosecnur-tablero:yes&page=2")
  expect_true(out[[1]]$has_assets)
  expect_identical(out[[1]]$tags, "prosecnur-tablero")
  # Sin etiqueta, la cuenta entera; sin result_info, una sola página.
  falso <- .cff_nuevo(list(listar = .cff_ok(list(w("x-cccccc")))))
  .cff_instalar(falso)
  expect_length(cf_listar_tableros(.cff_token, .cff_cuenta, etiqueta = NULL), 1L)
  expect_identical(falso$llamadas[[1]]$query, "")
  expect_length(falso$llamadas, 1L)
})

test_that("borrado: DELETE del Worker; un 404 cuenta como ya retirado", {
  falso <- .cff_nuevo()
  .cff_instalar(falso)
  expect_identical(cf_borrar_worker(.cff_token, .cff_cuenta, "uno-aaaaaa"), list(retirado = TRUE, ya_no_estaba = FALSE))
  expect_identical(falso$llamadas[[1]]$method, "DELETE")
  expect_identical(falso$llamadas[[1]]$url, .cfa_url("/workers/scripts/uno-aaaaaa"))
  falso <- .cff_nuevo(list(borrar = .cff_fallo(404L, 10007L, "workers.api.error.script_not_found")))
  .cff_instalar(falso)
  expect_identical(cf_borrar_worker(.cff_token, .cff_cuenta, "uno-aaaaaa")$ya_no_estaba, TRUE)
  expect_length(falso$llamadas, 1L)
})

# --- Credencial de Conexiones ----------------------------------------------------------

test_that("credencial: se valida sin red, el estado no trae el token y la cuenta queda fuera del proyecto", {
  falso <- .cff_nuevo()
  .cff_instalar(falso, credencial = FALSE)
  vacio <- .connections_token_status("cloudflare")
  expect_false(vacio$has_token)
  expect_null(vacio$account_id)
  expect_identical(.cfa_error(.cf_credencial_guardar("", .cff_cuenta))$code, "E_TOKEN_EMPTY")
  expect_identical(.cfa_error(.cf_credencial_guardar(.cff_token, "no-es-una-cuenta"))$code, "E_CLOUDFLARE_CUENTA")
  expect_identical(.cfa_error(.cf_credencial_guardar("con espacios", .cff_cuenta))$code, "E_CLOUDFLARE_TOKEN")
  expect_identical(.cfa_error(.cf_credencial_exigir())$code, "E_CLOUDFLARE_SIN_CREDENCIAL")
  expect_identical(.cfa_error(.connections_token_require("cf"))$code, "E_CLOUDFLARE_SIN_CREDENCIAL")

  estado <- .cf_credencial_guardar(.cff_token, toupper(.cff_cuenta))
  expect_identical(sort(names(estado)),
                   sort(c("ok", "provider", "label", "has_token", "masked_token", "account_id", "subdominio", "persisted")))
  expect_false("token" %in% names(estado))
  expect_true(estado$has_token)
  expect_identical(estado$account_id, .cff_cuenta)
  expect_false(grepl(.cff_token, paste(unlist(estado), collapse = " "), fixed = TRUE))
  expect_identical(estado$masked_token, .connections_mask_secret(.cff_token))
  expect_length(falso$llamadas, 0L)
  # Fuera del proyecto: en ~/.prosecnurapp/secrets, cifrado.
  expect_true(prosecnur_secret_exists("cloudflare_token"))
  crudo <- readBin(file.path(Sys.getenv("HOME"), ".prosecnurapp", "secrets", "cloudflare_token.dat"), "raw", 4096)
  expect_false(grepl(.cff_token, rawToChar(crudo[crudo != as.raw(0)]), fixed = TRUE, useBytes = TRUE))

  # La tarjeta aparece en GET /api/connections y el alias "cf" funciona.
  pr <- mount_connections(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  lista <- Filter(function(e) identical(e$path, "/api/connections") && "GET" %in% e$verbs, endpoints)[[1]]
  req <- new.env(); res <- new.env(); res$status <- 200L; res$setHeader <- function(...) NULL
  out <- lista$getFunc()(req, res)
  cf <- Filter(function(x) identical(x$provider, "cloudflare"), out$connections)
  expect_length(cf, 1L)
  expect_identical(cf[[1]]$label, "Cloudflare")
  expect_identical(.connections_token_status("cf")$provider, "cloudflare")

  # Un campo vacío conserva el guardado; cambiar de cuenta olvida el subdominio leído.
  .cf_cuenta_guardar(.cff_cuenta, "viejo")
  expect_identical(.cf_credencial_guardar("", .cff_cuenta)$subdominio, "viejo")
  expect_null(.cf_credencial_guardar("", strrep("a", 32))$subdominio)

  borrado <- .connections_token_clear("cloudflare")
  expect_false(borrado$has_token)
  expect_false(prosecnur_secret_exists("cloudflare_token"))
  expect_false(prosecnur_secret_exists("cloudflare_cuenta"))
})

test_that("Probar conexión: devuelve y guarda el subdominio que lee de la cuenta; un rechazo sale como {ok: false, error}", {
  falso <- .cff_nuevo(list(subdominio = .cff_ok(list(subdomain = "otra-organizacion"))))
  .cff_instalar(falso)
  out <- .connections_check("cloudflare")
  expect_true(out$ok)
  expect_identical(out$subdominio, "otra-organizacion")
  expect_identical(out$ejemplo_url, "https://resultados-2026-k3f9qa.otra-organizacion.workers.dev")
  expect_identical(.connections_token_status("cloudflare")$subdominio, "otra-organizacion")
  expect_identical(falso$llamadas[[1]]$url, .cfa_url("/workers/subdomain"))

  falso <- .cff_nuevo(list(subdominio = .cff_fallo(403L)))
  .cff_instalar(falso)
  out <- .connections_check("cloudflare")
  expect_false(out$ok)
  expect_identical(out$error$code, "E_CLOUDFLARE_TOKEN")
  expect_false(grepl(.cff_token, paste(unlist(out), collapse = " "), fixed = TRUE))

  falso <- .cff_nuevo()
  .cff_instalar(falso, credencial = FALSE)
  out <- .connections_check("cloudflare")
  expect_identical(out$error$code, "E_CLOUDFLARE_SIN_CREDENCIAL")
  expect_length(falso$llamadas, 0L)
})
