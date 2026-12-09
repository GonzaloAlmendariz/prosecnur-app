# N calculado que cumple el margen total con el reparto real (propuesta P1 de la evaluación del 09-12-2026).
#
# El N recomendado era el mayor entre el N del margen total con la fórmula simple y la suma de los mínimos por
# distrito. Con piso por distrito o reparto igualitario o intermedio la muestra deja de ser autoponderada y el
# margen total, medido con el reparto real (`hojas_ruta_margen_total`, Cochran 5.6), podía quedar por encima del
# objetivo: la app lo avisaba (W_TOTAL_MARGIN_HIGH) con un N que ella misma había recomendado. Ahora el N
# calculado sube de a una ruta, repartida igual que el N usado, hasta que el margen total cumple el objetivo.
# Con estrato provincia (ADR 0131) rige la fórmula simple y el N no se toca.

#' N recomendado que cumple el margen total con el reparto por distrito.
#'
#' @param n0 N recomendado de partida (múltiplo de la ruta).
#' @param cfg Config normalizada.
#' @param poblacion,ubigeos Población y ubigeo de cada distrito (la base que reparte).
#' @param n_min Mínimo por distrito (múltiplo de la ruta).
#' @param ruta Entrevistas por ruta.
#' @param params `cfg$sample_size`.
#' @param tope Máximo de rutas que se suman (resguardo).
#' @return El N, igual a `n0` si ya cumple o si no se puede estimar.
#' @noRd
hojas_ruta_n_cumple_margen <- function(n0, cfg, poblacion, ubigeos, n_min, ruta, params, tope = 5000L) {
  n0 <- as.integer(n0)
  if (hojas_ruta_estrato_vigente(cfg) || length(poblacion) <= 1L || is.na(n0) || n0 <= 0L || ruta <= 0L) return(n0)
  objetivo <- as.numeric(params$margin_total)
  total <- sum(poblacion, na.rm = TRUE)
  piso <- isTRUE(params$enforce_district_floor)
  modo <- params$allocation_mode %||% "proportional"
  margen_con <- function(n) {
    rutas <- as.integer(n / ruta)
    pisos <- if (piso && n >= sum(n_min)) floor(n_min / ruta) else rep(0L, length(poblacion))
    if (sum(pisos) > rutas) pisos <- rep(0L, length(poblacion))
    n_h <- as.integer(.hojas_ruta_allocate_by_mode(poblacion, rutas, modo, pisos) * ruta)
    hojas_ruta_margen_total(cfg, poblacion, n_h, ubigeos, total, n, params)
  }
  n <- n0
  for (i in seq_len(tope)) {
    m <- margen_con(n)
    if (is.na(m) || m <= objetivo + 1e-9 || n + ruta > total) return(as.integer(n))
    n <- n + as.integer(ruta)
  }
  as.integer(n0)
}
