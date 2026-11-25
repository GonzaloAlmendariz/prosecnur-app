# Imágenes del tablero (logos) como archivos del proyecto (dashboard_tablero_imagenes.R).
#
# Lo que fija este archivo: la imagen se registra en `s$files` con su `file_id`,
# que es lo que cita el documento; el tipo y las medidas salen de los bytes; un
# tope de peso y de lado; la misma imagen no se duplica; un id que no es una
# imagen del tablero falla con su causa; el paquete copia cada imagen citada a
# `recursos/` y no se arma con un logo roto.

source("setup-load-all.R")

.ti_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.ti_int32 <- function(x) as.raw(c(x %/% 16777216, (x %/% 65536) %% 256, (x %/% 256) %% 256, x %% 256))

# PNG con su IHDR (lo que leen el tipo y las medidas), un IDAT de `relleno` bytes y su IEND: un archivo
# que se puede recorrer trozo por trozo, como exige el paquete (dashboard_tablero_imagenes_metadatos.R).
.ti_trozo <- function(tipo, datos = raw(0)) {
  crc <- digest::digest(c(charToRaw(tipo), datos), algo = "crc32", serialize = FALSE)
  c(.ti_int32(length(datos)), charToRaw(tipo), datos, as.raw(strtoi(substring(crc, c(1, 3, 5, 7), c(2, 4, 6, 8)), 16L)))
}
.ti_png <- function(ancho = 120L, alto = 40L, relleno = 64L) {
  c(as.raw(c(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    .ti_trozo("IHDR", c(.ti_int32(ancho), .ti_int32(alto), as.raw(c(8, 6, 0, 0, 0)))),
    .ti_trozo("IDAT", as.raw(rep(0L, relleno))), .ti_trozo("IEND"))
}

.ti_jpeg <- function(ancho = 200L, alto = 100L) {
  as.raw(c(0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, alto %/% 256, alto %% 256, ancho %/% 256, ancho %% 256,
           rep(0L, 20)))
}

.ti_uri <- function(raw, tipo = "png") paste0("data:image/", tipo, ";base64,", jsonlite::base64_enc(raw))

.ti_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.ti_doc <- function(logo_id) {
  list(identidad = list(titulo = "Resultados", logos = list(list(id = logo_id, alt = "Logo del estudio"))),
       paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
         list(id = "t", tipo = "texto", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 1L))))))
}

test_that("una imagen se registra como archivo del proyecto y el documento la cita por su id (acnur_acg)", {
  sid <- .ti_abrir()
  expect_false(isTRUE(session_get(sid)$project_dirty))
  im <- .tablero_imagen_registrar(sid, "logo final.png", .ti_uri(.ti_png()))
  expect_true(im$nueva)
  expect_identical(im[c("nombre", "tipo", "ancho", "alto")], list(nombre = "logo final.png", tipo = "png", ancho = 120L, alto = 40L))
  meta <- session_get(sid)$files[[im$id]]
  expect_identical(meta$kind, TABLERO_IMAGEN_KIND)
  expect_identical(meta$file_id, im$id)
  expect_true(file.exists(meta$path))
  expect_identical(readBin(meta$path, "raw", 1000L), .ti_png())
  expect_true(isTRUE(session_get(sid)$project_dirty))
  # Los mismos bytes no se duplican.
  n_files <- length(session_get(sid)$files)
  otra <- .tablero_imagen_registrar(sid, "copia.png", .ti_uri(.ti_png()))
  expect_identical(otra$id, im$id)
  expect_false(otra$nueva)
  expect_length(session_get(sid)$files, n_files)
  # Un JPEG.
  j <- .tablero_imagen_registrar(sid, "foto.jpg", .ti_uri(.ti_jpeg(), "jpeg"))
  expect_identical(j[c("tipo", "ancho", "alto")], list(tipo = "jpeg", ancho = 200L, alto = 100L))
  expect_identical(session_get(sid)$files[[j$id]]$ext, "jpg")
  # El documento la cita; el registro sabe qué archivos cita.
  doc <- .tablero_guardar(sid, .ti_doc(im$id), 0L)
  expect_identical(doc$identidad$logos[[1]]$id, im$id)
  expect_identical(.tablero_imagen_fids(session_get(sid)), im$id)
  expect_setequal(vapply(.tablero_imagenes_lista(session_get(sid)), `[[`, "", "id"), c(im$id, j$id))
})

test_that("tipo, peso y medidas se leen de los bytes y fallan con su causa", {
  sid <- .ti_abrir()
  motivo <- function(datos) .ti_error(.tablero_imagen_registrar(sid, "x.png", datos))$details$motivo
  gif <- c(charToRaw("GIF89a"), as.raw(rep(0L, 40)))
  expect_identical(motivo(.ti_uri(gif)), "tipo")
  expect_identical(motivo(.ti_uri(.ti_png(), "jpeg")), "tipo_distinto")
  expect_identical(motivo(.ti_uri(.ti_png(ancho = 10L))), "medidas")
  expect_identical(motivo(.ti_uri(.ti_png(ancho = 5000L))), "medidas")
  expect_identical(motivo(.ti_uri(.ti_png(relleno = TABLERO_IMAGEN_MAX_BYTES)) ), "peso")
  expect_identical(motivo("https://ejemplo.org/logo.png"), "formato")
  expect_identical(motivo(""), "vacia")
  e <- .ti_error(.tablero_imagen_registrar(sid, "x.png", .ti_uri(gif)))
  expect_identical(e$code, "E_TABLERO_IMAGEN")
  expect_identical(e$status, 422)
  # Nada quedó registrado.
  expect_length(.tablero_imagenes_lista(session_get(sid)), 0L)
})

test_that("un id que no es una imagen del tablero, o cuyo archivo ya no está, falla con su causa", {
  sid <- .ti_abrir()
  s <- session_get(sid)
  e <- .ti_error(.tablero_imagen_meta(s, "no-existe"))
  expect_identical(e$code, "E_TABLERO_IMAGEN_NO_EXISTE")
  expect_identical(e$status, 404)
  # Un archivo del proyecto que no es una imagen del tablero tampoco sirve.
  otro <- names(s$files)[[1]]
  expect_identical(.ti_error(.tablero_imagen_meta(s, otro))$code, "E_TABLERO_IMAGEN_NO_EXISTE")
  im <- .tablero_imagen_registrar(sid, "logo.png", .ti_uri(.ti_png()))
  unlink(session_get(sid)$files[[im$id]]$path)
  e2 <- .ti_error(.tablero_imagen_meta(session_get(sid), im$id, status = 409))
  expect_identical(e2$status, 409)
  expect_match(e2$message, "ya no está")
})

test_that("el paquete copia cada logo citado a recursos y no se arma con uno roto (acnur_acg)", {
  sid <- .ti_abrir()
  im <- .tablero_imagen_registrar(sid, "logo.png", .ti_uri(.ti_png()))
  .tablero_guardar(sid, .ti_doc(im$id), 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  archivo <- file.path("recursos", paste0(im$id, ".png"))
  expect_true(file.exists(file.path(destino, archivo)))
  expect_identical(readBin(file.path(destino, archivo), "raw", 1000L), .ti_png())
  expect_identical(indice$recursos[[1]][c("id", "archivo", "tipo", "ext")],
                   list(id = im$id, archivo = archivo, tipo = "png", ext = "png"))
  expect_true(archivo %in% vapply(indice$archivos, `[[`, "", "ruta"))
  # El nombre original del archivo no viaja.
  txt <- paste(readLines(file.path(destino, "indice.json"), warn = FALSE), collapse = "")
  expect_false(grepl("logo.png", txt, fixed = TRUE))

  unlink(session_get(sid)$files[[im$id]]$path)
  destino2 <- file.path(withr::local_tempdir(), "paquete2")
  e <- .ti_error(.tablero_paquete_armar(sid, destino2))
  expect_identical(e$code, "E_TABLERO_IMAGEN_NO_EXISTE")
  expect_identical(e$status, 409)
  expect_false(dir.exists(destino2))
})

test_that("un id de imagen con un tramo de 8 dígitos no se lee como DNI; un DNI suelto sí", {
  d <- withr::local_tempdir()
  id <- "38121405-5b0e-4e44-9d3a-2a1f3c9b7e10"
  writeLines(jsonlite::toJSON(list(recursos = list(list(id = id, archivo = paste0("recursos/", id, ".png")))),
                              auto_unbox = TRUE), file.path(d, "indice.json"))
  expect_identical(nrow(.tablero_paquete_detectar_pii(d)), 0L)
  writeLines(jsonlite::toJSON(list(nota = "DNI 38121405"), auto_unbox = TRUE), file.path(d, "otro.json"))
  h <- .tablero_paquete_detectar_pii(d)
  expect_identical(h$tipo, "dni_pe")
  expect_identical(h$archivo, "otro.json")
})

test_that("la imagen citada viaja en el .pulso y el paquete se arma al reabrir; la no citada no viaja (acnur_acg)", {
  sid <- .ti_abrir()
  citada <- .tablero_imagen_registrar(sid, "logo.png", .ti_uri(.ti_png()))
  suelta <- .tablero_imagen_registrar(sid, "otra.png", .ti_uri(.ti_png(ancho = 64L)))
  .tablero_guardar(sid, .ti_doc(citada$id), 0L)
  ruta <- file.path(withr::local_tempdir(), "con-logo.pulso")
  build_pulso(sid, ruta, project_name = "con-logo")
  en_zip <- zip::zip_list(ruta)$filename
  expect_true(any(grepl(citada$id, en_zip, fixed = TRUE)))
  expect_false(any(grepl(suelta$id, en_zip, fixed = TRUE)))

  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id))
  s2 <- session_get(ld$session_id)
  meta <- .tablero_imagen_meta(s2, citada$id)
  expect_identical(readBin(meta$path, "raw", 1000L), .ti_png())
  expect_identical(vapply(.tablero_imagenes_lista(s2), `[[`, "", "id"), citada$id)
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(ld$session_id, destino)
  expect_identical(indice$recursos[[1]]$id, citada$id)
  expect_identical(readBin(file.path(destino, indice$recursos[[1]]$archivo), "raw", 1000L), .ti_png())
})

test_that("rutas: POST /imagen registra, GET /imagenes lista y GET /imagen/<id> da los bytes también con ?sid= (acnur_acg)", {
  sid <- .ti_abrir()
  pr <- mount_dashboard_tablero(plumber::pr())
  eps <- unlist(pr$endpoints, recursive = FALSE)
  llamar <- function(verbo, path, body = NULL, cabecera = TRUE, args = list()) {
    hit <- which(vapply(eps, function(e) identical(e$path, path) && verbo %in% e$verbs, logical(1)))
    expect_length(hit, 1L)
    req <- new.env(parent = emptyenv())
    if (cabecera) req$HTTP_X_PULSO_SESSION <- sid
    if (!is.null(body)) req$postBody <- as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
    res <- new.env(parent = emptyenv()); res$status <- 200L
    res$headers <- list(); res$setHeader <- function(k, v) res$headers[[k]] <- v
    out <- do.call(eps[[hit]]$getFunc(), c(list(req, res), args))
    list(status = as.integer(res$status), json = out, res = res)
  }
  r <- llamar("POST", "/api/dashboard/tablero/imagen", list(nombre = "logo.png", datos = .ti_uri(.ti_png())))
  expect_identical(r$status, 200L)
  id <- r$json$imagen$id
  expect_identical(r$json$imagen$tipo, "png")
  malo <- llamar("POST", "/api/dashboard/tablero/imagen", list(nombre = "x", datos = "nada"))
  expect_identical(malo$json$error$code, "E_TABLERO_IMAGEN")
  ajeno <- llamar("POST", "/api/dashboard/tablero/imagen", list(nombre = "x", datos = "nada", ruta = "/tmp"))
  expect_identical(ajeno$json$error$code, "E_BAD_REQUEST")
  l <- llamar("GET", "/api/dashboard/tablero/imagenes")
  expect_identical(vapply(l$json$imagenes, `[[`, "", "id"), id)
  g <- llamar("GET", "/api/dashboard/tablero/imagen/<id>", cabecera = FALSE, args = list(id = id, sid = sid))
  expect_identical(g$res$body, .ti_png())
  expect_identical(g$res$headers[["Content-Type"]], "image/png")
  falta <- llamar("GET", "/api/dashboard/tablero/imagen/<id>", args = list(id = "no-existe"))
  expect_identical(falta$status, 404L)
  expect_identical(falta$json$error$code, "E_TABLERO_IMAGEN_NO_EXISTE")
})

test_that("el logo incrustado del Dashboard actual se registra tal cual (acnur_pdm)", {
  sid <- .ti_abrir("acnur_pdm")
  uri <- as.character(session_get(sid)$dashboard_config$logo_data_uri %||% "")[1]
  testthat::skip_if(is.na(uri) || !nzchar(uri), "acnur_pdm no trae logo incrustado")
  im <- .tablero_imagen_registrar(sid, "logo del dashboard", uri)
  expect_true(im$tipo %in% c("png", "jpeg"))
  expect_gt(im$ancho, 0L)
})

test_that("un bloque Imagen cita uno de los logos del tablero; otro id falla al guardar", {
  doc <- function(imagen) {
    d <- .ti_doc("logo-1")
    d$paginas[[1]]$bloques[[2]] <- list(id = "img", tipo = "imagen", posicion = list(col = 0L, fila = 1L, ancho = 4L, alto = 2L),
                                         aspecto = list(imagen = imagen))
    d
  }
  ok <- .tablero_normalizar(doc("logo-1"))
  expect_identical(ok$paginas[[1]]$bloques[[2]]$aspecto$imagen, "logo-1")
  sin <- doc(NULL)
  sin$paginas[[1]]$bloques[[2]]$aspecto <- list()
  expect_silent(.tablero_normalizar(sin))
  e <- .ti_error(.tablero_normalizar(doc("otro")))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$bloque, "img")
  expect_identical(unlist(e$details$logos), "logo-1")
})
