# Imágenes del tablero sin metadatos en el paquete (dashboard_tablero_imagenes_metadatos.R; hallazgo M12 de la
# revisión metodológica del 2026-11-24).
#
# Lo que fija este archivo, con imágenes sintéticas armadas aquí:
#   1. Un PNG con tEXt, iTXt, gAMA y datos después de IEND sale con IHDR, tRNS, IDAT e IEND, cada uno con sus
#      bytes y en su orden: los píxeles no cambian.
#   2. Un JPEG con EXIF (con un lugar y una orientación), XMP, un comentario y datos después de EOI sale con SOI,
#      JFIF, las tablas, el cuadro, el barrido con sus datos tal cual y EOI; la orientación vuelve en un EXIF que
#      solo la trae. Con orientación 1 no queda ningún EXIF. APP14 "Adobe" se conserva.
#   3. Un archivo que no se puede recorrer falla con E_TABLERO_IMAGEN y su motivo.
#   4. En el paquete armado la imagen va sin sus metadatos, su copia .js es la de la imagen limpia y la imagen del
#      proyecto no cambia.

source("setup-load-all.R")

.tim_int32 <- function(x) writeBin(as.integer(x), raw(), size = 4L, endian = "big")
.tim_trozo <- function(tipo, datos = raw(0)) {
  crc <- digest::digest(c(charToRaw(tipo), datos), algo = "crc32", serialize = FALSE)
  c(.tim_int32(length(datos)), charToRaw(tipo), datos, as.raw(strtoi(substring(crc, c(1, 3, 5, 7), c(2, 4, 6, 8)), 16L)))
}
.TIM_FIRMA <- as.raw(c(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))
.TIM_IHDR <- .tim_trozo("IHDR", c(.tim_int32(64L), .tim_int32(32L), as.raw(c(8, 6, 0, 0, 0))))
.TIM_TRNS <- .tim_trozo("tRNS", as.raw(c(0, 255)))
.TIM_IDAT <- .tim_trozo("IDAT", as.raw(seq_len(300) %% 256L))
.TIM_IEND <- .tim_trozo("IEND")
.tim_png_con_texto <- function() {
  c(.TIM_FIRMA, .TIM_IHDR,
    .tim_trozo("tEXt", c(charToRaw("Author"), as.raw(0), charToRaw("Ana Quispe"))),
    .tim_trozo("gAMA", .tim_int32(45455L)), .TIM_TRNS,
    .tim_trozo("iTXt", c(charToRaw("Location"), as.raw(c(0, 0, 0, 0, 0)), charToRaw("Lima -12.04 -77.03"))),
    .TIM_IDAT, .TIM_IEND, charToRaw("datos ocultos al final"))
}

.tim_seg <- function(marca, datos) {
  largo <- length(datos) + 2L
  c(as.raw(c(0xff, marca, largo %/% 256L, largo %% 256L)), datos)
}
# EXIF big endian con dos entradas en IFD0: orientación y un texto (Artist).
.tim_exif <- function(orientacion) {
  texto <- c(charToRaw("Ana Quispe, Lima"), as.raw(0))
  tiff <- c(charToRaw("MM"), as.raw(c(0x00, 0x2a)), .tim_int32(8L), as.raw(c(0, 2)),
            as.raw(c(0x01, 0x12, 0x00, 0x03)), .tim_int32(1L), as.raw(c(0, orientacion, 0, 0)),
            as.raw(c(0x01, 0x3b, 0x00, 0x02)), .tim_int32(length(texto)), .tim_int32(38L),
            .tim_int32(0L), texto)
  .tim_seg(0xe1, c(charToRaw("Exif"), as.raw(c(0, 0)), tiff))
}
.TIM_SOI <- as.raw(c(0xff, 0xd8))
.TIM_APP0 <- .tim_seg(0xe0, c(charToRaw("JFIF"), as.raw(c(0, 1, 1, 0, 0, 1, 0, 1, 0, 0))))
.TIM_DQT <- .tim_seg(0xdb, as.raw(c(0, seq_len(64))))
.TIM_SOF <- .tim_seg(0xc0, as.raw(c(8, 0, 16, 0, 32, 1, 1, 0x11, 0)))
.TIM_DHT <- .tim_seg(0xc4, as.raw(c(0, rep(0, 15), 1, 0)))
.TIM_SOS <- .tim_seg(0xda, as.raw(c(1, 1, 0, 0, 63, 0)))
# Datos del barrido con un 0xFF escapado (FF 00) y un reinicio (FF D0): no son marcadores.
.TIM_DATOS <- as.raw(c(0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd0, 0x78, 0x9a))
.TIM_EOI <- as.raw(c(0xff, 0xd9))
.TIM_ADOBE <- .tim_seg(0xee, c(charToRaw("Adobe"), as.raw(c(0, 100, 0, 0, 0, 0, 1))))
.tim_jpeg <- function(orientacion = 6L, adobe = FALSE) {
  c(.TIM_SOI, .TIM_APP0, .tim_exif(orientacion),
    .tim_seg(0xe1, c(charToRaw("http://ns.adobe.com/xap/1.0/"), as.raw(0), charToRaw("<x:xmpmeta>Autor</x:xmpmeta>"))),
    .tim_seg(0xfe, charToRaw("Foto de Ana Quispe")), if (adobe) .TIM_ADOBE,
    .TIM_DQT, .TIM_SOF, .TIM_DHT, .TIM_SOS, .TIM_DATOS, .TIM_EOI, charToRaw("cola"))
}

.tim_contiene <- function(raw, texto) {
  p <- charToRaw(texto); k <- length(p)
  any(vapply(seq_len(max(0L, length(raw) - k + 1L)), function(i) identical(raw[i:(i + k - 1L)], p), logical(1)))
}
.tim_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("un PNG sale con sus trozos de imagen y sin textos ni lo que sigue a IEND", {
  r <- .tablero_imagen_sin_metadatos(.tim_png_con_texto(), "png", "logo")
  expect_identical(r$raw, c(.TIM_FIRMA, .TIM_IHDR, .TIM_TRNS, .TIM_IDAT, .TIM_IEND))
  expect_setequal(r$quitados, c("tEXt", "gAMA", "iTXt", "despues_de_IEND"))
  expect_false(.tim_contiene(r$raw, "Ana Quispe"))
  # Un PNG ya limpio sale idéntico.
  expect_identical(.tablero_imagen_sin_metadatos(r$raw, "png", "logo")$raw, r$raw)
})

test_that("un JPEG sale sin EXIF, XMP ni comentario; la orientación vuelve sola en un EXIF mínimo", {
  r <- .tablero_imagen_sin_metadatos(.tim_jpeg(6L), "jpeg", "foto")
  expect_identical(r$raw, c(.TIM_SOI, .TIM_APP0, .tablero_imagen_exif_solo_orientacion(6L),
                            .TIM_DQT, .TIM_SOF, .TIM_DHT, .TIM_SOS, .TIM_DATOS, .TIM_EOI))
  expect_setequal(r$quitados, c("APP1", "COM", "despues_de_EOI"))
  for (t in c("Ana Quispe", "xmpmeta", "Lima", "cola")) expect_false(.tim_contiene(r$raw, t), info = t)
  # El EXIF nuevo se lee con el mismo lector y dice la misma orientación.
  nuevo <- .tablero_imagen_exif_solo_orientacion(6L)
  expect_identical(.tablero_imagen_exif_orientacion(nuevo[-(1:4)], "foto"), 6L)
  # Las medidas se siguen leyendo de los bytes.
  expect_identical(.cmail_jpeg_size_raw(r$raw)[c("width", "height")], .cmail_jpeg_size_raw(.tim_jpeg(6L))[c("width", "height")])
  # Con orientación 1 no queda ningún EXIF; APP14 Adobe se conserva.
  r1 <- .tablero_imagen_sin_metadatos(.tim_jpeg(1L, adobe = TRUE), "jpeg", "foto")
  expect_identical(r1$raw, c(.TIM_SOI, .TIM_APP0, .TIM_ADOBE, .TIM_DQT, .TIM_SOF, .TIM_DHT, .TIM_SOS, .TIM_DATOS, .TIM_EOI))
})

test_that("un archivo que no se puede recorrer falla con E_TABLERO_IMAGEN y su motivo", {
  motivo <- function(raw, tipo) {
    e <- .tim_error(.tablero_imagen_sin_metadatos(raw, tipo, "x"))
    expect_identical(e$code, "E_TABLERO_IMAGEN")
    e$details$motivo
  }
  png <- c(.TIM_FIRMA, .TIM_IHDR, .TIM_IDAT, .TIM_IEND)
  largo <- png; largo[34:37] <- .tim_int32(100000L)   # el IDAT dice medir más que el archivo
  expect_identical(motivo(largo, "png"), "png_largo")
  expect_identical(motivo(c(.TIM_FIRMA, .TIM_IHDR, .TIM_IDAT), "png"), "png_sin_final")
  expect_identical(motivo(c(.TIM_FIRMA, .TIM_IHDR, .TIM_IEND), "png"), "png_sin_datos")
  expect_identical(motivo(c(.TIM_FIRMA, .TIM_IDAT, .TIM_IHDR, .TIM_IEND), "png"), "png_cabecera")
  expect_identical(motivo(c(.TIM_FIRMA, .TIM_IHDR, as.raw(rep(0, 12)), .TIM_IDAT, .TIM_IEND), "png"), "png_trozo")
  jpg <- .tim_jpeg(1L)
  expect_identical(motivo(jpg[seq_len(length(jpg) - 6L)], "jpeg"), "jpeg_sin_final")
  expect_identical(motivo(c(.TIM_SOI, .TIM_APP0, .TIM_EOI), "jpeg"), "jpeg_sin_datos")
  exif_roto <- .tim_seg(0xe1, c(charToRaw("Exif"), as.raw(c(0, 0)), charToRaw("XX")))
  expect_identical(motivo(c(.TIM_SOI, exif_roto, .TIM_DQT, .TIM_SOF, .TIM_SOS, .TIM_DATOS, .TIM_EOI), "jpeg"), "exif")
  expect_identical(motivo(charToRaw("GIF89a"), "gif"), "tipo")
})

.tim_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

test_that("en el paquete armado cada imagen va sin metadatos; la del proyecto no cambia (acnur_acg)", {
  sid <- .tim_abrir()
  uri <- function(raw, tipo) paste0("data:image/", tipo, ";base64,", jsonlite::base64_enc(raw))
  png <- .tablero_imagen_registrar(sid, "logo.png", uri(.tim_png_con_texto(), "png"))
  jpg <- .tablero_imagen_registrar(sid, "foto.jpg", uri(.tim_jpeg(6L), "jpeg"))
  doc <- list(identidad = list(titulo = "Resultados", logos = list(list(id = png$id, alt = "Logo"), list(id = jpg$id, alt = "Foto"))),
              paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
                list(id = "t", tipo = "texto", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 1L))))))
  .tablero_guardar(sid, doc, 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  por <- stats::setNames(indice$recursos, vapply(indice$recursos, `[[`, "", "id"))
  b_png <- .tablero_html_bytes(file.path(destino, por[[png$id]]$archivo))
  b_jpg <- .tablero_html_bytes(file.path(destino, por[[jpg$id]]$archivo))
  expect_identical(b_png, c(.TIM_FIRMA, .TIM_IHDR, .TIM_TRNS, .TIM_IDAT, .TIM_IEND))
  expect_identical(b_jpg, .tablero_imagen_sin_metadatos(.tim_jpeg(6L), "jpeg", "x")$raw)
  for (t in c("Ana Quispe", "Lima")) {
    expect_false(.tim_contiene(b_png, t))
    expect_false(.tim_contiene(b_jpg, t))
  }
  # La copia .js es la de la imagen limpia, y el índice registra el peso de lo que se escribió.
  js <- .tablero_html_texto(.tablero_html_bytes(file.path(destino, paste0(por[[png$id]]$archivo, ".js"))))
  expect_identical(js, enc2utf8(.tablero_paquete_recurso_js_texto(por[[png$id]]$archivo, b_png)))
  bytes <- stats::setNames(vapply(indice$archivos, `[[`, integer(1), "bytes"), vapply(indice$archivos, `[[`, "", "ruta"))
  expect_identical(unname(bytes[[por[[png$id]]$archivo]]), length(b_png))
  # La imagen registrada en el proyecto sigue con sus bytes.
  expect_identical(.tablero_html_bytes(session_get(sid)$files[[png$id]]$path), .tim_png_con_texto())
})
