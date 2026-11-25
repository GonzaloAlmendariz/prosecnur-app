# =============================================================================
# Material de campo › Correo › Seguimiento: análisis de la medición de envíos.
#
# Sobre los recordatorios ya calculados (collection_mail_medicion_calculo.R):
#   - efectos por recordatorio: diferencia en puntos con su intervalo, cambio
#     relativo, valor p y valor p ajustado por Holm, con orientación fija
#     (la hora más tarde menos la hora más temprana);
#   - franja horaria combinada: cada par de franjas sobre todos los
#     recordatorios que las enfrentan, con cada recordatorio y público como
#     estrato (diferencia de Mantel-Haenszel);
#   - rendimiento por recordatorio (ronda): destinatarios, completas a 24 horas,
#     tasa, completas atribuidas y cambio frente al anterior;
#   - públicos: el mismo par de franjas dentro de cada público;
#   - diferencia mínima detectable de cada comparación.
# Nada depende de un estudio: las franjas salen de la hora real de envío, los
# públicos de los datos y las rondas de la configuración.
# =============================================================================

.MMED_FRANJAS <- c("mañana", "mediodía", "tarde", "noche")

# Un envío del estudio por su título: un recordatorio numerado ("R9 Profesores", "Recordatorio 9") o la
# invitación. Lo usan la lectura (qué campañas leer) y el rendimiento (cómo agruparlas).
.mmed_es_envio <- function(titulo) {
  t <- as.character(titulo)
  !is.na(.mmed_ronda_de_titulo(t)) | grepl("invitaci", t, ignore.case = TRUE)
}
.MMED_POTENCIA <- 0.80
.MMED_ALFA <- 0.05

# Hora (texto "8:00 p. m.") a horas decimales, para ordenar los brazos.
.mmed_hora_num <- function(txt) {
  m <- regmatches(txt, regexec("^([0-9]+):([0-9]+) ([ap])", txt %||% ""))[[1]]
  if (length(m) < 4) return(NA_real_)
  h <- as.numeric(m[2]) %% 12 + as.numeric(m[3]) / 60
  if (m[4] == "p") h + 12 else h
}

# Razón de tasas B/A con intervalo (Katz, en logaritmos); NA si algún brazo no tiene completas.
.mmed_razon_tasas <- function(xA, nA, xB, nB) {
  if (any(c(xA, xB) <= 0) || any(c(nA, nB) <= 0)) return(c(rr = NA_real_, li = NA_real_, ls = NA_real_))
  rr <- (xB / nB) / (xA / nA)
  se <- sqrt(1 / xB - 1 / nB + 1 / xA - 1 / nA)
  z <- stats::qnorm(0.975)
  c(rr = rr, li = exp(log(rr) - z * se), ls = exp(log(rr) + z * se))
}

# Diferencia mínima detectable, en puntos, para dos tasas con estas bases.
.mmed_dmd <- function(xA, nA, xB, nB, alfa = .MMED_ALFA, potencia = .MMED_POTENCIA) {
  if (nA <= 0 || nB <= 0) return(NA_real_)
  p0 <- (xA + xB) / (nA + nB)
  100 * (stats::qnorm(1 - alfa / 2) + stats::qnorm(potencia)) * sqrt(p0 * (1 - p0) * (1 / nA + 1 / nB))
}

#' Diferencia de Mantel-Haenszel (B menos A) con intervalo, sobre estratos.
#'
#' Pesos nA*nB/N; varianza de tipo Wald estratificada. El valor p es el de
#' Cochran-Mantel-Haenszel (con un estrato, Fisher).
#' @param e data.frame(xA, nA, xB, nB).
#' @keywords internal
.mmed_mh_diferencia <- function(e) {
  e <- e[e$nA > 0 & e$nB > 0, , drop = FALSE]
  vacio <- list(dif = NA_real_, li = NA_real_, ls = NA_real_, p = NA_real_, estratos = 0L,
                xA = 0, nA = 0, xB = 0, nB = 0)
  if (!nrow(e)) return(vacio)
  xA <- as.numeric(e$xA); nA <- as.numeric(e$nA); xB <- as.numeric(e$xB); nB <- as.numeric(e$nB)
  pA <- xA / nA; pB <- xB / nB
  w <- nA * nB / (nA + nB)
  dif <- sum(w * (pB - pA)) / sum(w)
  v <- sum(w^2 * (pA * (1 - pA) / nA + pB * (1 - pB) / nB)) / sum(w)^2
  z <- stats::qnorm(0.975)
  cmp <- .mmed_comparar(data.frame(publico = seq_len(nrow(e)), xA = xA, nA = nA, xB = xB, nB = nB))
  list(dif = 100 * dif, li = 100 * (dif - z * sqrt(v)), ls = 100 * (dif + z * sqrt(v)), p = cmp$p,
       estratos = nrow(e), xA = sum(xA), nA = sum(nA), xB = sum(xB), nB = sum(nB))
}

# Un recordatorio orientado: "temprana" es la hora más temprana y "tarde" la más tarde.
.mmed_orientar <- function(r) {
  hA <- .mmed_hora_num(r$horaA); hB <- .mmed_hora_num(r$horaB)
  invertir <- !is.na(hA) && !is.na(hB) && hA > hB
  list(invertir = invertir,
       temprana = if (invertir) r$brazoB else r$brazoA, tarde = if (invertir) r$brazoA else r$brazoB,
       franja_temprana = if (invertir) r$franjaB else r$franjaA, franja_tarde = if (invertir) r$franjaA else r$franjaB)
}

# Estratos de un recordatorio en una ventana, orientados (A = temprana, B = tarde).
.mmed_estratos_orientados <- function(r, ventana = "h24", invertir = FALSE) {
  filas <- r$ventanas[[ventana]]$publicos %||% list()
  if (!length(filas)) return(data.frame(publico = character(0), xA = numeric(0), nA = numeric(0), xB = numeric(0), nB = numeric(0)))
  do.call(rbind, lapply(filas, function(f) {
    if (invertir) data.frame(publico = f$publico, xA = f$xB, nA = f$nB, xB = f$xA, nB = f$nA, stringsAsFactors = FALSE)
    else data.frame(publico = f$publico, xA = f$xA, nA = f$nA, xB = f$xB, nB = f$nB, stringsAsFactors = FALSE)
  }))
}

.mmed_holm <- function(p) {
  out <- rep(NA_real_, length(p))
  ok <- !is.na(p)
  if (any(ok)) out[ok] <- stats::p.adjust(p[ok], method = "holm")
  out
}

#' Efectos por recordatorio en una ventana, con orientación fija.
#'
#' `dif` es la tasa de la hora más tarde menos la de la más temprana (en puntos);
#' `relativo` es el cambio porcentual de la tasa de la hora más tarde frente a la
#' más temprana. Holm ajusta los valores p de todos los recordatorios comparados.
#' @keywords internal
.mmed_efectos <- function(recs, ventana = "h24") {
  recs <- Filter(function(r) isTRUE(r$comparable), recs)
  if (!length(recs)) return(list())
  out <- lapply(recs, function(r) {
    o <- .mmed_orientar(r)
    v <- r$ventanas[[ventana]]
    t <- v$total
    xA <- if (o$invertir) t$xB else t$xA; nA <- if (o$invertir) t$nB else t$nA
    xB <- if (o$invertir) t$xA else t$xB; nB <- if (o$invertir) t$nA else t$nB
    # dif_pp de .prueba_fila es A menos B; aquí va tarde menos temprana.
    dif <- if (o$invertir) c(t$dif_pp, t$dif_li, t$dif_ls) else c(-t$dif_pp, -t$dif_ls, -t$dif_li)
    rr <- .mmed_razon_tasas(xA, nA, xB, nB)
    list(etiqueta = r$etiqueta, ronda = r$ronda, dia = r$dia %||% "", fecha = r$fecha %||% "", cruce = isTRUE(r$cruce),
         temprana = o$temprana, tarde = o$tarde, franja_temprana = o$franja_temprana %||% "", franja_tarde = o$franja_tarde %||% "",
         pct_temprana = .prueba_pct(xA, nA), pct_tarde = .prueba_pct(xB, nB),
         x_temprana = xA, n_temprana = nA, x_tarde = xB, n_tarde = nB,
         dif = round(dif[1], 2), li = round(dif[2], 2), ls = round(dif[3], 2),
         relativo = 100 * (rr[["rr"]] - 1), relativo_li = 100 * (rr[["li"]] - 1), relativo_ls = 100 * (rr[["ls"]] - 1),
         p = v$p, completa = isTRUE(v$completa),
         dmd = .mmed_dmd(xA, nA, xB, nB))
  })
  ph <- .mmed_holm(vapply(out, function(e) e$p %||% NA_real_, 0))
  for (i in seq_along(out)) out[[i]]$p_holm <- ph[i]
  out
}

# Par de franjas ordenado: "mañana" antes que "noche".
.mmed_par_franjas <- function(a, b) {
  i <- match(c(a, b), .MMED_FRANJAS)
  if (anyNA(i) || i[1] == i[2]) return(NULL)
  .MMED_FRANJAS[sort(i)]
}

#' Franjas combinadas: cada par de franjas sobre los recordatorios que las enfrentan.
#'
#' Estratos: público dentro de recordatorio. Las mismas personas reciben varios
#' recordatorios, así que los estratos no son independientes: el intervalo es
#' una aproximación y el Método lo dice.
#' @keywords internal
.mmed_franjas_combinadas <- function(recs, ventana = "h24", por_publico = FALSE) {
  recs <- Filter(function(r) isTRUE(r$comparable), recs)
  grupos <- list()
  for (r in recs) {
    o <- .mmed_orientar(r)
    par <- .mmed_par_franjas(o$franja_temprana, o$franja_tarde)
    if (is.null(par)) next
    e <- .mmed_estratos_orientados(r, ventana, o$invertir)
    if (!nrow(e)) next
    e$recordatorio <- r$etiqueta
    claves <- if (por_publico) paste(paste(par, collapse = "|"), e$publico, sep = "||") else rep(paste(par, collapse = "|"), nrow(e))
    for (k in unique(claves)) grupos[[k]] <- rbind(grupos[[k]], e[claves == k, , drop = FALSE])
  }
  if (!length(grupos)) return(list())
  out <- lapply(names(grupos), function(k) {
    e <- grupos[[k]]
    partes <- strsplit(k, "||", fixed = TRUE)[[1]]
    par <- strsplit(partes[1], "|", fixed = TRUE)[[1]]
    mh <- .mmed_mh_diferencia(e)
    list(franja_temprana = par[1], franja_tarde = par[2], publico = if (por_publico) partes[2] else "",
         recordatorios = I(unique(e$recordatorio)),
         pct_temprana = .prueba_pct(mh$xA, mh$nA), pct_tarde = .prueba_pct(mh$xB, mh$nB),
         x_temprana = mh$xA, n_temprana = mh$nA, x_tarde = mh$xB, n_tarde = mh$nB,
         dif = round(mh$dif, 2), li = round(mh$li, 2), ls = round(mh$ls, 2), p = mh$p,
         dmd = .mmed_dmd(mh$xA, mh$nA, mh$xB, mh$nB))
  })
  ph <- .mmed_holm(vapply(out, function(e) e$p %||% NA_real_, 0))
  for (i in seq_along(out)) out[[i]]$p_holm <- ph[i]
  orden <- order(match(vapply(out, function(e) e$franja_temprana, ""), .MMED_FRANJAS),
                 match(vapply(out, function(e) e$franja_tarde, ""), .MMED_FRANJAS),
                 vapply(out, function(e) e$publico, ""))
  out[orden]
}

#' Rendimiento por ronda de recordatorios.
#'
#' Destinatarios: personas que recibieron alguna campaña de la ronda sin haber
#' completado antes de su envío (cada una con la hora de su primera campaña de
#' la ronda). Completas a 24 horas desde ese envío. Atribuidas: completas cuyo
#' último clic (o, sin clic, última campaña recibida) es de la ronda.
#' @keywords internal
.mmed_rendimiento <- function(cfg_recs, datos, atribucion, corte, ventana_h = 24) {
  corte <- as.POSIXct(corte, tz = "UTC")
  rondas <- list()
  for (r in cfg_recs) {
    k <- as.character(r$ronda %||% r$etiqueta)
    camps <- unlist(lapply(r$brazos %||% list(), function(b) unlist(b$campanas)))
    rondas[[k]] <- list(ronda = r$ronda, etiquetas = unique(c(rondas[[k]]$etiquetas, as.character(r$etiqueta))),
                        campanas = unique(c(rondas[[k]]$campanas, camps)))
  }
  # Todas las campañas leídas cuyo título nombra su recordatorio ("R6 Profesores"): el rendimiento
  # cubre también los recordatorios que no fueron prueba de horarios.
  env <- datos$envios
  if (NROW(env)) {
    rt <- .mmed_ronda_de_titulo(env$titulo)
    # El primer correo se nombra "invitación" y no lleva número: va como su propio envío.
    rt[is.na(rt) & grepl("invitaci", env$titulo, ignore.case = TRUE)] <- "Invitación"
    for (et in unique(stats::na.omit(rt))) {
      k <- sub("^R", "", et)
      rondas[[k]] <- list(ronda = suppressWarnings(as.integer(k)), etiquetas = unique(c(rondas[[k]]$etiquetas, et)),
                          campanas = unique(c(rondas[[k]]$campanas, env$campana[rt %in% et])))
    }
  }
  if (!length(rondas)) return(list())
  total_atrib <- sum(!is.na(atribucion$campana) & atribucion$fin <= corte)
  out <- lapply(rondas, function(g) {
    d <- .mmed_destinatarios_brazo(g$campanas, datos)
    if (!nrow(d)) return(NULL)
    fin <- datos$completas$fin[match(d$token, datos$completas$token)]
    d <- d[is.na(fin) | fin >= d$t0, , drop = FALSE]
    fin <- datos$completas$fin[match(d$token, datos$completas$token)]
    h <- (as.numeric(fin) - as.numeric(d$t0)) / 3600
    k24 <- sum(!is.na(h) & h <= ventana_h & fin <= corte)
    atrib <- sum(atribucion$campana %in% g$campanas & atribucion$fin <= corte)
    t0 <- min(d$t0)
    list(ronda = g$ronda, etiqueta = if (!is.na(g$ronda %||% NA)) sprintf("R%s", g$ronda) else g$etiquetas[1],
         fecha = .mmed_fecha_txt(t0), dia = .mmed_dia_semana(t0), envio = format(t0, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
         destinatarios = nrow(d), completas_24 = k24, tasa_24 = .prueba_pct(k24, nrow(d)),
         completa_24 = (as.numeric(corte) - as.numeric(max(d$t0))) / 3600 >= ventana_h,
         atribuidas = atrib, parte_atribuidas = .prueba_pct(atrib, total_atrib))
  })
  out <- Filter(Negate(is.null), out)
  out <- out[order(vapply(out, function(x) x$envio, ""))]
  for (i in seq_along(out)) {
    out[[i]]$cambio_relativo <- if (i == 1L || is.na(out[[i - 1L]]$tasa_24) || !out[[i - 1L]]$tasa_24) NA_real_ else
      round(100 * (out[[i]]$tasa_24 / out[[i - 1L]]$tasa_24 - 1), 1)
  }
  unname(out)
}

#' Completas por día (hora de Lima) desde el primer envío hasta el corte, con los envíos de cada día.
#' Sirve con o sin pruebas: muestra el efecto de cada correo en el tiempo.
#' @keywords internal
.mmed_completas_por_dia <- function(datos, corte) {
  env <- datos$envios
  if (!NROW(env) || all(is.na(env$enviado))) return(list())
  corte <- as.POSIXct(corte, tz = "UTC")
  dia <- function(t) as.Date(format(t, "%Y-%m-%d", tz = .MMED_TZ))
  d0 <- dia(min(env$enviado, na.rm = TRUE)); d1 <- dia(corte)
  if (is.na(d0) || is.na(d1) || d1 < d0) return(list())
  dias <- seq(d0, d1, by = "day")
  fin <- datos$completas$fin; fin <- fin[!is.na(fin) & fin <= corte]
  n <- tabulate(match(dia(fin), dias), nbins = length(dias))
  et <- .mmed_ronda_de_titulo(env$titulo)
  et[is.na(et) & grepl("invitaci", env$titulo, ignore.case = TRUE)] <- "Invitación"
  envios <- lapply(dias, function(d) sort(unique(stats::na.omit(et[dia(env$enviado) == d]))))
  lapply(seq_along(dias), function(i) list(dia = format(dias[i]), completas = n[i], acumuladas = sum(n[seq_len(i)]),
                                           envios = I(envios[[i]])))
}

#' Todo el análisis, para el informe y la pantalla.
#' @keywords internal
.mmed_analisis <- function(recs, cfg_recs, datos, atribucion, corte) {
  list(
    efectos = .mmed_efectos(recs, "h24"),
    efectos_2h = .mmed_efectos(recs, "h2"),
    franjas = .mmed_franjas_combinadas(recs, "h24"),
    franjas_publico = .mmed_franjas_combinadas(recs, "h24", por_publico = TRUE),
    rendimiento = .mmed_rendimiento(cfg_recs, datos, atribucion, corte),
    por_dia = .mmed_completas_por_dia(datos, corte)
  )
}
