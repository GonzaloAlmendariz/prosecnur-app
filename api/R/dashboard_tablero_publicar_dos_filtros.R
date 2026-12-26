# Lo que costaría combinar dos filtros en un tablero que admite uno a la vez, para la revisión antes de publicar
# (`GET /paquete/resumen`, `con_dos_filtros`). Solo cuenta: no arma ni cambia nada. El peso y el tiempo salen de las
# mismas constantes que los del tablero vigente (dashboard_tablero_publicar.R), así las dos cifras se comparan.

#' Estimación del tablero con dos filtros a la vez
#'
#' @param archivos_del_plan Archivos de datos del tablero vigente; `out`, su resumen, con el peso y el tiempo.
#' @return `NULL` si ya combina dos o declara menos de dos filtros. Si no, `combinaciones` (cada categoría y cada
#'   par), `umbral`, `con_base_pequena` (combinaciones con menos de `umbral` casos, también las de 0),
#'   `peso_estimado_bytes`, `segundos_estimados` y `pasa_tope`. Sobre el tope solo van las combinaciones.
#' @keywords internal
.tablero_publicar_con_dos_filtros <- function(fuente, documento, categorias, activa, archivos_del_plan, out) {
  con_opciones <- categorias[lengths(categorias) > 0L]
  if (isTRUE(documento$cortes$cruzar_dos) || length(con_opciones) < 2L) return(NULL)
  documento$cortes$cruzar_dos <- TRUE
  topes <- .tablero_paquete_opciones_a_la_vez(categorias, TRUE, documento$proteccion %||% "aviso",
                                              isTRUE(documento$cortes$varias_opciones))
  estados <- .tablero_paquete_contar_estados(categorias, TRUE, topes)
  res <- list(combinaciones = estados - 1L, umbral = as.integer(.tablero_minimo_normalizar(documento$minimo_casos)$insuficiente),
              con_base_pequena = NULL, peso_estimado_bytes = NULL, segundos_estimados = NULL,
              pasa_tope = estados > TABLERO_PAQUETE_MAX_ESTADOS)
  if (res$pasa_tope) return(res)
  plan <- .tablero_paquete_plan(documento, categorias, activa)
  n <- .tablero_publicar_casos_por_estado(fuente, plan$estados)
  res$con_base_pequena <- sum(n < res$umbral)
  extra <- length(.tablero_paquete_plan_rutas(plan)) - archivos_del_plan
  res$peso_estimado_bytes <- as.integer(round(out$peso_estimado_bytes + 2 * extra * TABLERO_PUBLICAR_BYTES_POR_ARCHIVO))
  res$segundos_estimados <- round(out$segundos_estimados + extra * TABLERO_PUBLICAR_SEG_POR_ARCHIVO, 1)
  res
}
