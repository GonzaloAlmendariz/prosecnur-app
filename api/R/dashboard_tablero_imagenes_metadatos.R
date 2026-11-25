# Metadatos de las imágenes del tablero fuera del paquete (hallazgo M12 de la revisión metodológica del
# 2026-11-24).
#
# Un logo o la imagen de una escena viajaba al paquete tal cual se subió: un JPEG con la ubicación, la fecha y el
# autor de la foto (EXIF, XMP, IPTC) o un PNG con textos (tEXt, iTXt, zTXt) y datos de la cámara (eXIf). Al
# escribir cada imagen en `recursos/` (`.tablero_paquete_imagenes`, dashboard_tablero_paquete.R), sus bytes pasan
# por aquí. No se recomprime nada ni cambia ningún píxel: se copian tal cual los trozos de la imagen y se dejan
# fuera los demás. La imagen registrada en el proyecto no cambia.
#
#   PNG   se conservan IHDR, PLTE, IDAT, IEND y tRNS (la transparencia). Todo lo demás se quita, también los
#         trozos de manejo de color (gAMA, cHRM, sRGB, iCCP) y lo que venga después de IEND.
#   JPEG  se conservan SOI, APP0 (JFIF) y los segmentos de la imagen (tablas, cuadro, barridos y sus datos),
#         y EOI. Se quitan APP1 a APP15 y los comentarios (COM), con dos salvedades para que la imagen se vea
#         igual: APP14 "Adobe" (12 bytes de números que dicen cómo decodificar los colores de un JPEG CMYK) se
#         conserva, y si el EXIF dice que la foto va girada (orientación distinta de 1) se escribe un EXIF nuevo
#         que solo trae la orientación. Lo que venga después de EOI se quita.
#
# Si el archivo no se puede recorrer con seguridad (firma, largo de un trozo, tipo de trozo, segmento sin
# marcador, imagen sin datos o sin final, EXIF ilegible), el armado falla con E_TABLERO_IMAGEN y su motivo, en
# lugar de publicar la imagen sin revisar.

TABLERO_IMAGEN_PNG_CONSERVA <- c("IHDR", "PLTE", "IDAT", "IEND", "tRNS")

.tablero_imagen_meta_falla <- function(id, motivo, detalle) {
  .tablero_imagen_error(   # dashboard_tablero_imagenes.R
    sprintf("La imagen '%s' no se pudo revisar antes de publicarla (%s): vuelve a guardarla como PNG o JPEG y súbela otra vez.",
            id, detalle),
    id = id, motivo = motivo)
}

# Entero sin signo de 2 o 4 bytes, con el orden de bytes dado.
.tablero_imagen_uint <- function(b, big = TRUE) {
  v <- as.numeric(as.integer(b))
  if (!big) v <- rev(v)
  sum(v * 256^(rev(seq_along(v)) - 1))
}

#' PNG sin sus trozos de metadatos
#' @return `list(raw, quitados)`: `quitados` son los tipos de trozo que no viajan.
#' @keywords internal
.tablero_imagen_png_limpio <- function(raw, id) {
  firma <- as.raw(c(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))
  n <- length(raw)
  if (n < 8L || !identical(raw[1:8], firma)) .tablero_imagen_meta_falla(id, "png_firma", "no empieza como un PNG")
  conservar <- list(1:8)
  quitados <- character(0)
  pos <- 9L
  primero <- TRUE
  con_datos <- FALSE
  repeat {
    if (pos + 11L > n) .tablero_imagen_meta_falla(id, "png_sin_final", "termina antes de su trozo final")
    largo <- .tablero_imagen_uint(raw[pos:(pos + 3L)])
    tipo_b <- as.integer(raw[(pos + 4L):(pos + 7L)])
    if (!all(tipo_b %in% c(65:90, 97:122))) .tablero_imagen_meta_falla(id, "png_trozo", "trae un trozo sin tipo válido")
    tipo <- rawToChar(raw[(pos + 4L):(pos + 7L)])
    fin <- pos + 11 + largo
    if (largo > 2^31 - 1 || fin > n) .tablero_imagen_meta_falla(id, "png_largo", "un trozo dice medir más que el archivo")
    if (primero && !identical(tipo, "IHDR")) .tablero_imagen_meta_falla(id, "png_cabecera", "no empieza por su cabecera")
    primero <- FALSE
    if (tipo %in% TABLERO_IMAGEN_PNG_CONSERVA) conservar[[length(conservar) + 1L]] <- pos:as.integer(fin)
    else quitados <- c(quitados, tipo)
    if (identical(tipo, "IDAT")) con_datos <- TRUE
    pos <- as.integer(fin) + 1L
    if (identical(tipo, "IEND")) break
  }
  if (!con_datos) .tablero_imagen_meta_falla(id, "png_sin_datos", "no trae los datos de la imagen")
  if (pos <= n) quitados <- c(quitados, "despues_de_IEND")
  list(raw = raw[unlist(conservar, use.names = FALSE)], quitados = unique(quitados))
}

# Orientación de un EXIF (datos de APP1 desde "Exif\0\0"): 1 a 8, o NA si no la declara. Falla si no se puede leer.
.tablero_imagen_exif_orientacion <- function(d, id) {
  ilegible <- function() .tablero_imagen_meta_falla(id, "exif", "su EXIF no se puede leer")
  if (length(d) < 14L) ilegible()
  t <- d[7:length(d)]
  big <- identical(t[1:2], charToRaw("MM"))
  if (!big && !identical(t[1:2], charToRaw("II"))) ilegible()
  u <- function(i, k) { if (i + k - 1L > length(t)) ilegible(); .tablero_imagen_uint(t[i:(i + k - 1L)], big) }
  if (u(3L, 2L) != 42) ilegible()
  ifd <- u(5L, 4L) + 1
  cuantos <- u(ifd, 2L)
  for (k in seq_len(cuantos)) {
    e <- ifd + 2 + (k - 1) * 12
    if (u(e, 2L) == 0x0112) {
      o <- u(e + 8, 2L)
      return(if (o >= 1 && o <= 8) as.integer(o) else NA_integer_)
    }
  }
  NA_integer_
}

# Segmento APP1 con un EXIF que solo trae la orientación (big endian, una entrada en IFD0).
.tablero_imagen_exif_solo_orientacion <- function(o) {
  datos <- c(charToRaw("Exif"), as.raw(c(0, 0)), charToRaw("MM"), as.raw(c(0x00, 0x2a, 0, 0, 0, 8, 0, 1,
             0x01, 0x12, 0x00, 0x03, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0)))
  largo <- length(datos) + 2L
  c(as.raw(c(0xff, 0xe1, largo %/% 256L, largo %% 256L)), datos)
}

#' JPEG sin sus segmentos de metadatos
#' @return `list(raw, quitados)`: `quitados` son los marcadores que no viajan ("APP1", "COM", ...).
#' @keywords internal
.tablero_imagen_jpeg_limpio <- function(raw, id) {
  n <- length(raw)
  if (n < 4L || raw[1] != as.raw(0xff) || raw[2] != as.raw(0xd8)) .tablero_imagen_meta_falla(id, "jpeg_firma", "no empieza como un JPEG")
  # Marcadores dentro de los datos de un barrido: 0xFF seguido de algo que no es 0x00, RSTn ni otro 0xFF.
  ff <- which(raw == as.raw(0xff))
  ff <- ff[ff < n]
  sig <- as.integer(raw[ff + 1L])
  marcas <- ff[!(sig %in% c(0x00, 0xd0:0xd7, 0xff))]
  piezas <- list(1:2)
  orientacion <- NA_integer_
  tras_app0 <- 1L
  quitados <- character(0)
  con_cuadro <- FALSE; con_barrido <- FALSE
  pos <- 3L
  repeat {
    if (pos + 1L > n) .tablero_imagen_meta_falla(id, "jpeg_sin_final", "termina antes de su marcador final")
    if (raw[pos] != as.raw(0xff)) .tablero_imagen_meta_falla(id, "jpeg_segmento", "trae un segmento sin marcador")
    m <- as.integer(raw[pos + 1L])
    if (m == 0xff) { pos <- pos + 1L; next }   # relleno antes de un marcador
    if (m == 0xd9) { piezas[[length(piezas) + 1L]] <- pos:(pos + 1L); pos <- pos + 2L; break }
    if (m %in% c(0x01, 0xd0:0xd7)) { piezas[[length(piezas) + 1L]] <- pos:(pos + 1L); pos <- pos + 2L; next }
    if (pos + 3L > n) .tablero_imagen_meta_falla(id, "jpeg_largo", "un segmento termina antes de su largo")
    largo <- .tablero_imagen_uint(raw[(pos + 2L):(pos + 3L)])
    fin <- pos + 1L + largo
    if (largo < 2 || fin > n) .tablero_imagen_meta_falla(id, "jpeg_largo", "un segmento dice medir más que el archivo")
    fin <- as.integer(fin)
    datos <- if (largo > 2) raw[(pos + 4L):fin] else raw(0)
    adobe <- m == 0xee && length(datos) == 12L && identical(datos[1:5], charToRaw("Adobe"))
    if ((m >= 0xe1 && m <= 0xef && !adobe) || m == 0xfe) {
      nombre <- if (m == 0xfe) "COM" else sprintf("APP%d", m - 0xe0)
      quitados <- c(quitados, nombre)
      if (m == 0xe1 && length(datos) >= 6L && identical(datos[1:6], c(charToRaw("Exif"), as.raw(c(0, 0))))) {
        o <- .tablero_imagen_exif_orientacion(datos, id)
        if (!is.na(o)) orientacion <- o
      }
    } else {
      piezas[[length(piezas) + 1L]] <- pos:fin
      if (m == 0xe0 && length(piezas) == 2L) tras_app0 <- 2L
      if (m %in% c(0xc0:0xc3, 0xc5:0xc7, 0xc9:0xcb, 0xcd:0xcf)) con_cuadro <- TRUE
    }
    pos <- fin + 1L
    if (m == 0xda) {
      # Datos del barrido, tal cual, hasta el siguiente marcador.
      con_barrido <- TRUE
      sigue <- marcas[marcas >= pos]
      if (!length(sigue)) .tablero_imagen_meta_falla(id, "jpeg_sin_final", "sus datos no terminan en un marcador")
      if (sigue[[1]] > pos) piezas[[length(piezas) + 1L]] <- pos:(sigue[[1]] - 1L)
      pos <- sigue[[1]]
    }
  }
  if (!con_cuadro || !con_barrido) .tablero_imagen_meta_falla(id, "jpeg_sin_datos", "no trae los datos de la imagen")
  if (pos <= n) quitados <- c(quitados, "despues_de_EOI")
  out <- raw[unlist(piezas, use.names = FALSE)]
  if (!is.na(orientacion) && orientacion != 1L) {
    corte <- length(unlist(piezas[seq_len(tras_app0)], use.names = FALSE))
    out <- c(out[seq_len(corte)], .tablero_imagen_exif_solo_orientacion(orientacion), out[-seq_len(corte)])
  }
  list(raw = out, quitados = unique(quitados))
}

#' Bytes de una imagen del tablero sin metadatos, por su tipo
#' @param tipo "png" o "jpeg" (el de la imagen registrada, leído de sus bytes al subirla).
#' @keywords internal
.tablero_imagen_sin_metadatos <- function(raw, tipo, id) {
  switch(tipo %||% "",
    png = .tablero_imagen_png_limpio(raw, id),
    jpeg = .tablero_imagen_jpeg_limpio(raw, id),
    .tablero_imagen_meta_falla(id, "tipo", "no es PNG ni JPEG"))
}

#' Escribe en el paquete la imagen registrada `meta`, sin metadatos, en `archivo` (relativo a `destino`)
#' @keywords internal
.tablero_paquete_escribir_imagen <- function(meta, destino, archivo) {
  raw <- tryCatch(.tablero_html_bytes(meta$path), error = function(e) NULL)   # dashboard_tablero_html_unico.R
  if (is.null(raw) || !length(raw)) {
    .tablero_paquete_error(409, "E_TABLERO_IMAGEN_NO_EXISTE",   # dashboard_tablero_paquete.R
      sprintf("La imagen '%s' no se pudo copiar al paquete: vuelve a subirla.", meta$file_id),
      id = meta$file_id, archivo = archivo)
  }
  limpio <- .tablero_imagen_sin_metadatos(raw, meta$tipo %||% .cmail_image_type_raw(raw), meta$file_id)
  con <- file(file.path(destino, archivo), open = "wb")
  on.exit(close(con))
  writeBin(limpio$raw, con)
  invisible(limpio$quitados)
}
