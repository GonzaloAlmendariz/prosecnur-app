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
#' @return `estado` apretado (igual si ya cabía). Cede primero el aire sobrante; la barra no baja de 0.24 in ni del piso declarado.
#' @keywords internal
.lam_escala_apretar_al_tope <- function(estado, medir, tope) {
  if (!is.finite(tope) || tope <= 0) return(estado)
  for (it in seq_len(20L)) {
    alto <- medir(estado)
    if (alto <= tope) break
    f_ <- max(0.85, tope / alto)
    # Orden (Gonzalo, 2026-12-22, Acreditación p27: barras de 0.61 cm en filas de 2.1 cm): 1) cede el aire que sobra
    # sobre el de las cifras chicas; 2) adelgaza la barra hasta el piso del estándar (1.12 cm), aunque el informe
    # declare uno más bajo; 3) cede el aire de las cifras chicas; 4) solo entonces baja al piso declarado (N1) o a
    # 0.24 in. Antes adelgazaba primero y, con un piso declarado bajo, la barra caía aunque sobrara aire entre filas.
    piso_decl <- max(0.24, .std_piso_escala_in())
    piso_std <- max(piso_decl, .lam_escala_piso_estandar_in())
    holgura <- estado$fila - estado$g
    if (holgura > .std_aire_chica() + 1e-6) {
      estado <- .lam_escala_ceder_aire(estado, f_, estado$g + .std_aire_chica())
    } else if (estado$g > piso_std + 1e-6) {
      estado <- .lam_escala_adelgazar(estado, f_, piso_std)
    } else if (holgura > 0.04 + 1e-6) {
      estado <- .lam_escala_ceder_aire(estado, f_, estado$g + 0.04)
    } else if (estado$g > piso_decl + 1e-6) {
      estado <- .lam_escala_adelgazar(estado, f_, piso_decl)
    } else break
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

#' Piso de la barra de escala del estándar (`ppt.grosor.piso_escala_cm`), en pulgadas, aunque el informe declare uno más bajo
#'
#' Un piso declarado en 0 lo apaga a propósito (`.std_piso_escala_in`) y aquí también: devuelve 0.
#' @keywords internal
.lam_escala_piso_estandar_in <- function() {
  if (.std_piso_escala_in() <= 0) return(0)
  v <- suppressWarnings(as.numeric(.std_valor("ppt", "grosor", "piso_escala_cm")))
  if (length(v) != 1L || !is.finite(v) || v <= 0) 0 else v / 2.54
}

.lam_escala_ceder_aire <- function(estado, f_, fila_min) {
  estado$fila <- max(fila_min, estado$fila * f_); estado$gap <- estado$gap * f_; estado$extra_gap <- estado$extra_gap * f_
  estado
}

.lam_escala_adelgazar <- function(estado, f_, piso) {
  g_nuevo <- max(piso, estado$g * f_)
  estado$fila <- estado$fila - (estado$g - g_nuevo); estado$g <- g_nuevo
  estado
}

#' Grosor máximo de la barra de escala (in): con pocas filas la barra crece poco, hasta 1.30 cm, y lo que sobra va como
#' aire repartido (Gonzalo, 2026-12-22, evaluación v6: "que se engrosen pero poco"; antes llegaba a 1.83 cm con una fila).
#' @keywords internal
.LAM_ESCALA_GROSOR_MAX_CM <- 1.30
.lam_escala_grosor_max_in <- function() .LAM_ESCALA_GROSOR_MAX_CM / 2.54
