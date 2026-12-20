# Tope de las barras de una escala sobre su leyenda (auditoría de desbordes, 2026-12-19).
#
# Con seis públicos bajo una sola afirmación, el piso de grosor y el aire de las cifras chicas (M1) suman más alto del
# que deja la lámina, y la afirmación sola no se puede partir: la última barra ("Empleadores") quedaba debajo de una
# leyenda de dos filas. Si el bloque no cabe sobre la leyenda, se aprieta (grosor, paso y separación) hasta que quepa.

#' La `y` más baja a la que puede llegar la última barra de una escala sin tocar su leyenda
#'
#' Es la misma cuenta con la que `.lam_leyenda` coloca la leyenda: su piso (`.lam_piso_leyenda`) y, con varias filas,
#' 0.3 in por fila sobre la línea de "Base:" y lo que el pie reserve encima.
#' @param k_ley Filas de la leyenda.
#' @param leyenda `FALSE` cuando el bloque no dibuja leyenda: no hay tope.
#' @keywords internal
.lam_escala_tope_barras <- function(k_ley, leyenda = TRUE) {
  if (!isTRUE(leyenda)) return(Inf)
  piso <- .lam_piso_leyenda()
  k <- max(1L, as.integer(k_ley))
  if (k > 1L) piso <- min(piso, .std_geom("base_y") - getOption("prosecnur.lam_reserva_pie", 0) - 0.02 - 0.3 * k)
  # Prueba con Acreditación (2026-12-20): con 0.06 in la leyenda quedaba pegada a la última barra; 0.14 in la separa.
  piso - 0.14
}

#' Aprieta un bloque de escala que no cabe sobre su leyenda
#'
#' @param medir Función sin argumentos que devuelve el alto del bloque con los valores actuales de `estado`.
#' @param estado Lista con `g`, `fila`, `gap` y `extra_gap`.
#' @param tope Alto disponible desde el arranque del bloque.
#' @return `estado` apretado (igual si ya cabía). La barra no baja de 0.24 in ni del piso declarado.
#' @keywords internal
.lam_escala_apretar_al_tope <- function(estado, medir, tope) {
  if (!is.finite(tope) || tope <= 0) return(estado)
  for (it in seq_len(20L)) {
    alto <- medir(estado)
    if (alto <= tope) break
    f_ <- max(0.85, tope / alto)
    # Primero adelgaza la barra (sin bajar del piso declarado, N1) y conserva el aire de las cifras chicas; sólo si la
    # barra ya está en su piso cede el aire.
    piso <- max(0.24, .std_piso_escala_in())
    g_nuevo <- max(piso, min(estado$g, estado$g * f_))
    if (g_nuevo < estado$g - 1e-6) {
      estado$fila <- estado$fila - (estado$g - g_nuevo); estado$g <- g_nuevo
    } else {
      estado$fila <- max(estado$g + 0.04, estado$fila * f_)
      estado$gap <- estado$gap * f_
      estado$extra_gap <- estado$extra_gap * f_
    }
  }
  estado
}

#' La `y` más alta a la que puede arrancar un bloque cuyo encabezado va `sobre` pulgadas encima de su primera fila
#'
#' El tema de una escala con un solo tema y varios públicos se escribe sobre la primera barra, fuera de la zona de datos.
#' Con un título de tres líneas y subtítulo, ese encabezado caía sobre el subtítulo. `.lam_con_titulo` deja dicho dónde
#' termina el bloque del título (`prosecnur.lam_titulo_fondo`).
#' @keywords internal
.lam_escala_y_bajo_titulo <- function(sobre) {
  fondo <- suppressWarnings(as.numeric(getOption("prosecnur.lam_titulo_fondo", NA))[1])
  if (length(fondo) != 1L || is.na(fondo)) return(-Inf)
  fondo + 0.08 + sobre
}
