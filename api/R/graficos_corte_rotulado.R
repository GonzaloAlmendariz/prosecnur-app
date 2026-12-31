# El porcentaje de un corte de dos o tres respuestas (Top Two Box) es la suma de sus cifras rotuladas
# ====================================================================================================
#
# ADR 0093: el Top Two Box suma las cifras que el lector ve en la barra ("90 % = 35 % + 55 %"). El Dashboard hace lo mismo
# (`topTwoBox.ts`). Los gráficos que comparan ese porcentaje entre públicos o preguntas (puntos comparativos, brecha, radar,
# panorama, síntesis, series, cuadrantes) redondeaban la suma exacta y la misma cifra salía con un punto de diferencia en dos
# láminas del mismo informe: 66 % en las barras y 67 % en los puntos (DCI, 2026-12-28). Todos pasan ahora por aquí, y
# también la cifra que escriben las tarjetas de diferencias y los hallazgos. Las pruebas de significancia, los intervalos y
# las reglas que eligen preguntas siguen con el valor exacto.

#' Respuestas de un corte que se leen como una suma de cifras rotuladas; con más, el error de redondeo se acumularía
#' @keywords internal
.CORTE_ROTULADO_MAX <- 3L

#' Porcentaje de un corte: la suma de lo que rotula cada respuesta, con los decimales del gráfico
#'
#' @param partes Peso (o casos) de cada respuesta del corte.
#' @param total Peso de todas las respuestas válidas.
#' @param decimales Los que escribe el gráfico. `NULL`: el valor exacto, para pruebas de significancia y reglas.
#' @return Porcentaje de 0 a 100, o `NA` sin denominador.
#' @keywords internal
.pct_del_corte <- function(partes, total, decimales = NULL) {
  if (!is.finite(total) || total <= 0) return(NA_real_)
  p <- 100 * partes / total
  if (is.null(decimales) || length(p) < 2L || length(p) > .CORTE_ROTULADO_MAX) return(sum(p))
  dec <- .radar_mb_decimales(decimales)
  min(100, sum(.pulso_round_half_up(p * 10^dec, 0)) / 10^dec)
}

#' Decimales con que el informe rotula las barras de escala, donde se ve la suma del Top Two Box
#'
#' @param presets Formato del proyecto (`cfg$presets`): solo lo que decidió el analista, así que sin dato son 0.
#' @keywords internal
.corte_decimales_informe <- function(presets) {
  .radar_mb_decimales((as.list(presets)$multi_apiladas %||% list())$decimales)
}

#' Los decimales del informe que se está dibujando; 0 fuera de un render (viajan con la regla: `.sig_arg_job`)
#' @keywords internal
.corte_decimales_vigentes <- function() {
  .radar_mb_decimales((getOption("prosecnur.sig_informe", NULL) %||% list())$decimales)
}

#' Pone los decimales del informe en el contexto del render; con 0, el contexto (y la huella de la miniatura) no cambia
#' @keywords internal
.corte_decimales_en_contexto <- function(ctx, decimales) {
  if (is.list(ctx) && .radar_mb_decimales(decimales) > 0L) ctx$decimales <- .radar_mb_decimales(decimales)
  ctx
}

#' La cifra que se lee de un indicador (0 a 100): la de un corte derivado suma lo rotulado de sus respuestas
#'
#' @param ind Indicadores de `.sig_indicadores()`; el derivado declara sus respuestas en `ind$derivadas`. En una respuesta
#'   múltiple el corte es la unión de sus opciones y no una suma: va su valor exacto, como el de una sola respuesta.
#' @param nombre Columna del indicador. @param w Pesos. @param en Casos que cuentan (un grupo del cruce).
#' @param decimales Los de las barras del informe: la suma se lee con ellos aunque la tarjeta escriba un entero.
#' @keywords internal
.sig_pct_leido <- function(ind, nombre, w = ind$w %||% rep(1, nrow(ind$Y)), en = TRUE, decimales = .corte_decimales_vigentes()) {
  y <- ind$Y[, nombre]; ok <- en & !is.na(y) & w > 0
  if (!any(ok)) return(NA_real_)
  partes <- if (!identical(ind$tipo, "sm")) ind$derivadas[[nombre]]
  if (length(partes) < 2L) return(100 * sum(w[ok] * y[ok]) / sum(w[ok]))
  .pct_del_corte(vapply(partes, function(p) sum(w[ok] * (ind$Y[ok, p] %in% 1)), numeric(1)), sum(w[ok]), decimales)
}
