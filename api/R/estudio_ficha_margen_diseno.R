# Margen logrado de la ficha técnica según el diseño de la muestra (decisión D5 de la revisión metodológica, 2026-12-19).
#
# - Muestra no probabilística (censo, barrido, cuotas, conveniencia, lista entregada por el cliente): no hay error de
#   muestreo que publicar (AAPOR, 2016). La ficha dice por qué no lo trae.
# - Muestra por conglomerados (aulas, manzanas): el margen lleva el efecto de diseño que Cálculo de muestra supuso; sin él
#   no se publica, porque el de aleatorio simple sale más chico que el real.
# - Muestra probabilística sin conglomerado, o diseño sin declarar: el cálculo de siempre.
#
# El diseño sale de la misma función que elige la prueba de diferencias (`.sig_diseno_del_estudio`).

#' Margen logrado con el diseño del estudio
#'
#' @param clase "conglomerados", "probabilistico", "no_probabilistico" o NULL (sin declarar).
#' @param deff_diseno Pieza `deff_diseno` de la ficha (por componente) o `list(motivo)`.
#' @return Pieza de la ficha o `list(motivo)`.
#' @keywords internal
.estudio_ficha_margen_segun_diseno <- function(clase, confianza, casos, n_eff, universo, deff_diseno) {
  if (identical(clase, "no_probabilistico")) {
    return(list(motivo = "La muestra no es probabilística: no se publica un margen de error de muestreo."))
  }
  if (identical(clase, "conglomerados")) {
    d <- vapply((deff_diseno$valor %||% list()), function(x) as.numeric(x$valor %||% NA_real_), numeric(1))
    d <- d[is.finite(d) & d >= 1]
    if (!length(d)) {
      return(list(motivo = paste0("La muestra es por conglomerados y Cálculo de muestra no declara el efecto de diseño: ",
                                  "el margen de aleatorio simple saldría más chico que el real y no se publica.")))
    }
    deff <- max(d)
    out <- .estudio_ficha_margen_logrado(confianza, casos, n_eff / deff, universo)
    if (!is.null(out$valor)) {
      out$valor$deff_diseno <- deff
      out$definicion <- paste0(out$definicion, " Con el efecto de diseño de los conglomerados que supuso Cálculo de muestra (",
                               format(round(deff, 2), nsmall = 1), ").")
    }
    return(out)
  }
  .estudio_ficha_margen_logrado(confianza, casos, n_eff, universo)
}
