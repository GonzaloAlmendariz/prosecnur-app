# lamina_titulo_largo.R — un título de más de cuatro líneas se achica antes de empujar el gráfico.
#
# Hallazgo del hilo de robustez (2026-12-09): con una pregunta de unos 600 caracteres como título, la lámina salía con
# 10 u 11 líneas a 24 pt y el gráfico quedaba diminuto debajo. Hasta cuatro líneas el título va al cuerpo del estándar,
# como siempre. Más allá, baja de punto en punto hasta que entra en cuatro líneas o llega a 16 pt; a 16 pt, un título
# aún más largo sigue entero (no se recorta texto del analista) y el aviso de título largo (K12b) se mantiene.

LAM_TITULO_MAX_LINEAS <- 4L
LAM_TITULO_PT_MIN <- 16

#' El cuerpo del título de la lámina, en puntos
#' @keywords internal
.lam_titulo_pt <- function(titulo, ancho = .lam_titulo_ancho()) {
  base <- getOption("prosecnur.lam_titulo_pt") %||% .std_pt("titulo")   # la lámina de texto trae el suyo (lamina_texto.R)
  t <- trimws(as.character(titulo %||% "")[1])
  if (is.na(t) || !nzchar(t)) return(base)
  pt <- base
  while (pt > LAM_TITULO_PT_MIN && .lam_lineas_tinta(t, ancho, pt, TRUE) > LAM_TITULO_MAX_LINEAS) pt <- pt - 1
  pt
}
