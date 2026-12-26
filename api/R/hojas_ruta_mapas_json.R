# hojas_ruta_mapas_json.R: el GeoJSON de manzanas escrito por columnas.
#
# jsonlite recorre la geometría número por número: las 16 342 manzanas de San
# Juan de Lurigancho tardaban cerca de un minuto en el proceso que atiende al
# resto de la app. Aquí las propiedades y las coordenadas se escriben por
# vectores. Lo que no calza con esas formas pasa por jsonlite, así que el
# contenido es el mismo.

.hrmj_jsonlite <- function(x) {
  as.character(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", digits = 8))
}

.hrmj_numeros <- function(x) {
  out <- as.character(round(x, 8))
  raros <- !is.finite(x)
  if (any(raros)) out[raros] <- paste0("\"", as.character(x[raros]), "\"")
  # Un número muy chico sale en notación exponencial, que también es JSON.
  out
}

.hrmj_textos <- function(x) {
  out <- paste0("\"", x, "\"")
  especiales <- is.na(x) | grepl("[\\\\\"/[:cntrl:]]", x)
  if (any(especiales)) out[especiales] <- vapply(x[especiales], .hrmj_jsonlite, character(1))
  out
}

#' Una lista de valores como un vector de fragmentos JSON, uno por valor.
#' @keywords internal
.hrmj_columna <- function(valores) {
  escalar <- lengths(valores) == 1L & vapply(valores, function(v) is.atomic(v) && is.null(names(v)), logical(1))
  if (all(escalar)) {
    clases <- unique(vapply(valores, function(v) class(v)[[1L]], character(1)))
    if (all(clases %in% c("numeric", "integer"))) return(.hrmj_numeros(as.numeric(unlist(valores, use.names = FALSE))))
    if (identical(clases, "character")) return(.hrmj_textos(unlist(valores, use.names = FALSE)))
  }
  objetos <- vapply(valores, function(v) is.list(v) && length(v) > 0L && !is.null(names(v)), logical(1))
  if (all(objetos)) return(.hrmj_objetos(valores))
  vapply(valores, function(v) if (is.null(v)) "null" else .hrmj_jsonlite(v), character(1))
}

#' Una lista de objetos con nombres, agrupados por su forma.
#' @keywords internal
.hrmj_objetos <- function(objetos) {
  if (!length(objetos)) return(character(0))
  forma <- vapply(objetos, function(o) paste(names(o), collapse = "\r"), character(1))
  out <- character(length(objetos))
  for (f in unique(forma)) {
    idx <- which(forma == f)
    grupo <- objetos[idx]
    claves <- names(grupo[[1L]])
    partes <- lapply(seq_along(claves), function(k) {
      paste0(.hrmj_textos(claves[[k]]), ":", .hrmj_columna(lapply(grupo, function(o) o[[k]])))
    })
    out[idx] <- paste0("{", do.call(paste, c(partes, sep = ",")), "}")
  }
  out
}

# Une los fragmentos de cada grupo consecutivo: `por_grupo` dice cuántos lleva.
.hrmj_unir <- function(fragmentos, por_grupo) {
  fin <- cumsum(por_grupo)
  inicio <- fin - por_grupo + 1L
  paste0("[", vapply(seq_along(por_grupo), function(i) {
    if (por_grupo[[i]] == 0L) "" else paste(fragmentos[inicio[[i]]:fin[[i]]], collapse = ",")
  }, character(1)), "]")
}

# Cuántas listas envuelven a la lista de puntos en cada tipo de geometría.
.HRMJ_NIVELES <- c(LineString = 0L, Polygon = 1L, MultiLineString = 1L, MultiPolygon = 2L)

#' Las geometrías (líneas y polígonos, simples o múltiples) como fragmentos JSON.
#' @keywords internal
.hrmj_geometrias <- function(geometrias) {
  if (!length(geometrias)) return(character(0))
  tipo <- vapply(geometrias, function(g) as.character(g$type %||% ""), character(1))
  out <- character(length(geometrias))
  escribir <- function(idx, niveles) {
    capa <- lapply(geometrias[idx], function(g) g$coordinates)
    conteos <- list()
    for (k in seq_len(niveles)) {
      conteos[[k]] <- lengths(capa)
      capa <- unlist(capa, recursive = FALSE)
    }
    numeros <- unlist(capa, use.names = FALSE)
    puntos <- lengths(capa)
    if (!is.numeric(numeros) || length(numeros) != 2L * sum(puntos)) return(FALSE)
    n <- .hrmj_numeros(numeros)
    impar <- seq.int(1L, length(n), by = 2L)
    texto <- .hrmj_unir(paste0("[", n[impar], ",", n[impar + 1L], "]"), puntos)
    for (k in rev(seq_len(niveles))) texto <- .hrmj_unir(texto, conteos[[k]])
    out[idx] <<- paste0("{\"type\":\"", tipo[idx], "\",\"coordinates\":", texto, "}")
    TRUE
  }
  for (t in unique(tipo)) {
    idx <- which(tipo == t)
    simple <- vapply(geometrias[idx], function(g) identical(names(g), c("type", "coordinates")), logical(1))
    listo <- t %in% names(.HRMJ_NIVELES) && all(simple) &&
      isTRUE(tryCatch(escribir(idx, .HRMJ_NIVELES[[t]]), error = function(e) FALSE))
    if (!listo) out[idx] <- vapply(geometrias[idx], .hrmj_jsonlite, character(1))
  }
  out
}

#' Los límites de una geometría de puntos con longitud y latitud, o `NULL`.
#'
#' `NULL` también cuando la geometría no tiene esa forma: quien llama sigue
#' entonces con la lectura punto por punto. Las calles de un distrito revisan
#' las de todos sus vecinos, y punto por punto tomaban la mayor parte del tiempo.
#' @keywords internal
.hrmj_caja <- function(geometry) {
  if (!isTRUE(as.character(geometry$type %||% "") %in% names(.HRMJ_NIVELES))) return(NULL)
  n <- unlist(geometry$coordinates, use.names = FALSE)
  punto <- geometry$coordinates
  for (k in seq_len(.HRMJ_NIVELES[[geometry$type]] + 1L)) punto <- if (length(punto)) punto[[1L]] else NULL
  if (!is.numeric(n) || length(punto) != 2L || length(n) < 4L || length(n) %% 2L || anyNA(n)) return(NULL)
  impar <- c(TRUE, FALSE)
  lon <- range(n[impar]); lat <- range(n[!impar])
  c(min_lon = lon[[1L]], max_lon = lon[[2L]], min_lat = lat[[1L]], max_lat = lat[[2L]])
}

#' El payload de un mapa con su GeoJSON, como texto JSON.
#'
#' @param payload lista con `geojson$features`, como `hojas_ruta_block_map_preview()`.
#' @return cadena JSON con el mismo contenido que `jsonlite::toJSON()`.
#' @keywords internal
.hojas_ruta_mapa_json <- function(payload) {
  features <- payload$geojson$features
  if (!length(features)) return(.hrmj_jsonlite(payload))
  marca <- "__features_del_mapa__"
  geometrias <- .hrmj_geometrias(lapply(features, function(f) f$geometry))
  resto <- .hrmj_objetos(lapply(features, function(f) {
    # `[` y no `[[<-`: una geometría nula borraría la clave.
    f["geometry"] <- list("__geometria__")
    f
  }))
  partes <- strsplit(resto, "\"__geometria__\"", fixed = TRUE)
  antes <- vapply(partes, `[[`, character(1), 1L)
  despues <- vapply(partes, function(p) if (length(p) > 1L) p[[2L]] else "", character(1))
  payload$geojson$features <- marca
  base <- .hrmj_jsonlite(payload)
  sub(paste0("\"", marca, "\""),
      paste0("[", paste0(antes, geometrias, despues, collapse = ","), "]"), base, fixed = TRUE)
}

# Se escribe aparte y se renombra: otro proceso toma el archivo por listo en
# cuanto existe, y a medias sería un JSON cortado.
.hojas_ruta_mapa_guardar <- function(raw, archivo) {
  tmp <- paste0(archivo, ".", Sys.getpid(), ".tmp")
  writeBin(raw, tmp)
  file.rename(tmp, archivo)
}
