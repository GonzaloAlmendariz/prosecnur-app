# Manifiesto de subida a Cloudflare (publicar_cloudflare_manifiesto.R): hash, rutas,
# copias .js que no se suben, tipos de contenido y topes, todo sin red.
# Grupos 1 y 2 del contrato de publicación en Cloudflare.

source("setup-load-all.R")

test_that("hash: los dos vectores de la documentación, 32 caracteres hex en minúscula", {
  # Calculados con Python hashlib el 2026-11-23 (contrato, sección 2, paso 0).
  expect_identical(openssl::base64_encode(charToRaw("{\"a\":1}\n")), "eyJhIjoxfQo=")
  expect_identical(.cf_hash(charToRaw("{\"a\":1}\n"), "json"), "4547fa883f225c0ad9707c37add99632")
  expect_identical(openssl::base64_encode(charToRaw("<!doctype html>")), "PCFkb2N0eXBlIGh0bWw+")
  expect_identical(.cf_hash(charToRaw("<!doctype html>"), "html"), "6b7173cc0eb619d9f481ed56efd88127")
  expect_match(.cf_hash(as.raw(0:255), "png"), "^[0-9a-f]{32}$")
  # La extensión entra en el hash: el mismo contenido con otra extensión es otro archivo.
  expect_false(identical(.cf_hash(charToRaw("x"), "json"), .cf_hash(charToRaw("x"), "js")))
})

test_that("copias .js: la de un dato tiene su .json al lado y la de una imagen, su imagen", {
  # El paquete trae desde el 2026-11-24 una copia `recursos/<id>.png.js` de cada imagen, para abrirla desde el
  # disco. No se sube: la imagen ya va. Una copia sin su imagen no es una copia y se sube como cualquier archivo.
  rutas <- c("visor.js", "indice.json", "indice.js", "recursos/logo.png", "recursos/logo.png.js",
             "recursos/foto.jpg", "recursos/foto.jpg.js", "recursos/suelto.png.js")
  expect_identical(sort(.cf_js_gemelos(rutas)), sort(c("indice.js", "recursos/logo.png.js", "recursos/foto.jpg.js")))
})

test_that("manifiesto: rutas con / inicial, =, + y ~ sin codificar, sin copias .js ni _headers", {
  carpeta <- .cff_carpeta()
  m <- .cf_manifiesto_preparar(carpeta)
  rutas <- sort(names(m$manifest))
  expect_identical(rutas, sort(c(
    "/index.html", "/visor.js", "/visor.css", "/indice.json", "/tablero.json", "/datos/p1/todos.json",
    "/datos/p1/E2_sex=1.json", "/datos/p1/M5_district=sjl+E2_sex=1.json", "/datos/_recorridos/r1/escena~e13.json",
    "/recursos/logo.png")))
  # visor.js no tiene visor.json al lado: no es una copia y se sube.
  expect_true("/visor.js" %in% rutas)
  expect_false(any(grepl("(indice|tablero|todos|=1|e13)\\.js$", rutas)))
  expect_false("/_headers" %in% rutas)
  expect_identical(m$omitidos$js_gemelos, 6L)
  expect_identical(m$omitidos$configuracion, 1L)

  # Cada entrada: el hash del contenido con su extensión y el tamaño en bytes.
  e <- m$manifest[["/datos/p1/E2_sex=1.json"]]
  bytes <- readBin(file.path(carpeta, "datos/p1/E2_sex=1.json"), "raw", n = 1e4)
  expect_identical(e$hash, .cf_hash(bytes, "json"))
  expect_equal(e$size, length(bytes))
  # El JSON de la sesión lleva las rutas tal cual.
  json <- as.character(jsonlite::toJSON(list(manifest = m$manifest), auto_unbox = TRUE))
  expect_true(grepl("\"/datos/p1/M5_district=sjl+E2_sex=1.json\"", json, fixed = TRUE))
  expect_true(grepl("\"/datos/_recorridos/r1/escena~e13.json\"", json, fixed = TRUE))

  tipos <- stats::setNames(m$archivos$tipo, m$archivos$ruta)
  expect_identical(tipos[["/index.html"]], "text/html; charset=utf-8")
  expect_identical(tipos[["/visor.js"]], "text/javascript; charset=utf-8")
  expect_identical(tipos[["/visor.css"]], "text/css; charset=utf-8")
  expect_identical(tipos[["/tablero.json"]], "application/json")
  expect_identical(tipos[["/recursos/logo.png"]], "image/png")
  expect_identical(.cf_tipo_contenido(c("jpg", "jpeg", "svg", "wasm")),
                   c("image/jpeg", "image/jpeg", "image/svg+xml", "application/null"))

  # Con la opción contraria, las copias se suben.
  con_js <- .cf_manifiesto_preparar(carpeta, subir_js_gemelos = TRUE)
  expect_identical(con_js$n, m$n + 6L)
})

test_that("_headers: el texto fijo va en la metadata, con noindex, no-referrer y nosniff", {
  expect_identical(CF_HEADERS_TEXTO,
                   "/*\n  X-Robots-Tag: noindex\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n")
})

test_that("topes: más de 20,000 archivos o uno de más de 25 MiB dan E_CLOUDFLARE_LIMITE sin ninguna llamada", {
  falso <- .cff_nuevo()
  .cff_instalar(falso)

  # 20,000 archivos pasan; 20,001 no.
  justo <- list(n = CF_MAX_ARCHIVOS, archivos = data.frame(ruta = "/a.json", bytes = 1))
  expect_true(.cf_exigir_limites(justo))
  local({
    testthat::local_mocked_bindings(.cf_manifiesto = function(...) {
      list(n = CF_MAX_ARCHIVOS + 1L, archivos = data.frame(ruta = "/a.json", bytes = 1), total_bytes = 1)
    })
    err <- tryCatch(.cf_manifiesto_preparar("no-importa"), api_error = function(e) e)
    expect_s3_class(err, "api_error")
    expect_identical(err$code, "E_CLOUDFLARE_LIMITE")
    expect_identical(err$details$limite, "archivos")
    expect_identical(err$details$archivos, 20001L)
    expect_match(conditionMessage(err), "20,001 archivos")
  })

  # Un archivo de 25 MiB y un byte (disperso: no ocupa disco).
  carpeta <- .cff_carpeta()
  grande <- file.path(carpeta, "datos", "p1", "grande.json")
  con <- file(grande, "wb")
  seek(con, CF_MAX_BYTES_ARCHIVO, rw = "write")
  writeBin(as.raw(0), con)
  close(con)
  expect_equal(file.size(grande), CF_MAX_BYTES_ARCHIVO + 1)
  err <- tryCatch(.cf_manifiesto_preparar(carpeta), api_error = function(e) e)
  expect_identical(err$code, "E_CLOUDFLARE_LIMITE")
  expect_identical(err$details$limite, "peso_archivo")
  expect_identical(err$details$archivo, "datos/p1/grande.json")
  expect_match(conditionMessage(err), "\"datos/p1/grande.json\" pesa 25.0 MiB")

  # Exactamente 25 MiB pasa.
  con <- file(grande, "wb"); seek(con, CF_MAX_BYTES_ARCHIVO - 1, rw = "write"); writeBin(as.raw(0), con); close(con)
  expect_silent(.cf_exigir_limites(.cf_manifiesto(carpeta)))

  expect_length(falso$llamadas, 0L)
})
