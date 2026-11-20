# =============================================================================
# Material de campo › Correo › Seguimiento: medición de los envíos.
#
# Funciones puras (sin sesión ni red) sobre cinco tablas que deja la lectura
# (collection_mail_medicion_lectura.R):
#
#   envios     data.frame(campana, titulo, enviado POSIXct)       hora real de cada campaña
#   recibidos  data.frame(campana, token, via)                    reporte "sent-to"
#   clics      data.frame(campana, token, t POSIXct, via)         clics en el enlace de la encuesta
#   completas  data.frame(token, fin POSIXct)                     primera completa válida de cada persona
#   personas   data.frame(token, publico, grupo, en_prueba, brazo_canal)
#
# `via` es la dirección por la que llegó el correo: "institucional" o "personal".
# La persona es el token de su enlace personal; aquí no hay correos.
#
# Tres lecturas:
#   1. Prueba de horarios, por recordatorio: cada brazo es un conjunto de
#      campañas. Base (n): quienes figuran en el "sent-to" de las campañas del
#      brazo y no habían completado antes del envío de SU campaña. Completas
#      (k): las que llegan dentro de 2 y 24 horas desde ese envío. Se compara
#      con Cochran-Mantel-Haenszel por público y, con un solo público, con la
#      prueba exacta de Fisher.
#   2. Flujo de respuesta: cualquier conjunto de campañas (una serie), con las
#      completas atribuidas a cada envío por el último clic.
#   3. Prueba de canal (80/20): intención de tratar desde el primer envío al
#      correo personal, y por qué dirección entró cada completa.
#
# Atribución de una completa: el último clic de esa persona en el enlace de la
# encuesta, en cualquiera de sus direcciones, hasta un minuto después de
# completar (la hora de SurveyMonkey y la de Mailchimp no son el mismo reloj).
# Sin clic, la última campaña que recibió antes de completar, rotulada "sin
# clic registrado".
# =============================================================================

.MMED_TZ <- "America/Lima"
.MMED_HOLGURA_CLIC_S <- 60
.MMED_VENTANAS <- c(2, 24)
.MMED_CURVA_H <- 72

.mmed_vacias <- function() {
  list(
    envios = data.frame(campana = character(0), titulo = character(0), enviado = as.POSIXct(character(0), tz = "UTC"),
                        stringsAsFactors = FALSE),
    recibidos = data.frame(campana = character(0), token = character(0), via = character(0), stringsAsFactors = FALSE),
    clics = data.frame(campana = character(0), token = character(0), t = as.POSIXct(character(0), tz = "UTC"),
                       via = character(0), stringsAsFactors = FALSE),
    completas = data.frame(token = character(0), fin = as.POSIXct(character(0), tz = "UTC"), stringsAsFactors = FALSE),
    personas = data.frame(token = character(0), publico = character(0), grupo = character(0), en_prueba = logical(0),
                          brazo_canal = character(0), stringsAsFactors = FALSE)
  )
}

# ---- textos ------------------------------------------------------------------------------

.mmed_hora_txt <- function(t) {
  if (!length(t) || is.na(t)) return("")
  lt <- as.POSIXlt(t, tz = .MMED_TZ)
  h <- lt$hour; m <- lt$min
  h12 <- h %% 12; if (h12 == 0) h12 <- 12
  sprintf("%d:%02d %s", h12, m, if (h < 12) "a. m." else "p. m.")
}

.mmed_fecha_txt <- function(t, con_dia = TRUE) {
  if (!length(t) || is.na(t)) return("")
  lt <- as.POSIXlt(t, tz = .MMED_TZ)
  dias <- c("domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado")
  meses <- c("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
             "octubre", "noviembre", "diciembre")
  base <- sprintf("%d de %s", lt$mday, meses[lt$mon + 1L])
  if (con_dia) paste(dias[lt$wday + 1L], base) else base
}

.mmed_dia_semana <- function(t) {
  c("domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado")[as.POSIXlt(t, tz = .MMED_TZ)$wday + 1L]
}

.mmed_franja <- function(t) {
  lt <- as.POSIXlt(t, tz = .MMED_TZ)
  h <- lt$hour + lt$min / 60
  ifelse(is.na(h), NA_character_, ifelse(h < 12, "mañana", ifelse(h < 15, "mediodía", ifelse(h < 19, "tarde", "noche"))))
}

.mmed_p_txt <- function(p) {
  if (is.null(p) || is.na(p)) return("")
  if (p < 0.001) "p < 0.001" else sprintf("p = %s", formatC(p, format = "f", digits = if (p < 0.01) 3 else if (p < 0.1) 3 else 2))
}

.mmed_pct_txt <- function(x, digitos = 2) if (is.null(x) || is.na(x)) "" else sprintf("%s %%", formatC(x, format = "f", digits = digitos))

# Miles con coma, como la pantalla y el resto de la app ("9,074"; decisión de Gonzalo, 20/11).
.mmed_n_txt <- function(x) formatC(as.numeric(x), format = "d", big.mark = ",")

.mmed_k_de_n <- function(k, n) sprintf("%s de %s", .mmed_n_txt(k), .mmed_n_txt(n))

# ---- comparación de dos brazos ------------------------------------------------------------

#' Compara dos brazos por estratos (públicos).
#'
#' Con dos o más estratos útiles, Cochran-Mantel-Haenszel; con uno, la prueba
#' exacta de Fisher. Un estrato es útil si los dos brazos tienen base. La razón
#' de odds se informa siempre a favor del brazo que respondió más, con el
#' nombre de ese brazo: así no depende del orden de los factores.
#' @param estratos data.frame(publico, xA, nA, xB, nB).
#' @keywords internal
.mmed_comparar <- function(estratos) {
  e <- estratos[estratos$nA > 0 & estratos$nB > 0, , drop = FALSE]
  sin <- list(metodo = "", or_ab = NA_real_, or_li = NA_real_, or_ls = NA_real_, p = NA_real_, estratos = nrow(e))
  if (!nrow(e)) return(sin)
  if (nrow(e) >= 2L) {
    m <- .prueba_cmh(e)
    return(list(metodo = "cmh", or_ab = m$or, or_li = m$or_li, or_ls = m$or_ls, p = m$p, estratos = nrow(e)))
  }
  tab <- matrix(as.numeric(c(e$xA, e$nA - e$xA, e$xB, e$nB - e$xB)), nrow = 2, byrow = TRUE)
  f <- stats::fisher.test(tab)
  list(metodo = "fisher", or_ab = unname(f$estimate), or_li = f$conf.int[[1]], or_ls = f$conf.int[[2]],
       p = f$p.value, estratos = 1L)
}

# La razón de odds a favor de quien respondió más (>= 1), con su intervalo.
.mmed_or_a_favor <- function(cmp, nombreA, nombreB) {
  or <- cmp$or_ab
  if (is.null(or) || is.na(or) || or <= 0 || !is.finite(or)) return(list(or = NA_real_, li = NA_real_, ls = NA_real_, favor = ""))
  if (or >= 1) list(or = or, li = cmp$or_li, ls = cmp$or_ls, favor = nombreA)
  else list(or = 1 / or, li = 1 / cmp$or_ls, ls = 1 / cmp$or_li, favor = nombreB)
}

.mmed_metodo_txt <- function(m) switch(m %||% "", cmh = "Cochran-Mantel-Haenszel por público",
                                       fisher = "prueba exacta de Fisher", "")

# ---- prueba de horarios, un recordatorio --------------------------------------------------

# Destinatarios de un brazo: una fila por persona, con la hora de SU campaña.
.mmed_destinatarios_brazo <- function(campanas, datos) {
  r <- datos$recibidos[datos$recibidos$campana %in% campanas, c("campana", "token"), drop = FALSE]
  if (!nrow(r)) return(data.frame(token = character(0), campana = character(0), t0 = as.POSIXct(character(0), tz = "UTC")))
  r$t0 <- datos$envios$enviado[match(r$campana, datos$envios$campana)]
  r <- r[!is.na(r$t0), , drop = FALSE]
  r <- r[order(r$t0), , drop = FALSE]
  r[!duplicated(r$token), c("token", "campana", "t0"), drop = FALSE]
}

#' Un recordatorio de la prueba de horarios.
#'
#' @param rec list(ronda, etiqueta, brazos = list(list(nombre, campanas), list(nombre, campanas))).
#' @param datos las cinco tablas.
#' @param corte hora del corte (POSIXct).
#' @keywords internal
.mmed_recordatorio <- function(rec, datos, corte, ventanas = .MMED_VENTANAS) {
  corte <- as.POSIXct(corte, tz = "UTC")
  brazos <- rec$brazos %||% list()
  etiqueta <- as.character(rec$etiqueta %||% sprintf("Recordatorio %s", rec$ronda))[1]
  base <- list(ronda = as.integer(rec$ronda %||% NA_integer_), etiqueta = etiqueta, comparable = FALSE)
  if (length(brazos) != 2L) return(c(base, list(motivo = "Un recordatorio se compara con dos brazos.")))
  dA <- .mmed_destinatarios_brazo(unlist(brazos[[1]]$campanas), datos)
  dB <- .mmed_destinatarios_brazo(unlist(brazos[[2]]$campanas), datos)
  if (!nrow(dA) || !nrow(dB)) {
    return(c(base, list(motivo = "Falta el reporte de destinatarios de las campañas de un brazo.")))
  }
  # Quien recibió en los dos brazos no sirve para compararlos.
  ambos <- intersect(dA$token, dB$token)
  dA <- dA[!dA$token %in% ambos, , drop = FALSE]; dB <- dB[!dB$token %in% ambos, , drop = FALSE]
  p <- datos$personas
  marcar <- function(d, brazo) {
    i <- match(d$token, p$token)
    d$publico <- ifelse(is.na(i), "Sin público", p$publico[i])
    d$en_prueba <- ifelse(is.na(i), TRUE, p$en_prueba[i] %in% TRUE | is.na(p$en_prueba[i]))
    d$fin <- datos$completas$fin[match(d$token, datos$completas$token)]
    d$brazo <- brazo
    d
  }
  d <- rbind(marcar(dA, "A"), marcar(dB, "B"))
  fuera <- sum(!d$en_prueba)
  d <- d[d$en_prueba, , drop = FALSE]
  previas <- sum(!is.na(d$fin) & d$fin < d$t0)
  d <- d[is.na(d$fin) | d$fin >= d$t0, , drop = FALSE]
  d$horas <- (as.numeric(d$fin) - as.numeric(d$t0)) / 3600
  nombre <- function(i) {
    n <- trimws(as.character(brazos[[i]]$nombre %||% "")[1])
    if (nzchar(n)) return(n)
    sub <- d[d$brazo == c("A", "B")[i], , drop = FALSE]
    .mmed_hora_txt(as.POSIXct(names(sort(table(format(sub$t0, "%Y-%m-%d %H:%M:%S", tz = "UTC")), decreasing = TRUE))[1], tz = "UTC"))
  }
  nombres <- c(nombre(1), nombre(2))
  # Hora del brazo: la de la campaña con más destinatarios (los de oficina pueden tener otra).
  hora_de <- function(b) {
    sub <- d[d$brazo == b, , drop = FALSE]
    if (!nrow(sub)) return(as.POSIXct(NA))
    cam <- names(sort(table(sub$campana), decreasing = TRUE))[1]
    sub$t0[match(cam, sub$campana)]
  }
  tA <- hora_de("A"); tB <- hora_de("B")
  ultimo <- max(d$t0)
  alcanzado <- (as.numeric(corte) - as.numeric(ultimo)) / 3600
  publicos <- sort(unique(d$publico))
  # Un público con un solo brazo no entra a la comparación.
  con_ambos <- publicos[vapply(publicos, function(pu) all(c("A", "B") %in% d$brazo[d$publico == pu]), TRUE)]
  excluidos <- lapply(setdiff(publicos, con_ambos), function(pu) list(
    publico = pu, motivo = sprintf("solo recibió uno de los dos correos (%s)", nombres[match(unique(d$brazo[d$publico == pu])[1], c("A", "B"))])))
  dc <- d[d$publico %in% con_ambos, , drop = FALSE]
  medir <- function(h) {
    y <- !is.na(dc$horas) & dc$horas <= h
    est <- do.call(rbind, lapply(con_ambos, function(pu) {
      s <- dc$publico == pu
      data.frame(publico = pu, xA = sum(y & s & dc$brazo == "A"), nA = sum(s & dc$brazo == "A"),
                 xB = sum(y & s & dc$brazo == "B"), nB = sum(s & dc$brazo == "B"), stringsAsFactors = FALSE)
    }))
    if (is.null(est)) est <- data.frame(publico = character(0), xA = numeric(0), nA = numeric(0), xB = numeric(0), nB = numeric(0))
    tot <- .prueba_fila(sum(est$xA), sum(est$nA), sum(est$xB), sum(est$nB))
    cmp <- .mmed_comparar(est)
    fav <- .mmed_or_a_favor(cmp, nombres[1], nombres[2])
    filas <- lapply(seq_len(nrow(est)), function(i) {
      f <- .prueba_fila(est$xA[i], est$nA[i], est$xB[i], est$nB[i])
      c(list(publico = est$publico[i]), f)
    })
    list(horas = h, completa = alcanzado >= h, total = tot, publicos = filas,
         metodo = cmp$metodo, metodo_txt = .mmed_metodo_txt(cmp$metodo), estratos = cmp$estratos,
         or = fav$or, or_li = fav$li, or_ls = fav$ls, or_favor = fav$favor, p = cmp$p, p_txt = .mmed_p_txt(cmp$p),
         ganador = if (!is.na(cmp$p) && cmp$p < 0.05) fav$favor else "")
  }
  res_v <- lapply(ventanas, medir)
  names(res_v) <- paste0("h", ventanas)
  curva <- lapply(0:24, function(h) {
    y <- !is.na(dc$horas) & dc$horas <= h
    list(horas = h, pctA = .prueba_pct(sum(y & dc$brazo == "A"), sum(dc$brazo == "A")),
         pctB = .prueba_pct(sum(y & dc$brazo == "B"), sum(dc$brazo == "B")))
  })
  campanas <- lapply(1:2, function(i) {
    ids <- unlist(brazos[[i]]$campanas)
    lapply(ids, function(id) {
      e <- match(id, datos$envios$campana)
      list(id = id, titulo = if (is.na(e)) "" else datos$envios$titulo[e],
           hora = if (is.na(e)) "" else .mmed_hora_txt(datos$envios$enviado[e]),
           destinatarios = sum(datos$recibidos$campana == id))
    })
  })
  utils::modifyList(base, list(
    comparable = length(con_ambos) > 0,
    motivo = if (!length(con_ambos)) "Ningún público recibió en los dos brazos." else "",
    brazoA = nombres[1], brazoB = nombres[2],
    horaA = .mmed_hora_txt(tA), horaB = .mmed_hora_txt(tB),
    fecha = .mmed_fecha_txt(min(tA, tB, na.rm = TRUE)), dia = .mmed_dia_semana(min(tA, tB, na.rm = TRUE)),
    franjaA = .mmed_franja(tA), franjaB = .mmed_franja(tB),
    ventanas = res_v, curva = curva, excluidos = excluidos, campanas = campanas,
    descartados = list(en_ambos = length(ambos), fuera_de_la_prueba = fuera, completas_previas = previas),
    horas_alcanzadas = round(alcanzado, 1),
    cruce = isTRUE(rec$cruce)
  ), keep.null = TRUE)
}

# ---- atribución --------------------------------------------------------------------------

#' Atribuye cada completa a una campaña y a una dirección.
#' @return data.frame(token, fin, campana, via, tipo = "clic" / "sin_clic" / "sin_envio").
#' @keywords internal
.mmed_atribuir <- function(datos) {
  cp <- datos$completas
  if (!nrow(cp)) return(data.frame(token = character(0), fin = as.POSIXct(character(0), tz = "UTC"), campana = character(0),
                                   via = character(0), tipo = character(0), stringsAsFactors = FALSE))
  out <- data.frame(token = cp$token, fin = cp$fin, campana = NA_character_, via = NA_character_, tipo = "sin_envio",
                    stringsAsFactors = FALSE)
  cl <- datos$clics[datos$clics$token %in% cp$token, , drop = FALSE]
  if (nrow(cl)) {
    cl$fin <- cp$fin[match(cl$token, cp$token)]
    cl <- cl[as.numeric(cl$t) <= as.numeric(cl$fin) + .MMED_HOLGURA_CLIC_S, , drop = FALSE]
    cl <- cl[order(cl$token, -as.numeric(cl$t)), , drop = FALSE]
    cl <- cl[!duplicated(cl$token), , drop = FALSE]
    i <- match(cl$token, out$token)
    out$campana[i] <- cl$campana; out$via[i] <- cl$via; out$tipo[i] <- "clic"
  }
  falta <- which(out$tipo == "sin_envio")
  if (length(falta)) {
    rc <- datos$recibidos[datos$recibidos$token %in% out$token[falta], , drop = FALSE]
    if (nrow(rc)) {
      rc$t0 <- datos$envios$enviado[match(rc$campana, datos$envios$campana)]
      rc$fin <- out$fin[match(rc$token, out$token)]
      rc <- rc[!is.na(rc$t0) & rc$t0 <= rc$fin, , drop = FALSE]
      rc <- rc[order(rc$token, -as.numeric(rc$t0)), , drop = FALSE]
      rc <- rc[!duplicated(rc$token), , drop = FALSE]
      i <- match(rc$token, out$token)
      sel <- out$tipo[i] == "sin_envio"
      out$campana[i[sel]] <- rc$campana[sel]; out$via[i[sel]] <- rc$via[sel]; out$tipo[i[sel]] <- "sin_clic"
    }
  }
  out
}

# ---- flujo de respuesta ------------------------------------------------------------------

#' Medidas de una serie de envíos.
#'
#' Una serie es un conjunto de campañas, con filtros opcionales por dirección y
#' por público. Cada fila del "sent-to" que pasa los filtros es un envío a una
#' persona; sale de la base si esa persona ya había completado antes del envío.
#' Una completa cuenta para el envío al que se atribuye (último clic).
#' @param serie list(id, nombre, campanas, via = "", publico = "").
#' @keywords internal
.mmed_serie <- function(serie, datos, atribucion, corte, curva_h = .MMED_CURVA_H) {
  corte <- as.POSIXct(corte, tz = "UTC")
  campanas <- unlist(serie$campanas %||% list())
  via <- as.character(serie$via %||% "")[1]; publico <- as.character(serie$publico %||% "")[1]
  r <- datos$recibidos[datos$recibidos$campana %in% campanas, , drop = FALSE]
  if (nzchar(via %||% "")) r <- r[r$via == via, , drop = FALSE]
  if (nzchar(publico %||% "")) {
    pu <- datos$personas$publico[match(r$token, datos$personas$token)]
    r <- r[!is.na(pu) & pu == publico, , drop = FALSE]
  }
  r$t0 <- datos$envios$enviado[match(r$campana, datos$envios$campana)]
  r <- r[!is.na(r$t0) & r$t0 <= corte, , drop = FALSE]
  fin <- datos$completas$fin[match(r$token, datos$completas$token)]
  r <- r[is.na(fin) | fin >= r$t0, , drop = FALSE]
  n <- nrow(r)
  at <- atribucion[!is.na(atribucion$campana) & atribucion$fin <= corte, , drop = FALSE]
  clave_r <- paste(r$campana, r$token, r$via)
  clave_a <- paste(at$campana, at$token, at$via)
  hit <- match(clave_r, clave_a)
  r$fin <- at$fin[hit]; r$tipo <- at$tipo[hit]
  r$horas <- (as.numeric(r$fin) - as.numeric(r$t0)) / 3600
  k <- sum(!is.na(r$horas))
  clic_r <- paste(datos$clics$campana, datos$clics$token, datos$clics$via)
  con_clic <- sum(clave_r %in% clic_r)
  h <- r$horas[!is.na(r$horas)]
  hora_dia <- tabulate(as.POSIXlt(r$fin[!is.na(r$fin)], tz = .MMED_TZ)$hour + 1L, nbins = 24L)
  dia_sem <- tabulate(as.POSIXlt(r$fin[!is.na(r$fin)], tz = .MMED_TZ)$wday + 1L, nbins = 7L)
  envs <- unique(r[, c("campana", "t0")])
  list(
    id = as.character(serie$id %||% "")[1], nombre = as.character(serie$nombre %||% "")[1],
    campanas = I(campanas), envios = nrow(envs), via = via, publico = publico,
    n = n, k = k, pct = .prueba_pct(k, n),
    k2 = sum(h <= 2), pct2 = .prueba_pct(sum(h <= 2), n),
    k24 = sum(h <= 24), pct24 = .prueba_pct(sum(h <= 24), n),
    con_clic = con_clic, pct_clic = .prueba_pct(con_clic, n),
    sin_clic = sum(r$tipo %in% "sin_clic"),
    mediana_h = if (length(h)) round(stats::median(h), 1) else NA_real_,
    en_2h_de_las_completas = if (length(h)) round(100 * mean(h <= 2), 1) else NA_real_,
    curva = lapply(0:curva_h, function(x) list(horas = x, pct = .prueba_pct(sum(h <= x), n))),
    hora_del_dia = as.integer(hora_dia), dia_semana = as.integer(dia_sem),
    horas_envio = I(unique(vapply(envs$t0, .mmed_hora_txt, "")))
  )
}

#' Series rápidas: agrupa las campañas elegidas por un criterio.
#' @param por "via", "publico", "recordatorio", "hora" o "dia".
#' @param rondas named chr campaña -> rótulo del recordatorio (para "recordatorio").
#' @keywords internal
.mmed_series_rapidas <- function(campanas, por, datos, rondas = character(0)) {
  campanas <- intersect(unlist(campanas), datos$envios$campana)
  if (!length(campanas)) return(list())
  env <- datos$envios[match(campanas, datos$envios$campana), , drop = FALSE]
  mk <- function(nombre, ids, via = "", publico = "") {
    list(id = paste0(por, "-", gsub("[^a-z0-9]+", "-", tolower(stringi::stri_trans_general(nombre, "Latin-ASCII")))), nombre = nombre,
         campanas = I(ids), via = via, publico = publico)
  }
  switch(por,
    via = {
      vs <- sort(unique(datos$recibidos$via[datos$recibidos$campana %in% campanas]))
      lapply(vs, function(v) mk(if (v == "personal") "Correo personal" else "Correo institucional", campanas, via = v))
    },
    publico = {
      pu <- datos$personas$publico[match(datos$recibidos$token[datos$recibidos$campana %in% campanas], datos$personas$token)]
      pu <- sort(unique(pu[!is.na(pu)]))
      lapply(pu, function(x) mk(x, campanas, publico = x))
    },
    recordatorio = {
      lab <- ifelse(campanas %in% names(rondas), rondas[campanas], .mmed_ronda_de_titulo(env$titulo))
      lab[is.na(lab) | !nzchar(lab)] <- "Sin recordatorio"
      lapply(unique(lab[order(env$enviado)]), function(x) mk(x, campanas[lab == x]))
    },
    hora = {
      lab <- vapply(env$enviado, .mmed_hora_txt, "")
      ord <- order(as.POSIXlt(env$enviado, tz = .MMED_TZ)$hour * 60 + as.POSIXlt(env$enviado, tz = .MMED_TZ)$min)
      lapply(unique(lab[ord]), function(x) mk(x, campanas[lab == x]))
    },
    dia = {
      lt <- as.POSIXlt(env$enviado, tz = .MMED_TZ)
      lab <- .mmed_dia_semana(env$enviado)
      ord <- order((lt$wday + 6L) %% 7L)
      lapply(unique(lab[ord]), function(x) mk(paste0(toupper(substr(x, 1, 1)), substring(x, 2)), campanas[lab == x]))
    },
    list())
}

# "R3 Egresados..." -> "R3"; "recordatorio 2" -> "R2".
.mmed_ronda_de_titulo <- function(titulo) {
  t <- as.character(titulo)
  m <- regmatches(t, regexpr("\\bR[0-9]{1,2}\\b", t))
  out <- rep(NA_character_, length(t))
  out[grepl("\\bR[0-9]{1,2}\\b", t)] <- m
  m2 <- regmatches(t, regexpr("(?i)recordatorio\\s*[0-9]{1,2}", t, perl = TRUE))
  i2 <- is.na(out) & grepl("(?i)recordatorio\\s*[0-9]{1,2}", t, perl = TRUE)
  out[i2] <- paste0("R", gsub("\\D", "", m2))
  out
}

#' Comparación descriptiva entre dos series (envíos, no personas al azar).
#' @keywords internal
.mmed_comparar_series <- function(a, b) {
  est <- data.frame(publico = "Total", xA = a$k24, nA = a$n, xB = b$k24, nB = b$n)
  cmp <- .mmed_comparar(est)
  fav <- .mmed_or_a_favor(cmp, a$nombre, b$nombre)
  list(a = a$nombre, b = b$nombre, dif_pp = round((a$pct24 %||% NA) - (b$pct24 %||% NA), 2),
       or = fav$or, or_favor = fav$favor, p = cmp$p, p_txt = .mmed_p_txt(cmp$p))
}

# ---- prueba de canal ---------------------------------------------------------------------

#' Prueba de canal: correo personal (además del institucional) contra control.
#' @param desde primer envío al correo personal.
#' @keywords internal
.mmed_canal <- function(datos, atribucion, desde, corte) {
  desde <- as.POSIXct(desde, tz = "UTC"); corte <- as.POSIXct(corte, tz = "UTC")
  p <- datos$personas[nzchar(datos$personas$brazo_canal %||% ""), , drop = FALSE]
  if (!nrow(p)) return(list(hay = FALSE, motivo = "Ninguna persona tiene brazo de la prueba de canal."))
  p$fin <- datos$completas$fin[match(p$token, datos$completas$token)]
  previas <- sum(!is.na(p$fin) & p$fin < desde)
  p <- p[is.na(p$fin) | p$fin >= desde, , drop = FALSE]
  p$hit <- !is.na(p$fin) & p$fin <= corte
  pubs <- sort(unique(p$publico))
  est <- do.call(rbind, lapply(pubs, function(pu) {
    s <- p$publico == pu
    data.frame(publico = pu, xA = sum(p$hit & s & p$brazo_canal == "personal"), nA = sum(s & p$brazo_canal == "personal"),
               xB = sum(p$hit & s & p$brazo_canal == "control"), nB = sum(s & p$brazo_canal == "control"),
               stringsAsFactors = FALSE)
  }))
  tot <- .prueba_fila(sum(est$xA), sum(est$nA), sum(est$xB), sum(est$nB))
  cmp <- .mmed_comparar(est)
  fav <- .mmed_or_a_favor(cmp, "Correo personal", "Control")
  via_de <- function(brazo) {
    tk <- p$token[p$hit & p$brazo_canal == brazo]
    a <- atribucion[match(tk, atribucion$token), , drop = FALSE]
    lab <- ifelse(a$tipo %in% "clic", ifelse(a$via %in% "personal", "personal", "institucional"), "sin_clic")
    list(institucional = sum(lab == "institucional"), personal = sum(lab == "personal"), sin_clic = sum(lab == "sin_clic"),
         total = length(tk),
         pct_institucional = .prueba_pct(sum(lab == "institucional"), length(tk)),
         pct_personal = .prueba_pct(sum(lab == "personal"), length(tk)),
         pct_sin_clic = .prueba_pct(sum(lab == "sin_clic"), length(tk)))
  }
  list(
    hay = TRUE, desde = format(desde, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), desde_txt = paste(.mmed_fecha_txt(desde), .mmed_hora_txt(desde), sep = ", "),
    dias = round((as.numeric(corte) - as.numeric(desde)) / 86400, 1),
    total = tot,
    publicos = lapply(seq_len(nrow(est)), function(i) c(list(publico = est$publico[i]),
                                                        .prueba_fila(est$xA[i], est$nA[i], est$xB[i], est$nB[i]))),
    metodo = cmp$metodo, metodo_txt = .mmed_metodo_txt(cmp$metodo),
    or = fav$or, or_li = fav$li, or_ls = fav$ls, or_favor = fav$favor, p = cmp$p, p_txt = .mmed_p_txt(cmp$p),
    via_personal = via_de("personal"), via_control = via_de("control"),
    completas_previas = previas
  )
}

# ---- completas por hora del día ----------------------------------------------------------

.mmed_hora_del_dia <- function(datos, desde = NULL, corte) {
  cp <- datos$completas
  corte <- as.POSIXct(corte, tz = "UTC")
  cp <- cp[!is.na(cp$fin) & cp$fin <= corte, , drop = FALSE]
  if (!is.null(desde) && !is.na(desde)) cp <- cp[cp$fin >= as.POSIXct(desde, tz = "UTC"), , drop = FALSE]
  lt <- as.POSIXlt(cp$fin, tz = .MMED_TZ)
  laborable <- lt$wday %in% 1:5
  envios <- datos$envios[datos$envios$enviado <= corte, , drop = FALSE]
  le <- as.POSIXlt(envios$enviado, tz = .MMED_TZ)
  list(
    total = nrow(cp),
    por_hora = as.integer(tabulate(lt$hour + 1L, nbins = 24L)),
    laborables = as.integer(tabulate(lt$hour[laborable] + 1L, nbins = 24L)),
    fin_de_semana = as.integer(tabulate(lt$hour[!laborable] + 1L, nbins = 24L)),
    horas_de_envio = I(sort(unique(round(le$hour + le$min / 60, 2))))
  )
}

# ---- conclusiones ------------------------------------------------------------------------

#' Conclusiones con reglas fijas sobre los resultados. Una frase por hallazgo.
#' @keywords internal
.mmed_conclusiones <- function(recordatorios, canal = NULL, series = list(), hora_del_dia = NULL) {
  out <- character(0)
  comp <- Filter(function(r) isTRUE(r$comparable), recordatorios)
  v24 <- function(r) r$ventanas$h24
  gan <- Filter(function(r) nzchar(v24(r)$ganador %||% ""), comp)
  emp <- Filter(function(r) !nzchar(v24(r)$ganador %||% ""), comp)
  for (r in gan) {
    v <- v24(r)
    perdedor <- if (identical(v$ganador, r$brazoA)) r$brazoB else r$brazoA
    pg <- if (identical(v$ganador, r$brazoA)) v$total$pctA else v$total$pctB
    pp <- if (identical(v$ganador, r$brazoA)) v$total$pctB else v$total$pctA
    out <- c(out, sprintf("En el %s (%s) las %s superaron a las %s: completó el %s contra el %s en las primeras 24 horas (diferencia clara, %s).",
                          r$etiqueta, r$dia, v$ganador, perdedor, .mmed_pct_txt(pg), .mmed_pct_txt(pp), v$p_txt))
  }
  if (length(emp)) {
    labs <- vapply(emp, function(r) r$etiqueta, "")
    out <- c(out, sprintf("En %s ninguna de las dos horas fue claramente mejor a las 24 horas.", .mmed_lista(labs)))
  }
  # La misma franja gana con los grupos cruzados.
  if (length(gan) >= 2L) {
    franja <- vapply(gan, function(r) if (identical(v24(r)$ganador, r$brazoA)) r$franjaA else r$franjaB, "")
    for (f in unique(franja)) {
      i <- which(franja == f)
      if (length(i) >= 2L) {
        out <- c(out, sprintf("La %s ganó en %s: la ventaja se repite en recordatorios distintos.", f,
                              .mmed_lista(vapply(gan[i], function(r) r$etiqueta, ""))))
      }
    }
  }
  cruzados <- Filter(function(r) isTRUE(r$cruce), comp)
  for (r in cruzados) {
    v <- v24(r)
    out <- c(out, sprintf("En el %s los grupos cambiaron de hora respecto del recordatorio anterior (grupos cruzados): la diferencia fue de %s puntos y %s (%s), %s.",
                          r$etiqueta, formatC(abs(v$total$dif_pp), format = "f", digits = 2),
                          if (nzchar(v$ganador)) "es clara" else "puede ser azar", v$p_txt,
                          if (nzchar(v$ganador)) "así que pesa la hora y no el grupo" else "así que la ventaja anterior no se repitió con el otro grupo"))
  }
  # Ventaja temprana: la ventana de 2 horas favorece a un brazo y la de 24 no.
  for (r in comp) {
    v2 <- r$ventanas$h2
    if (nzchar(v2$ganador %||% "") && !nzchar(v24(r)$ganador %||% "")) {
      out <- c(out, sprintf("En el %s las %s respondieron antes (%s en las primeras 2 horas, %s), pero a las 24 horas ya no hubo diferencia clara.",
                            r$etiqueta, v2$ganador,
                            .mmed_pct_txt(if (identical(v2$ganador, r$brazoA)) v2$total$pctA else v2$total$pctB), v2$p_txt))
    }
  }
  if (!is.null(canal) && isTRUE(canal$hay)) {
    t <- canal$total
    lect <- if (!is.na(canal$p) && canal$p < 0.05) {
      if (identical(canal$or_favor, "Correo personal")) "escribir también al correo personal suma completas"
      else "el control respondió más"
    } else "la diferencia todavía puede ser azar"
    out <- c(out, sprintf("Prueba de canal: con el correo personal completó el %s (%s) y en el control el %s (%s); %s (%s).",
                          .mmed_pct_txt(t$pctA), .mmed_k_de_n(t$xA, t$nA), .mmed_pct_txt(t$pctB), .mmed_k_de_n(t$xB, t$nB),
                          lect, canal$p_txt))
    vp <- canal$via_personal
    if (vp$total > 0) {
      out <- c(out, sprintf("De las completas del grupo con correo personal, %s entraron por el correo institucional y %s por el personal.",
                            .mmed_pct_txt(vp$pct_institucional, 0), .mmed_pct_txt(vp$pct_personal, 0)))
    }
  }
  if (length(series) >= 2L) {
    s <- Filter(function(x) x$n > 0, series)
    if (length(s) >= 2L) {
      rap <- s[[which.min(vapply(s, function(x) x$mediana_h %||% Inf, 0))]]
      alta <- s[[which.max(vapply(s, function(x) x$pct24 %||% -Inf, 0))]]
      out <- c(out, if (identical(alta$id, rap$id)) {
        sprintf("En el flujo de respuesta, %s tiene la tasa más alta a 24 horas (%s) y la respuesta más rápida (mediana de %s horas desde el envío).",
                alta$nombre, .mmed_pct_txt(alta$pct24), formatC(rap$mediana_h, format = "fg"))
      } else {
        sprintf("En el flujo de respuesta, %s tiene la tasa más alta a 24 horas (%s) y %s la respuesta más rápida (mediana de %s horas desde el envío).",
                alta$nombre, .mmed_pct_txt(alta$pct24), rap$nombre, formatC(rap$mediana_h, format = "fg"))
      })
    }
  }
  if (!is.null(hora_del_dia) && hora_del_dia$total > 0) {
    ph <- hora_del_dia$por_hora
    pico <- which.max(ph) - 1L
    out <- c(out, sprintf("La hora del día con más completas es de %s a %s (%s de %s).",
                          .mmed_hora_entera(pico), .mmed_hora_entera((pico + 1L) %% 24L),
                          .mmed_n_txt(ph[pico + 1L]), .mmed_n_txt(hora_del_dia$total)))
  }
  out
}

.mmed_hora_entera <- function(h) {
  h12 <- h %% 12; if (h12 == 0) h12 <- 12
  sprintf("%d %s", h12, if (h < 12) "a. m." else "p. m.")
}

.mmed_lista <- function(x) {
  x <- as.character(x)
  if (length(x) <= 1L) return(paste(x, collapse = ""))
  paste(paste(x[-length(x)], collapse = ", "), "y", x[length(x)])
}
