# Control › Calidad: la duración de las entrevistas (checklist-calidad-duracion-2026-11-19).
#
# Foco: las efectivas de menos del umbral del estudio. Los cortes:
#   - corta: menos de `min_duration_seconds` (5 min por defecto, se declara por estudio);
#   - muy corta: menos de 2 min, fijo (o del umbral, si el umbral es menor);
#   - apartada: más de `max_duration_seconds` (2 h por defecto). Es el formulario que quedó
#     abierto: no se juzga, y no entra ni en la escala del histograma ni en la mediana.
#
# Los bloques se calculan sobre todas las efectivas con duración; `control_tiempo_kobo`
# se publica con tope de 500 filas y no sirve para contar.

.MONITOREO_DURACION_UMBRAL_DEFECTO <- 300
.MONITOREO_DURACION_MUY_CORTA_SEGUNDOS <- 120
.MONITOREO_DURACION_APARTAR_DEFECTO <- 7200

#' Cortes de duración del estudio
#'
#' @param cfg Config con `min_duration_seconds` y `max_duration_seconds`.
#' @return Lista con `umbral`, `muy_corta` y `apartar`, en segundos.
#' @noRd
.monitoreo_calidad_duracion_cortes <- function(cfg = list()) {
  umbral <- suppressWarnings(as.numeric(cfg$min_duration_seconds %||% NA_real_))[1]
  if (!is.finite(umbral) || umbral <= 0) umbral <- .MONITOREO_DURACION_UMBRAL_DEFECTO
  apartar <- suppressWarnings(as.numeric(cfg$max_duration_seconds %||% NA_real_))[1]
  if (!is.finite(apartar) || apartar <= umbral) apartar <- max(.MONITOREO_DURACION_APARTAR_DEFECTO, umbral * 2)
  list(
    umbral = umbral,
    muy_corta = min(.MONITOREO_DURACION_MUY_CORTA_SEGUNDOS, umbral),
    apartar = apartar
  )
}

#' Clase de cada duración frente a los cortes del estudio
#' @return `muy_corta`, `corta`, `normal`, `apartada` o `sin_dato`.
#' @noRd
.monitoreo_calidad_duracion_clase <- function(seconds, cortes) {
  seconds <- suppressWarnings(as.numeric(seconds))
  out <- rep("sin_dato", length(seconds))
  ok <- is.finite(seconds) & seconds >= 0
  out[ok] <- "normal"
  out[ok & seconds < cortes$umbral] <- "corta"
  out[ok & seconds < cortes$muy_corta] <- "muy_corta"
  out[ok & seconds > cortes$apartar] <- "apartada"
  out
}

# "5 min", "2 h", "1.5 h": la nota del bloque la lee una persona.
.monitoreo_calidad_duracion_texto <- function(seconds) {
  if (seconds >= 3600) return(paste0(format(round(seconds / 3600, 1), nsmall = 0), " h"))
  paste0(format(round(seconds / 60, 1), nsmall = 0), " min")
}

# Ancho de barra en minutos: el menor que deja la escala en 30 barras o menos.
.monitoreo_calidad_duracion_ancho <- function(max_min) {
  anchos <- c(0.5, 1, 2, 5, 10, 15, 30, 60)
  for (w in anchos) if (ceiling(max_min / w) <= 30) return(w)
  anchos[length(anchos)]
}

#' Bloques de Control › Calidad para la duración
#'
#' @param seconds Duración en segundos de cada efectiva (NA si no tiene).
#' @param responsable Encuestador u operador de cada efectiva.
#' @param caso Identificador visible del caso (CodPulso, código, ID).
#' @param fecha Fecha de envío, como texto.
#' @param response_id ID de la respuesta en la plataforma, para abrir su ficha.
#' @param cortes Salida de `.monitoreo_calidad_duracion_cortes()`.
#' @return Lista de cinco bloques de reporte.
#' @noRd
.monitoreo_calidad_duracion_blocks <- function(seconds, responsable, caso, fecha, response_id, cortes) {
  n <- length(seconds)
  seconds <- suppressWarnings(as.numeric(seconds))
  norm <- function(x) {
    x <- as.character(x %||% character(0))
    if (length(x) != n) x <- rep_len(if (length(x)) x else "", n)
    x[is.na(x)] <- ""
    trimws(x)
  }
  responsable <- norm(responsable)
  responsable[!nzchar(responsable)] <- "Sin responsable"
  caso <- norm(caso)
  fecha <- norm(fecha)
  response_id <- norm(response_id)
  clase <- .monitoreo_calidad_duracion_clase(seconds, cortes)
  con <- clase != "sin_dato"
  en_escala <- clase %in% c("muy_corta", "corta", "normal")
  minutos <- seconds / 60
  q <- if (any(en_escala)) stats::quantile(minutos[en_escala], c(0.25, 0.5, 0.75), names = FALSE, type = 7) else rep(NA_real_, 3)
  max_escala <- if (any(en_escala)) max(minutos[en_escala]) else NA_real_

  resumen <- data.frame(
    `Efectivas` = n,
    `Con duración` = sum(con),
    `Sin duración` = n - sum(con),
    `Normales` = sum(clase == "normal"),
    `Cortas` = sum(clase == "corta"),
    `Muy cortas` = sum(clase == "muy_corta"),
    `Apartadas` = sum(clase == "apartada"),
    `Umbral segundos` = cortes$umbral,
    `Muy corta segundos` = cortes$muy_corta,
    `Apartar desde segundos` = cortes$apartar,
    `Mediana minutos` = round(q[2], 2),
    `P25 minutos` = round(q[1], 2),
    `P75 minutos` = round(q[3], 2),
    check.names = FALSE,
    stringsAsFactors = FALSE
  )

  distribucion <- if (any(en_escala)) {
    w <- .monitoreo_calidad_duracion_ancho(max(max_escala, cortes$umbral / 60))
    barras <- max(1L, as.integer(ceiling(max(max_escala, cortes$umbral / 60) / w)))
    desde <- (seq_len(barras) - 1) * w
    idx <- pmin(barras, floor(minutos[en_escala] / w) + 1L)
    casos <- tabulate(idx, nbins = barras)
    data.frame(
      `Desde minutos` = desde,
      `Hasta minutos` = desde + w,
      `Casos` = as.integer(casos),
      # Una barra lleva el color de un corte solo si queda entera por debajo: con barras de 5 min y umbral de 1 min,
      # la de 0 a 5 min no es "muy corta".
      `Clase` = ifelse((desde + w) * 60 <= cortes$muy_corta, "muy_corta", ifelse((desde + w) * 60 <= cortes$umbral, "corta", "normal")),
      check.names = FALSE,
      stringsAsFactors = FALSE
    )
  } else {
    data.frame(`Desde minutos` = numeric(0), `Hasta minutos` = numeric(0), `Casos` = integer(0), `Clase` = character(0), check.names = FALSE)
  }

  por_responsable <- if (any(con)) {
    grupos <- split(seq_len(n)[con], responsable[con])
    filas <- lapply(names(grupos), function(nombre) {
      i <- grupos[[nombre]]
      cortas <- sum(clase[i] %in% c("corta", "muy_corta"))
      escala <- i[clase[i] %in% c("muy_corta", "corta", "normal")]
      data.frame(
        Responsable = nombre,
        `Con duración` = length(i),
        `Menos del umbral` = cortas,
        `Muy cortas` = sum(clase[i] == "muy_corta"),
        `% menos del umbral` = round(100 * cortas / length(i), 1),
        `Mediana minutos` = if (length(escala)) round(stats::median(minutos[escala]), 2) else NA_real_,
        Apartadas = sum(clase[i] == "apartada"),
        check.names = FALSE,
        stringsAsFactors = FALSE
      )
    })
    out <- do.call(rbind, filas)
    out[order(-out$`Menos del umbral`, -out$`% menos del umbral`, out$Responsable), , drop = FALSE]
  } else {
    data.frame(Responsable = character(0), `Con duración` = integer(0), `Menos del umbral` = integer(0), `Muy cortas` = integer(0),
      `% menos del umbral` = numeric(0), `Mediana minutos` = numeric(0), Apartadas = integer(0), check.names = FALSE)
  }

  casos_de <- function(mask, decreciente) {
    i <- which(mask)
    i <- i[order(seconds[i], decreasing = decreciente)]
    data.frame(
      Caso = caso[i],
      Responsable = responsable[i],
      Fecha = fecha[i],
      `Duración segundos` = round(seconds[i], 1),
      Clase = clase[i],
      `Response ID` = response_id[i],
      check.names = FALSE,
      stringsAsFactors = FALSE
    )
  }
  cortas <- casos_de(clase %in% c("corta", "muy_corta"), FALSE)
  apartadas <- casos_de(clase == "apartada", TRUE)
  umbral_txt <- .monitoreo_calidad_duracion_texto(cortes$umbral)
  list(
    .monitoreo_report_block("calidad_duracion_resumen", "Duración de las efectivas", resumen,
      sprintf("Corta: menos de %s. Apartada: más de %s, fuera de la escala y de la mediana.", umbral_txt, .monitoreo_calidad_duracion_texto(cortes$apartar))),
    .monitoreo_report_block("calidad_duracion_distribucion", "Distribución de la duración", distribucion, "Solo efectivas en escala; las apartadas se cuentan aparte."),
    .monitoreo_report_block("calidad_duracion_responsable", "Duración por responsable", por_responsable),
    .monitoreo_report_block("calidad_duracion_cortas", "Efectivas de menos del umbral", utils::head(cortas, 2000L),
      if (nrow(cortas) > 2000L) sprintf("Se listan las 2000 más cortas de %d.", nrow(cortas)) else ""),
    .monitoreo_report_block("calidad_duracion_apartadas", "Efectivas apartadas por duración", utils::head(apartadas, 1000L),
      if (nrow(apartadas) > 1000L) sprintf("Se listan las 1000 más largas de %d.", nrow(apartadas)) else "")
  )
}
