# collection_territorial_papel_pendientes.R — hojas de conteo con lo que falta por cuota (`alcance = "pendientes"`).
#
# La hoja del primer día lleva la cuota completa: quien toma una zona o una ficha a mitad del campo repetiría perfiles
# cerrados. Aquí la hoja agrega, por celda, las entrevistas logradas y las que faltan según Monitoreo, con la fecha de
# su corte. Las cifras no se calculan aquí: son las del avance por cuotas (`territorial_reports$cuotas`), con el mismo
# grano (encuesta efectiva) y la misma regla de cierre. Si a ese avance le falta la columna de una dimensión o la de la
# ficha, no hay hojas pendientes: se dice el motivo y siguen las de siempre.

.MTPP_TZ <- "America/Lima"

# La clave de una celda, sin depender del orden de sus dimensiones.
.mtpp_clave <- function(celda) {
  k <- sort(names(celda))
  paste(sprintf("%s=%s", k, vapply(celda[k], function(v) as.character(v)[1], "")), collapse = "|")
}

.mtpp_celdas <- function(celdas) {
  if (!length(celdas)) return(integer(0))
  stats::setNames(vapply(celdas, function(c) as.integer(c$efectivas %||% NA), 0L), vapply(celdas, function(c) .mtpp_clave(c$celda), ""))
}

# Una unidad de la hoja: `logradas` por celda, lo que falta y si sigue abierta.
.mtpp_unidad <- function(celdas, falta, completa) {
  list(logradas = .mtpp_celdas(celdas), falta = as.integer(falta), completa = isTRUE(completa),
       disponible = !is.na(completa) && !anyNA(vapply(celdas, function(c) as.integer(c$efectivas %||% NA), 0L)))
}

# El envío heredado publica sexo y rango como texto: su celda por código sale de la misma cuota del envío.
.mtpp_celdas_heredadas <- function(zona, envio) {
  rotulo <- function(q) paste(.mtp_txt(q$sexo), .mtp_txt(q$rango_edad %||% q$rango_id), sep = "|")
  z <- Filter(function(x) identical(.mtp_txt(x$id_zona %||% x$ubigeo), .mtp_txt(zona$id_zona)), Filter(is.list, envio$zonas %||% list()))
  cuotas <- if (length(z)) Filter(is.list, z[[1]]$cuotas %||% list()) else list()
  celda_de <- stats::setNames(lapply(cuotas, .hrcc_celda_heredada), vapply(cuotas, rotulo, ""))
  Filter(function(c) !is.null(c$celda), lapply(zona$celdas %||% list(), function(c) { c$celda <- celda_de[[rotulo(c)]]; c }))
}

#' Lo logrado por unidad de la hoja (la ficha si el envío las trae, si no la zona o la sede). Puro.
#' @return lista por `unit_id`: `{logradas, falta, completa, disponible}`.
#' @keywords internal
.mtpp_unidades <- function(cuotas, envio) {
  if (is.list(cuotas$fichas) && length(cuotas$fichas$items)) {
    items <- cuotas$fichas$items
    out <- lapply(items, function(f) .mtpp_unidad(f$metas, f$falta, f$completa))
    return(stats::setNames(out, vapply(items, function(f) f$id, "")))
  }
  zonas <- cuotas$zonas %||% list()
  out <- lapply(zonas, function(z) {
    celdas <- if (isTRUE(cuotas$declarado)) z$celdas else .mtpp_celdas_heredadas(z, envio)
    # Con una dimensión de referencia se exigen sus marginales, no cada celda (ADR 0126).
    exigido <- if (length(z$marginales) && !isTRUE(cuotas$declarado)) z$marginales else z$celdas
    falta <- if (isTRUE(cuotas$declarado)) z$falta else sum(vapply(exigido, function(c) as.integer(c$falta %||% 0L), 0L))
    .mtpp_unidad(celdas, falta, if (is.na(falta %||% NA)) NA else z$unidades_completas >= z$unidades)
  })
  stats::setNames(out, vapply(zonas, function(z) .mtp_txt(z$id_zona %||% z$id), ""))
}

# El avance por cuotas de la fase. El de la fase abierta en Monitoreo es su mismo tablero, con su caché.
.mtpp_cuotas <- function(sid, fase) {
  s <- session_get(sid)
  data <- s$monitoreo_snapshot$data
  if (!is.data.frame(data) || !nrow(data)) return(NULL)
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  if (!identical(.mtp_txt(cfg$monitoreo_profile$family), "territorial")) return(NULL)
  if (identical(.monitoreo_territorial_phase(cfg$territorial$active_route_phase, "pilot"), fase)) {
    return(.monitoreo_state_payload(sid, include_reports = TRUE, report_scope = "advance_summary")$dashboard$territorial_reports$cuotas)
  }
  cfg$territorial$active_route_phase <- fase
  datos <- .monitoreo_territorial_filter_data_for_phase(data, cfg, phase = fase)
  monitoreo_territorial_reportes(datos, cfg, .monitoreo_territorial_context(sid, cfg, phase = fase), report_scope = "advance_summary")$cuotas
}

.mtpp_corte <- function(synced_at) {
  t <- as.POSIXct(.mtp_txt(synced_at), format = "%Y-%m-%dT%H:%M:%OS", tz = "UTC")
  if (is.na(t)) "" else format(t, "%d/%m %H:%M", tz = .MTPP_TZ)
}

# list(disponible, motivo, corte, corte_rotulo, unidades). `motivo`: "sin_corte" o "sin_variable".
.mtpp_avance <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  fase <- .mcamp_territorial_fase_of(.mta_campana(s, campaign_id)$entry)
  envio <- .mcamp_territorial_envio(s, fase)
  no <- function(motivo) list(disponible = FALSE, motivo = motivo, corte = "", corte_rotulo = "", unidades = list())
  if (is.null(envio) || !identical(envio$kind, "cuotas") || .mcamp_territorial_stale(s, fase, envio)) return(no("sin_corte"))
  cuotas <- .mtpp_cuotas(sid, fase)
  if (is.null(cuotas)) return(no("sin_corte"))
  unidades <- .mtpp_unidades(cuotas, envio)
  if (!length(unidades)) return(no("sin_corte"))
  if (!all(vapply(unidades, `[[`, TRUE, "disponible"))) return(no("sin_variable"))
  corte <- .mtp_txt(session_get(sid)$monitoreo_snapshot$synced_at)
  list(disponible = TRUE, motivo = "", corte = corte, corte_rotulo = .mtpp_corte(corte), unidades = unidades)
}

#' GET: cuántas hojas siguen pendientes, para el botón de impresión.
#' @keywords internal
collection_territorial_conteo_pendientes <- function(sid, campaign_id = NULL) {
  a <- .mtpp_avance(sid, campaign_id)
  abiertas <- Filter(function(u) !u$completa, a$unidades)
  list(ok = TRUE, disponible = a$disponible, motivo = a$motivo, corte = a$corte, total = length(a$unidades),
       pendientes = as.list(names(abiertas)), falta = as.integer(sum(vapply(abiertas, `[[`, 0L, "falta"))))
}

# Las cabeceras que siguen pendientes, cada una con sus logradas por celda (en el orden de `cuotas`).
.mtpp_contexto <- function(ctx, sid, campaign_id) {
  a <- .mtpp_avance(sid, campaign_id)
  if (!a$disponible) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_CONTEO_SIN_AVANCE",
             if (identical(a$motivo, "sin_variable")) "El avance por cuota está incompleto: falta relacionar una columna de la base en Monitoreo."
             else "Monitoreo todavía no tiene un corte de esta muestra: las hojas pendientes salen de su avance por cuota.",
             details = list(motivo = a$motivo))
  }
  cabs <- lapply(ctx$cabeceras, function(cab) {
    u <- a$unidades[[cab$unit_id]]
    if (is.null(u) || u$completa) return(NULL)
    cab$logradas <- unname(u$logradas[vapply(cab$cuotas, function(q) .mtpp_clave(q$celda), "")])
    cab$falta <- u$falta
    cab
  })
  ctx$cabeceras <- Filter(Negate(is.null), cabs)
  if (!length(ctx$cabeceras)) {
    stop_api(409, "E_COLLECTION_TERRITORIAL_CONTEO_COMPLETO", "No quedan cuotas pendientes en el corte de Monitoreo.", details = list(corte = a$corte))
  }
  ctx$corte <- a$corte_rotulo
  ctx
}

.mtpp_titulo <- function(ctx, cab) {
  base <- sprintf("Hoja de conteo de %s", .hojas_ruta_title_case(cab$label))
  if (is.null(cab$logradas) || !nzchar(ctx$corte %||% "")) base else sprintf("%s, corte del %s", base, ctx$corte)
}

.mtpp_subtitulo <- function(ctx, cab) {
  base <- .mtp_conteo_subtitulo_de(ctx, cab)
  if (is.null(cab$logradas)) return(base)
  sprintf("%d %s de %s", cab$falta, if (cab$falta == 1L) "entrevista pendiente" else "entrevistas pendientes",
          sub("^([0-9]+) entrevistas", "\\1,", base))
}

mount_collection_territorial_pendientes <- function(pr) {
  pr |>
    plumber::pr_get("/api/recopiladores/campaigns/territorial/papel/pendientes", wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_territorial_conteo_pendientes(session_header(req), id)
    }))
}
