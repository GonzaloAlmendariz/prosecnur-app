# Registros de la base activa para la banda de Procesamiento ("N casos recibidos").
#
# Con varias bases cuenta la activa, la que la banda muestra elegida, y no
# `rp_data`, que puede ser otra: en un estudio de cuatro bases la banda decía
# 52 casos (los de docentes) con estudiantes (172) elegida (2026-12-09). Sin
# `n_filas` de la base activa, como en la carga simple, cuenta `rp_data`; si
# tampoco hay datos leídos, NA. Primero manda la base leída en memoria
# (`rp_data_sources[[activa]]`): `n_filas` es metadato y puede quedar viejo
# tras actualizar las respuestas.
.sesion_filas_base_activa <- function(rp_data, bases, activa, data_sources = NULL) {
  activa <- as.character(activa %||% "")
  if (length(activa) == 1L && nzchar(activa) && is.list(data_sources) && is.data.frame(data_sources[[activa]])) {
    return(as.integer(nrow(data_sources[[activa]])))
  }
  if (length(activa) == 1L && nzchar(activa) && is.list(bases) && !is.null(bases[[activa]])) {
    n <- suppressWarnings(as.integer(bases[[activa]]$n_filas %||% NA_integer_))
    if (length(n) == 1L && !is.na(n)) return(n)
  }
  if (is.data.frame(rp_data)) return(as.integer(nrow(rp_data)))
  NA_integer_
}
