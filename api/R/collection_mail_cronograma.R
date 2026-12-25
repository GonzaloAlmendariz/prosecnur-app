# collection_mail_cronograma.R — Material de campo › Correo › Entrega › Cronograma del estudio (ADR 0155 §5).
#
# El cronograma de envíos de TODO el estudio en el formato que se envía al cliente: fila de título, semanas
# combinadas con su rango de fechas, días ("L" y "26") y una fase por campaña con sus envíos marcados con X.
# Se calcula; no guarda nada en el estado ni en el `.pulso`.
#
# Grano y fuente: una fila por envío de una campaña de correo (`campaign.sends`, collection_mail_sends.R), leída
# del estado del proyecto (`collection_state$mail_campaigns`). No hay base: las campañas son del proyecto.
#
# - Filas = lo que se ve y lo que baja al Excel: los envíos iguales del mismo día (misma ronda, mismo nombre) ocupan
#   una sola, con los públicos a los que llegan (collection_mail_cronograma_filas.R).
# - Fases = campañas, en el orden guardado, con sus envíos uno por uno: las lee el calendario de cada campaña.
# - Un envío sin fecha prevista no se marca: queda en su fase con "Sin fecha prevista" y el modelo lo cuenta y lo
#   avisa. Una fecha que no se puede leer se trata igual y se avisa aparte.
# - Alcance de un envío (ADR 0155 §5, "a todos los que no responden o solo a los públicos con menor avance"):
#   denominador = públicos con al menos un envío fechado; numerador = públicos de su fila. Todos = "todos los
#   públicos"; menos = "algunos públicos". Un público con dos rondas tiene dos campañas y cuenta una vez. El motivo
#   (menor avance) no está en los datos de la campaña, así que el rótulo no lo afirma.
# - Sin tope de recordatorios: se recorren todos los envíos que tenga cada campaña.
# - Calendario académico: lo declara el analista (collection_mail_calendario.R). Sin eventos el modelo lo declara
#   como faltante y el Excel no lleva esa fase.
# - Las semanas empiezan el lunes del primer día con envío y terminan el domingo del último.

.CMAIL_CRONO_DIAS <- c("L", "M", "M", "J", "V", "S", "D")
.CMAIL_CRONO_MESES <- c("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic")
.CMAIL_CRONO_AUDIENCIAS <- c(todos = "Todos", sin_respuesta = "Sin respuesta", parcial = "Respuesta parcial",
                             ambos = "Sin respuesta y parcial")
.CMAIL_CRONO_NO_COMPLETARON <- "No completaron la encuesta"
.CMAIL_CRONO_ALCANCES <- c(todos_los_publicos = "Envío a todos los públicos",
                           algunos_publicos = "Envío solo a algunos públicos",
                           sin_registro = "Fecha pasada sin envío registrado",
                           referencia = "Calendario académico (referencial)")
.CMAIL_CRONO_ROMANOS <- c("I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV",
                          "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII")
.CMAIL_CRONO_AVISO_CALENDARIO <- paste(
  "Falta el calendario académico: no se ha declarado ninguna fecha.",
  "El cronograma sale sin esa referencia."
)

# ---- utilidades privadas ------------------------------------------------------------------------------------------

.cmail_crono_fecha <- function(x) {
  v <- .cmail_one(x)
  if (is.null(v) || !grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", v)) return(NA)
  d <- suppressWarnings(as.Date(v, format = "%Y-%m-%d"))
  if (is.na(d) || !identical(format(d, "%Y-%m-%d"), v)) NA else d
}

.cmail_crono_lunes <- function(d) d - (as.integer(format(d, "%u")) - 1L)

.cmail_crono_mes <- function(d) .CMAIL_CRONO_MESES[as.integer(format(d, "%m"))]

.cmail_crono_romano <- function(i) if (i <= length(.CMAIL_CRONO_ROMANOS)) .CMAIL_CRONO_ROMANOS[[i]] else as.character(i)

# Rótulo de una semana: "S1: 26 oct-1 nov" si cruza de mes, "S2: 2-8 nov" si no.
.cmail_crono_rotulo_semana <- function(k, desde, hasta) {
  d1 <- as.integer(format(desde, "%d")); d2 <- as.integer(format(hasta, "%d"))
  rango <- if (identical(format(desde, "%m"), format(hasta, "%m"))) {
    sprintf("%d-%d %s", d1, d2, .cmail_crono_mes(hasta))
  } else {
    sprintf("%d %s-%d %s", d1, .cmail_crono_mes(desde), d2, .cmail_crono_mes(hasta))
  }
  sprintf("S%d: %s", k, rango)
}

.cmail_crono_dias <- function(desde, hasta) {
  fechas <- seq(desde, hasta, by = "day")
  lapply(seq_along(fechas), function(i) {
    d <- fechas[[i]]
    dow <- as.integer(format(d, "%u"))
    cambia_mes <- i == 1L || !identical(format(d, "%m"), format(fechas[[i - 1L]], "%m"))
    list(fecha = format(d, "%Y-%m-%d"), letra = .CMAIL_CRONO_DIAS[[dow]], dia = as.integer(format(d, "%d")),
         mes = if (cambia_mes) .cmail_crono_mes(d) else "", cambia_mes = cambia_mes, fin_de_semana = dow >= 6L)
  })
}

.cmail_crono_semanas <- function(desde, hasta) {
  inicios <- seq(desde, hasta, by = "week")
  lapply(seq_along(inicios), function(k) {
    a <- inicios[[k]]; b <- a + 6L
    list(numero = k, desde = format(a, "%Y-%m-%d"), hasta = format(b, "%Y-%m-%d"),
         rotulo = .cmail_crono_rotulo_semana(k, a, b))
  })
}

# Envíos de una campaña con su fecha leída. No descarta ninguno: el que no tiene fecha (o la tiene ilegible) queda
# con `fecha = NA` y su motivo.
.cmail_crono_envios_de <- function(campana) {
  lapply(.cmail_sends_of(campana), function(s) {
    crudo <- .cmail_one(s$date)
    fecha <- .cmail_crono_fecha(crudo)
    audiencia <- .cmail_one(s$audience) %||% (if (identical(.cmail_one(s$kind), "invitacion")) "todos" else "sin_respuesta")
    rotulo_aud <- .CMAIL_CRONO_AUDIENCIAS[audiencia]
    # En Mailchimp un recordatorio va a todo el que no completó: no sabe quién la dejó a medias (decisión de
    # Gonzalo del 2026-12-10, un solo grupo). Se nombra lo que hace, no la opción guardada.
    if (!is.na(rotulo_aud) && !identical(audiencia, "todos") && identical(.cmail_platform_of(campana), "mailchimp")) {
      rotulo_aud <- .CMAIL_CRONO_NO_COMPLETARON
    }
    if (is.na(rotulo_aud)) {
      stop_api(409, "E_MAIL_CRONOGRAMA_AUDIENCIA", "Un envío guardado tiene una audiencia que el cronograma no conoce.",
               details = list(campaign_id = .cmail_one(campana$campaign_id), send_id = .cmail_one(s$send_id),
                              audience = audiencia, conocidas = as.list(names(.CMAIL_CRONO_AUDIENCIAS))))
    }
    list(send_id = .cmail_one(s$send_id) %||% "", kind = .cmail_one(s$kind) %||% "recordatorio",
         label = .cmail_one(s$label) %||% "", fecha = fecha,
         fecha_ilegible = !is.null(crudo) && is.na(fecha),
         audiencia = audiencia, audiencia_rotulo = unname(rotulo_aud))
  })
}

.cmail_crono_eventos_calendario <- function(calendario) {
  out <- list()
  for (e in calendario %||% list()) {
    desde <- .cmail_crono_fecha(e$desde)
    hasta <- .cmail_crono_fecha(e$hasta %||% e$desde)
    if (is.na(desde) || is.na(hasta) || hasta < desde) {
      stop_api(422, "E_MAIL_CRONOGRAMA_CALENDARIO", "Un evento del calendario académico no tiene fechas válidas.",
               details = list(evento = .cmail_one(e$label), desde = .cmail_one(e$desde), hasta = .cmail_one(e$hasta)))
    }
    out[[length(out) + 1L]] <- list(label = .cmail_one(e$label) %||% "", desde = desde, hasta = hasta)
  }
  out
}

# ---- modelo puro -------------------------------------------------------------------------------------------------

#' Modelo del cronograma de envíos del estudio.
#'
#' @param campanas campañas de correo tal como están guardadas (`.cmail_campaigns_of(state)$campaigns`).
#' @param estudio nombre del estudio (Ficha del estudio) o NULL.
#' @param calendario NULL si el proyecto no tiene calendario académico; si no, lista de eventos
#'   `list(label, desde, hasta)` con fechas AAAA-MM-DD.
#' @param registrados `list(campaign_id = send_id)` con los envíos que constan como hechos.
#' @param hoy fecha contra la que un envío previsto está pasado.
#' @return lista serializable: titulo, estudio, rango, semanas, dias, filas, fases, calendario_academico, resumen, avisos.
#' @keywords internal
.cmail_crono_modelo <- function(campanas, estudio = NULL, calendario = NULL, registrados = NULL, hoy = Sys.Date()) {
  estudio <- .cmail_one(estudio)
  if (!is.null(estudio) && !nzchar(trimws(estudio))) estudio <- NULL
  titulo <- if (is.null(estudio)) "Cronograma de envíos" else sprintf("Cronograma de envíos: %s", estudio)

  por_campana <- lapply(campanas, function(cp) {
    id <- .cmail_one(cp$campaign_id) %||% ""
    nombre <- .cmail_one(cp$name) %||% ""
    actor <- trimws(.cmail_one(cp$actor) %||% "")
    list(campaign_id = id, name = nombre, actor = actor, envios = .cmail_crono_envios_de(cp),
         publico = .cmail_one(cp$relacion$publico) %||% (if (nzchar(actor)) actor else id),
         publico_rotulo = if (nzchar(actor)) actor else nombre,
         ronda = suppressWarnings(as.integer(unlist(cp$relacion$ronda %||% NA)[[1L]])),
         registrados = as.character(unlist(registrados[[id]])))
  })
  eventos <- .cmail_crono_eventos_calendario(calendario)

  filas <- .cmail_crono_filas(por_campana, hoy)

  todas_fechas <- do.call(c, c(
    lapply(por_campana, function(cp) do.call(c, lapply(cp$envios, `[[`, "fecha"))),
    lapply(eventos, function(e) c(e$desde, e$hasta))
  ))
  todas_fechas <- todas_fechas[!is.na(todas_fechas)]
  hay_rango <- length(todas_fechas) > 0L
  if (hay_rango) {
    desde <- .cmail_crono_lunes(min(todas_fechas))
    hasta <- .cmail_crono_lunes(max(todas_fechas)) + 6L
  }

  n_sin_fecha <- 0L; n_ilegibles <- 0L; n_rec <- 0L; n_inv <- 0L
  fases <- lapply(seq_along(por_campana), function(i) {
    cp <- por_campana[[i]]
    actividades <- lapply(seq_along(cp$envios), function(j) {
      e <- cp$envios[[j]]
      if (identical(e$kind, "invitacion")) n_inv <<- n_inv + 1L else n_rec <<- n_rec + 1L
      alcance <- NULL
      if (is.na(e$fecha)) {
        n_sin_fecha <<- n_sin_fecha + 1L
        if (isTRUE(e$fecha_ilegible)) n_ilegibles <<- n_ilegibles + 1L
      } else {
        alcance <- filas$alcance_de(cp$campaign_id, e$send_id)
      }
      .cmc_drop_nulls_deep(list(
        codigo = sprintf("%d.%d", i, j), send_id = e$send_id, kind = e$kind, label = e$label,
        fecha = if (is.na(e$fecha)) NULL else format(e$fecha, "%Y-%m-%d"),
        sin_fecha = is.na(e$fecha), fecha_ilegible = isTRUE(e$fecha_ilegible),
        audiencia = e$audiencia, audiencia_rotulo = e$audiencia_rotulo,
        destinatarios = sprintf("Destinatarios: %s", tolower(e$audiencia_rotulo)),
        alcance = alcance,
        dias = if (is.na(e$fecha)) list() else list(format(e$fecha, "%Y-%m-%d"))
      ))
    })
    titulo_fase <- if (nzchar(cp$actor) && !identical(tolower(cp$actor), tolower(cp$name))) {
      sprintf("%s. %s (%s)", .cmail_crono_romano(i), cp$name, cp$actor)
    } else {
      sprintf("%s. %s", .cmail_crono_romano(i), cp$name)
    }
    list(numero = i, titulo = titulo_fase, campaign_id = cp$campaign_id, nombre = cp$name, publico = cp$actor,
         actividades = actividades)
  })

  calendario_academico <- if (is.null(calendario)) {
    list(disponible = FALSE, aviso = .CMAIL_CRONO_AVISO_CALENDARIO, eventos = list())
  } else {
    list(disponible = TRUE, eventos = lapply(eventos, function(e) {
      list(label = e$label, desde = format(e$desde, "%Y-%m-%d"), hasta = format(e$hasta, "%Y-%m-%d"),
           dias = as.list(format(seq(e$desde, e$hasta, by = "day"), "%Y-%m-%d")))
    }))
  }

  avisos <- list()
  if (!length(por_campana)) {
    avisos[[length(avisos) + 1L]] <- list(code = "sin_campanas", detail = "El estudio no tiene campañas de correo.")
  } else if (!hay_rango) {
    avisos[[length(avisos) + 1L]] <- list(code = "sin_fechas",
      detail = "Ningún envío tiene fecha prevista: el cronograma no tiene días que mostrar.")
  }
  if (n_sin_fecha > 0L && hay_rango) {
    avisos[[length(avisos) + 1L]] <- list(code = "envios_sin_fecha", n = n_sin_fecha,
      detail = sprintf("%d %s sin fecha prevista: %s en su campaña, sin marca en los días.",
                       n_sin_fecha, if (n_sin_fecha == 1L) "envío" else "envíos",
                       if (n_sin_fecha == 1L) "figura" else "figuran"))
  }
  if (n_ilegibles > 0L) {
    avisos[[length(avisos) + 1L]] <- list(code = "fechas_ilegibles", n = n_ilegibles,
      detail = sprintf("%d %s una fecha que no es AAAA-MM-DD y se trata como sin fecha.",
                       n_ilegibles, if (n_ilegibles == 1L) "envío tiene" else "envíos tienen"))
  }
  if (!isTRUE(calendario_academico$disponible)) {
    avisos[[length(avisos) + 1L]] <- list(code = "sin_calendario_academico", detail = .CMAIL_CRONO_AVISO_CALENDARIO)
  }
  # Un envío fechado en un día del calendario académico: el analista declaró ese día como uno que no conviene usar.
  for (cp in por_campana) for (e in cp$envios) {
    if (is.na(e$fecha)) next
    choca <- Filter(function(ev) e$fecha >= ev$desde && e$fecha <= ev$hasta, eventos)
    if (!length(choca)) next
    nombre_evento <- choca[[1]]$label
    avisos[[length(avisos) + 1L]] <- list(
      code = "envio_en_calendario", campaign_id = cp$campaign_id, send_id = e$send_id,
      detail = sprintf("%s de \"%s\" cae el %d %s, %s.", if (nzchar(e$label)) e$label else "Un envío", cp$name,
                       as.integer(format(e$fecha, "%d")), .cmail_crono_mes(e$fecha),
                       if (nzchar(nombre_evento)) sprintf("en \"%s\" del calendario académico", nombre_evento)
                       else "en una fecha del calendario académico"))
  }

  avisos <- c(avisos, .cmail_crono_avisos_orden(por_campana))

  list(
    schema = "collection_mail_cronograma/v1",
    titulo = titulo, estudio = estudio,
    rango = if (hay_rango) list(desde = format(desde, "%Y-%m-%d"), hasta = format(hasta, "%Y-%m-%d")) else NULL,
    semanas = if (hay_rango) .cmail_crono_semanas(desde, hasta) else list(),
    dias = if (hay_rango) .cmail_crono_dias(desde, hasta) else list(),
    filas = filas$filas,
    fases = fases,
    calendario_academico = calendario_academico,
    resumen = list(campanas = length(por_campana), invitaciones = n_inv, recordatorios = n_rec,
                   envios = n_inv + n_rec, sin_fecha = n_sin_fecha,
                   a_algunos_publicos = sum(vapply(filas$filas, function(f) identical(f$alcance$tipo, "algunos_publicos"), NA)),
                   sin_registro = sum(vapply(filas$filas, function(f) length(f$sin_registro) > 0L, NA)),
                   publicos_con_envios_fechados = filas$publicos),
    avisos = avisos
  )
}

# ---- lectura del proyecto -------------------------------------------------------------------------------------------

# El calendario académico del proyecto: eventos del almacén `material_correo_calendario`
# (collection_mail_calendario.R), en la forma que lee el modelo; NULL si no hay eventos.
# Orden de los envíos de cada campaña: un recordatorio antes de la invitación le llega a quien aún no recibió nada
# (su audiencia "sin respuesta" incluye a todos), y dos envíos el mismo día llegan juntos a la misma bandeja.
.cmail_crono_avisos_orden <- function(por_campana) {
  avisos <- list()
  dia <- function(f) sprintf("%d %s", as.integer(format(f, "%d")), .cmail_crono_mes(f))
  nombre_envio <- function(e) if (nzchar(e$label)) e$label else if (identical(e$kind, "invitacion")) "La invitación" else "Un recordatorio"
  for (cp in por_campana) {
    fechados <- Filter(function(e) !is.na(e$fecha), cp$envios)
    if (length(fechados) < 2L) next
    invitaciones <- Filter(function(e) identical(e$kind, "invitacion"), fechados)
    if (length(invitaciones)) {
      inicio <- min(do.call(c, lapply(invitaciones, `[[`, "fecha")))
      for (e in fechados) {
        if (identical(e$kind, "invitacion") || e$fecha >= inicio) next
        avisos[[length(avisos) + 1L]] <- list(
          code = "recordatorio_antes_de_invitacion", campaign_id = cp$campaign_id, send_id = e$send_id,
          detail = sprintf("%s de \"%s\" cae el %s, antes de la invitación (%s).", nombre_envio(e), cp$name, dia(e$fecha), dia(inicio)))
      }
    }
    fechas <- do.call(c, lapply(fechados, `[[`, "fecha"))
    for (f in unique(fechas[duplicated(fechas)])) {
      f <- as.Date(f, origin = "1970-01-01")
      juntos <- Filter(function(e) e$fecha == f, fechados)
      avisos[[length(avisos) + 1L]] <- list(
        code = "envios_mismo_dia", campaign_id = cp$campaign_id, send_ids = as.list(vapply(juntos, `[[`, "", "send_id")),
        detail = sprintf("%d envíos de \"%s\" caen el mismo día, el %s: %s.", length(juntos), cp$name, dia(f),
                         paste(vapply(juntos, nombre_envio, ""), collapse = " y ")))
    }
  }
  avisos
}

.cmail_crono_calendario <- function(session) {
  eventos <- .cmail_cal_almacen(session)$eventos
  if (!length(eventos)) return(NULL)
  lapply(eventos, function(e) list(label = e$nombre, desde = e$desde, hasta = e$hasta))
}

.cmail_crono_de_sesion <- function(sid) {
  session <- session_get(sid)
  state <- .collection_current(session)
  campanas <- .cmail_campaigns_of(state)$campaigns
  modelo <- .cmail_crono_modelo(campanas, estudio = .limpieza_estudio_nombre(session),
                                calendario = .cmail_crono_calendario(session),
                                registrados = .cmail_crono_registrados(session, campanas))
  # La revisión del almacén viaja con el calendario: el PUT la exige.
  modelo$calendario_academico$revision <- .cmail_cal_almacen(session)$revision
  modelo
}

#' Cronograma de envíos del estudio (GET).
#' @keywords internal
collection_mail_cronograma_get <- function(sid) {
  c(list(ok = TRUE), .cmail_crono_de_sesion(sid))
}

# ---- Excel en el formato del cronograma de Pulso -------------------------------------------------------------------

.CMAIL_CRONO_COLOR <- list(titulo = "#D9D9D9", encabezado = "#F2F2F2", fase = "#1F4E78", borde = "#BFBFBF",
                           fin = "#FCE4D6", mes = "#BDD7EE", todos_los_publicos = "#C6E0B4",
                           algunos_publicos = "#DDEBF7", sin_registro = "#FFE699", referencia = "#D9D9D9")

#' Escribe el modelo en un XLSX con el formato del cronograma de Pulso. Función pura sobre el modelo.
#' @keywords internal
.cmail_crono_escribir_xlsx <- function(modelo, path) {
  dias <- modelo$dias
  n <- length(dias)
  if (!n) {
    stop_api(409, "E_MAIL_CRONOGRAMA_SIN_ENVIOS", "Ningún envío tiene fecha prevista: el cronograma no tiene días que mostrar.",
             details = list(campanas = modelo$resumen$campanas))
  }
  col_dia <- function(fecha) 1L + match(fecha, vapply(dias, `[[`, "", "fecha"))
  ultima <- 1L + n
  wb <- openxlsx::createWorkbook()
  hoja <- "Cronograma"
  openxlsx::addWorksheet(wb, hoja, gridLines = FALSE)
  borde <- function(...) openxlsx::createStyle(border = "TopBottomLeftRight", borderColour = .CMAIL_CRONO_COLOR$borde, ...)

  # Fila 1: título.
  openxlsx::writeData(wb, hoja, modelo$titulo, startRow = 1L, startCol = 1L)
  openxlsx::mergeCells(wb, hoja, cols = 1:ultima, rows = 1L)
  openxlsx::addStyle(wb, hoja, borde(fgFill = .CMAIL_CRONO_COLOR$titulo, textDecoration = "bold", fontSize = 12,
                                     halign = "center", valign = "center"), rows = 1L, cols = 1:ultima, gridExpand = TRUE)

  # Filas 2 y 3: columnas fijas, semanas y días.
  openxlsx::writeData(wb, hoja, "Fases y actividades", startRow = 2L, startCol = 1L)
  openxlsx::mergeCells(wb, hoja, cols = 1L, rows = 2:3)
  openxlsx::addStyle(wb, hoja, borde(fgFill = .CMAIL_CRONO_COLOR$encabezado, textDecoration = "bold", halign = "center",
                                     valign = "center", wrapText = TRUE), rows = 2:3, cols = 1L)
  for (s in modelo$semanas) {
    c0 <- 2L + (s$numero - 1L) * 7L
    openxlsx::writeData(wb, hoja, s$rotulo, startRow = 2L, startCol = c0)
    openxlsx::mergeCells(wb, hoja, cols = c0:(c0 + 6L), rows = 2L)
  }
  openxlsx::addStyle(wb, hoja, borde(fgFill = .CMAIL_CRONO_COLOR$titulo, textDecoration = "bold", halign = "center",
                                     valign = "center"), rows = 2L, cols = 2:ultima, gridExpand = TRUE)
  for (i in seq_len(n)) {
    d <- dias[[i]]
    texto <- paste0(d$letra, "\n", d$dia, if (nzchar(d$mes)) paste0(" ", d$mes) else "")
    openxlsx::writeData(wb, hoja, texto, startRow = 3L, startCol = 1L + i)
    fondo <- if (isTRUE(d$cambia_mes)) .CMAIL_CRONO_COLOR$mes else if (isTRUE(d$fin_de_semana)) .CMAIL_CRONO_COLOR$fin else "#FFFFFF"
    openxlsx::addStyle(wb, hoja, borde(fgFill = fondo, halign = "center", valign = "center", wrapText = TRUE, fontSize = 9),
                       rows = 3L, cols = 1L + i)
  }

  fila <- 4L
  estilo_fase <- borde(fgFill = .CMAIL_CRONO_COLOR$fase, fontColour = "#FFFFFF", textDecoration = "bold", fontSize = 11,
                       valign = "center")
  estilo_act <- borde(valign = "center", wrapText = TRUE)
  estilo_dia <- function(fin) borde(fgFill = if (fin) .CMAIL_CRONO_COLOR$fin else "#FFFFFF")
  marcar <- function(fila, fechas, color, marca) {
    for (f in fechas) {
      col <- col_dia(f)
      if (is.na(col)) next
      if (nzchar(marca)) openxlsx::writeData(wb, hoja, marca, startRow = fila, startCol = col)
      openxlsx::addStyle(wb, hoja, borde(fgFill = color, halign = "center", valign = "center", textDecoration = "bold"),
                         rows = fila, cols = col)
    }
  }
  fila_fase <- function(titulo) {
    openxlsx::writeData(wb, hoja, titulo, startRow = fila, startCol = 1L)
    openxlsx::mergeCells(wb, hoja, cols = 1:ultima, rows = fila)
    openxlsx::addStyle(wb, hoja, estilo_fase, rows = fila, cols = 1:ultima, gridExpand = TRUE)
    openxlsx::setRowHeights(wb, hoja, rows = fila, heights = 22)
    fila <<- fila + 1L
  }
  fila_actividad <- function(texto) {
    openxlsx::writeData(wb, hoja, texto, startRow = fila, startCol = 1L)
    openxlsx::addStyle(wb, hoja, estilo_act, rows = fila, cols = 1L)
    fin <- vapply(dias, function(d) isTRUE(d$fin_de_semana), NA)
    if (any(fin)) openxlsx::addStyle(wb, hoja, estilo_dia(TRUE), rows = fila, cols = 1L + which(fin), gridExpand = TRUE)
    if (any(!fin)) openxlsx::addStyle(wb, hoja, estilo_dia(FALSE), rows = fila, cols = 1L + which(!fin), gridExpand = TRUE)
    openxlsx::setRowHeights(wb, hoja, rows = fila, heights = 30)
  }

  # Las mismas filas de la pantalla, con el mismo color.
  fila_fase("I. Envíos de correo")
  marca_de <- function(f) if (length(f$sin_registro)) "sin_registro" else f$alcance$tipo
  for (j in seq_along(modelo$filas)) {
    f <- modelo$filas[[j]]
    fila_actividad(sprintf("1.%d  %s\n%s%s", j, f$nombre, f$publicos_rotulo, if (isTRUE(f$sin_fecha)) ". Sin fecha prevista" else ""))
    if (!isTRUE(f$sin_fecha)) marcar(fila, f$fecha, .CMAIL_CRONO_COLOR[[marca_de(f)]], "X")
    fila <- fila + 1L
  }
  cal <- modelo$calendario_academico
  if (isTRUE(cal$disponible) && length(cal$eventos)) {
    fila_fase("II. Calendario académico (referencial)")
    for (j in seq_along(cal$eventos)) {
      e <- cal$eventos[[j]]
      fila_actividad(sprintf("2.%d  %s", j, e$label))
      marcar(fila, unlist(e$dias), .CMAIL_CRONO_COLOR$referencia, "")
      fila <- fila + 1L
    }
  }

  # Leyenda: solo los colores que aparecen.
  usados <- unique(unlist(lapply(Filter(function(f) !isTRUE(f$sin_fecha), modelo$filas), marca_de)))
  if (isTRUE(cal$disponible) && length(cal$eventos)) usados <- c(usados, "referencia")
  fila <- fila + 1L
  for (t in intersect(names(.CMAIL_CRONO_ALCANCES), usados)) {
    openxlsx::addStyle(wb, hoja, borde(fgFill = .CMAIL_CRONO_COLOR[[t]]), rows = fila, cols = 2L)
    openxlsx::writeData(wb, hoja, unname(.CMAIL_CRONO_ALCANCES[[t]]), startRow = fila, startCol = 3L)
    fila <- fila + 1L
  }

  openxlsx::setColWidths(wb, hoja, cols = 1L, widths = 42)
  openxlsx::setColWidths(wb, hoja, cols = 2:ultima, widths = 4.2)
  openxlsx::setRowHeights(wb, hoja, rows = 1L, heights = 32)
  openxlsx::setRowHeights(wb, hoja, rows = 3L, heights = 38)
  openxlsx::freezePane(wb, hoja, firstActiveRow = 4L, firstActiveCol = 2L)
  openxlsx::pageSetup(wb, hoja, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE)
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  invisible(path)
}

#' Genera el Excel del cronograma y lo registra como entregable (POST).
#' @keywords internal
collection_mail_cronograma_xlsx <- function(sid) {
  modelo <- .cmail_crono_de_sesion(sid)
  if (!length(modelo$dias)) {
    stop_api(409, "E_MAIL_CRONOGRAMA_SIN_ENVIOS", "Ningún envío tiene fecha prevista: el cronograma no tiene días que mostrar.",
             details = list(campanas = modelo$resumen$campanas))
  }
  session <- session_get(sid)
  dir.create(file.path(session$dir, "downloads"), recursive = TRUE, showWarnings = FALSE)
  nombre <- .export_filename(sid, "mail_cronograma", "xlsx")
  path <- file.path(session$dir, "downloads", paste0(uuid::UUIDgenerate(), "__", nombre))
  .cmail_crono_escribir_xlsx(modelo, path)
  file <- .cmail_register_artifact(sid, path, "mail_cronograma", nombre, "cronograma",
                                   "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "internal")
  list(ok = TRUE, file = file, resumen = modelo$resumen, avisos = modelo$avisos)
}
