# Archivo HTML único del tablero (ADR 0151, enmienda del 2026-11-24, segunda).
#
# Otra envoltura de la carpeta que `.tablero_paquete_armar` ya verificó: un solo
# `.html` que se abre con doble clic, sin servidor y sin red. Forma:
#
#   <head>  la cabecera del index.html del visor instalado, sin su <script src> ni su <link>,
#           más <meta name="tablero-paquete" content="html-unico/v1"> y la hoja en <style>
#   <body>  lo del index.html, más un bloque <script type="application/json" data-ruta="..."> por
#           cada JSON de la carpeta (indice.json primero, luego en el orden de indice.archivos),
#           un bloque data-recurso por imagen con su data URI y, al final, el visor en un <script>
#
# Dentro de cada bloque va el JSON de la carpeta byte a byte con un solo cambio:
# todo "<" se escribe como la secuencia de escape <. Así ningún texto del
# analista ni del instrumento cierra el bloque ni abre un comentario. Las copias
# .js (de los datos y de las imágenes) no viajan en el HTML; al desarmarlo se regeneran.
#
# La verificación (`.tablero_html_unico_verificar`) desarma el HTML en una carpeta
# temporal, corre sobre ella las mismas tres comprobaciones del armado (lista
# cerrada, bases por código y datos personales) y la compara archivo por archivo
# con la carpeta verificada. El detector no se corre sobre el texto del HTML
# entero: el base64 de las imágenes y el código del visor darían falsos positivos.

TABLERO_HTML_UNICO_SCHEMA <- "html-unico/v1"
# Kind del entregable (catálogo de entregables_catalogo.R, ADR 0133).
TABLERO_HTML_ENTREGABLE <- "dashboard_tablero_html"

# Umbral único del aviso de peso, provisional (contrato del HTML único, cambio del
# 2026-11-24, 12:10): el valor final sale del tiempo de apertura medido desde el disco.
TABLERO_HTML_UMBRAL_AVISO_BYTES <- 10L * 1024L * 1024L

# Estimación antes de armar (contrato, 3.1 y 3.2), con el extremo alto de lo medido
# en seis paquetes: 1.5 kB por resultado de un bloque sin consulta (los demás se estiman
# por sus preguntas, opciones y grupos, dashboard_tablero_html_unico_resultados.R); 2.2 kB por tarjeta de
# diferencias. Una comparación de escena se estima por sus partes y celdas
# (`.tablero_paquete_comparar_bytes`, dashboard_tablero_paquete_comparar.R). Por archivo listado en el índice van 250 bytes: la línea del
# índice mide de 115 a 150 y cada bloque incrustado suma unos 85 de etiqueta (medido
# el 2026-11-24 sobre dos archivos reales; con 75 la parte de cifras quedaba hasta
# 4.6 % por debajo del real, y el aviso tiene que saltar antes y no después). Sin geo
# calculado, 100 kB por base con mapa (un geo medido pesó 53.4 kB).
TABLERO_HTML_BYTES_POR_RESULTADO <- 1.5 * 1024
TABLERO_HTML_BYTES_POR_ESCENA <- 2.5 * 1024
TABLERO_HTML_BYTES_POR_ARCHIVO_INDICE <- 250
TABLERO_HTML_BYTES_GEO_POR_BASE <- 100 * 1024

.TABLERO_HTML_ETIQUETA_JS <- '<script defer src="./visor.js"></script>'
.TABLERO_HTML_ETIQUETA_CSS <- '<link rel="stylesheet" href="./visor.css">'
.TABLERO_HTML_VISOR_BASE <- c("index.html", "visor.js", "visor.css")
.TABLERO_HTML_ABRE_CSS <- '<style id="tablero-visor-css">'
.TABLERO_HTML_ABRE_JS <- '<script id="tablero-visor-js">'
# Una ruta del paquete: segmentos de `.tablero_paquete_segmento` separados por "/".
.TABLERO_HTML_RUTA <- "^[A-Za-z0-9_~=+-][A-Za-z0-9_~=+.-]*(/[A-Za-z0-9_~=+-][A-Za-z0-9_~=+.-]*)*$"
.TABLERO_HTML_RE_DATO <- '    <script type="application/json" data-ruta="([^"<>]*)">([^<]*)</script>\n'
.TABLERO_HTML_RE_RECURSO <- '    <script type="application/json" data-recurso="([^"<>]*)">([^<]*)</script>\n'
.TABLERO_HTML_MIME_IMAGEN <- c(png = "image/png", jpg = "image/jpeg", jpeg = "image/jpeg")
# Archivos del visor citados con url() relativo en la hoja.
.TABLERO_HTML_MIME_VISOR <- c(png = "image/png", jpg = "image/jpeg", jpeg = "image/jpeg", gif = "image/gif",
                              svg = "image/svg+xml", webp = "image/webp", woff2 = "font/woff2", woff = "font/woff",
                              ttf = "font/ttf", otf = "font/otf")

# --- Primitivas ---------------------------------------------------------------------------

.tablero_html_bytes <- function(path) readBin(path, "raw", n = max(0, file.size(path)))

.tablero_html_texto <- function(raw) {
  txt <- rawToChar(raw)
  Encoding(txt) <- "UTF-8"
  txt
}

.tablero_html_base64 <- function(raw) gsub("[\r\n]", "", jsonlite::base64_enc(raw))

.tablero_html_contar <- function(txt, patron) {
  m <- gregexpr(patron, txt, fixed = TRUE)[[1]]
  if (m[[1]] == -1L) 0L else length(m)
}

#' Todo "<" del texto de un bloque como la secuencia de escape <
#' @keywords internal
.tablero_html_unico_escapar <- function(txt) gsub("<", "\\u003c", txt, fixed = TRUE)

#' Deshace solo la secuencia de escape < que no va precedida de un número impar
#' de barras: la secuencia literal que escribió el analista viaja como "\\u003c" en el
#' JSON y se queda como está.
#' @keywords internal
.tablero_html_unico_desescapar <- function(txt) gsub("(?<!\\\\)((?:\\\\\\\\)*)\\\\u003c", "\\1<", txt, perl = TRUE)

# Inserta `pieza` al comienzo de la línea donde está `marca` (que aparece una vez).
.tablero_html_insertar <- function(txt, marca, pieza) {
  i <- regexpr(marca, txt, fixed = TRUE)[[1]]
  antes <- substr(txt, 1L, i - 1L)
  sangria <- regmatches(antes, regexpr("[ \t]*$", antes))
  inicio <- nchar(antes) - nchar(sangria)
  paste0(substr(txt, 1L, inicio), pieza, substr(txt, inicio + 1L, nchar(txt)))
}

# --- Visor incrustable --------------------------------------------------------------------

.tablero_html_visor_falla <- function(motivo, archivo, mensaje) {
  stop_api(409, "E_TABLERO_HTML_VISOR", mensaje, details = list(motivo = motivo, archivo = archivo))
}

# La hoja con cada url() relativo a un archivo del visor como data URI. Una URL
# absoluta, un archivo que no está o un tipo desconocido detienen el armado.
.tablero_html_css_incrustar <- function(css, visor) {
  total <- .tablero_html_contar(tolower(css), "url(")
  m <- gregexpr("(?i)url\\(\\s*(['\"]?)([^'\")]*)\\1\\s*\\)", css, perl = TRUE)
  citas <- regmatches(css, m)[[1]]
  if (length(citas) != total) {
    .tablero_html_visor_falla("url_ilegible", "visor.css",
      "La hoja de la página de lectura cita una dirección con url() que no se puede leer: el archivo HTML no se puede armar.")
  }
  citados <- character(0)
  nuevas <- vapply(citas, function(cita) {
    ref <- trimws(sub("(?i)^url\\(\\s*(['\"]?)([^'\")]*)\\1\\s*\\)$", "\\2", cita, perl = TRUE))
    if (startsWith(ref, "data:") || startsWith(ref, "#")) return(cita)
    if (grepl("^([A-Za-z][A-Za-z0-9+.-]*:|/)", ref)) {
      .tablero_html_visor_falla("url_absoluta", "visor.css",
        sprintf("La hoja de la página de lectura cita la dirección '%s', fuera del archivo: el archivo HTML no se puede armar.", ref))
    }
    ruta <- sub("^\\./", "", sub("[?#].*$", "", ref))
    ext <- tolower(tools::file_ext(ruta))
    if (!ruta %in% visor$archivos || grepl("(^|/)\\.\\.(/|$)", ruta)) {
      .tablero_html_visor_falla("url_sin_archivo", "visor.css",
        sprintf("La hoja de la página de lectura cita '%s', que no está en la página de lectura instalada.", ref))
    }
    if (!ext %in% names(.TABLERO_HTML_MIME_VISOR)) {
      .tablero_html_visor_falla("url_tipo", ruta,
        sprintf("La hoja de la página de lectura cita '%s', de un tipo que el archivo HTML no puede incrustar.", ruta))
    }
    citados <<- c(citados, ruta)
    sprintf('url("data:%s;base64,%s")', .TABLERO_HTML_MIME_VISOR[[ext]],
            .tablero_html_base64(.tablero_html_bytes(file.path(visor$dir, ruta))))
  }, character(1), USE.NAMES = FALSE)
  if (length(citas)) regmatches(css, m) <- list(nuevas)
  list(css = css, citados = unique(citados))
}

#' Comprueba que el visor instalado se pueda incrustar (contrato, 2.2)
#'
#' Las dos etiquetas del index.html una sola vez, `</head>` y `</body>` una vez,
#' visor.js y visor.css sin `</script`, `</style` ni `<!--`, la hoja sin `@import`.
#' El compilado no se edita en silencio: si algo no cumple, E_TABLERO_HTML_VISOR.
#' @keywords internal
.tablero_html_unico_exigir_visor <- function(html, js, css) {
  for (et in c(.TABLERO_HTML_ETIQUETA_JS, .TABLERO_HTML_ETIQUETA_CSS, "</head>", "</body>")) {
    n <- .tablero_html_contar(html, et)
    if (n != 1L) {
      .tablero_html_visor_falla("etiqueta", "index.html",
        sprintf("La página de lectura instalada tiene que traer '%s' una sola vez y la trae %d veces.", et, n))
    }
  }
  for (par in list(list("visor.js", js), list("visor.css", css))) {
    corte <- regmatches(par[[2]], regexpr("(?i)(</script|</style|<!--)", par[[2]], perl = TRUE))
    if (length(corte)) {
      .tablero_html_visor_falla("cierre", par[[1]],
        sprintf("'%s' trae '%s', que cortaría el archivo HTML.", par[[1]], corte))
    }
  }
  if (grepl("@import", css, ignore.case = TRUE)) {
    .tablero_html_visor_falla("import", "visor.css",
      "La hoja de la página de lectura importa otra hoja con @import: el archivo HTML no se puede armar.")
  }
  invisible(TRUE)
}

#' Partes del visor instalado listas para incrustar
#'
#' @return `list(plantilla, css, js)`: el index.html sin sus dos etiquetas, la hoja
#'   con sus archivos citados como data URI y el visor tal cual.
#' @keywords internal
.tablero_html_unico_visor_partes <- function(visor) {
  if (is.null(visor)) {
    stop_api(409, "E_TABLERO_HTML_SIN_VISOR",
             "El archivo HTML necesita la página de lectura, que esta instalación no incluye.")
  }
  for (f in .TABLERO_HTML_VISOR_BASE) {
    if (!f %in% visor$archivos) {
      .tablero_html_visor_falla("falta_archivo", f,
        sprintf("La página de lectura instalada no trae '%s': el archivo HTML no se puede armar.", f))
    }
  }
  leer <- function(f) .tablero_html_texto(.tablero_html_bytes(file.path(visor$dir, f)))
  html <- leer("index.html")
  js <- leer("visor.js")
  css <- leer("visor.css")
  .tablero_html_unico_exigir_visor(html, js, css)
  hoja <- .tablero_html_css_incrustar(css, visor)
  ajenos <- setdiff(visor$archivos, c(.TABLERO_HTML_VISOR_BASE, hoja$citados))
  if (length(ajenos)) {
    .tablero_html_visor_falla("archivo_sin_cita", ajenos[[1]],
      sprintf("La página de lectura instalada trae '%s', que la hoja no cita: el archivo HTML no sabe dónde ponerlo.", ajenos[[1]]))
  }
  plantilla <- html
  for (et in c(.TABLERO_HTML_ETIQUETA_JS, .TABLERO_HTML_ETIQUETA_CSS)) {
    plantilla <- sub(paste0("[ \t]*\\Q", et, "\\E[ \t]*\n?"), "", plantilla, perl = TRUE)
  }
  if (grepl("(?i)(src\\s*=|href\\s*=|url\\(|@import)", plantilla, perl = TRUE)) {
    .tablero_html_visor_falla("plantilla", "index.html",
      "El index.html de la página de lectura cita otro archivo además del visor y su hoja: el archivo HTML no se puede armar.")
  }
  list(plantilla = plantilla, css = hoja$css, js = js)
}

# Peso del visor incrustado sin validarlo (para la estimación del resumen).
.tablero_html_visor_bytes <- function(visor) {
  if (is.null(visor)) return(0)
  tam <- file.size(file.path(visor$dir, visor$archivos))
  base <- visor$archivos %in% .TABLERO_HTML_VISOR_BASE
  sum(tam[base]) + sum(tam[!base]) * 4 / 3
}

# --- Composición --------------------------------------------------------------------------

.tablero_html_unico_componer <- function(plantilla, css, js, bloques) {
  cabeza <- paste0('    <meta name="tablero-paquete" content="', TABLERO_HTML_UNICO_SCHEMA, '" />\n',
                   '    ', .TABLERO_HTML_ABRE_CSS, css, '</style>\n')
  cuerpo <- paste0(paste(bloques, collapse = ""), '    ', .TABLERO_HTML_ABRE_JS, js, '</script>\n')
  .tablero_html_insertar(.tablero_html_insertar(plantilla, "</head>", cabeza), "</body>", cuerpo)
}

.tablero_html_lista_falla <- function(mensaje, archivo, parte = NA_character_, clave = NA_character_) {
  stop_api(422, "E_TABLERO_PAQUETE_LISTA", mensaje,
           details = list(formato = "html", archivo = archivo, parte = parte, clave = clave))
}

# Rutas de los bloques, en orden: indice.json y luego cada JSON e imagen de
# indice.archivos que no es del visor. Un archivo que no es JSON, copia .js,
# imagen ni visor no tiene lugar en el HTML y detiene el armado.
.tablero_html_unico_rutas <- function(indice) {
  datos <- "indice.json"
  imagenes <- character(0)
  for (a in indice$archivos) {
    ruta <- as.character(a$ruta)
    ext <- tolower(tools::file_ext(ruta))
    if (identical(a$clase, "visor") || identical(ext, "js")) next
    if (!grepl(.TABLERO_HTML_RUTA, ruta) || grepl("(^|/)\\.\\.(/|$)", ruta)) {
      .tablero_html_lista_falla(sprintf("La ruta '%s' del paquete no puede ir en el archivo HTML.", ruta), ruta)
    }
    if (identical(ext, "json")) datos <- c(datos, ruta)
    else if (identical(a$clase, "recurso") && ext %in% names(.TABLERO_HTML_MIME_IMAGEN)) imagenes <- c(imagenes, ruta)
    else .tablero_html_lista_falla(sprintf("El paquete trae '%s', que no tiene lugar en el archivo HTML.", ruta), ruta)
  }
  list(datos = unique(datos), imagenes = unique(imagenes))
}

.tablero_html_bloque_dato <- function(ruta, txt) {
  sprintf('    <script type="application/json" data-ruta="%s">%s</script>\n', ruta, .tablero_html_unico_escapar(txt))
}

.tablero_html_bloque_recurso <- function(ruta, raw) {
  mime <- .TABLERO_HTML_MIME_IMAGEN[[tolower(tools::file_ext(ruta))]]
  sprintf('    <script type="application/json" data-recurso="%s">"data:%s;base64,%s"</script>\n', ruta, mime,
          .tablero_html_base64(raw))
}

.tablero_html_escribir_texto <- function(txt, path) {
  con <- file(path, open = "wb")
  on.exit(close(con))
  writeBin(charToRaw(enc2utf8(txt)), con)
  invisible(path)
}

.tablero_html_unico_nivel <- function(bytes) if (bytes >= TABLERO_HTML_UMBRAL_AVISO_BYTES) "aviso" else "normal"

#' Arma el archivo HTML único desde una carpeta ya verificada y el visor instalado
#'
#' No recibe la sesión ni el documento: todo lo que entra al HTML sale de la
#' carpeta. Mismo contenido, mismo HTML.
#' @return `list(peso_bytes, nivel, umbral_aviso_bytes, partes = {visor, cifras, imagenes, mapas}, imagenes)`,
#'   partes en bytes del archivo escrito.
#' @keywords internal
.tablero_html_unico_escribir <- function(carpeta, html_path, visor) {
  pv <- .tablero_html_unico_visor_partes(visor)
  rutas <- .tablero_html_unico_rutas(.tablero_paquete_leer(file.path(carpeta, "indice.json")))
  datos <- vapply(rutas$datos, function(r) {
    .tablero_html_bloque_dato(r, .tablero_html_texto(.tablero_html_bytes(file.path(carpeta, r))))
  }, character(1), USE.NAMES = FALSE)
  imagenes <- vapply(rutas$imagenes, function(r) .tablero_html_bloque_recurso(r, .tablero_html_bytes(file.path(carpeta, r))),
                     character(1), USE.NAMES = FALSE)
  txt <- .tablero_html_unico_componer(pv$plantilla, pv$css, pv$js, c(datos, imagenes))
  .tablero_html_escribir_texto(txt, html_path)
  peso <- as.numeric(file.size(html_path))
  b <- function(x) sum(as.numeric(nchar(x, type = "bytes")))
  mapas <- b(datos[startsWith(rutas$datos, "recursos/geo")])
  cifras <- b(datos) - mapas
  partes <- list(visor = peso - cifras - mapas - b(imagenes), cifras = cifras, imagenes = b(imagenes), mapas = mapas)
  list(peso_bytes = peso, nivel = .tablero_html_unico_nivel(peso), umbral_aviso_bytes = TABLERO_HTML_UMBRAL_AVISO_BYTES,
       partes = lapply(partes, as.numeric), imagenes = length(rutas$imagenes))
}

# --- Desarmado y verificación ---------------------------------------------------------------

# Capturas de cada bloque que calza con `re`: list(ruta, contenido).
.tablero_html_capturas <- function(txt, re) {
  m <- gregexpr(re, txt, perl = TRUE)[[1]]
  if (m[[1]] == -1L) return(list(ruta = character(0), contenido = character(0), bloque = character(0)))
  ini <- attr(m, "capture.start")
  lar <- attr(m, "capture.length")
  list(ruta = substring(txt, ini[, 1], ini[, 1] + lar[, 1] - 1L),
       contenido = substring(txt, ini[, 2], ini[, 2] + lar[, 2] - 1L),
       bloque = regmatches(txt, list(m))[[1]])
}

# Contenido entre `abre` (una sola vez) y el primer `cierra` siguiente; NULL si no está.
.tablero_html_entre <- function(txt, abre, cierra) {
  if (.tablero_html_contar(txt, abre) != 1L) return(NULL)
  i <- regexpr(abre, txt, fixed = TRUE)[[1]] + nchar(abre)
  resto <- substr(txt, i, nchar(txt))
  j <- regexpr(cierra, resto, fixed = TRUE)[[1]]
  if (j == -1L) return(NULL)
  list(contenido = substr(resto, 1L, j - 1L),
       sin = paste0(substr(txt, 1L, i - 1L), substr(resto, j, nchar(resto))))
}

#' Parte un HTML único en sus bloques, la hoja, el visor y lo que queda (el esqueleto)
#' @return list(datos = {ruta, contenido, bloque}, recursos = {...}, css, js, esqueleto), o NULL
#'   si la hoja o el visor no están una sola vez.
#' @keywords internal
.tablero_html_unico_partir <- function(txt) {
  datos <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
  recursos <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_RECURSO)
  resto <- gsub(.TABLERO_HTML_RE_RECURSO, "", gsub(.TABLERO_HTML_RE_DATO, "", txt, perl = TRUE), perl = TRUE)
  css <- .tablero_html_entre(resto, .TABLERO_HTML_ABRE_CSS, "</style>")
  if (is.null(css)) return(NULL)
  js <- .tablero_html_entre(css$sin, .TABLERO_HTML_ABRE_JS, "</script>")
  if (is.null(js)) return(NULL)
  list(datos = datos, recursos = recursos, css = css$contenido, js = js$contenido, esqueleto = js$sin)
}

#' El HTML tiene exactamente la forma de `.tablero_html_unico_componer`: el
#' esqueleto del visor instalado sin un `src=`, `href=`, `url(` ni texto de más, y
#' los bloques todos juntos en su lugar
#' @keywords internal
.tablero_html_unico_exigir_esqueleto <- function(txt, partes, pv, nombre) {
  falla <- function(m) .tablero_html_lista_falla(m, nombre, parte = "esqueleto")
  if (is.null(partes)) falla("El archivo HTML no trae la página de lectura una sola vez.")
  if (!identical(partes$esqueleto, .tablero_html_unico_componer(pv$plantilla, "", "", character(0)))) {
    falla("El archivo HTML trae marcado o texto fuera de los bloques de datos.")
  }
  if (!identical(txt, .tablero_html_unico_componer(pv$plantilla, partes$css, partes$js,
                                                    c(partes$datos$bloque, partes$recursos$bloque)))) {
    falla("Los bloques de datos del archivo HTML no están juntos en su lugar.")
  }
  invisible(TRUE)
}

# Escribe en `destino` lo que traen los bloques y el visor instalado.
.tablero_html_unico_volcar <- function(partes, destino, visor) {
  dir.create(destino, recursive = TRUE, showWarnings = FALSE)
  rutas <- c(partes$datos$ruta, partes$recursos$ruta)
  dup <- rutas[duplicated(rutas)]
  if (length(dup)) .tablero_html_lista_falla(sprintf("El archivo HTML trae dos bloques de '%s'.", dup[[1]]), dup[[1]])
  for (r in rutas) {
    if (!grepl(.TABLERO_HTML_RUTA, r) || grepl("(^|/)\\.\\.(/|$)", r) || r %in% visor$archivos) {
      .tablero_html_lista_falla(sprintf("El archivo HTML trae un bloque con la ruta '%s', que no puede viajar.", r), r)
    }
  }
  escribir <- function(ruta, raw) {
    dir.create(dirname(file.path(destino, ruta)), recursive = TRUE, showWarnings = FALSE)
    con <- file(file.path(destino, ruta), open = "wb")
    on.exit(close(con))
    writeBin(raw, con)
  }
  for (k in seq_along(partes$datos$ruta)) {
    ruta <- partes$datos$ruta[[k]]
    if (!identical(tolower(tools::file_ext(ruta)), "json")) {
      .tablero_html_lista_falla(sprintf("El bloque de datos '%s' no es un JSON.", ruta), ruta)
    }
    escribir(ruta, charToRaw(enc2utf8(.tablero_html_unico_desescapar(partes$datos$contenido[[k]]))))
    .tablero_paquete_escribir_js(destino, ruta)
  }
  for (k in seq_along(partes$recursos$ruta)) {
    ruta <- partes$recursos$ruta[[k]]
    mime <- .TABLERO_HTML_MIME_IMAGEN[tolower(tools::file_ext(ruta))]
    m <- regmatches(partes$recursos$contenido[[k]],
                    regexec('^"data:([a-z/+]+);base64,([A-Za-z0-9+/]*={0,2})"$', partes$recursos$contenido[[k]]))[[1]]
    if (is.na(mime) || length(m) != 3L || !identical(m[[2]], unname(mime))) {
      .tablero_html_lista_falla(sprintf("El bloque de la imagen '%s' no es una imagen PNG o JPEG en base64.", ruta), ruta)
    }
    escribir(ruta, jsonlite::base64_dec(m[[3]]))
    # Su copia .js, como la escribe el armado (dashboard_tablero_paquete_recursos_js.R).
    .tablero_paquete_escribir_js_recurso(destino, ruta)
  }
  for (f in visor$archivos) {
    dir.create(dirname(file.path(destino, f)), recursive = TRUE, showWarnings = FALSE)
    file.copy(file.path(visor$dir, f), file.path(destino, f), overwrite = TRUE)
  }
  invisible(destino)
}

#' Desarma un HTML único en `destino`: cada bloque data-ruta a su .json con su
#' copia .js (`.tablero_paquete_escribir_js`), cada data-recurso a sus bytes y los
#' archivos del visor desde el instalado
#' @keywords internal
.tablero_html_unico_desarmar <- function(html_path, destino) {
  visor <- .tablero_paquete_visor_origen()
  pv <- .tablero_html_unico_visor_partes(visor)
  txt <- .tablero_html_texto(.tablero_html_bytes(html_path))
  nombre <- basename(html_path)
  if (!validUTF8(txt)) .tablero_html_lista_falla("El archivo HTML no es texto UTF-8.", nombre, parte = "esqueleto")
  partes <- .tablero_html_unico_partir(txt)
  .tablero_html_unico_exigir_esqueleto(txt, partes, pv, nombre)
  if (!identical(partes$css, pv$css) || !identical(partes$js, pv$js)) {
    .tablero_html_lista_falla("La página de lectura del archivo HTML no es la instalada.", nombre, parte = "visor")
  }
  .tablero_html_unico_volcar(partes, destino, visor)
}

# Las comprobaciones del armado, sin cambios, con `details.formato = "html"` y
# `details.archivo` con la ruta del bloque (la del primer hallazgo de datos personales).
.tablero_html_con_formato <- function(expr) {
  tryCatch(expr, api_error = function(e) {
    d <- e$details %||% list()
    if (is.null(d$archivo) && length(d$hallazgos)) d$archivo <- d$hallazgos[[1]]$archivo
    d$formato <- "html"
    e$details <- d
    stop(e)
  })
}

#' La carpeta desarmada es idéntica a la verificada: mismos nombres y mismos bytes
#' @keywords internal
.tablero_html_unico_comparar <- function(desarmada, carpeta) {
  listar <- function(d) sort(list.files(d, recursive = TRUE, all.files = TRUE, no.. = TRUE))
  a <- listar(desarmada)
  b <- listar(carpeta)
  # Cada copia .js sale de su JSON: se nombra el bloque, no la copia.
  primero_json <- function(x) c(x[!grepl("\\.js$", x)], x[grepl("\\.js$", x)])
  distinto <- primero_json(c(setdiff(a, b), setdiff(b, a)))
  if (length(distinto)) {
    .tablero_html_lista_falla(sprintf("El archivo HTML no trae lo mismo que el paquete verificado: '%s'.", distinto[[1]]),
                              distinto[[1]])
  }
  for (f in primero_json(a)) {
    if (!identical(.tablero_html_bytes(file.path(desarmada, f)), .tablero_html_bytes(file.path(carpeta, f)))) {
      .tablero_html_lista_falla(sprintf("El bloque '%s' del archivo HTML no es igual al archivo del paquete verificado.", f), f)
    }
  }
  invisible(TRUE)
}

#' Verifica un HTML único contra la carpeta de la que salió (contrato, 4.1)
#'
#' Desarma el HTML en una carpeta temporal, corre la lista cerrada, las bases por
#' código y el detector de datos personales sobre ella (las mismas funciones del
#' armado) y la compara archivo por archivo con `carpeta`. Falla con
#' E_TABLERO_PAQUETE_LISTA o E_TABLERO_PAQUETE_PII y `details.formato = "html"`.
#' @keywords internal
.tablero_html_unico_verificar <- function(html_path, carpeta) {
  tmp <- tempfile("tablero_html_")
  on.exit(unlink(tmp, recursive = TRUE, force = TRUE), add = TRUE)
  .tablero_html_unico_desarmar(html_path, tmp)
  .tablero_html_con_formato({
    .tablero_paquete_verificar_lista(tmp)
    .tablero_paquete_exigir_bases_codificadas(tmp)
    .tablero_paquete_exigir_sin_pii(tmp)
  })
  .tablero_html_unico_comparar(tmp, carpeta)
  invisible(TRUE)
}

#' Paso del job: arma el HTML desde la carpeta verificada y lo verifica
#' @keywords internal
.tablero_html_unico_publicar <- function(carpeta, html_path, progreso) {
  progreso("html", percent = 96, message = "Armando el archivo HTML")
  info <- .tablero_html_unico_escribir(carpeta, html_path, .tablero_paquete_visor_origen())
  progreso("html_revision", percent = 98, message = "Revisando el archivo HTML")
  .tablero_html_unico_verificar(html_path, carpeta)
  info
}

#' Índice de un HTML único publicado, o NULL si ya no está o no trae un índice legible
#'
#' NULL no se traga: quien llama (`.tablero_publicados`) lo lista sin cifras y avisa.
#' @keywords internal
.tablero_html_unico_indice <- function(path) {
  if (!is.character(path) || length(path) != 1L || is.na(path) || !file.exists(path)) return(NULL)
  tryCatch({
    txt <- .tablero_html_texto(.tablero_html_bytes(path))
    d <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
    k <- which(d$ruta == "indice.json")
    if (length(k) != 1L) return(NULL)
    jsonlite::fromJSON(.tablero_html_unico_desescapar(d$contenido[[k]]), simplifyVector = FALSE)
  }, error = function(e) NULL, warning = function(w) NULL)
}

# --- Estimación antes de armar --------------------------------------------------------------

#' Peso estimado del HTML único por partes (contrato, 3.2)
#'
#' `visor`: suma de los archivos instalados (los citados por la hoja, por 4/3).
#' `cifras`: resultados de bloque por sus preguntas, opciones y grupos (`resultados_bytes`; sin
#' él, por 1.5 kB), escenas y tarjetas por 2.5 kB, más
#' `tablero.json`, 250 bytes por archivo listado en el índice y los resultados de mapa,
#' que se cuentan aparte en `resultados_mapa_bytes` (dashboard_tablero_html_unico_mapas.R). `imagenes`: el
#' tamaño de cada imagen por 4/3. `mapas`: lo que traiga `mapas_bytes`. El nivel se
#' compara solo aquí; el frontend lo lee y no vuelve a comparar.
#' @keywords internal
.tablero_html_unico_estimar <- function(visor, resultados, escenas, documento_bytes, archivos_indice,
                                        imagenes_bytes, mapas_bytes, resultados_mapa_bytes = 0, comparar_bytes = 0,
                                        resultados_bytes = NULL) {
  # `resultados_bytes`: el peso de los resultados por bloque (dashboard_tablero_html_unico_resultados.R);
  # sin él, `resultados` por 1.5 kB.
  partes <- list(
    visor = .tablero_html_visor_bytes(visor),
    cifras = (resultados_bytes %||% (resultados * TABLERO_HTML_BYTES_POR_RESULTADO)) + escenas * TABLERO_HTML_BYTES_POR_ESCENA +
      documento_bytes + archivos_indice * TABLERO_HTML_BYTES_POR_ARCHIVO_INDICE + as.numeric(resultados_mapa_bytes) +
      as.numeric(comparar_bytes),
    imagenes = sum(as.numeric(imagenes_bytes)) * 4 / 3,
    mapas = as.numeric(mapas_bytes))
  partes <- lapply(partes, function(x) round(as.numeric(x)))
  total <- sum(unlist(partes))
  list(disponible = !is.null(visor), peso_estimado_bytes = total, partes = partes,
       imagenes = length(imagenes_bytes), umbral_aviso_bytes = TABLERO_HTML_UMBRAL_AVISO_BYTES,
       nivel = .tablero_html_unico_nivel(total))
}

#' Estimación del HTML único para el resumen del paquete, con su plan ya calculado
#'
#' `out` es el resumen en curso (`archivos_js`, `viaja`). Una imagen citada cuyo
#' archivo ya no está no suma peso y se cuenta en `imagenes_sin_archivo`: el armado
#' fallará con E_TABLERO_IMAGEN_NO_EXISTE.
#' @keywords internal
.tablero_html_unico_estimar_resumen <- function(s, documento, plan, categorias, activa, out, comparar = list(),
                                                comparar_pagina = list()) {
  # Los mapas pesan por sus áreas y opciones, no como un bloque común (dashboard_tablero_html_unico_mapas.R).
  mapas <- .tablero_html_resultados_mapa(s, documento, plan, activa)
  esc <- .tablero_paquete_escenas_plan(documento, categorias, activa)
  # Los demás resultados, por sus preguntas, opciones y grupos; más los archivos de "Comparar por"
  # de cada página (dashboard_tablero_html_unico_resultados.R).
  res <- .tablero_html_resultados_bytes(s, documento, plan, activa, esc)
  resultados <- res$n
  resultados_bytes <- res$bytes + .tablero_html_comparar_pagina_bytes(s, documento, comparar_pagina, activa)
  # Las tarjetas de diferencias, 2.5 kB cada una; las comparaciones, por parte y por celda
  # (`.tablero_paquete_comparar_bytes`, contrato comparar-guardar-publicar, 3.5).
  escenas <- length(.tablero_paquete_diferencias_rutas(documento))
  comparar_bytes <- .tablero_paquete_comparar_bytes(s, comparar, .tablero_documento_con_graficos(documento), activa)
  doc_bytes <- nchar(as.character(jsonlite::toJSON(.tablero_paquete_documento_publico(documento), auto_unbox = TRUE,
                                                   null = "null", na = "null", digits = TABLERO_JSON_DIGITOS)),
                    type = "bytes")
  visor <- .tablero_paquete_visor_origen()
  # Cada imagen lista dos archivos: la imagen y su copia .js.
  archivos_indice <- 2L * out$archivos_js + 2L * out$viaja$imagenes + length(visor$archivos)
  ids <- .tablero_imagenes_del_documento(documento)
  tam <- vapply(ids, function(id) {
    m <- (s$files %||% list())[[id]]
    if (is.list(m) && identical(m$kind, TABLERO_IMAGEN_KIND) && !is.null(m$path) && file.exists(m$path)) {
      as.numeric(file.size(m$path))
    } else NA_real_
  }, numeric(1))
  bases_mapa <- unique(unlist(lapply(documento$paginas, function(p) lapply(p$bloques, function(b) {
    if (.tablero_geo_es_mapa(b) && !is.null(.tablero_territorio_del_bloque(documento, p, b, activa))) {
      .tablero_base_de_bloque(documento, p, b, activa) %||% ""
    }
  }))))
  r <- .tablero_html_unico_estimar(visor, resultados, escenas, doc_bytes, archivos_indice, tam[!is.na(tam)],
                                   length(bases_mapa) * TABLERO_HTML_BYTES_GEO_POR_BASE, mapas$bytes, comparar_bytes,
                                   resultados_bytes = resultados_bytes)
  r$imagenes_sin_archivo <- sum(is.na(tam))
  r
}
