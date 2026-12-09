# Tope de la cuota de aulas en las aulas que tiene el estrato (decisión de Gonzalo, 09-12-2026).
#
# `.cm_aulas_quota_by_stratum` reparte el n de aulas por la masa de elegibles. Una facultad con pocas aulas
# grandes podía recibir más aulas que las que tiene: con FAC1 de 3 aulas de 40 alumnos y FAC2 de 12 aulas de
# 5, seis aulas se repartían (4, 2). La selección recortaba la cuota a las 3 aulas de FAC1 y la cuarta se
# perdía (la Auditoría sólo avisaba "Cuota no factible"): salían 5 titulares en vez de 6. El sobrante pasa ahora a los estratos que todavía tienen
# aulas, por mayor diferencia entre la cuota cruda y la asignada (el mismo criterio del reparto original).
# Sin estratos topados el reparto no cambia.

#' @param q Cuota entera por estrato. @param raw Cuota cruda (proporcional). @param strata Estratos en orden.
#' @param df Marco de aulas con la columna `stratum`.
#' @return Cuota entera con tope en las aulas de cada estrato.
#' @noRd
.cm_aulas_cuota_tope_aulas <- function(q, raw, strata, df) {
  q <- as.integer(q)
  capacidad <- vapply(strata, function(st) sum(df$stratum == st, na.rm = TRUE), integer(1))
  sobrante <- sum(pmax(0L, q - capacidad))
  if (sobrante <= 0L) return(q)
  q <- pmin(q, capacidad)
  while (sobrante > 0L) {
    libres <- which(q < capacidad)
    if (!length(libres)) break
    add <- libres[which.max((raw - q)[libres])]
    q[add] <- q[add] + 1L
    sobrante <- sobrante - 1L
  }
  as.integer(q)
}

#' Estratos cuya cuota proporcional pasaba de sus aulas y quedaron topados (para el aviso de la Auditoría).
#' @noRd
.cm_aulas_estratos_topados <- function(aula_frame, n_aulas, quotas) {
  if (!length(quotas) || !nrow(aula_frame)) return(character(0))
  n_total <- min(nrow(aula_frame), max(1L, .cm_aulas_int(n_aulas, 1L)))
  w <- vapply(names(quotas), function(st) sum(aula_frame$eligible_n[aula_frame$stratum == st], na.rm = TRUE), numeric(1))
  w[!is.finite(w) | w <= 0] <- 1
  capacidad <- vapply(names(quotas), function(st) sum(aula_frame$stratum == st), integer(1))
  crudo <- n_total * w / sum(w)
  names(quotas)[floor(crudo + 1e-9) > capacidad & as.integer(quotas) >= capacidad]
}
