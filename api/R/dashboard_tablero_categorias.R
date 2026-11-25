# Categorías de una pregunta de respuesta única con sus casos, para los filtros y para elegir los grupos al
# comparar (GET /api/dashboard/tablero/fuente, `variables[].categorias`; hallazgo M9 de la revisión
# metodológica del 2026-11-24).
#
# `n` de cada categoría: casos sin ponderar con peso > 0 de la base analítica (`.frecuencias_base_con_peso`, la
# definición del bloque de conteo y de los casos del paquete) que tienen ese código. Nivel: la categoría.
# `menos_del_minimo`: n bajo el umbral de una categoría de filtro del modo (`.tablero_modo_umbral_categoria`).
#
# Con un filtro (`filtro`, hasta dos pares `{variable, codigo}` normalizados contra la base), `n` cuenta los casos
# de la categoría que además cumplen el filtro: es la base de cada grupo con ese filtro, la que el cruce usa para
# elegir sus grupos. La lista de categorías no cambia con el filtro (la del instrumento más los valores de toda
# la base): con un filtro chico, qué categorías aparecen no dice qué respondieron esas personas. Sin filtro, el
# resultado es el de siempre.

#' Categorías de la variable `v` con sus casos
#'
#' @param data Base analítica entera (de ella salen los códigos observados).
#' @param opciones Opciones del instrumento `[{codigo, etiqueta}]`.
#' @param filtrada Base con el filtro aplicado (la misma `data` sin filtro).
#' @param con_peso `.peso_vec(filtrada) > 0`, la regla de `.frecuencias_base_con_peso`, calculada una vez.
#' @param umbral Umbral de `menos_del_minimo`.
#' @return Lista de `{codigo, etiqueta, n, menos_del_minimo}`.
#' @keywords internal
.tablero_categorias_de <- function(data, v, opciones, filtrada, con_peso, umbral) {
  valores <- as.character(data[[v]])
  codigos <- unique(c(vapply(opciones, `[[`, "", "codigo"),
                      sort(unique(valores[!is.na(valores) & nzchar(valores) & valores != "NA"]))))
  rotulos <- stats::setNames(vapply(opciones, `[[`, "", "etiqueta"), vapply(opciones, `[[`, "", "codigo"))
  en_filtro <- as.character(filtrada[[v]])
  lapply(codigos, function(cod) {
    n <- sum(con_peso & !is.na(en_filtro) & en_filtro == cod)
    list(codigo = cod, etiqueta = if (cod %in% names(rotulos)) unname(rotulos[[cod]]) else NA_character_,
         n = as.integer(n), menos_del_minimo = n < umbral)
  })
}

#' Base con el filtro de la enumeración, o la misma base sin filtro
#' @return `list(data, filtro)`: `filtro` normalizado o NULL.
#' @keywords internal
.tablero_categorias_filtro <- function(fuente, filtro) {
  if (!length(filtro)) return(list(data = fuente$data, filtro = NULL))
  corte <- .tablero_corte_normalizar(fuente, filtro)   # dashboard_tablero_resolver.R
  list(data = .tablero_filtrar(fuente$data, corte), filtro = corte)
}
