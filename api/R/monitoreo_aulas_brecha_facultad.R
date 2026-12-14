# monitoreo_aulas_brecha_facultad.R — cuánto le falta a una facultad, UNA
# regla para el tablero y para el libro. Unidad A4 del loop de mejora
# estética y técnica (2026-09-08).
#
# ADR 0079: la cuota es por facultad Y por sexo, y no se compensa entre
# celdas — pasarse en mujeres no cubre lo que falta en hombres. El tablero
# (`.monitoreo_aulas_avance_cuota()`) ya sumaba lo que falta en cada celda; el
# libro (`.calaf_avance_por_facultad()`, hoja «Avance de campo» del xlsx y del
# Sheets) restaba el neto. Con un sexo pasado de su cuota, la misma facultad
# decía «faltan 1» en la hoja y «faltan 3» en la app. Medido el 07/09
# coincidían (2.288 en las 15 facultades) sólo porque ninguna celda sobraba
# todavía.

#' Lo que le falta a UNA celda, que es el ladrillo de la regla.
#'
#' Se expone aparte porque tres superficies necesitan la misma cuenta por celda
#' —la brecha de la fila, el déficit por sexo que se publica al lado, y la
#' bandera de «alguna celda no cierra»— y tenerla escrita tres veces es cómo se
#' llega a que discrepen.
#'
#' @param target cuota de la celda.
#' @param observed lo conseguido en la celda; ausente observa 0.
#' @param redondear si `TRUE`, techo por celda (ver el aviso de
#'   [monitoreo_aulas_brecha_facultad()] sobre el redondeo).
#' @return número no negativo, o `NA` si la celda no trae cuota finita.
#' @keywords internal
monitoreo_aulas_brecha_celda <- function(target, observed = 0, redondear = FALSE) {
  tg <- suppressWarnings(as.numeric(target %||% NA))[1]
  if (!is.finite(tg)) return(NA_real_)
  ob <- suppressWarnings(as.numeric(observed %||% 0))[1]
  if (!is.finite(ob)) ob <- 0
  # El `1e-9` es del bloque del tablero y existe por el coma flotante: una
  # cuota de 21 contra 21 logrado daba `ceiling(1e-16)` = 1, y la celda se
  # publicaba corta por una respuesta que sí estaba.
  if (isTRUE(redondear)) return(max(0, ceiling(tg - ob - 1e-9)))
  max(0, tg - ob)
}

#' La brecha de una facultad contra su cuota.
#'
#' @section El redondeo, que todavía no es uno:
#' `redondear_celda` existe para no cambiar ninguna cifra publicada al unificar.
#' El tablero (`avance_cuota`) y el libro suman las faltas **sin redondear**; la
#' tabla `avance_por_facultad` del dashboard aplicaba techo **por celda**. Con
#' cuotas fraccionarias —y lo son: `.mac_brecha()` ya las trata así— las dos
#' cuentas pueden diferir hasta en 1 por celda, así que ya hay una divergencia
#' en las cifras y no sólo en el código. Unificar la implementación es el paso
#' que la deja VISIBLE; cuál de los dos redondeos gana es una decisión de
#' producto y se toma aparte.
#'
#' @param cuota la cuota de la facultad (personas).
#' @param conseguidas lo conseguido en total.
#' @param celdas lista de celdas de sexo, cada una `list(target, observed)`;
#'   se consideran sólo las que traen `target` finito; un `observed` ausente
#'   observa 0. Sin celdas útiles, la brecha es el neto `cuota − conseguidas`.
#'   Las conseguidas que no caen en ninguna celda se descuentan de la suma de
#'   faltas, sin bajar del neto.
#' @param redondear_celda techo por celda antes de sumar.
#' @param sin_celda_cubre si las conseguidas sin celda (sin sexo) descuentan de
#'   la suma de faltas. `TRUE` por defecto (ADR 0079); un estudio que mide por lo
#'   que declara el alumno lo apaga y la brecha es la suma de las celdas.
#' @return número no negativo, o `NA` sin cuota.
#' @keywords internal
monitoreo_aulas_brecha_facultad <- function(cuota, conseguidas, celdas = list(),
                                            redondear_celda = FALSE,
                                            sin_celda_cubre = TRUE) {
  cuota <- suppressWarnings(as.numeric(cuota %||% NA))[1]
  if (!is.finite(cuota)) return(NA_real_)
  conseguidas <- suppressWarnings(as.numeric(conseguidas %||% 0))[1]
  if (!is.finite(conseguidas)) conseguidas <- 0
  faltas <- vapply(celdas %||% list(), function(c) {
    if (!is.list(c)) return(NA_real_)
    monitoreo_aulas_brecha_celda(c$target %||% NA, c$observed %||% 0,
                                 redondear = redondear_celda)
  }, numeric(1))
  neto <- max(0, cuota - conseguidas)
  utiles <- is.finite(faltas)
  if (!any(utiles)) return(neto)
  # Las conseguidas que no caen en ninguna celda (efectivas sin sexo) siguen
  # siendo de la facultad: pueden cubrir cualquier celda, así que se descuentan
  # de la suma de faltas. Nunca se baja del neto: lo que falta a la facultad
  # entera no lo tapa un reparto por celdas.
  observadas <- vapply(celdas[utiles], function(c) {
    o <- suppressWarnings(as.numeric(c$observed %||% 0))[1]
    if (is.finite(o)) o else 0
  }, numeric(1))
  #
  # **Salvo que el estudio diga que no** (`sin_celda_cubre = FALSE`, opción
  # `sin_sexo_cubre`): quien no declaró sexo no está en ninguna celda y no cubre
  # ninguna. La brecha es entonces la suma de lo que falta en cada celda, que es
  # lo que cuenta el libro de seguimiento de UNSA.
  if (!isTRUE(sin_celda_cubre)) return(sum(faltas[utiles]))
  sin_celda <- max(0, conseguidas - sum(observadas))
  max(neto, sum(faltas[utiles]) - sin_celda)
}
