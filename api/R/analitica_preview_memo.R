# Memoria de las vistas previas de Frecuencias y Cruces.
#
# Cada visita a esas pestañas recalculaba todas las tablas (unos 2 s en la práctica de la Sesión 3, con 172 casos) aunque
# la base y la configuración no hubieran cambiado. El cálculo es una función pura de sus entradas ya preparadas (la
# base revisada, el instrumento, las secciones y las opciones), así que se recuerda por la firma de esas entradas: si
# cambia un dato, un peso, una sección o una variable de cruce, la firma cambia y se vuelve a calcular. Las advertencias
# del motor se guardan con el resultado y se repiten en cada lectura, para que los avisos de la vista no dependan de si
# hubo cálculo.

.ANALITICA_PREVIEW_MEMO_MAX <- 6L

#' Calcula `calcular()` o devuelve el resultado guardado para la misma firma de `entradas`.
#' @keywords internal
.analitica_preview_memo <- function(sid, tipo, entradas, calcular) {
  firma <- tryCatch(digest::digest(list(tipo, entradas), algo = "xxhash64"), error = function(e) NULL)
  s <- if (is.null(firma)) NULL else session_get(sid, required = FALSE)
  if (is.null(s)) return(calcular())
  memo <- s$analitica_preview_memo %||% list()
  hit <- memo[[firma]]
  if (is.list(hit)) {
    for (w in hit$avisos) warning(w, call. = FALSE)
    return(hit$valor)
  }
  avisos <- character(0)
  valor <- withCallingHandlers(calcular(), warning = function(w) {
    avisos <<- c(avisos, conditionMessage(w))
  })
  memo[[firma]] <- list(valor = valor, avisos = avisos)
  if (length(memo) > .ANALITICA_PREVIEW_MEMO_MAX) memo <- utils::tail(memo, .ANALITICA_PREVIEW_MEMO_MAX)
  session_set_cache(sid, "analitica_preview_memo", memo)
  valor
}
