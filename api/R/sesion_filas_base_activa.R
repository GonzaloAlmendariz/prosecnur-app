# Registros de la base activa para la banda de Procesamiento ("N casos recibidos").
#
# Con varias bases cuenta la activa, la que la banda muestra elegida, y no
# `rp_data`, que puede ser otra: en un estudio de cuatro bases la banda decía
# 52 casos (los de docentes) con estudiantes (172) elegida (2026-12-09). Sin
# `n_filas` de la base activa, como en la carga simple, cuenta `rp_data`; si
# tampoco hay datos leídos, NA.
.sesion_filas_base_activa <- function(rp_data, bases, activa) {
  activa <- as.character(activa %||% "")
  if (length(activa) == 1L && nzchar(activa) && is.list(bases) && !is.null(bases[[activa]])) {
    n <- suppressWarnings(as.integer(bases[[activa]]$n_filas %||% NA_integer_))
    if (length(n) == 1L && !is.na(n)) return(n)
  }
  if (is.data.frame(rp_data)) return(as.integer(nrow(rp_data)))
  NA_integer_
}
