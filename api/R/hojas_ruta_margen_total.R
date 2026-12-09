# Margen total del diseño con el reparto real entre distritos (evaluación funcional del 09-12-2026).
#
# El margen total se calculaba como si la muestra fuera aleatoria simple sobre la población de todos los
# distritos: z · √(deff · pq / n) · √((N − n)/(N − 1)). Eso sólo vale cuando el reparto es proporcional a la
# población. Con piso por distrito, reparto igualitario o intermedio, o N escrito por distrito, la muestra deja
# de ser autoponderada y el estimador del total pondera cada distrito por su peso W_h = N_h / N. Su varianza es
# la del muestreo estratificado (Cochran 1977, 5.6; Lohr 2019, 3.3):
#
#   V = Σ W_h² · deff_h · p q · (1 − f_h) / n_h,     e = z · √V
#
# con f_h = n_h / N_h cuando se aplica la corrección por población finita (en la forma (N_h − n_h)/(N_h − 1),
# igual que el margen por distrito). Ejemplo: distritos de 900,000 y 100,000 personas con 192 entrevistas cada
# uno (reparto igualitario) dan ±6.4 %, no el ±5.0 % que publicaba la fórmula simple.
#
# Con reparto proporcional y un solo deff la fórmula da casi lo mismo que la simple (sólo difiere por el
# redondeo a rutas completas). Un distrito con población y sin entrevistas deja el total sin estimar (NA): ese
# distrito ya aparece como "Falta N" en la tabla. Con estrato provincia (ADR 0131) los distritos se sortean y
# no todos entran, así que se conserva la fórmula simple, que es la del diseño en una etapa por manzana.

#' Margen total con el reparto por distrito.
#'
#' @param cfg Config normalizada (para saber si rige el estrato provincia).
#' @param poblacion Población de cada distrito (la misma base que reparte).
#' @param n_h Entrevistas asignadas a cada distrito.
#' @param ubigeos Ubigeo de cada distrito (para el deff y el margen que se ajustan por distrito).
#' @param poblacion_total,n_total Población y N totales, para la fórmula simple cuando no hay reparto.
#' @param params `cfg$sample_size`.
#' @return Margen como proporción, o NA si no se puede estimar.
#' @noRd
hojas_ruta_margen_total <- function(cfg, poblacion, n_h, ubigeos, poblacion_total, n_total, params) {
  N_h <- pmax(0, as.numeric(poblacion))
  n_h <- pmax(0, as.numeric(n_h))
  N_h[is.na(N_h)] <- 0
  n_h[is.na(n_h)] <- 0
  simple <- function() .hojas_ruta_margin_error(poblacion_total, n_total, params)
  if (hojas_ruta_estrato_vigente(cfg) || length(N_h) <= 1L || length(n_h) != length(N_h)) return(simple())
  N <- sum(N_h)
  if (N <= 0 || sum(n_h) <= 0) return(NA_real_)
  if (any(n_h <= 0 & N_h > 0)) return(NA_real_)
  # El margen por distrito ya trae z, deff_h y la corrección finita: e_h = z · √(deff_h · pq / n_h) · fpc_h.
  # Entonces V = Σ W_h² · (e_h / z)² y e = √(Σ W_h² · e_h²).
  e_h <- vapply(seq_along(N_h), function(i) {
    if (N_h[[i]] <= 0) return(0)
    .hojas_ruta_margin_error(N_h[[i]], n_h[[i]], params, ubigeo = ubigeos[[i]])
  }, numeric(1))
  if (anyNA(e_h)) return(NA_real_)
  W <- N_h / N
  sqrt(sum(W^2 * e_h^2))
}
