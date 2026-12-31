# =============================================================================
# reporte_word_graficos_despacho.R — qué dibuja cada gráfico en el Word (N8.9; lo usa la fachada de N8.15)
# =============================================================================
#
# El graficador cuelga de su ggplot la espec (`attr(p, "pulso_espec")`). Si su tipo tiene renderer del recetario Word,
# se usa; si no, el propio ggplot va «en su marco» (`ggplot_marco`): sin título, subtítulo ni pie (los pone el
# documento: rótulo, título y base), con el tema del Word encima del suyo. El piso de 8 pt y el fondo transparente los
# pone `.word_png()` al dibujar.

#' Renderer Word de cada tipo de espec
#' @keywords internal
.WORD_RENDERERS <- list(
  categorica = function(e) .word_categorica(e),
  escala = function(e) .word_g_escala(e),
  divergentes = function(e) .word_g_divergente(e),
  pesas = function(e) .word_g_pesas(e),
  histograma = function(e) .word_g_hist(e),
  numerico = function(e) .word_g_promedios(e),
  media_rango = function(e) .word_g_rango(e),
  boxplot = function(e) .word_g_boxplot(e),
  pie = function(e) .word_g_pie(e),
  heatmap_dim = function(e) .word_g_heat(e),
  radar = function(e) .word_g_radar(e),
  mapa = function(e) .word_g_mapa(e),
  fortalezas = function(e) .word_g_fortalezas(e),
  cuadrantes = function(e) .word_g_cuadrantes(e),
  gn_tabla = function(e) .word_g_gn(e),
  gn_barras = function(e) .word_g_gn(e),
  total_y_cruce = function(e) .word_g_lineas_nivel(e)
)

#' Categórica del Word: el ranking de `graficar_lollipop()` como lollipop; si no, dicotomía o barras, la misma regla que la lámina
#'
#' Se decide por `graficador`, no por `forma`: los puntos comparativos también llevan `forma = "lollipop"` (para la
#' lámina 72) y en el Word todavía salen como barras (O6, Gonzalo, 2026-10-15: «O6 activar lollipop»).
#' @keywords internal
.word_categorica <- function(e) {
  if (identical(e[["graficador"]], "lollipop") && identical(e[["forma"]], "lollipop")) return(.word_g_lollipop(e))
  if (isTRUE(.lam_es_dicotomia(e))) .word_g_sino(e) else .word_g_barras(e)
}

#' El gráfico Word de un ggplot del motor: el renderer de su espec o, sin él, el propio ggplot en su marco
#'
#' Si el renderer falla con la espec real, el gráfico no se pierde: cae al marco y lo dice por stderr, para que el
#' Word salga igual y la falla quede a la vista.
#' @param p ggplot que devolvió el graficador (con o sin `pulso_espec`).
#' @return ggplot con atributo `alto` (in, sin el pie) y `renderer` (el tipo usado o «marco»).
#' @keywords internal
.word_grafico <- function(p) {
  espec <- attr(p, "pulso_espec")
  tipo <- if (is.list(espec)) as.character(espec$tipo %||% "")[1] else ""
  f <- .WORD_RENDERERS[[tipo]]
  if (is.function(f)) {
    g <- tryCatch(f(espec), error = function(e) {
      message("[word] el renderer «", tipo, "» falló con la espec real y el gráfico va en su marco: ", conditionMessage(e))
      NULL
    })
    if (!is.null(g)) { attr(g, "renderer") <- tipo; return(g) }
  }
  .word_g_marco(p)
}

#' Un ggplot del motor en el marco del Word: sin título, subtítulo ni pie y con el tema del recetario encima del suyo
#' @param alto Alto en pulgadas; por defecto el que sugiere el propio gráfico o 2.6 (el de una figura media del recetario).
#' @keywords internal
.word_g_marco <- function(p, alto = NULL) {
  if (!inherits(p, "ggplot")) stop("El gráfico no es un ggplot y no tiene renderer Word.", call. = FALSE)
  p <- .word_barras_comparadas_contorno(p)   # barras de varios grupos lado a lado: contorno fino (Gonzalo, 20-12)
  p <- .word_serie_separar_cifras(p)   # la serie temporal: cifras de un mismo periodo sin pisarse (reporte_word_serie_rotulos.R)
  g <- p + ggplot2::labs(title = NULL, subtitle = NULL, caption = NULL) +
    ggplot2::theme(plot.background = ggplot2::element_blank(), panel.background = ggplot2::element_blank(),
                   legend.position = "bottom", legend.title = ggplot2::element_blank())
  g <- .word_margen_derecho(g)   # la última marca del eje x ("100%") no se corta en el borde de la figura
  g <- .word_techo_texto(g)   # una sola letra en el documento: lo que viene con la escala de la lámina no pasa del cuerpo
  a <- suppressWarnings(as.numeric(alto %||% attr(p, "alto_word") %||% 2.6))
  attr(g, "alto") <- if (length(a) && is.finite(a[1]) && a[1] > 0) a[1] else 2.6
  attr(g, "renderer") <- "marco"
  g
}

#' Techo de la letra de un gráfico que entra al Word "en su marco", en puntos: el cuerpo del texto del documento
#' @keywords internal
.WORD_GRAFICO_TECHO_PT <- 10.5

#' Ningún texto de un gráfico en su marco sobre `.WORD_GRAFICO_TECHO_PT` (doc del Word, defecto 9)
#'
#' Un gráfico sin renderer del Word trae los tamaños de su lugar en la lámina: en el recetario, dos figuras vecinas
#' salían con cifras de 14 y de 7 pt. El piso de 8 pt ya lo pone `.word_png()`; aquí se pone el techo, así ninguna figura
#' habla más fuerte que el texto que la acompaña. No agranda nada.
#' @keywords internal
.word_techo_texto <- function(p, maximo = .WORD_GRAFICO_TECHO_PT) {
  if (!inherits(p, "ggplot")) return(p)
  techo <- maximo / ggplot2::.pt
  for (i in seq_along(p$layers)) {
    ly <- p$layers[[i]]
    if (inherits(ly$geom, c("GeomText", "GeomLabel")) && is.numeric(ly$aes_params$size) && any(ly$aes_params$size > techo)) {
      ap <- ly$aes_params; ap$size <- pmin(ap$size, techo)
      p$layers[[i]] <- .word_capa_con_params(ly, ap)   # copia: la capa es un entorno compartido con el PPT
    }
  }
  th <- tryCatch(ggplot2::theme_get() + p$theme, error = function(e) NULL)
  for (nm in names(th)) {
    el <- th[[nm]]
    if (inherits(el, "element_text") && is.numeric(el$size) && !inherits(el$size, "rel") && el$size > maximo) {
      p <- p + do.call(ggplot2::theme, stats::setNames(list(ggplot2::element_text(size = maximo)), nm))
    }
  }
  p
}

#' Margen derecho mínimo de un gráfico en su marco, en puntos
#'
#' La marca del eje x en el extremo ("100%") va centrada en el borde del panel: sin margen, media cifra quedaba fuera
#' de la imagen (recetario, Gráfico 120: "10"). Sólo se agranda un margen en puntos menor que este; los demás quedan.
#' @keywords internal
.word_margen_derecho <- function(p, minimo_pt = 14) {
  if (!inherits(p, "ggplot")) return(p)
  m <- p$theme$plot.margin %||% ggplot2::margin(5.5, 5.5, 5.5, 5.5)   # sin margen propio, el de fábrica de ggplot2
  if (!inherits(m, "unit") || length(m) != 4L) return(p)
  u <- unique(grid::unitType(m))
  if (length(u) != 1L || !u %in% c("pt", "points")) return(p)
  v <- as.numeric(m)
  if (v[2] >= minimo_pt) return(p)
  p + ggplot2::theme(plot.margin = ggplot2::margin(v[1], minimo_pt, v[3], v[4]))
}

#' Copia de una capa con otros parámetros fijos (`aes_params`), sin tocar la original
#'
#' La copia por `ggproto(NULL, capa, aes_params = ...)` perdía los datos propios de la capa en ggplot2 4: los rótulos
#' de categoría que el graficador dibuja como capa de texto aparte ("Sí", "No") desaparecían del Word al bajarles la
#' letra. Se rehace la capa con `ggplot2::layer()` y los mismos datos, mapeo, posición y parámetros.
#' @keywords internal
.word_capa_con_params <- function(ly, aes_params) {
  params <- c(ly$geom_params %||% list(), ly$stat_params %||% list())
  params <- params[setdiff(names(params), names(aes_params))]
  datos <- if (inherits(ly$data, "waiver")) NULL else ly$data   # NULL: hereda los datos del gráfico, como la original
  ggplot2::layer(geom = ly$geom, stat = ly$stat, data = datos, mapping = ly$mapping, position = ly$position,
                 params = c(params, aes_params), inherit.aes = ly$inherit.aes, show.legend = ly$show.legend,
                 key_glyph = NULL)
}

#' Color y grosor del contorno de las barras comparadas en el Word
#' @keywords internal
.WORD_CONTORNO_BARRAS <- list(color = "#1A1A1A", grosor = 0.2)

#' Contorno fino en las barras de un gráfico comparativo en su marco
#'
#' Con varias series lado a lado (`position_dodge`), dos tonos vecinos de la paleta (celeste y gris, verde y azul)
#' se confundían impresos. Un trazo fino negro separa cada barra (Gonzalo, 20-12). Una barra con contorno propio se
#' respeta; una barra sola o apilada no cambia.
#' @keywords internal
.word_barras_comparadas_contorno <- function(p) {
  if (!inherits(p, "ggplot")) return(p)
  for (i in seq_along(p$layers)) {
    ly <- p$layers[[i]]
    lado_a_lado <- inherits(ly$position, c("PositionDodge", "PositionDodge2"))
    if (!inherits(ly$geom, c("GeomCol", "GeomBar", "GeomRect")) || !lado_a_lado) next
    if (!is.null(ly$aes_params$colour) && !is.na(ly$aes_params$colour[1])) next
    ap <- ly$aes_params; ap$colour <- .WORD_CONTORNO_BARRAS$color; ap$linewidth <- .WORD_CONTORNO_BARRAS$grosor
    p$layers[[i]] <- .word_capa_con_params(ly, ap)
  }
  p
}
