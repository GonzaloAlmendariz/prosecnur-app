# dashboard_tablero_orden.R: una pregunta de ordenamiento (tipo `rank`) en el tablero, medida `orden`.
#
# Cifras: las mismas de la lámina de Gráficos (`.ranking_resumen()`, graficos_ranking_orden.R), así el bloque del
# tablero, la escena del recorrido y el PPT dicen lo mismo.
#   - Base: las personas del corte que ordenaron al menos una opción (con peso, el de la base; `n` sin ponderar).
#   - Celdas: una por opción y lugar (`segmento_codigo` = "1", "2"... y "sin" para quien no la ubicó, sólo si el
#     ordenamiento es parcial), con la parte de la base que la puso ahí. Las opciones van en el orden del ranking
#     (puntaje de Borda), como en la lámina.
#   - Mínimo de casos: cada celda con su n y la base (`.tablero_aplicar_minimo`), y cada opción es un grupo que suma la
#     base, así que una celda chica arrastra la complementaria de su fila.
#   - Resumen por opción (`orden$opciones`): puesto, posición promedio y mediana. Si alguna celda de la opción se
#     suprime, su promedio y su mediana tampoco se publican: de ellos se despejaría la celda.
# Como la media, no se parte por un segmento ni lleva la protección entre estados de las frecuencias: con un filtro,
# cada estado publica sólo lo que pasa su propio mínimo.

TABLERO_ORDEN_SIN_UBICAR <- "sin"

#' Medida `orden`: lugares de cada opción de una pregunta de ordenamiento
#'
#' @param fuente Fuente del resolver. @param data Base ya filtrada por el corte.
#' @param var Pregunta de ordenamiento. @param minimo Umbrales ya normalizados.
#' @return `list(base, avisos, celdas, orden)`; `orden` = `list(lugares, completo, opciones)`.
#' @keywords internal
.tablero_medida_orden <- function(fuente, data, var, minimo) {
  op <- tryCatch(.ranking_opciones_de_ctx(list(var = var, survey = fuente$survey, choices = fuente$instrumento$choices)),
                 error = function(e) .tablero_consulta_error(conditionMessage(e), variable = var))
  pos <- tryCatch(.ranking_posiciones(data, var, op$codigos, op$etiquetas, .ranking_tipo_en_survey(fuente$survey, var)),
                  error = function(e) .tablero_consulta_error(conditionMessage(e), variable = var))
  if (is.null(pos)) .tablero_consulta_error(sprintf("La base no trae la pregunta de ordenamiento '%s'.", var), variable = var)
  peso <- if (!is.null(fuente$peso) && fuente$peso %in% names(data)) suppressWarnings(as.numeric(data[[fuente$peso]])) else NULL
  res <- tryCatch(.ranking_resumen(pos, op$etiquetas, peso), error = function(e) NULL)
  if (is.null(res)) return(list(base = 0L, avisos = list(), celdas = list(), orden = NULL))
  w <- if (is.null(peso)) rep(1, nrow(pos)) else { x <- peso; x[!is.finite(x) | x < 0] <- 0; x }
  en_base <- rowSums(!is.na(pos)) > 0 & w > 0
  pb <- pos[en_base, res$opciones$codigo, drop = FALSE]
  L <- res$lugares; base <- as.integer(res$base_casos)
  con_sin <- !isTRUE(res$completo)
  cols <- c(as.character(seq_len(L)), if (con_sin) TABLERO_ORDEN_SIN_UBICAR)
  rot <- c(.ranking_rotulo_posicion(seq_len(L)), if (con_sin) "No la ubicó")
  k <- nrow(res$opciones); m <- length(cols)
  n <- integer(0); valor <- numeric(0); cod <- character(0); eti <- character(0); seg <- character(0); seg_eti <- character(0)
  for (i in seq_len(k)) {
    x <- pb[, i]
    for (j in seq_len(m)) {
      cuenta <- if (j <= L) sum(!is.na(x) & x == j) else sum(is.na(x))
      prop <- if (j <= L) res$dist[i, j] else res$sin_ubicar[[i]]
      n <- c(n, cuenta); valor <- c(valor, prop)
      cod <- c(cod, res$opciones$codigo[i]); eti <- c(eti, res$opciones$etiqueta[i])
      seg <- c(seg, cols[j]); seg_eti <- c(seg_eti, rot[j])
    }
  }
  grupos <- lapply(seq_len(k), function(i) list(idx = (i - 1L) * m + seq_len(m), total = base))
  estado <- .tablero_aplicar_minimo(n, rep(base, length(n)), minimo, grupos)
  celdas <- .tablero_celdas(cod, eti, valor, n, base, estado, segmento_codigo = seg, segmento_etiqueta = seg_eti)
  fila_publica <- vapply(seq_len(k), function(i) all(estado[(i - 1L) * m + seq_len(m)] == "publicable"), logical(1))
  pares <- .tablero_orden_pares(pb, res, base, minimo)
  opciones <- lapply(seq_len(k), function(i) list(
    codigo = res$opciones$codigo[i], etiqueta = res$opciones$etiqueta[i], puesto = res$opciones$puesto[i],
    promedio = if (fila_publica[i]) round(res$opciones$promedio[i], 4) else NA_real_,
    mediana = if (fila_publica[i]) res$opciones$mediana[i] else NA_real_,
    q1 = if (fila_publica[i]) res$opciones$q1[i] else NA_real_,
    q3 = if (fila_publica[i]) res$opciones$q3[i] else NA_real_,
    gana = pares$gana[[i]]
  ))
  list(base = base, avisos = list(), celdas = celdas,
       orden = list(lugares = as.integer(L), completo = isTRUE(res$completo), opciones = opciones, pares = pares$celdas))
}

#' Preferencia por pares en el tablero: la parte de la base que puso la opción `fila` antes que la `columna`
#'
#' Los valores son los de la lámina (`res$pares`). Mínimo de casos: cada par (a antes que b, b antes que a) es un grupo
#' que suma a lo más la base, así que un lado chico arrastra al otro. `gana` (a cuántas opciones gana cada una) sólo se
#' publica si todos los pares de su fila se publican.
#' @keywords internal
.tablero_orden_pares <- function(pb, res, base, minimo) {
  k <- ncol(pb); if (k < 2L) return(list(celdas = list(), gana = rep(list(NA_integer_), k)))
  rp <- ifelse(is.na(pb), Inf, pb)
  idx <- which(row(diag(k)) != col(diag(k)), arr.ind = TRUE)
  idx <- idx[order(idx[, 1], idx[, 2]), , drop = FALSE]
  n <- vapply(seq_len(nrow(idx)), function(r) as.integer(sum(rp[, idx[r, 1]] < rp[, idx[r, 2]])), integer(1))
  clave <- paste(idx[, 1], idx[, 2])
  grupos <- lapply(which(idx[, 1] < idx[, 2]), function(r) {
    list(idx = c(r, match(paste(idx[r, 2], idx[r, 1]), clave)), total = base)
  })
  estado <- .tablero_aplicar_minimo(n, rep(base, length(n)), minimo, grupos)
  P <- res$pares
  cod <- res$opciones$codigo
  celdas <- lapply(seq_len(nrow(idx)), function(r) {
    pub <- identical(estado[[r]], "publicable")
    list(fila = cod[idx[r, 1]], columna = cod[idx[r, 2]], valor = if (pub) round(P[idx[r, 1], idx[r, 2]], 6) else NA_real_,
         estado = estado[[r]])
  })
  gana <- lapply(seq_len(k), function(a) {
    filas <- which(idx[, 1] == a | idx[, 2] == a)
    if (!all(estado[filas] == "publicable")) return(NA_integer_)
    as.integer(sum(vapply(setdiff(seq_len(k), a), function(b) P[a, b] > P[b, a] + 1e-9, logical(1))))
  })
  list(celdas = celdas, gana = gana)
}
