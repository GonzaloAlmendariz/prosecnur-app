# Entrevistas con GPS cuya distancia no se pudo medir: sin manzanas de la ruta, sin su geometría o con la medición
# fallida. No es una señal de la entrevista, así que no la pone en observación: el corte lo informa una vez, con su
# número, y la medición se puede repetir. Un GPS de un distrito fuera de la ruta sí se comprobó y sigue como motivo.
#
#   POST /api/monitoreo/territorial/gps/medir  -> body {fase?}: descarta las distancias guardadas y vuelve a medir.

.MONITOREO_TERRITORIAL_SIN_MEDIR <- c("route_context_missing", "geometry_unresolved", "distance_unavailable")

monitoreo_territorial_gps_sin_medir <- function(geo) {
  if (!is.data.frame(geo) || !nrow(geo) || !"geometry_match" %in% names(geo)) return(rep(FALSE, NROW(geo)))
  propia <- if ("own_block_distance_m" %in% names(geo)) is.finite(suppressWarnings(as.numeric(geo$own_block_distance_m))) else FALSE
  geo$gps_parseable %in% TRUE & geo$geo_estado %in% "geo_sin_cruce" &
    geo$geometry_match %in% .MONITOREO_TERRITORIAL_SIN_MEDIR & !propia
}

# Las manzanas y las distancias guardadas se descartan, y con ellas los reportes del corte que las usan.
monitoreo_territorial_gps_medir <- function(sid, fase = NULL) {
  s <- session_get(sid)
  if (!is.data.frame(s$monitoreo_snapshot$data) || !nrow(s$monitoreo_snapshot$data)) {
    stop_api(409, "E_MONITOREO_SIN_CORTE", "Todavía no hay respuestas leídas que medir.")
  }
  .monitoreo_territorial_invalidate_map_cache(sid, phase = fase, reason = "medir_de_nuevo")
  snapshot <- s$monitoreo_snapshot
  snapshot$territorial_report_cache <- NULL
  session_set(sid, "monitoreo_snapshot", snapshot)
  list(ok = TRUE)
}

mount_monitoreo_territorial_gps <- function(pr) {
  plumber::pr_post(pr, "/api/monitoreo/territorial/gps/medir", wrap_endpoint(function(req, res, ...) {
    monitoreo_territorial_gps_medir(.monitoreo_session(req, res), .monitoreo_parse_body(req)$fase)
  }))
}
