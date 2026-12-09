# Margen del total cuando cada estrato se dimensiona por separado (evaluación funcional del 09-12-2026).
#
# En la matriz territorio × servicio cada territorio recibe el n de su propio margen, así que un territorio
# chico lleva casi el mismo n que uno grande y la muestra no es autoponderada. El margen del total se
# publicaba con la fórmula del MAS sobre ΣN: con N = (10 000, 1 000), e = 5 % y n = (370, 278) daba ±3.7 %,
# cuando el estimador del total (que pondera cada territorio por W_h = N_h / N) tiene ±4.6 %.
#
# Varianza del estratificado (Cochran 1977, 5.6): V = Σ W_h² S_h² (1 − f_h) / n_h. El margen de cada
# estrato ya es e_h = z · √(S_h² (1 − f_h) / n_h), así que el del total es e = √(Σ W_h² e_h²).

#' Margen del total a partir del margen de cada estrato.
#' @param estratos Lista de estratos con `N` y `precision_e` (margen del estrato como proporción).
#' @return Margen del total, o NA si algún estrato con población no tiene margen.
#' @noRd
.cm_margen_total_estratificado <- function(estratos) {
  if (!length(estratos)) return(NA_real_)
  N_h <- vapply(estratos, function(e) as.numeric(e$N %||% 0), numeric(1))
  e_h <- vapply(estratos, function(e) suppressWarnings(as.numeric(e$precision_e %||% NA)), numeric(1))
  N_h[!is.finite(N_h) | N_h < 0] <- 0
  if (sum(N_h) <= 0) return(NA_real_)
  con_pob <- N_h > 0
  if (any(!is.finite(e_h[con_pob]))) return(NA_real_)
  W <- N_h / sum(N_h)
  sqrt(sum((W^2 * e_h^2)[con_pob]))
}
