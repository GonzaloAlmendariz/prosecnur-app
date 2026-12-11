# Los cortes de supervisión que definió Material, vistos desde Monitoreo.
#
# Un corte es un tramo de días de encuestas de una campaña telefónica. Monitoreo elige los casos del corte (los
# sospechosos, los marcados y una parte al azar por operador) con "Nueva ronda": el diálogo lista estos cortes para
# que la ronda salga solo de las efectivas de esos días, y Material recibe la ronda como los casos del corte.
# Cada corte dice su campaña (con su nombre y su público, en el multiactor) y la ronda que ya lo cubrió, si hay una.

#' @noRd
.monitoreo_supervision_cortes_de_material <- function(s) {
  cortes <- tryCatch(collection_telefonica_supervision_cortes(s), error = function(e) list())
  if (!length(cortes)) return(list())
  campanas <- tryCatch(.mcamp_list(s)$campaigns, error = function(e) list())
  por_id <- list()
  for (c in campanas) if (is.list(c) && identical(.monitoreo_scalar(c$tipo, ""), "telefonica")) por_id[[.monitoreo_scalar(c$id, "")]] <- c
  rondas <- .monitoreo_supervision_rondas_normalizar(s[["monitoreo_supervision_rondas"]])
  out <- lapply(cortes, function(k) {
    camp <- .monitoreo_scalar(k$campana, "")
    c <- por_id[[camp]] %||% por_id[[paste0("telefonica.", camp)]] %||% list()
    cubre <- Find(function(r) identical(.monitoreo_scalar(r$corte_id, ""), .monitoreo_scalar(k$id, "")) &&
                    (!nzchar(.monitoreo_scalar(r$corte_campana, "")) || r$corte_campana %in% c(camp, .monitoreo_scalar(c$id, ""))),
                  rondas)
    list(
      id = .monitoreo_scalar(k$id, ""), campana = camp, campana_nombre = .monitoreo_scalar(c$name, ""),
      publico = .monitoreo_scalar((c$relacion %||% list())$publico, ""),
      desde = .monitoreo_scalar(k$desde, ""), hasta = .monitoreo_scalar(k$hasta, ""),
      ronda = if (is.null(cubre)) NA_integer_ else as.integer(cubre$numero)
    )
  })
  orden <- order(vapply(out, function(k) k$campana, ""), vapply(out, function(k) k$desde, ""))
  out[orden]
}
