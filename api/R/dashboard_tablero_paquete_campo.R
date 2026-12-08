# Periodo de campo del estudio en el paquete del tablero (ADR 0151 §10; contrato E3, sección 16).
#
#   indice.resumen.campo   {inicio, fin} (AAAA-MM-DD): la ventana de campo que declara la Ficha
#                          del estudio. Viaja en todo paquete publicado (zip y HTML único, que
#                          incrusta el mismo indice.json), tenga o no el tablero una escena de
#                          cierre o de metodología; así el visor la muestra con la identidad del
#                          estudio. Sin ventana declarada, la clave no viaja: no hay texto de
#                          reemplazo ni se deduce.
#
# Sale de la pieza `campo` de la ficha técnica única (`.estudio_ficha_campo`,
# estudio_ficha_tecnica.R), la misma que lee la ficha técnica del tablero. Solo viaja si la
# pieza es la declarada (`fuente = "ficha_estudio"`): el periodo que la ficha deduce de la
# fecha de Monitoreo no es una declaración del estudio y sigue llegando solo por ficha.json.
# Nivel: el estudio (no depende de la base ni del filtro del lector).

#' Ventana de campo declarada por el estudio, o NULL si no la declara
#'
#' @param s Sesión (o el snapshot que siembra el worker del paquete).
#' @return `list(inicio, fin)` con fechas AAAA-MM-DD, o NULL.
#' @keywords internal
.tablero_paquete_campo <- function(s) {
  if (is.null(s)) return(NULL)
  # Con la ventana declarada la pieza no mira la base; sin ella, lo deducido no viaja aquí.
  pieza <- .estudio_ficha_campo(s, NULL)
  if (is.null(pieza$valor) || !isTRUE(pieza$declarado) || !identical(pieza$fuente, "ficha_estudio")) return(NULL)
  list(inicio = pieza$valor$inicio, fin = pieza$valor$fin)
}
