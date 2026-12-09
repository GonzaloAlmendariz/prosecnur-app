# Sugerencias de la ficha técnica de Analítica que salen de lo que el estudio ya declaró.
#
# La ficha técnica (Analítica › Entrega) pide 19 textos. Antes solo sugería los que trae Hojas de ruta, así que en un
# estudio sin Hojas de ruta los 19 salían vacíos aunque el proyecto ya sabía su nombre (Ficha del estudio), cuántos casos
# cuentan (la ficha única) y si se pondera (Analítica › Ponderación). Estas sugerencias solo se ofrecen: el analista las
# acepta o escribe otra cosa. No se sugiere lo que el proyecto no sabe (universo, criterios, marco, técnica).

#' Sugerencias propias del estudio para los campos vacíos de la ficha técnica
#'
#' @param s Sesión.
#' @param cfg Configuración de Analítica con la ficha única adjunta (`.ficha_consumidor_cfg_export`).
#' @return Lista nombrada por clave de campo; solo las que tienen texto.
#' @keywords internal
.ficha_sugerencias_del_estudio <- function(s, cfg) {
  out <- list()
  nombre <- tryCatch(.ficha_tecnica_scalar(.planner_identidad(s)$nombre, ""), error = function(e) "")   # la Ficha del estudio (ADR 0124)
  if (nzchar(nombre)) out$estudio <- nombre
  casos <- tryCatch(.ficha_consumidor_casos(cfg), error = function(e) NA_integer_)
  if (length(casos) == 1L && !is.na(casos) && casos > 0L) {
    out$tamano_de_la_muestra <- sprintf("%s %s en la base de análisis.", format(casos, big.mark = ",", trim = TRUE),
                                        if (casos == 1L) "caso" else "casos")
  }
  pond <- (cfg %||% list())$ponderacion
  if (!isTRUE(tryCatch(.analitica_ponderacion_scalar((pond %||% list())$enabled, FALSE), error = function(e) FALSE))) {
    out$ponderacion <- "Sin ponderación: cada caso cuenta con peso 1."
  }
  out
}

#' Completa las sugerencias vacías de la ficha con las del estudio; nunca pisa una sugerencia que ya existe
#' @keywords internal
.ficha_sugerencias_completar <- function(suggest_ft, propias) {
  suggest_ft <- suggest_ft %||% list()
  for (k in names(propias)) {
    if (!nzchar(.ficha_tecnica_scalar(suggest_ft[[k]], ""))) suggest_ft[[k]] <- propias[[k]]
  }
  suggest_ft
}
