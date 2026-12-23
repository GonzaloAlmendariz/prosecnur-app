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

#' La `y` más baja a la que puede ir la leyenda de la lámina, sobre "Base:" y sobre lo que reserve el pie
#'
#' Una leyenda de varias filas sube 0.3 in por fila (`.lam_leyenda`). Una afirmación con ocho o nueve públicos puede bajarla
#' un poco más (`prosecnur.lam_piso_leyenda_extra`, lamina_escala_muchos_publicos.R), hasta 0.35 in sobre "Base:".
#' @param k Filas de la leyenda.
#' @keywords internal
.lam_piso_leyenda <- function(k = 1L) {
  reserva <- getOption("prosecnur.lam_reserva_pie", 0)
  piso <- .std_geom("base_y") - .std_comp("llenar", "piso_leyenda") - reserva - 0.3 * max(0L, as.integer(k)[1] - 1L)
  extra <- suppressWarnings(as.numeric(getOption("prosecnur.lam_piso_leyenda_extra", 0))[1])
  if (is.na(extra) || extra <= 0) return(piso)
  max(piso, min(piso + extra, .std_comp("pie", "base_y") - 0.35 - reserva))
}

#' Filas que ocupa la leyenda de una escala en su lámina (la cuenta de `.lam_leyenda`)
#' @keywords internal
.lam_escala_filas_leyenda <- function(espec) {
  labels <- tryCatch(espec$categorias$rotulo[espec$leyenda], error = function(e) NULL)
  if (!length(labels)) return(1L)
  length(.lam_leyenda_plan_lamina(labels, (.std_geom("ancho") - .std_reserva_derecha()) / 2, .std_pt("leyenda_escala"))$filas)
}
