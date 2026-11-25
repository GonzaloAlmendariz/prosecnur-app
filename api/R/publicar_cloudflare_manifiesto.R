# Manifiesto de subida del tablero a Cloudflare (Workers con Static Assets).
#
# Paso 0 del contrato de publicación en Cloudflare: todo local, sin red. Recorre
# la carpeta que arma `.tablero_paquete_armar`, deja fuera las copias `.js` de
# cada JSON (solo sirven para abrir el paquete desde el disco; servido por HTTP el
# visor lee el `.json` con `fetch`), calcula el hash y el tipo de contenido de cada
# archivo y comprueba los topes del plan gratuito ANTES de cualquier llamada.
#
# Las rutas del manifiesto son "/" más la ruta relativa con "/", sin codificar:
# `/datos/p1/E2_sex=1.json`, `/datos/_recorridos/r1/escena~e13.json`. Los nombres
# del paquete no se cambian.
#
# Transporte y traducción de errores: publicar_cloudflare_api.R. Orquestación,
# nombre y registro en el proyecto: dashboard_tablero_enlace.R.

# Topes de Static Assets en el plan gratuito (developers.cloudflare.com/workers/platform/limits/).
CF_MAX_ARCHIVOS <- 20000L
CF_MAX_BYTES_ARCHIVO <- 25 * 1024 * 1024

# Cabeceras de todas las respuestas del tablero. No viaja como archivo `_headers`:
# va en la metadata del despliegue (`assets.config._headers`). `Referrer-Policy`
# evita que el enlace no listado salga en el `Referer` de un enlace externo.
CF_HEADERS_TEXTO <- paste0(
  "/*\n",
  "  X-Robots-Tag: noindex\n",
  "  Referrer-Policy: no-referrer\n",
  "  X-Content-Type-Options: nosniff\n"
)

# Archivos de configuración de Static Assets que no se suben nunca como asset.
CF_ARCHIVOS_DE_CONFIGURACION <- c("_headers", "_redirects")

# Tipo con el que Cloudflare servirá cada archivo, por extensión (lista cerrada).
# `text/*` y JavaScript con `; charset=utf-8`, como hace Wrangler.
CF_TIPOS_CONTENIDO <- c(
  html = "text/html; charset=utf-8",
  css = "text/css; charset=utf-8",
  js = "text/javascript; charset=utf-8",
  json = "application/json",
  png = "image/png",
  jpg = "image/jpeg",
  jpeg = "image/jpeg",
  svg = "image/svg+xml"
)
# Extensión fuera de la lista: la documentación admite `application/null` para no
# fijar `Content-Type`. La lista cerrada del paquete ya impide que aparezca.
CF_TIPO_SIN_EXTENSION_CONOCIDA <- "application/null"

#' Tipo de contenido de una extensión (sin punto)
#' @keywords internal
.cf_tipo_contenido <- function(ext) {
  ext <- tolower(as.character(ext %||% ""))
  out <- unname(CF_TIPOS_CONTENIDO[ext])
  out[is.na(out)] <- CF_TIPO_SIN_EXTENSION_CONOCIDA
  out
}

# Extensión sin punto, en minúsculas ("" si no tiene).
.cf_extension <- function(ruta) {
  base <- basename(ruta)
  ifelse(grepl("\\.[^.]+$", base), tolower(sub("^.*\\.", "", base)), "")
}

#' Hash de un archivo para el manifiesto
#'
#' Sin confirmar con cuenta real: la documentación solo pide "32 hexadecimal
#' character hash" y da como ejemplo SHA-256 sobre el base64 del contenido más la
#' extensión sin punto, cortado a 32 caracteres; Wrangler usa BLAKE3 con la misma
#' entrada. Si el servidor exigiera otra función, se cambia solo aquí.
#' @param bytes Contenido del archivo (raw).
#' @param ext Extensión sin punto.
#' @return 32 caracteres hexadecimales en minúscula.
#' @keywords internal
.cf_hash <- function(bytes, ext) {
  b64 <- openssl::base64_encode(bytes)   # sin cortes de línea por defecto
  substr(tolower(as.character(openssl::sha256(paste0(b64, ext)))), 1L, 32L)
}

#' Las copias `.js` gemelas del paquete
#'
#' Son dos: `x.js` cuando existe `x.json` en la misma carpeta (copia de un dato) y
#' `x.png.js` o `x.jpg.js` cuando existe la imagen `x.png` o `x.jpg` (copia de una
#' imagen, para abrir el tablero desde el disco). El visor (`visor.js`) no tiene
#' `visor.json` al lado, así que no cuenta como copia.
#' @keywords internal
.cf_js_gemelos <- function(rutas) {
  es_js <- grepl("\\.js$", rutas)
  de_dato <- sub("\\.js$", ".json", rutas) %in% rutas
  sin_js <- sub("\\.js$", "", rutas)
  de_imagen <- grepl("\\.(png|jpe?g)$", sin_js, ignore.case = TRUE) & sin_js %in% rutas
  rutas[es_js & (de_dato | de_imagen)]
}

#' Manifiesto de subida de una carpeta del paquete
#'
#' @param carpeta Carpeta armada por `.tablero_paquete_armar`.
#' @param subir_js_gemelos FALSE (por defecto) deja fuera las copias `.js`.
#' @return `list(archivos, manifest, total_bytes, n, omitidos)`. `archivos` es un
#'   data.frame con `ruta` (la del manifiesto), `path` (absoluta), `ext`, `bytes`,
#'   `hash` y `tipo`; `manifest` es la lista nombrada `ruta -> {hash, size}` que va
#'   en la sesión de subida; `omitidos` cuenta lo que no se sube.
#' @keywords internal
.cf_manifiesto <- function(carpeta, subir_js_gemelos = FALSE) {
  if (!dir.exists(carpeta)) stop("la carpeta del paquete no existe", call. = FALSE)
  rel <- sort(list.files(carpeta, recursive = TRUE, all.files = TRUE, no.. = TRUE))
  config <- rel[basename(rel) %in% CF_ARCHIVOS_DE_CONFIGURACION & !grepl("/", rel, fixed = TRUE)]
  gemelos <- if (isTRUE(subir_js_gemelos)) character(0) else .cf_js_gemelos(rel)
  rel <- setdiff(rel, c(config, gemelos))
  paths <- file.path(carpeta, rel)
  bytes <- as.numeric(file.size(paths))
  ext <- .cf_extension(rel)
  archivos <- data.frame(ruta = paste0("/", rel), path = paths, ext = ext, bytes = bytes,
                         tipo = .cf_tipo_contenido(ext), stringsAsFactors = FALSE)
  # El hash se calcula después de los topes de tamaño: un archivo de 300 MB no se lee entero para rechazarlo.
  archivos$hash <- NA_character_
  list(archivos = archivos, manifest = NULL, total_bytes = sum(bytes), n = nrow(archivos),
       omitidos = list(js_gemelos = length(gemelos), configuracion = length(config)))
}

#' Falla con E_CLOUDFLARE_LIMITE si el manifiesto pasa un tope, sin tocar la cuenta
#'
#' Dice cuál tope y cuánto: el número de archivos o el archivo más pesado.
#' @keywords internal
.cf_exigir_limites <- function(m) {
  if (m$n > CF_MAX_ARCHIVOS) {
    stop_api(409, "E_CLOUDFLARE_LIMITE",
             sprintf("El tablero tiene %s archivos y Cloudflare admite hasta %s por publicación: declara menos filtros o quita la combinación de dos filtros.",
                     .cf_miles(m$n), .cf_miles(CF_MAX_ARCHIVOS)),
             details = list(limite = "archivos", archivos = m$n, tope = CF_MAX_ARCHIVOS))
  }
  grandes <- m$archivos[m$archivos$bytes > CF_MAX_BYTES_ARCHIVO, , drop = FALSE]
  if (nrow(grandes)) {
    g <- grandes[which.max(grandes$bytes), ]
    stop_api(409, "E_CLOUDFLARE_LIMITE",
             sprintf("El archivo \"%s\" pesa %.1f MiB y Cloudflare admite hasta 25 MiB por archivo.",
                     sub("^/", "", g$ruta), g$bytes / 1024^2),
             details = list(limite = "peso_archivo", archivo = sub("^/", "", g$ruta),
                            bytes = g$bytes, tope = CF_MAX_BYTES_ARCHIVO, archivos_sobre_el_tope = nrow(grandes)))
  }
  invisible(TRUE)
}

#' Manifiesto completo: topes comprobados, hashes calculados y la lista para la sesión
#' @keywords internal
.cf_manifiesto_preparar <- function(carpeta, subir_js_gemelos = FALSE) {
  m <- .cf_manifiesto(carpeta, subir_js_gemelos = subir_js_gemelos)
  .cf_exigir_limites(m)
  m$archivos$hash <- vapply(seq_len(m$n), function(i) {
    .cf_hash(readBin(m$archivos$path[[i]], "raw", n = m$archivos$bytes[[i]]), m$archivos$ext[[i]])
  }, character(1))
  m$manifest <- stats::setNames(
    lapply(seq_len(m$n), function(i) list(hash = m$archivos$hash[[i]], size = m$archivos$bytes[[i]])),
    m$archivos$ruta)
  m
}

# "20,000": cifra con separador de miles.
.cf_miles <- function(x) formatC(as.numeric(x), big.mark = ",", format = "d")
