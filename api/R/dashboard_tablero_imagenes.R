# Imágenes del tablero: logos y la imagen de un paso (ADR 0151, enmienda del
# 2026-11-20: "un logo es {id, alt}, donde id es el identificador de un archivo
# del proyecto"; plan del Dashboard, etapa E4, pendiente de logos).
#
# El logo del Dashboard actual vive en `dashboard_config$logo_data_uri`, una
# imagen incrustada sin identificador. El tablero no la cita así: la imagen se
# registra como archivo del proyecto (`s$files`, el mismo registro que llena
# `save_upload` en io.R, con su `file_id`, nombre original, ruta, tamaño y
# extensión) y el documento la cita por ese `file_id` en `identidad.logos[].id`.
#
#   subir   `.tablero_imagen_registrar(sid, nombre, datos)`: `datos` es un data
#           URI "data:image/png;base64,..." (o jpeg). El tipo se lee de los
#           bytes, no del data URI ni del nombre; tiene que coincidir con el que
#           declara el data URI. PNG o JPEG, hasta 1 MB y de 16 a 4000 px por
#           lado. Una imagen igual (mismo sha256) ya registrada para el tablero
#           devuelve su id y no se duplica.
#   leer    `.tablero_imagen_meta(s, id)`: falla con E_TABLERO_IMAGEN_NO_EXISTE si
#           el id no es una imagen del tablero o su archivo ya no está.
#   paquete `.tablero_paquete_imagenes` (dashboard_tablero_paquete.R) copia cada
#           imagen citada a `recursos/<id>.<ext>` y la declara en el índice.
#
# Pendiente fuera de este archivo (decisión del lead, ver la salida de la etapa
# E4): que el `.pulso` lleve estas imágenes en `files/`. Hoy solo viajan los
# archivos que `.pulso_collect_input_fids` (project_pulso.R) encuentra citados
# en el estado; `.tablero_imagen_fids` da los de este registro.

TABLERO_IMAGEN_KIND <- "tablero_imagen"
TABLERO_IMAGEN_MAX_BYTES <- 1024L * 1024L
TABLERO_IMAGEN_LADO <- c(16L, 4000L)
TABLERO_IMAGEN_TIPOS <- c(png = "png", jpeg = "jpg")

.tablero_imagen_error <- function(mensaje, ...) {
  stop_api(422, "E_TABLERO_IMAGEN", mensaje, details = list(...))
}

# Bytes y tipo declarado de un data URI de imagen en base64.
.tablero_imagen_decodificar <- function(datos) {
  if (!is.character(datos) || length(datos) != 1L || is.na(datos) || !nzchar(datos)) {
    .tablero_imagen_error("La imagen llega vacía: hace falta un data URI en base64.", motivo = "vacia")
  }
  m <- regmatches(datos, regexec("^data:image/(png|jpeg|jpg);base64,(.*)$", datos))[[1]]
  if (length(m) != 3L) {
    .tablero_imagen_error("La imagen tiene que llegar como data URI PNG o JPEG en base64.", motivo = "formato")
  }
  # Tope antes de decodificar: base64 ocupa 4/3 de los bytes.
  if (nchar(m[[3]], type = "bytes") > ceiling(TABLERO_IMAGEN_MAX_BYTES * 4 / 3) + 4L) {
    .tablero_imagen_error("La imagen pesa más de 1 MB; reduce su peso antes de subirla.", motivo = "peso",
                          tope_bytes = TABLERO_IMAGEN_MAX_BYTES)
  }
  raw <- tryCatch(jsonlite::base64_dec(gsub("[[:space:]]", "", m[[3]])), error = function(e) NULL)
  if (is.null(raw) || !length(raw)) {
    .tablero_imagen_error("La imagen no se pudo leer: el base64 no es válido.", motivo = "base64")
  }
  list(raw = raw, declarado = if (identical(m[[2]], "png")) "png" else "jpeg")
}

#' Valida los bytes de una imagen del tablero
#' @return `list(tipo, ext, ancho, alto)`.
#' @keywords internal
.tablero_imagen_validar <- function(raw, declarado = NULL) {
  if (length(raw) > TABLERO_IMAGEN_MAX_BYTES) {
    .tablero_imagen_error("La imagen pesa más de 1 MB; reduce su peso antes de subirla.", motivo = "peso",
                          bytes = length(raw), tope_bytes = TABLERO_IMAGEN_MAX_BYTES)
  }
  # El tipo y las medidas se leen de los bytes, con los lectores de las imágenes del correo.
  tipo <- .cmail_image_type_raw(raw)
  if (is.null(tipo)) {
    .tablero_imagen_error("La imagen no es PNG ni JPEG.", motivo = "tipo")
  }
  if (!is.null(declarado) && !identical(tipo, declarado)) {
    .tablero_imagen_error(sprintf("El data URI dice %s y los bytes son de un %s.", toupper(declarado), toupper(tipo)),
                          motivo = "tipo_distinto", declarado = declarado, tipo = tipo)
  }
  medidas <- if (identical(tipo, "png")) .cmail_png_size_raw(raw) else .cmail_jpeg_size_raw(raw)
  if (is.null(medidas)) .tablero_imagen_error("No se pudieron leer las medidas de la imagen.", motivo = "medidas")
  lados <- c(as.integer(medidas$width), as.integer(medidas$height))
  if (any(lados < TABLERO_IMAGEN_LADO[[1]]) || any(lados > TABLERO_IMAGEN_LADO[[2]])) {
    .tablero_imagen_error(sprintf("La imagen mide %d por %d px; cada lado va de %d a %d px.",
                                  lados[[1]], lados[[2]], TABLERO_IMAGEN_LADO[[1]], TABLERO_IMAGEN_LADO[[2]]),
                          motivo = "medidas", ancho = lados[[1]], alto = lados[[2]])
  }
  list(tipo = tipo, ext = unname(TABLERO_IMAGEN_TIPOS[[tipo]]), ancho = lados[[1]], alto = lados[[2]])
}

# Nombre que se guarda como `original_name`: sin carpetas ni caracteres de control.
.tablero_imagen_nombre <- function(nombre, ext) {
  n <- basename(trimws(as.character(nombre %||% "")[1]))
  n <- gsub("[[:cntrl:]/\\\\]", "", if (is.na(n)) "" else n)
  n <- substr(n, 1L, 120L)
  if (!nzchar(n)) n <- paste0("imagen.", ext)
  n
}

# Lo que se devuelve de una imagen registrada (sin la ruta en disco).
.tablero_imagen_publica <- function(meta) {
  list(id = meta$file_id, nombre = meta$original_name, tipo = meta$tipo %||% NA_character_,
       ancho = meta$ancho %||% NA_integer_, alto = meta$alto %||% NA_integer_,
       bytes = as.integer(meta$size %||% NA_integer_))
}

#' Registra una imagen del tablero como archivo del proyecto
#'
#' @param nombre Nombre original del archivo (solo para mostrarlo).
#' @param datos Data URI PNG o JPEG en base64.
#' @return La imagen registrada, `{id, nombre, tipo, ancho, alto, bytes}`, y
#'   `nueva` (FALSE si ya estaba registrada con los mismos bytes).
#' @keywords internal
.tablero_imagen_registrar <- function(sid, nombre, datos) {
  dec <- .tablero_imagen_decodificar(datos)
  info <- .tablero_imagen_validar(dec$raw, dec$declarado)
  hash <- digest::digest(dec$raw, algo = "sha256", serialize = FALSE)
  s <- session_get(sid)
  for (meta in s$files %||% list()) {
    if (identical(meta$kind, TABLERO_IMAGEN_KIND) && identical(meta$sha256, hash) &&
        !is.null(meta$path) && file.exists(meta$path)) {
      return(c(.tablero_imagen_publica(meta), list(nueva = FALSE)))
    }
  }
  file_id <- uuid::UUIDgenerate()
  dir.create(file.path(s$dir, "uploads"), recursive = TRUE, showWarnings = FALSE)
  ruta <- file.path(s$dir, "uploads", sprintf("%s.%s", file_id, info$ext))
  writeBin(dec$raw, ruta)
  # Misma forma que `save_upload` (io.R), más lo que el tablero necesita.
  meta <- list(file_id = file_id, kind = TABLERO_IMAGEN_KIND, original_name = .tablero_imagen_nombre(nombre, info$ext),
               path = ruta, size = length(dec$raw), ext = info$ext,
               uploaded_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
               tipo = info$tipo, ancho = info$ancho, alto = info$alto, sha256 = hash)
  files <- s$files %||% list()
  files[[file_id]] <- meta
  session_set(sid, "files", files)
  c(.tablero_imagen_publica(meta), list(nueva = TRUE))
}

#' Metadatos de una imagen del tablero, o falla con su causa
#' @param status 404 si se pide por la ruta; 409 al armar el paquete.
#' @keywords internal
.tablero_imagen_meta <- function(s, id, status = 404) {
  meta <- if (is.character(id) && length(id) == 1L && !is.na(id)) (s$files %||% list())[[id]] else NULL
  if (is.null(meta) || !identical(meta$kind, TABLERO_IMAGEN_KIND)) {
    stop_api(status, "E_TABLERO_IMAGEN_NO_EXISTE",
             sprintf("La imagen '%s' no es una imagen registrada del tablero.", as.character(id %||% "")[1]),
             details = list(id = as.character(id %||% NA_character_)[1]))
  }
  if (is.null(meta$path) || !file.exists(meta$path)) {
    stop_api(status, "E_TABLERO_IMAGEN_NO_EXISTE",
             sprintf("El archivo de la imagen '%s' ya no está en el proyecto: vuelve a subirla.", id),
             details = list(id = id, nombre = meta$original_name %||% NA_character_))
  }
  meta
}

#' Imágenes registradas del tablero
#' @keywords internal
.tablero_imagenes_lista <- function(s) {
  metas <- Filter(function(m) is.list(m) && identical(m$kind, TABLERO_IMAGEN_KIND) &&
                    !is.null(m$path) && file.exists(m$path), unname(s$files %||% list()))
  lapply(metas, .tablero_imagen_publica)
}

#' Ids de imagen que cita el documento: logos (la imagen de un paso es uno de ellos)
#' @keywords internal
.tablero_imagenes_del_documento <- function(documento) {
  ids <- vapply(documento$identidad$logos %||% list(), `[[`, "", "id")
  pasos <- unlist(lapply(documento$recorridos %||% list(), function(r) {
    lapply(r$pasos %||% list(), function(p) p$imagen)
  }))
  unique(c(ids, as.character(pasos[!is.na(pasos)])))
}

#' file_id de las imágenes del tablero que cita el documento guardado, para el `.pulso`
#' @keywords internal
.tablero_imagen_fids <- function(s) {
  doc <- tryCatch(.tablero_leer(s), error = function(e) NULL)   # un documento ilegible no cita nada que viaje
  if (is.null(doc)) return(character(0))
  ids <- .tablero_imagenes_del_documento(doc)
  ids[vapply(ids, function(id) identical((s$files %||% list())[[id]]$kind, TABLERO_IMAGEN_KIND), logical(1))]
}
