# =============================================================================
# lamina_tabla_publicos.R — la tabla de públicos con franja de color y leyenda, también junto a barras y a líneas y puntos
# =============================================================================
#
# Gonzalo, 2026-12-23, sobre el comparativo por criterio en barras: "Aquí debemos usar la misma lógica que en el radar, la
# tabla tiene la leyenda". El radar entre públicos tiene tres formas (radar, líneas y puntos, barras) y la misma tabla de
# datos: en las tres, cada columna lleva la franja del color de su público, el nombre va una sola vez en la leyenda bajo la
# tabla y la cifra mayor de cada criterio va en negrita (lamina_radar_tabla_franja.R). La leyenda del gráfico ya no se repite
# en el antetítulo ni bajo el gráfico.
#
# Junto a barras o a líneas y puntos, cada fila de la tabla queda a la altura de su criterio en el gráfico; si la fila del
# gráfico es más baja que la que pide el texto, la tabla se centra. Si no cabe al costado, sigue la decisión anterior: debajo
# u omitida, con los nombres en el encabezado (lamina_tabla_costado.R).

#' La tabla de públicos de un gráfico comparativo, o `NULL` si su tabla no se puede emparejar con sus series
#'
#' El color de cada columna se cruza por el nombre de la serie, nunca por su posición: con una columna sin color no hay
#' franja que la identifique y la tabla conserva los nombres en el encabezado.
#' @param info Tabla de datos (`.radar_mb_tabla_cifras`): `ejes`, `grupos`, `series`, `cifras`, `encabezado`.
#' @param colores Color de cada serie del gráfico, nombrado por serie.
#' @return Lista con lo que leen `.lam_radar_tabla_lugar` y `.lam_radar_tabla_dibujar`.
#' @keywords internal
.lam_tabla_publicos <- function(info, colores) {
  if (!is.list(info) || !length(info$ejes) || length(info$series) < 2L || length(info$series) != length(info$grupos)) return(NULL)
  col <- unname(as.character(colores[match(info$series, names(colores))]))
  if (anyNA(col) || anyDuplicated(info$series)) return(NULL)
  list(ejes = info$ejes, ejes_tabla = info$ejes, grupos = info$grupos, colores = stats::setNames(col, info$grupos),
       cifras = info$cifras, encabezado = info$encabezado, con_tabla = TRUE)
}

#' Sitio de la tabla de públicos al costado de un gráfico de `caja`, o `NULL` si no cabe
#' @param tb Salida de `.lam_tabla_publicos`. @param caja `list(x0, y0, x1, y1)` del gráfico y su tabla (in).
#' @param graf_min Ancho que no puede perder el gráfico (in).
#' @return Lo de `.lam_radar_tabla_lugar` más `graf_x1`, el borde derecho que le queda al gráfico.
#' @keywords internal
.lam_tabla_publicos_lugar <- function(tb, caja, graf_min) {
  if (is.null(tb)) return(NULL)
  hueco <- .lam_tabla_m()$hueco
  l <- .lam_radar_tabla_lugar(tb, zona_min = graf_min, zona_piso = graf_min, disp = caja$y1 - caja$y0, x0 = caja$x0, x1 = caja$x1, hueco = hueco,
                              una_linea = TRUE)
  if (!isTRUE(l$cabe)) return(NULL)
  l$graf_x1 <- l$x - hueco
  l
}

#' Dibuja la tabla de públicos con cada fila a la altura de su criterio en el gráfico, si su texto cabe en esa fila
#' @param y,alto Borde superior de la primera fila del gráfico y alto de cada una (in).
#' @param y0,yf Alto disponible, para centrar la tabla cuando las filas no se pueden alinear.
#' @keywords internal
.lam_tabla_publicos_dibujar <- function(doc, tb, lugar, y, alto, y0, yf, nombre) {
  filas <- if (is.finite(alto) && alto >= lugar$fila_min - 1e-6) list(y = y, alto = alto)
  .lam_radar_tabla_dibujar(doc, tb, lugar, y0, yf, filas = filas, nombre = nombre)
}

#' Plan de la tabla de públicos junto a las líneas y puntos (`.lam_pesas_tabla_plan`), o `NULL` si no cabe al costado
#' @param min_w Ancho que no puede perder el gráfico (in).
#' @keywords internal
.lam_pesas_publicos_plan <- function(espec, caja, min_w) {
  tb <- .lam_tabla_publicos(espec[["tabla"]], stats::setNames(espec$colores, espec$leyenda))
  l <- .lam_tabla_publicos_lugar(tb, caja, min_w)
  if (is.null(l)) return(NULL)
  list(lugar = "costado", publicos = tb, sitio = l, y0 = caja$y0, graf_x1 = l$graf_x1, graf_y1 = caja$y1)
}
