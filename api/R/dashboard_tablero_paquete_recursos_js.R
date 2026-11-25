# Copias .js de las imágenes del paquete, para abrirlo desde el disco (ADR 0151 §10;
# defecto D2 de la verificación desde el disco).
#
# Con `file://` el navegador no deja leer los bytes de `recursos/<id>.png` desde un
# script, así que el visor no puede dibujar los logos en la imagen exportada de una
# página. Igual que con los datos (`.tablero_paquete_escribir_js`), cada imagen de
# `recursos/` lleva una copia `.js` al lado, con el nombre de la imagen más ".js":
#
#   recursos/<id>.png.js
#   window.__TABLERO_RECURSOS=window.__TABLERO_RECURSOS||{};
#   window.__TABLERO_RECURSOS["recursos/<id>.png"]="data:image/png;base64,...";
#
# La clave es la ruta de la imagen en el índice (`indice.recursos[].archivo`) y el
# valor, su data URI: la misma cadena que el archivo HTML único lleva en su bloque
# `data-recurso`. La copia se registra en el índice con clase "js". No viaja en el
# HTML único (que ya trae la imagen incrustada) ni en la subida a Cloudflare, igual que
# las copias de los datos. La lista cerrada comprueba que cada copia sea exactamente la
# de su imagen.

.TABLERO_PAQUETE_JS_RECURSO <- "\\.(png|jpe?g)\\.js$"

.tablero_paquete_ruta_js_recurso <- function(ruta) paste0(ruta, ".js")

.tablero_paquete_es_js_recurso <- function(ruta) grepl(.TABLERO_PAQUETE_JS_RECURSO, ruta, ignore.case = TRUE)

#' Texto del .js de una imagen del paquete
#' @keywords internal
.tablero_paquete_recurso_js_texto <- function(ruta, raw) {
  mime <- .TABLERO_HTML_MIME_IMAGEN[[tolower(tools::file_ext(ruta))]]   # dashboard_tablero_html_unico.R
  uri <- sprintf("data:%s;base64,%s", mime, .tablero_html_base64(raw))
  paste0("window.__TABLERO_RECURSOS=window.__TABLERO_RECURSOS||{};window.__TABLERO_RECURSOS[",
         as.character(jsonlite::toJSON(ruta, auto_unbox = TRUE)), "]=",
         as.character(jsonlite::toJSON(uri, auto_unbox = TRUE)), ";\n")
}

#' Escribe la copia .js de la imagen `ruta` (relativa a `destino`) y devuelve su ruta
#' @keywords internal
.tablero_paquete_escribir_js_recurso <- function(destino, ruta) {
  txt <- .tablero_paquete_recurso_js_texto(ruta, .tablero_html_bytes(file.path(destino, ruta)))
  js <- .tablero_paquete_ruta_js_recurso(ruta)
  con <- file(file.path(destino, js), open = "wb")
  on.exit(close(con))
  writeBin(charToRaw(enc2utf8(txt)), con)
  invisible(js)
}

#' La copia .js `f` de una imagen es exactamente la de su imagen hermana
#' @keywords internal
.tablero_paquete_verificar_js_recurso <- function(destino, presentes, f) {
  imagen <- sub("\\.js$", "", f)
  if (!imagen %in% presentes) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("El paquete trae '%s' sin su imagen: solo puede viajar la copia de una imagen del paquete.", f),
      archivo = f, clave = NA_character_)
  }
  esperado <- .tablero_paquete_recurso_js_texto(imagen, .tablero_html_bytes(file.path(destino, imagen)))
  real <- .tablero_html_texto(.tablero_html_bytes(file.path(destino, f)))
  if (!identical(real, enc2utf8(esperado))) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("'%s' no es la copia exacta de '%s'.", f, imagen), archivo = f, clave = NA_character_)
  }
  invisible(TRUE)
}

#' Bytes que suman al paquete las imágenes que cita el documento y sus copias .js
#'
#' Para la estimación del resumen previo (`.tablero_publicar_resumen`, dashboard_tablero_publicar.R). Cada imagen
#' cuenta su tamaño registrado y su copia .js, que es su data URI (4/3 de la imagen, redondeado a grupos de 4) más
#' la envoltura del script, medida con `.tablero_paquete_recurso_js_texto` sobre la misma ruta. Una imagen que el
#' paquete escribe sin metadatos pesa a lo más eso. Una imagen citada cuyo archivo ya no está no suma: el armado
#' fallaría con E_TABLERO_IMAGEN_NO_EXISTE.
#' @keywords internal
.tablero_paquete_recursos_peso <- function(s, documento) {
  total <- 0
  for (id in .tablero_imagenes_del_documento(documento)) {   # dashboard_tablero_imagenes.R
    meta <- (s$files %||% list())[[id]]
    if (!is.list(meta) || is.null(meta$path) || !file.exists(meta$path)) next
    bytes <- as.numeric(file.size(meta$path))
    ruta <- file.path("recursos", sprintf("%s.%s", .tablero_paquete_segmento(id), meta$ext))
    envoltura <- nchar(enc2utf8(.tablero_paquete_recurso_js_texto(ruta, raw(0))), type = "bytes")
    total <- total + bytes + envoltura + 4 * ceiling(bytes / 3)
  }
  total
}
