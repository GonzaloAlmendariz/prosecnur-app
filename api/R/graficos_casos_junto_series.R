# graficos_casos_junto_series.R — "Casos junto al porcentaje" en barras agrupadas con una serie por grupo
#
# Con barras divididas por un cruce (Sexo, por ejemplo) cada serie es un grupo con su propia base. "Sólo en grupos
# chicos" se decide por serie: un grupo de 6 casos lleva "33% (2)" aunque el total del gráfico sea 171, y los grupos
# grandes siguen sin casos. Los casos se cuentan sin ponderar, como en graficos_casos_junto.R.

#' Base en casos de cada serie de un `df_long` de barras agrupadas (`.col_pct`, `.valor_raw_plot`, `.n_label_val`)
#'
#' El informe la trae contada de la base (`.base_serie`), que es lo único válido con ponderador. Sin ella se despeja: en
#' opción única los porcentajes de una serie suman 1 y la base es la suma de sus casos. En opción múltiple no suman 1 y sale de las categorías con casos: suma de casos / suma de proporciones.
#' @return Vector con nombre (`.col_pct`) de bases; `NA` donde no se puede leer.
#' @keywords internal
.casos_junto_base_por_serie <- function(df_long) {
  if (".base_serie" %in% names(df_long)) {
    v <- !duplicated(as.character(df_long$.col_pct))
    return(stats::setNames(as.numeric(df_long$.base_serie[v]), as.character(df_long$.col_pct[v])))
  }
  if (!all(c(".col_pct", ".valor_raw_plot", ".n_label_val") %in% names(df_long))) return(numeric(0))
  series <- unique(as.character(df_long$.col_pct))
  stats::setNames(vapply(series, function(s) {
    d <- df_long[as.character(df_long$.col_pct) == s, , drop = FALSE]
    n <- suppressWarnings(as.numeric(d$.n_label_val)); p <- suppressWarnings(as.numeric(d$.valor_raw_plot))
    ok <- is.finite(n) & is.finite(p)
    if (!any(ok)) return(NA_real_)
    if (abs(sum(p[ok]) - 1) <= 0.02) return(sum(n[ok]))
    k <- ok & p > 0 & n > 0
    if (!any(k)) return(NA_real_)
    round(sum(n[k]) / sum(p[k]))   # la proporción llega redondeada: sumar antes de dividir no pierde un caso
  }, numeric(1)), series)
}

#' Qué series llevan sus casos junto al porcentaje cuando el gráfico no lo decide y el informe dice "Sólo en grupos
#' chicos"
#'
#' @param propio Decisión del gráfico (`mostrar_n_en_etiquetas`): TRUE o FALSE manda y devuelve `NULL`.
#' @return `NULL` si no aplica (decide el gráfico, el ajuste es "siempre" o "nunca", o ningún grupo es chico); si no,
#'   los `.col_pct` de los grupos chicos.
#' @keywords internal
.casos_junto_series_chicas <- function(df_long, propio = NA) {
  if (length(propio) && !is.na(propio[1])) return(NULL)
  r <- .casos_junto_vigente()
  if (!identical(r$cuando, "menos")) return(NULL)
  base <- .casos_junto_base_por_serie(df_long)
  chicas <- names(base)[is.finite(base) & base > 0 & base < r$umbral]
  if (!length(chicas)) NULL else chicas
}
