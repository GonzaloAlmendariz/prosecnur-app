# Orden de las tablas de Frecuencias y Cruces (Analítica).
#
# Gonzalo, 2026-12-17: las tablas siguen por defecto la regla que Gráficos ya
# aplica (`graficos_orden_categorias.R`, modo `recetario`): nominales de mayor a
# menor, escalas y Sí/No en el orden del instrumento, Otros y NS/NR al final.
# Antes las tablas salían por defecto en el orden del instrumento y, al pedir
# "mayor a menor", ordenaban también Otros y NS/NR por su conteo.

#' Orden de las tablas con la migración de la config v6.
#'
#' Hasta la v5 la config de Analítica guardaba `"original"` como default de
#' fábrica: no fue una elección del analista. Una config sin versión o anterior
#' a la 6 con `"original"` se lee como `"desc"`; desde la v6 se respeta.
#' @param orden lo guardado en `cfg$frecuencias$orden` o `cfg$cruces$orden`.
#' @param version `cfg$version`.
#' @return `"desc"`, `"asc"` u `"original"`.
#' @noRd
.analitica_orden_tablas <- function(orden, version = NULL) {
  o <- as.character(orden %||% "desc")[1]
  if (is.na(o) || !o %in% c("desc", "asc", "original")) o <- "desc"
  v <- suppressWarnings(as.numeric(version %||% 0)[1])
  if (!is.finite(v)) v <- 0
  if (v < 6 && identical(o, "original")) o <- "desc"
  o
}

#' Orden de las opciones de una tabla cuando se pide por frecuencia.
#'
#' Es la misma regla que Gráficos aplica por defecto (`.goc_modo_recetario` y
#' `.goc_orden_codigos`): las opciones se ordenan por su conteo y las residuales
#' (Otros, No sabe, NS/NR, No aplica, Ninguno, Prefiero no; la detección por
#' rótulo de `.graficos_no_sustantivos_rotulo`) van al final en el orden del
#' instrumento. Una pregunta de opción única con dos categorías sustantivas o
#' menos (Sí/No) conserva el orden del instrumento. Las listas ordinales no
#' llegan aquí: Frecuencias y Cruces les fijan el orden del instrumento antes.
#' La usan Frecuencias (`.freq_ordenar_cuerpo`) y Cruces (`.cruces_tabla_ordenar`).
#' @param etiquetas rótulos de las opciones, en el orden del instrumento.
#' @param n conteo por opción, alineado con `etiquetas`.
#' @param orden `"desc"` o `"asc"`.
#' @param multiple `TRUE` si la variable es de opción múltiple.
#' @param etiquetas_instrumento rótulos de la lista completa del instrumento, para
#'   decidir la dicotomía aunque no se hayan observado todas las opciones.
#' @return índices de `etiquetas` en el orden en que se escriben.
#' @noRd
.orden_por_frecuencia_idx <- function(etiquetas, n, orden = "desc", multiple = FALSE,
                                     etiquetas_instrumento = NULL) {
  etiquetas <- as.character(etiquetas)
  etiquetas[is.na(etiquetas)] <- ""
  idx <- seq_along(etiquetas)
  if (!length(idx)) return(idx)
  residual <- .graficos_no_sustantivos_rotulo(trimws(etiquetas), residuales = TRUE)
  sustantivas <- idx[!residual]
  # La dicotomía se decide con la lista completa del instrumento: si solo se
  # observaron dos opciones de una lista de tres o más, sigue siendo nominal.
  n_sustantivas <- length(sustantivas)
  lista <- as.character(etiquetas_instrumento %||% character(0))
  lista <- trimws(lista[!is.na(lista)])
  lista <- lista[nzchar(lista)]
  if (length(lista)) {
    n_sustantivas <- max(n_sustantivas, sum(!.graficos_no_sustantivos_rotulo(lista, residuales = TRUE)))
  }
  if (isTRUE(multiple) || n_sustantivas > 2L) {
    v <- suppressWarnings(as.numeric(n))[sustantivas]
    v[!is.finite(v)] <- 0
    sustantivas <- sustantivas[order(if (identical(orden, "asc")) v else -v, sustantivas)]
  }
  c(sustantivas, idx[residual])
}
