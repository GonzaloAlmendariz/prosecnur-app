# Control › Calidad: la duración de las entrevistas (checklist-calidad-duracion-2026-11-19).
#
# Foco: las efectivas de menos del umbral del estudio. Los cortes:
#   - corta: menos de `min_duration_seconds` (5 min por defecto, se declara por estudio);
#   - muy corta: menos de 2 min, fijo (o del umbral, si el umbral es menor);
#   - apartada: más de `max_duration_seconds` (2 h por defecto). Es el formulario que quedó
#     abierto: no se juzga, y no entra ni en la escala del histograma ni en la mediana.
#
# Los bloques se calculan sobre todas las efectivas con duración. `control_tiempo_kobo` se
# publica completo (antes con tope de 500 filas, que dejaba Insumos › Reglas y Control ›
# Respuestas contando 500 aunque las efectivas fueran más).

.MONITOREO_DURACION_UMBRAL_DEFECTO <- 300
.MONITOREO_DURACION_MUY_CORTA_SEGUNDOS <- 120
.MONITOREO_DURACION_APARTAR_DEFECTO <- 7200
# Una entrevista que se alejó más que esto de su primera posición (audit.csv con ubicación) se cuenta aparte; es el
# mismo corte que el GPS de la manzana usa para "hasta 150 m".
.MONITOREO_DURACION_DESPLAZAMIENTO_M <- 150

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
#' @param auditoria Salida de `.monitoreo_duracion_auditoria_tabla()` (monitoreo_duracion_auditoria.R). Cuando
#'   una efectiva tiene auditoría calculada, su duración activa reemplaza a la de fin menos inicio; se cruza
#'   por `response_id`.
#' @return Lista de bloques de reporte: los cinco de siempre y, si alguna efectiva tiene auditoría, los de
#'   tiempo por sección y de efectivas recuperadas.
#' @noRd
.monitoreo_calidad_duracion_blocks <- function(seconds, responsable, caso, fecha, response_id, cortes, auditoria = NULL) {
  n <- length(seconds)
  seconds <- suppressWarnings(as.numeric(seconds))
  if (length(seconds) != n) seconds <- rep_len(seconds, n)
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
  aud <- .monitoreo_calidad_duracion_de_auditoria(response_id, auditoria)
  inicio_fin <- seconds
  clase_inicio_fin <- .monitoreo_calidad_duracion_clase(inicio_fin, cortes)
  seconds[aud$con] <- aud$activa[aud$con]
  origen <- ifelse(aud$con, "Auditoría", ifelse(is.finite(seconds), "Inicio y fin", ""))
  clase <- .monitoreo_calidad_duracion_clase(seconds, cortes)
  con <- clase != "sin_dato"
  en_escala <- clase %in% c("muy_corta", "corta", "normal")
  minutos <- seconds / 60
  q <- if (any(en_escala)) stats::quantile(minutos[en_escala], c(0.25, 0.5, 0.75), names = FALSE, type = 7) else rep(NA_real_, 3)
  max_escala <- if (any(en_escala)) max(minutos[en_escala]) else NA_real_
  # La cola baja del equipo: el 10 % más corto de las efectivas en escala. Una entrevista corta no es mala por sí misma;
  # lo que se mira es quién concentra esa cola y quién baja del umbral del estudio.
  p10 <- if (any(en_escala)) stats::quantile(minutos[en_escala], 0.10, names = FALSE, type = 7) else NA_real_
  cola_baja <- en_escala & is.finite(p10) & minutos < p10

  resumen <- data.frame(
    `Efectivas` = n,
    `Con duración` = sum(con),
    `Sin duración` = n - sum(con),
    `Normales` = sum(clase == "normal"),
    `Cortas` = sum(clase == "corta"),
    `Muy cortas` = sum(clase == "muy_corta"),
    `Apartadas` = sum(clase == "apartada"),
    `Con auditoría` = sum(aud$con),
    `Con auditoría en escala` = sum(aud$con & clase != "apartada"),
    `Recuperadas por auditoría` = sum(aud$con & clase_inicio_fin == "apartada" & clase != "apartada"),
    `Auditoría ilegible` = sum(aud$ilegible),
    `Con ubicación` = sum(is.finite(aud$desplazamiento)),
    `Desplazamiento mediano m` = if (any(is.finite(aud$desplazamiento))) round(stats::median(aud$desplazamiento, na.rm = TRUE)) else NA_real_,
    `Se movieron más de 150 m` = sum(aud$desplazamiento > .MONITOREO_DURACION_DESPLAZAMIENTO_M, na.rm = TRUE),
    `Umbral segundos` = cortes$umbral,
    `Muy corta segundos` = cortes$muy_corta,
    `Apartar desde segundos` = cortes$apartar,
    `Mediana minutos` = round(q[2], 2),
    `P25 minutos` = round(q[1], 2),
    `P75 minutos` = round(q[3], 2),
    `P10 minutos` = round(p10, 2),
    `En el 10 % más corto` = sum(cola_baja),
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
        `Con auditoría` = sum(aud$con[i]),
        `En el 10 % más corto` = sum(cola_baja[i]),
        `Con ubicación` = sum(is.finite(aud$desplazamiento[i])),
        `Desplazamiento mediano m` = if (any(is.finite(aud$desplazamiento[i]))) round(stats::median(aud$desplazamiento[i], na.rm = TRUE)) else NA_real_,
        `Se movieron más de 150 m` = sum(aud$desplazamiento[i] > .MONITOREO_DURACION_DESPLAZAMIENTO_M, na.rm = TRUE),
        Recuperadas = sum(aud$con[i] & clase_inicio_fin[i] == "apartada" & clase[i] != "apartada"),
        # Cada efectiva en escala como punto, "minutos:clase" (a: bajo el umbral, c: 10 % más corto, r: resto). La clase
        # sale del valor exacto: el minuto redondeado no decide el color en el borde.
        Minutos = local({
          o <- escala[order(minutos[escala])]
          k <- ifelse(clase[o] %in% c("corta", "muy_corta"), "a", ifelse(cola_baja[o], "c", "r"))
          paste0(format(round(minutos[o], 1), nsmall = 1, trim = TRUE), ":", k, collapse = ";")
        }),
        check.names = FALSE,
        stringsAsFactors = FALSE
      )
    })
    out <- do.call(rbind, filas)
    out[order(-out$`Menos del umbral`, -out$`% menos del umbral`, out$Responsable), , drop = FALSE]
  } else {
    data.frame(Responsable = character(0), `Con duración` = integer(0), `Menos del umbral` = integer(0), `Muy cortas` = integer(0),
      `% menos del umbral` = numeric(0), `Mediana minutos` = numeric(0), Apartadas = integer(0), `Con auditoría` = integer(0),
      `En el 10 % más corto` = integer(0), `Con ubicación` = integer(0), `Desplazamiento mediano m` = numeric(0),
      `Se movieron más de 150 m` = integer(0), Recuperadas = integer(0), Minutos = character(0), check.names = FALSE)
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
      Origen = origen[i],
      `Inicio y fin segundos` = round(inicio_fin[i], 1),
      `Pausas segundos` = round(aud$pausas[i], 1),
      Pausas = aud$pausas_n[i],
      Secciones = aud$secciones[i],
      `Desplazamiento m` = aud$desplazamiento[i],
      `Response ID` = response_id[i],
      check.names = FALSE,
      stringsAsFactors = FALSE
    )
  }
  cortas <- casos_de(clase %in% c("corta", "muy_corta"), FALSE)
  apartadas <- casos_de(clase == "apartada", TRUE)
  parte_baja <- casos_de(cola_baja | clase %in% c("corta", "muy_corta"), FALSE)
  umbral_txt <- .monitoreo_calidad_duracion_texto(cortes$umbral)
  bloques_auditoria <- if (any(aud$con)) {
    recuperadas <- casos_de(aud$con & clase_inicio_fin == "apartada" & clase != "apartada", TRUE)
    recuperadas <- recuperadas[order(-recuperadas$`Pausas segundos`), , drop = FALSE] # primero las de más pausa
    list(
      .monitoreo_report_block("calidad_duracion_secciones", "Tiempo por sección", .monitoreo_calidad_duracion_secciones(aud$secciones[aud$con & clase != "apartada"]),
        "Solo efectivas con auditoría y en escala."),
      .monitoreo_report_block("calidad_duracion_secciones_responsable", "Tiempo por sección y responsable",
        .monitoreo_calidad_duracion_secciones_por(aud$secciones[aud$con & clase != "apartada"], responsable[aud$con & clase != "apartada"]),
        "Solo efectivas con auditoría y en escala."),
      .monitoreo_report_block("calidad_duracion_recuperadas", "Efectivas recuperadas por auditoría", utils::head(recuperadas, 1000L), # de la más pausada a la menos
        if (nrow(recuperadas) > 1000L) sprintf("Se listan las 1000 con más pausa de %d.", nrow(recuperadas)) else "")
    )
  } else list()
  c(list(
    .monitoreo_report_block("calidad_duracion_resumen", "Duración de las efectivas", resumen,
      sprintf("Corta: menos de %s. Apartada: más de %s, fuera de la escala y de la mediana.", umbral_txt, .monitoreo_calidad_duracion_texto(cortes$apartar))),
    .monitoreo_report_block("calidad_duracion_distribucion", "Distribución de la duración", distribucion, "Solo efectivas en escala; las apartadas se cuentan aparte."),
    .monitoreo_report_block("calidad_duracion_responsable", "Duración por responsable", por_responsable),
    .monitoreo_report_block("calidad_duracion_cortas", "Efectivas de menos del umbral", utils::head(cortas, 2000L),
      if (nrow(cortas) > 2000L) sprintf("Se listan las 2000 más cortas de %d.", nrow(cortas)) else ""),
    .monitoreo_report_block("calidad_duracion_parte_baja", "Efectivas en el 10 % más corto o bajo el umbral", utils::head(parte_baja, 2000L),
      if (nrow(parte_baja) > 2000L) sprintf("Se listan las 2000 más cortas de %d.", nrow(parte_baja)) else ""),
    .monitoreo_report_block("calidad_duracion_apartadas", "Efectivas apartadas por duración", utils::head(apartadas, 1000L),
      if (nrow(apartadas) > 1000L) sprintf("Se listan las 1000 más largas de %d.", nrow(apartadas)) else "")
  ), bloques_auditoria)
}

# La auditoría de cada efectiva, cruzada por ID de respuesta (no por posición).
.monitoreo_calidad_duracion_de_auditoria <- function(response_id, auditoria) {
  n <- length(response_id)
  out <- list(con = rep(FALSE, n), ilegible = rep(FALSE, n), activa = rep(NA_real_, n), pausas = rep(NA_real_, n),
              pausas_n = rep(NA_integer_, n), secciones = rep("", n), desplazamiento = rep(NA_real_, n))
  if (!is.data.frame(auditoria) || !nrow(auditoria) || !n) return(out)
  m <- match(sub("^uuid:", "", response_id), auditoria$clave)
  m[!nzchar(response_id)] <- NA_integer_
  estado <- auditoria$estado[m]
  activa <- auditoria$activa_s[m]
  out$con <- !is.na(m) & estado %in% "calculada" & is.finite(activa) & activa >= 0
  out$ilegible <- !is.na(m) & estado %in% "ilegible"
  out$activa[out$con] <- activa[out$con]
  out$pausas[out$con] <- auditoria$pausas_s[m][out$con]
  out$pausas_n[out$con] <- auditoria$pausas_n[m][out$con]
  out$secciones[out$con] <- auditoria$secciones[m][out$con]
  if ("desplazamiento_m" %in% names(auditoria)) out$desplazamiento[out$con] <- auditoria$desplazamiento_m[m][out$con]
  out
}

# Tiempo por sección sobre las efectivas con auditoría: mediana y cuartiles por sección, y su parte del
# tiempo activo sumado. Las secciones salen en el orden en que aparecen en las encuestas.
.monitoreo_calidad_duracion_secciones <- function(secciones_json) {
  vacia <- data.frame(`Sección` = character(0), Encuestas = integer(0), `Mediana minutos` = numeric(0),
    `P25 minutos` = numeric(0), `P75 minutos` = numeric(0), `% del tiempo` = numeric(0), check.names = FALSE)
  filas <- lapply(secciones_json[nzchar(secciones_json)], function(j) {
    x <- tryCatch(jsonlite::fromJSON(j, simplifyVector = TRUE), error = function(e) NULL)
    if (is.data.frame(x) && all(c("s", "t") %in% names(x))) x else NULL
  })
  filas <- Filter(Negate(is.null), filas)
  if (!length(filas)) return(vacia)
  filas <- lapply(filas, function(x) { if (!"l" %in% names(x)) x$l <- NA_character_; x[, c("s", "l", "t")] })
  todo <- do.call(rbind, filas)
  todo$l[is.na(todo$l) | !nzchar(todo$l)] <- todo$s[is.na(todo$l) | !nzchar(todo$l)]
  todo$l[!nzchar(todo$l)] <- "Fuera de toda sección"
  orden <- unique(todo$s)
  total <- sum(todo$t, na.rm = TRUE)
  out <- do.call(rbind, lapply(orden, function(s) {
    t <- todo$t[todo$s == s] / 60
    q <- stats::quantile(t, c(0.25, 0.5, 0.75), names = FALSE, type = 7)
    data.frame(`Sección` = todo$l[match(s, todo$s)], Encuestas = length(t), `Mediana minutos` = round(q[2], 2), `P25 minutos` = round(q[1], 2),
      `P75 minutos` = round(q[3], 2), `% del tiempo` = if (total > 0) round(100 * sum(t * 60) / total, 1) else NA_real_,
      check.names = FALSE, stringsAsFactors = FALSE)
  }))
  out
}

# El tiempo por sección de cada responsable (mediana sobre sus efectivas con auditoría y en escala), para compararlo
# con el del equipo.
.monitoreo_calidad_duracion_secciones_por <- function(secciones_json, responsable) {
  vacia <- data.frame(Responsable = character(0), `Sección` = character(0), Encuestas = integer(0), `Mediana minutos` = numeric(0),
    check.names = FALSE)
  if (!length(secciones_json)) return(vacia)
  grupos <- split(seq_along(secciones_json), responsable)
  filas <- lapply(names(grupos), function(r) {
    t <- .monitoreo_calidad_duracion_secciones(secciones_json[grupos[[r]]])
    if (!nrow(t)) return(NULL)
    data.frame(Responsable = r, `Sección` = t$`Sección`, Encuestas = t$Encuestas, `Mediana minutos` = t$`Mediana minutos`,
      check.names = FALSE, stringsAsFactors = FALSE)
  })
  filas <- Filter(Negate(is.null), filas)
  if (!length(filas)) return(vacia)
  do.call(rbind, filas)
}
