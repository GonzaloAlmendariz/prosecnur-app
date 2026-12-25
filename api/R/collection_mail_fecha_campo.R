# collection_mail_fecha_campo.R: las fechas escritas en el correo frente al cierre del campo.
#
# Un correo que dice "hasta el viernes 18 de diciembre" cuando el campo cierra el 11 deja a la persona respondiendo una
# encuesta cerrada. El chequeo `field_dates` solo advierte: la fecha puede ser de otra cosa, y entonces se deja como
# está y no vuelve a salir en esa campaña.
#
#   POST /api/recopiladores/mail-template/fecha-campo {campaign_id, fecha}  la fecha se deja como está
#
# Una fecha anterior al cierre no se señala: pedir la respuesta antes es una decisión del equipo.

.CMFC_MESES <- c("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre")
.CMFC_DIAS <- c("domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado")
.CMFC_RE <- paste0("(?i)(?:(?:", paste(c(.CMFC_DIAS, "miercoles", "sabado"), collapse = "|"), ")\\s+)?\\b\\d{1,2}\\s+de\\s+(?:",
                   paste(c(.CMFC_MESES, "septiembre"), collapse = "|"), ")\\b(?:\\s+(?:de|del)\\s+\\d{4})?")

# El cierre previsto del campo para un público: la última fecha del plan, con la extensión que lo nombre.
.cmfc_cierre <- function(session, publico = NULL) {
  cfg <- session$monitoreo_config %||% list()
  fases <- cfg$strategy_phases %||% list()
  fechas <- vapply(Filter(is.list, fases), function(f) .monitoreo_scalar(f$end_date, ""), "")
  clave <- .monitoreo_actor_key(publico %||% "")
  for (e in monitoreo_campo_extensiones(cfg)) {
    if (nzchar(clave) && clave %in% vapply(unlist(e$actors), .monitoreo_actor_key, "")) fechas <- c(fechas, .monitoreo_scalar(e$end_date, ""))
  }
  fechas <- suppressWarnings(as.Date(fechas[grepl("^\\d{4}-\\d{2}-\\d{2}$", fechas)]))
  fechas <- fechas[!is.na(fechas)]
  if (length(fechas)) max(fechas) else NULL
}

# "viernes 18 de diciembre" como fecha. Sin año escrito, el más cercano al cierre.
.cmfc_fecha <- function(texto, cierre) {
  t <- tolower(stringi::stri_trans_general(texto, "Latin-ASCII"))
  p <- regmatches(t, regexec("(\\d{1,2})\\s+de\\s+([a-z]+)(?:\\s+(?:de|del)\\s+(\\d{4}))?", t, perl = TRUE))[[1]]
  mes <- match(sub("septiembre", "setiembre", p[[3]], fixed = TRUE), .CMFC_MESES)
  anios <- if (nzchar(p[[4]])) as.integer(p[[4]]) else as.integer(format(cierre, "%Y")) + (-1:1)
  d <- suppressWarnings(as.Date(sprintf("%04d-%02d-%02d", anios, mes, as.integer(p[[2]])), optional = TRUE))
  d <- d[!is.na(d)]
  if (length(d)) d[[which.min(abs(as.numeric(d - cierre)))]] else NULL
}

# La fecha del cierre escrita con la misma forma: con el día de la semana y el año solo si los tenía.
.cmfc_escribir <- function(original, fecha) {
  paste0(
    if (grepl("^\\p{L}", original, perl = TRUE)) paste0(.CMFC_DIAS[[as.integer(format(fecha, "%w")) + 1L]], " "),
    as.integer(format(fecha, "%d")), " de ", .CMFC_MESES[[as.integer(format(fecha, "%m"))]],
    if (grepl("\\d{4}$", original)) format(fecha, " de %Y")
  )
}

# Los textos del correo con el bloque donde están; los datos de la campaña ya reemplazados.
.cmfc_textos <- function(tpl) {
  t <- .cmail_constants_apply(tpl)
  out <- list(list(NULL, "subject", .cmail_one(t$subject)), list(NULL, "preheader", .cmail_one(t$preheader)))
  for (b in t$blocks %||% list()) {
    id <- .cmail_one(b$block_id)
    for (p in .CMAIL_CONTRACCION_PROPS) out[[length(out) + 1L]] <- list(id, p, .cmail_one(b[[p]]))
    for (e in b$entries %||% list()) for (p in c("title", "text")) out[[length(out) + 1L]] <- list(id, "entries", .cmail_one(e[[p]]))
    for (l in b$lines %||% list()) out[[length(out) + 1L]] <- list(id, "lines", .cmail_one(l))
  }
  Filter(function(x) is.character(x[[3]]) && nzchar(x[[3]]), out)
}

#' Chequeo `field_dates`; NULL si el estudio no tiene fecha de cierre o el correo no nombra fechas.
#' @keywords internal
.cmail_field_dates_check <- function(session, tpl, campaign, hoy = Sys.Date()) {
  if (is.null(campaign)) return(NULL)
  cierre <- .cmfc_cierre(session, .cmail_one(campaign$actor))
  if (is.null(cierre)) return(NULL)
  dejadas <- unlist(.mruta_de(session$mail_seguimiento, campaign$campaign_id)$fechas_dejadas)
  hay <- FALSE
  items <- list(); targets <- list()
  for (x in .cmfc_textos(tpl)) {
    for (f in regmatches(x[[3]], gregexpr(.CMFC_RE, x[[3]], perl = TRUE))[[1]]) {
      fecha <- .cmfc_fecha(f, cierre)
      if (is.null(fecha)) next
      hay <- TRUE
      if (fecha <= cierre || format(fecha) %in% dejadas) next
      items[[length(items) + 1L]] <- .cmc_drop_nulls_deep(list(
        block_id = x[[1]], fecha = format(fecha), cierre = format(cierre), texto = f, propuesta = .cmfc_escribir(f, cierre)))
      if (!is.null(x[[1]])) targets[[length(targets) + 1L]] <- .cmail_target(x[[1]], x[[2]])
    }
  }
  if (!hay) return(NULL)
  if (!length(items)) return(.cmail_check("field_dates", "ok", 0L, "Las fechas del texto no pasan del cierre del campo."))
  .cmail_check("field_dates", "warning", length(items), sprintf("El correo dice %s y el campo %s el %s.", .clt_enumerar(sprintf("\"%s\"", unique(vapply(items, `[[`, "", "texto")))),
                                                                  if (cierre < hoy) "cerró" else "cierra", .cmfc_escribir("dia", cierre)),
               extra = items, targets = targets)
}

#' Deja una fecha como está: el chequeo no la vuelve a señalar en esta campaña.
#' @keywords internal
collection_mail_fecha_campo_dejar <- function(sid, campaign_id, fecha) {
  fecha <- .cmail_one(fecha) %||% ""
  if (!grepl("^\\d{4}-\\d{2}-\\d{2}$", fecha)) stop_api(422, "E_COLLECTION_MAIL_FECHA", "Falta la fecha del texto.")
  session <- session_get(sid)
  id <- .cmail_campaign_for(session, .collection_current(session), campaign_id)$campaign$campaign_id
  previas <- unlist(.mruta_de(.mseg_get(sid), id)$fechas_dejadas)
  .mruta_guardar(sid, id, list(fechas_dejadas = as.list(unique(c(previas, fecha)))))
  list(ok = TRUE)
}
