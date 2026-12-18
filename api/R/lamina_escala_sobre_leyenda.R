# lamina_escala_sobre_leyenda.R — la última barra de una escala no baja a la franja de la leyenda.
#
# La leyenda de la escala se dibuja como mucho en `.lam_piso_leyenda()`. Con seis públicos, el piso de grosor y el aire
# mínimo entre cifras chicas (`evitar_cont`), el bloque podía medir más que el alto hasta ese piso: la partición lo daba
# por bueno con una cuenta más holgada y la última barra quedaba debajo de la leyenda (informe de Acredita, láminas con
# seis públicos). Aquí, si el bloque ya compuesto se pasa, se le quita aire entre filas y entre temas, nunca grosor de
# barra, hasta que quepa.

#' Ajusta el aire del bloque de escala para que su fondo quede sobre la leyenda
#'
#' @param ta Resultado de `.lam_escala_temas_aire()` (alto `alto` y relleno `pad`).
#' @param temas_aire `function(fila, gaps)` que recompone el bloque con otro paso de fila y otro aire entre temas.
#' @param fila,g,gaps Paso de fila, grosor de barra y aire entre temas con que se compuso `ta`.
#' @param ytop Borde superior del bloque.
#' @param fondo Hasta dónde puede bajar el bloque (tope de la leyenda menos su aire); `Inf` sin leyenda.
#' @return `ta`, recompuesto si hacía falta.
#' @keywords internal
.lam_escala_sobre_leyenda <- function(ta, temas_aire, fila, g, gaps, ytop, fondo) {
  if (!is.finite(fondo) || ytop + ta$pad + ta$alto <= fondo + 1e-3) return(ta)
  for (k in seq(0.95, 0.3, by = -0.05)) {
    nuevo <- temas_aire(g + (fila - g) * k, gaps * k)
    if (ytop + nuevo$pad + nuevo$alto <= fondo + 1e-3) return(nuevo)
    ta <- nuevo
  }
  ta
}
