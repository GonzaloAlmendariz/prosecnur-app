# Duración activa de una encuesta a partir de su registro de auditoría (audit.csv de ODK Collect / KoboCollect).
#
# Por qué: fin menos inicio cuenta el tiempo en que el formulario quedó cerrado. Si se abrió, se dejó y se
# terminó horas después, la duración sale de horas. La auditoría registra cada salida (`form exit`) y cada
# vuelta (`form resume`), así que esas pausas se pueden descontar.
#
# Formato (https://docs.getodk.org/form-audit-log/): columnas `event`, `node`, `start`, `end` (más las
# opcionales de ubicación, cambios y usuario). `start` y `end` son milisegundos desde 1970 (UTC). Las
# pantallas (`question`, `group questions`, `end screen`, `add repeat`, `delete repeat`) llevan inicio y fin;
# los eventos del formulario (`form start`, `form exit`, `form save`, `form resume`, `form finalize`, ...)
# llevan solo inicio.
#
# Reglas del cálculo:
#   - Duración activa: el tiempo cubierto desde el primer evento hasta el último, sin los tramos que terminan
#     en un `form resume`. Ese tramo es la pausa: va desde el último evento antes de la vuelta (normalmente
#     `form exit` o `form save`) hasta la vuelta misma.
#   - Duración bruta: del primer evento al último, sin descontar nada (lo que daría fin menos inicio).
#   - Tiempo por sección: el tiempo de las pantallas cuyo nodo cae dentro de cada grupo de primer nivel,
#     contado como unión de intervalos (en un grupo de varias preguntas por pantalla, la pantalla y cada
#     pregunta llevan el mismo intervalo y no se suman dos veces). Las preguntas fuera de todo grupo van a
#     la sección "" (sin sección).
#   - Tiempo por pregunta: la suma de sus pantallas `question`, con el número de visitas.
#
#   - Desplazamiento (solo con los parámetros location-* en la fila audit, que agregan latitude, longitude y
#     accuracy a cada evento): la mayor distancia, en metros, entre la primera posición y cualquier otra de la
#     entrevista. Se descartan las posiciones con precisión peor que 100 m. Una entrevista en un hogar casi no se
#     mueve; un desplazamiento grande dice que se llenó en movimiento o en otro lugar.
#
# Límite conocido: un formulario que quedó abierto en una misma pantalla, sin salir, no registra pausa;
# ese tiempo cuenta como activo.

.AUDITORIA_EVENTOS_PANTALLA <- c("question", "group questions", "end screen", "add repeat", "delete repeat")
.AUDITORIA_EVENTO_VUELTA <- "form resume"
.AUDITORIA_PRECISION_MAXIMA_M <- 100

#' Leer un audit.csv
#'
#' @param texto Contenido del archivo como texto (o vector de líneas).
#' @return data.frame con `event`, `node`, `start`, `end` (milisegundos, numéricos) y `latitude`, `longitude`,
#'   `accuracy` (NA si el archivo no las trae), en el orden del archivo.
#' @noRd
auditoria_duracion_leer <- function(texto) {
  texto <- paste(as.character(texto %||% character(0)), collapse = "\n")
  texto <- sub("^﻿", "", texto)
  if (!nzchar(trimws(texto))) {
    stop_api(422, "E_AUDITORIA_ILEGIBLE", "El registro de auditoría está vacío.")
  }
  crudo <- tryCatch(
    utils::read.csv(text = texto, colClasses = "character", check.names = FALSE, na.strings = character(0),
                    stringsAsFactors = FALSE, encoding = "UTF-8"),
    error = function(e) NULL
  )
  if (!is.data.frame(crudo)) {
    stop_api(422, "E_AUDITORIA_ILEGIBLE", "El registro de auditoría no se pudo leer como CSV.")
  }
  names(crudo) <- tolower(trimws(names(crudo)))
  faltan <- setdiff(c("event", "start"), names(crudo))
  if (length(faltan)) {
    stop_api(422, "E_AUDITORIA_ILEGIBLE",
             sprintf("El registro de auditoría no trae las columnas %s.", paste(faltan, collapse = ", ")))
  }
  num <- function(x) suppressWarnings(as.numeric(trimws(x)))
  data.frame(
    event = trimws(tolower(crudo$event)),
    node = if ("node" %in% names(crudo)) trimws(crudo$node) else rep("", nrow(crudo)),
    start = num(crudo$start),
    end = if ("end" %in% names(crudo)) num(crudo$end) else rep(NA_real_, nrow(crudo)),
    latitude = if ("latitude" %in% names(crudo)) num(crudo$latitude) else rep(NA_real_, nrow(crudo)),
    longitude = if ("longitude" %in% names(crudo)) num(crudo$longitude) else rep(NA_real_, nrow(crudo)),
    accuracy = if ("accuracy" %in% names(crudo)) num(crudo$accuracy) else rep(NA_real_, nrow(crudo)),
    stringsAsFactors = FALSE
  )
}

# Distancia en metros entre un punto y varios (haversine, radio medio de la Tierra).
.auditoria_distancia_m <- function(lat1, lon1, lat2, lon2) {
  rad <- pi / 180
  a <- sin((lat2 - lat1) * rad / 2)^2 + cos(lat1 * rad) * cos(lat2 * rad) * sin((lon2 - lon1) * rad / 2)^2
  6371000 * 2 * atan2(sqrt(a), sqrt(pmax(0, 1 - a)))
}

#' Posiciones de la entrevista y su desplazamiento
#' @return `list(puntos, desplazamiento_m)`; sin posiciones válidas, `puntos = 0` y `desplazamiento_m = NA`.
#' @noRd
auditoria_duracion_ubicacion <- function(eventos) {
  if (!is.data.frame(eventos) || !all(c("latitude", "longitude") %in% names(eventos))) return(list(puntos = 0L, desplazamiento_m = NA_real_))
  ev <- eventos[order(eventos$start, seq_len(nrow(eventos))), , drop = FALSE]
  ok <- is.finite(ev$latitude) & is.finite(ev$longitude) & abs(ev$latitude) <= 90 & abs(ev$longitude) <= 180 &
    !(ev$latitude == 0 & ev$longitude == 0) &
    (!is.finite(ev$accuracy) | ev$accuracy <= .AUDITORIA_PRECISION_MAXIMA_M)
  if (!any(ok)) return(list(puntos = 0L, desplazamiento_m = NA_real_))
  lat <- ev$latitude[ok]; lon <- ev$longitude[ok]
  # Con una sola posición no hay desplazamiento que medir: sin dato, no 0 m.
  if (length(lat) < 2L) return(list(puntos = length(lat), desplazamiento_m = NA_real_))
  list(puntos = length(lat), desplazamiento_m = max(.auditoria_distancia_m(lat[1], lon[1], lat, lon)))
}

# "/data/datos_generales/p1[2]" -> c("datos_generales", "p1"): sin la raíz (el id del formulario) ni índices.
.auditoria_ruta <- function(node) {
  partes <- strsplit(gsub("\\[[0-9]+\\]", "", node %||% ""), "/", fixed = TRUE)[[1]]
  partes <- partes[nzchar(partes)]
  if (length(partes) <= 1L) return(character(0))
  partes[-1L]
}

.auditoria_seccion <- function(node, evento) {
  ruta <- .auditoria_ruta(node)
  if (!length(ruta)) return("")
  # Una pregunta suelta en la raíz no tiene sección; un grupo de primer nivel sí es su propia sección.
  if (length(ruta) == 1L && identical(evento, "question")) return("")
  ruta[[1L]]
}

# Largo de la unión de intervalos [s, e].
.auditoria_union <- function(s, e) {
  ok <- is.finite(s) & is.finite(e) & e > s
  if (!any(ok)) return(0)
  s <- s[ok]; e <- e[ok]
  o <- order(s)
  s <- s[o]; e <- e[o]
  total <- 0; cs <- s[1]; ce <- e[1]
  if (length(s) > 1L) for (i in 2:length(s)) {
    if (s[i] > ce) { total <- total + (ce - cs); cs <- s[i]; ce <- e[i] } else if (e[i] > ce) ce <- e[i]
  }
  total + (ce - cs)
}

#' Duración activa, pausas, secciones y preguntas de una encuesta
#'
#' @param eventos Salida de `auditoria_duracion_leer()`.
#' @return Lista con `activa_s`, `bruta_s`, `pausas_s`, `pausas_n`, `secciones` (data.frame `seccion`,
#'   `segundos`, en el orden en que aparecen) y `preguntas` (data.frame `pregunta`, `seccion`, `segundos`,
#'   `visitas`). Sin eventos con hora, las cifras salen `NA`.
#' @noRd
auditoria_duracion_calcular <- function(eventos) {
  vacio_sec <- data.frame(seccion = character(0), segundos = numeric(0), stringsAsFactors = FALSE)
  vacio_pre <- data.frame(pregunta = character(0), seccion = character(0), segundos = numeric(0),
                          visitas = integer(0), stringsAsFactors = FALSE)
  if (!is.data.frame(eventos) || !nrow(eventos)) {
    return(list(activa_s = NA_real_, bruta_s = NA_real_, pausas_s = NA_real_, pausas_n = 0L,
                secciones = vacio_sec, preguntas = vacio_pre))
  }
  ev <- eventos[is.finite(eventos$start), , drop = FALSE]
  if (!nrow(ev)) {
    return(list(activa_s = NA_real_, bruta_s = NA_real_, pausas_s = NA_real_, pausas_n = 0L,
                secciones = vacio_sec, preguntas = vacio_pre))
  }
  ev <- ev[order(ev$start, seq_len(nrow(ev))), , drop = FALSE]
  fin <- ifelse(is.finite(ev$end) & ev$end >= ev$start, ev$end, ev$start)

  activa <- 0; pausas <- 0; pausas_n <- 0L
  cursor <- ev$start[1]
  for (i in seq_len(nrow(ev))) {
    hueco <- max(0, ev$start[i] - cursor)
    if (identical(ev$event[i], .AUDITORIA_EVENTO_VUELTA)) {
      if (hueco > 0) { pausas <- pausas + hueco; pausas_n <- pausas_n + 1L }
    } else {
      activa <- activa + hueco
    }
    cursor <- max(cursor, ev$start[i])
    if (fin[i] > cursor) { activa <- activa + (fin[i] - cursor); cursor <- fin[i] }
  }
  bruta <- cursor - ev$start[1]

  pantalla <- ev$event %in% .AUDITORIA_EVENTOS_PANTALLA & nzchar(ev$node)
  secciones <- vacio_sec
  if (any(pantalla)) {
    sec <- vapply(seq_len(nrow(ev)), function(i) if (pantalla[i]) .auditoria_seccion(ev$node[i], ev$event[i]) else NA_character_, character(1))
    orden <- unique(sec[pantalla])
    secciones <- data.frame(
      seccion = orden,
      segundos = vapply(orden, function(s) {
        i <- which(pantalla & sec == s)
        .auditoria_union(ev$start[i], fin[i]) / 1000
      }, numeric(1), USE.NAMES = FALSE),
      stringsAsFactors = FALSE
    )
  }

  preguntas <- vacio_pre
  es_pregunta <- ev$event == "question" & nzchar(ev$node)
  if (any(es_pregunta)) {
    nombre <- vapply(ev$node[es_pregunta], function(n) { r <- .auditoria_ruta(n); if (length(r)) r[[length(r)]] else "" }, character(1), USE.NAMES = FALSE)
    seccion <- vapply(ev$node[es_pregunta], .auditoria_seccion, character(1), evento = "question", USE.NAMES = FALSE)
    dur <- (fin[es_pregunta] - ev$start[es_pregunta]) / 1000
    clave <- paste(seccion, nombre, sep = "\r")
    orden <- unique(clave)
    idx <- match(clave, orden)
    preguntas <- data.frame(
      pregunta = nombre[match(orden, clave)],
      seccion = seccion[match(orden, clave)],
      segundos = as.numeric(tapply(dur, factor(idx, levels = seq_along(orden)), sum)),
      visitas = as.integer(tabulate(idx, nbins = length(orden))),
      stringsAsFactors = FALSE
    )
  }

  list(
    activa_s = activa / 1000,
    bruta_s = bruta / 1000,
    pausas_s = pausas / 1000,
    pausas_n = pausas_n,
    secciones = secciones,
    preguntas = preguntas,
    ubicacion = auditoria_duracion_ubicacion(eventos)
  )
}
