# =============================================================================
# lamina_cifras_graficos.R — la lámina de cifras con gráficos cuando no se llenan todas sus ranuras
# =============================================================================
#
# `p_slide_cifras_y_graficos` tiene tres cifras y dos gráficos (lámina 171 del recetario). Con una cifra y un gráfico cada
# uno se quedaba en su ranura de la lámina completa: el gráfico, en un cuarto de lámina, y el resto en blanco (mazo de
# propuestas, 2026-12-28). Las ranuras sin llenar ya no reservan lugar:
#
# - una cifra y un gráfico: la cifra en la columna lateral de la lámina 169, centrada frente al gráfico, y el gráfico a su
#   derecha, a todo el alto; la escala de un solo público, con una barra por respuesta como en su propia lámina;
# - lo demás: la banda de la 171 repartida entre las cifras que hay y, debajo, uno o dos gráficos;
# - sin cifras, los gráficos ocupan también el lugar de la banda.
#
# Con las cinco ranuras llenas la lámina es la de siempre.

#' ¿La ranura llegó sin gráfico? (la rellena `.graficos_fill_blank_graf_slots` al rearmar el plan)
#' @keywords internal
.lam_ranura_en_blanco <- function(el) !inherits(el, "ppt_element") || isTRUE(el[[".en_blanco"]])

#' Las ranuras que la lámina de cifras con gráficos va a dibujar
#'
#' Con todas en blanco, o sin composición nativa (la plantilla tiene sus cinco huecos fijos), las de siempre.
#' @param nombres Las ranuras del tipo, en su orden.
#' @keywords internal
.composicion_ranuras_usadas <- function(slide, stype, nombres) {
  if (!identical(stype, "cifras_y_graficos") || identical((slide$meta %||% list())$motor_nativo, FALSE)) return(nombres)
  usadas <- nombres[!vapply(nombres, function(nm) .lam_ranura_en_blanco((slide$slots %||% list())[[nm]]), TRUE)]
  if (length(usadas)) usadas else nombres
}

#' Fija, mientras se compone la lámina, cuántas cifras y cuántos gráficos lleva (lo lee `.lam_cifras_graficos_geo`)
#' @return Las opciones anteriores, para `on.exit(options(...))`.
#' @keywords internal
.lam_cifras_graficos_fijar <- function(stype, nombres) {
  if (!identical(stype, "cifras_y_graficos")) return(list())
  options(prosecnur.lam_cifras_graficos = c(cifras = sum(startsWith(nombres, "cifra_")), graficos = sum(startsWith(nombres, "grafico_"))))
}

#' Paneles de la lámina de cifras con gráficos, con las ranuras que tiene
#'
#' @param cuantos `c(cifras, graficos)`. @return Como `.lam_mixta_geo()`: primero las cifras y luego los gráficos.
#' @keywords internal
.lam_cifras_graficos_geo <- function(cuantos = getOption("prosecnur.lam_cifras_graficos", c(3L, 2L))) {
  g_ <- .std_geom; ml <- g_("margen_izq"); x1 <- g_("ancho") - g_("margen_der"); ancho <- x1 - ml
  yt <- g_("zona_datos_y0"); yf <- g_("contenido_y1"); nc <- cuantos[[1]]; ng <- cuantos[[2]]
  P <- function(x, y, w, h, ...) list(x = x, y = y, w = w, h = h, ...)
  # El único gráfico de la lámina: la escala de una sola fila puede ir con una barra por respuesta.
  solo <- list(conserva_estilo = TRUE, escala_categorias = TRUE)
  repartir <- function(n, calle, y, h) {
    w <- (ancho - calle * (n - 1)) / n
    lapply(seq_len(n), function(k) P(ml + (k - 1) * (w + calle), y, w, h))
  }
  if (nc == 1L && ng == 1L) {
    lat <- .std_tipo_lamina("p_slide_3_graficos_poblacion_cifras")   # la columna lateral de la lámina 169
    col <- lat$ranuras[[1]]; xg <- lat$ranuras[[2]]$x; xm <- (col$x + col$w + xg) / 2
    return(list(paneles = list(P(ml, yt + 0.15, col$w, 1.3), P(xg, yt, x1 - xg, yf - yt, receta = solo)),
                filetes = list(list(tipo = "v", x = xm, y0 = yt, y1 = yf)), cifras = lat$cifras, cifra_centrada = TRUE))
  }
  # K15, lo dibujado en la p171: cifras de 3.908 con calles de 0.4 desde 1.6 (la pieza `cifra()`, lamina_cifras_pieza.R),
  # filete en 3.05 y los gráficos desde 3.25, sin filete entre ellos.
  cf <- .std_tipo_lamina("p_slide_cifras_y_graficos")$cifras
  yb <- if (nc > 0L) yt + 1.6 else yt
  graficos <- if (ng == 1L) list(P(ml, yb, ancho, yf - yb, receta = solo)) else if (ng > 1L) repartir(ng, g_("separacion_paneles"), yb, yf - yb)
  list(paneles = c(if (nc > 0L) repartir(nc, cf$calle, yt - 0.05, 1.8), graficos),
       filetes = if (nc > 0L && ng > 0L) list(list(tipo = "h", x0 = ml, x1 = x1, y = yt + 1.4)) else list(), cifras = cf)
}

#' Centra la cifra de la columna lateral frente a su gráfico
#' @param cifra,grafico Índices de sus piezas en el lienzo.
#' @keywords internal
.lam_cifra_centrar <- function(lz, cifra, grafico) {
  if (!length(cifra) || !length(grafico)) return(invisible(lz))
  medio <- function(idx) (min(vapply(lz$cajas[idx], `[`, 0, 2L)) + max(vapply(lz$cajas[idx], `[`, 0, 4L))) / 2
  .lam_desplazar_piezas(lz, cifra, medio(grafico) - medio(cifra))   # lamina_mixtas_centrado.R
}
