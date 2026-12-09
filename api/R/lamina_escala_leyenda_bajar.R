# G8 (Gonzalo, 2026-12-09): cuando una escala por público llena la lámina, su última barra puede rozar la leyenda. El
# diseño no cambia (la barra conserva el grosor del resto del informe): el analista baja la leyenda con "Bajar la leyenda"
# del gráfico (`leyenda_bajar_in` de la multiapilada, que llega al graficador como `leyenda_desplazamiento_in`). Quitar el subtítulo casi no da alto (0.04 in en el recetario):
# la zona de datos ya empieza bajo el título.

#' La `y` de la leyenda de la escala con lo que el analista pidió bajarla, sin pisar la línea de la base
#' @param y La `y` que la lámina calculó para la leyenda.
#' @keywords internal
.lam_leyenda_bajada <- function(y) {
  dy <- suppressWarnings(as.numeric(getOption("prosecnur.lam_leyenda_bajar_in", 0))[1])
  if (length(dy) != 1L || is.na(dy) || !is.finite(dy) || dy <= 0) return(y)
  # La leyenda ocupa 0.3 in: termina al menos 0.05 in sobre la línea de «Base:» del pie (`pie.base_y`), y sobre lo que
  # el pie reserve encima (una base de dos líneas, `prosecnur.lam_reserva_pie`).
  tope <- .std_comp("pie", "base_y") - 0.35 - getOption("prosecnur.lam_reserva_pie", 0)
  max(y, min(y + dy, tope))
}
