# =============================================================================
# lamina_barras_ancho.R — las barras de una categórica usan el ancho útil de la lámina (CCSS-8, 2026-10-25)
# =============================================================================
#
# CCSS Perfil 2026 (láminas 7, 19, 20, 28, 32, 33, 35, 36 y 52 del mazo actual): las barras horizontales de una serie
# ocupaban la mitad del ancho y dejaban media lámina vacía. Dos causas:
#   1. La columna de rótulos medía la tinta del más largo, hasta 6.3 in. Desde el 2026-12-29 es la del inicio común de los
#      gráficos (lamina_inicio.R) y el rótulo se envuelve hasta en tres líneas (nunca se trunca ni se pisa con la barra).
#   2. La espec de `p_barras_agrupadas` con una sola serie trae `escala_completa` (0 a 100 %, recetario p74, Gonzalo
#      2026-10-09: «El recetario es la fuente de verdad»). Con el eje libre (`usar_eje_libre = TRUE`) el eje va al máximo
#      observado × 1.15.
# Sólo cambian posiciones y tamaños: cifras, base, orden y categorías salen intactas de la espec.

#' Constantes de la norma de uso del ancho (CCSS-8)
#' @keywords internal
.LAM_BARRAS_ANCHO <- list(aire = 1.15, lineas = 3L, piso_pt = 12,
                          sep_barra = 0.12, sep_cifra = 0.04)

#' ¿El eje de la lámina completa escala al máximo? Sólo con el eje libre: con `escala_completa` (el defecto) va de 0 a 100 %
#' @keywords internal
.lam_barras_ancho_aplica <- function(espec) !isTRUE(espec$escala_completa)

#' Ancho de la columna de cifras de `.lam_barras_h` (misma cuenta: 0.8 in o lo que mida la cifra más ancha)
#' @keywords internal
.lam_barras_ancho_cifra <- function(cifras, size) if (.lam_cifra_va_dentro()) .LAM_BARRAS_ANCHO$sep_barra else max(0.8, max(.lam_ancho_tinta(cifras, size, TRUE)) + 0.12)

#' Alto (in) que un rótulo de barra pide a su fila: la tinta de sus líneas y el aire que lo separa del vecino
#'
#' El cuadro del rótulo lleva además sus márgenes internos, que van centrados en la fila y no se ven. Con
#' `.lam_barras_fila_rotulo` la usan la elección de la columna y la compuerta (`.lam_categorica_forma`).
#' @param aire Aire entre dos rótulos partidos: `"preferido"` al elegir la columna y `"minimo"` antes de ensancharla.
#' @keywords internal
.lam_barras_alto_rotulo <- function(rotulos, wlab, size, nb = FALSE, aire = "minimo") {
  lin <- .lam_lineas_tinta(rotulos, wlab, size, nb)
  unname(lin * size * 1.2 / 72 + ifelse(lin > 1L, .std_comp("barras_rotulos", "aire_lineas", aire), 0))
}

#' Alto (in) que cada rótulo pide a las filas del gráfico, según los que tiene al lado
#'
#' Un rótulo de dos líneas entre dos de una no pide una fila de dos líneas: basta con el aire que lo separa de sus vecinos y
#' con que no pase de la fila más que una cuarta parte. Pedírsela dejaba la columna en 47 % con diez opciones y dos textos largos.
#' @keywords internal
.lam_barras_fila_rotulo <- function(rotulos, wlab, size, nb = FALSE, aire = "minimo") {
  lin <- unname(.lam_lineas_tinta(rotulos, wlab, size, nb)); tinta <- lin * size * 1.2 / 72; k <- length(lin)
  pide <- pmax(tinta / .std_comp("barras_rotulos", "sobre_fila"), size * 1.2 / 72)
  if (k > 1L) {
    par <- (tinta[-1] + tinta[-k]) / 2 + ifelse(lin[-1] > 1L | lin[-k] > 1L, .std_comp("barras_rotulos", "aire_lineas", aire), 0)
    pide <- pmax(pide, c(par, 0), c(0, par))
  }
  pide
}

#' Columna de rótulos de las barras: la del inicio común de los gráficos
#'
#' Al pasar de lámina en lámina la barra empieza en el mismo lugar (Gonzalo, 2026-12-29; lamina_inicio.R). Un rótulo largo se
#' parte hasta en tres líneas, la fila toma el aire de arriba y de abajo y la letra baja hasta 12 pt; si ni así entra, la barra
#' pasa al escalón siguiente, el mismo en todas las láminas, y recién al final la columna crece lo justo.
#'
#' @param rotulos Rótulos. @param ancho Ancho útil (in). @param size Cuerpo pedido. @param fila Alto de la fila (in).
#' @param nb ¿Rótulos en negrita? @param declarada Ancho que pide el gráfico ("Espacio para etiquetas"), en pulgadas.
#' @param fila_max Alto al que puede crecer la fila si cede el aire de la zona de datos.
#' @return `list(wlab, size, acotada, fila)`; `acotada` dice si el rótulo se midió en una columna fija.
#' @keywords internal
.lam_barras_ancho_rotulos <- function(rotulos, ancho, size, fila, nb = FALSE, declarada = NULL, fila_max = fila) {
  U <- .LAM_BARRAS_ANCHO; K <- .std_comp("barras_rotulos"); ml <- .std_geom("margen_izq")
  # v7.25, ítem 8: el ancho declarado por el gráfico (`canvas_w_etiquetas`, "Espacio para etiquetas") manda también en
  # la lámina nativa de barras; si sus rótulos no caben ahí ni en tres líneas, se avisa y sigue el ancho automático.
  if (!is.null(declarada) && is.finite(declarada) && declarada > 0) {
    d <- .lam_barras_ancho_en(rotulos, max(0.8, declarada), size, fila, nb)
    if (!is.null(d)) return(c(d, list(acotada = TRUE, fila = fila)))
    if (exists(".pulso_aviso", mode = "function")) .pulso_aviso(sprintf("Barras: los rótulos no caben en el espacio para etiquetas declarado (%.1f cm); va el automático.", declarada * 2.54))
  }
  fila_max <- max(fila, fila_max); piso <- .lam_barras_piso_pt(size)
  # Con un panel al costado, la barra conserva al menos dos quintos del ancho que le queda.
  anchos <- .lam_inicio_pasos(rotulos, size, nb) - U$sep_barra - ml; tope <- ancho * (if (.std_reserva_derecha() > 0) 0.6 else K$columna_max)
  anchos <- if (any(anchos <= tope)) anchos[anchos <= tope] else tope
  for (w in anchos) for (aire in c("preferido", "minimo")) for (f in unique(c(fila, fila_max))) {
    r <- .lam_barras_ancho_en(rotulos, w, size, f, nb, aire)
    if (!is.null(r)) return(c(r, list(acotada = TRUE, fila = f)))
  }
  for (w in seq(max(anchos), max(anchos, K$columna_max * ancho), by = K$paso * ancho)) {
    r <- .lam_barras_ancho_en(rotulos, w, piso, fila_max, nb)
    if (!is.null(r)) return(list(wlab = w, size = piso, acotada = TRUE, fila = fila_max))
  }
  list(wlab = min(6.3, max(anchos[1], max(.lam_ancho_tinta(rotulos, size, nb)) + 0.3)), size = size, acotada = FALSE, fila = fila)
}

#' Cuerpo mínimo (pt) de un rótulo de barra: 12, o el declarado si es menor (un cuerpo declarado bajo el piso no sube)
#' @keywords internal
.lam_barras_piso_pt <- function(size) min(size, max(.LAM_BARRAS_ANCHO$piso_pt, .std_valor("ppt", "tipografia", "cifra_minimo") %||% 8))

#' Geometría horizontal de las barras de la lámina completa: columna de rótulos, escala y bloque
#'
#' El área de barras va del borde de la barra al borde derecho del bloque; la mayor mide `1 / aire` de esa área (80-87 %)
#' y su cifra cabe en el aire que queda. `escala` y `w` se entregan en los términos de `.lam_barras_h` (que reserva la
#' columna de cifras dentro de `w`), así que esa función no cambia.
#' @param espec Espec categórica. @param ancho Ancho útil (in). @param wlab,size Columna y cuerpo de los rótulos.
#' @return `list(w, dx, escala, wbar_area, bw_max)` o `NULL` con el eje de 0 a 100 % (`escala_completa`).
#' @keywords internal
.lam_barras_ancho_geo <- function(espec, ancho, wlab, size) {
  if (!.lam_barras_ancho_aplica(espec)) return(NULL)
  U <- .LAM_BARRAS_ANCHO; v <- suppressWarnings(as.numeric(espec$largos)); vmax <- max(c(0, v[is.finite(v)]))
  if (!(vmax > 0)) return(NULL)
  w <- ancho; dx <- 0   # todas empiezan en el mismo lugar, también con tres categorías o menos (lamina_inicio.R)
  wcif <- .lam_barras_ancho_cifra(espec$cifras, size)
  area <- w - wlab - U$sep_barra
  if (area <= wcif + 0.5) return(NULL)
  # El aire es el de la norma (× 1.15) o el que pida una cifra ancha («62% (124)», letras de significancia).
  aire <- max(U$aire, area / (area - wcif - U$sep_cifra))
  bw_max <- area / aire
  wbar_h <- w - wlab - wcif   # el área que usa `.lam_barras_h` para su cuenta
  list(w = w, dx = dx, escala = vmax * wbar_h / bw_max, wbar_area = area, bw_max = bw_max, aire = aire)
}

#' x (in) del encabezado «% de encuestados que marcó cada opción»: sobre el borde de las barras, pero nunca encima del
#' subtítulo de la lámina, que puede caer en la misma franja (CCSS lámina 57: con la columna acotada el encabezado se corrió
#' a la izquierda y pisaba «Uno de cada tres trabaja para ayudar...»). Se corre a la derecha de la tinta del subtítulo.
#' @keywords internal
.lam_barras_ancho_x_encabezado <- function(x, sub = NULL, titulo = NULL, y_enc = .std_geom("zona_datos_y0") - 0.25) {
  if (is.null(sub) || !nzchar(sub %||% "")) return(x)
  # Misma cuenta que `.lam_titulo`: el subtítulo baja lo que miden las líneas de más del título.
  pt <- .lam_titulo_pt(titulo); g_ <- .std_geom
  baja <- (max(1L, .lam_lineas_tinta(trimws(as.character(titulo %||% "")[1]), .lam_titulo_ancho(), pt, TRUE)) - 1L) * pt * 1.2 / 72
  y_sub <- g_("titulo_y") + 0.55 + baja + .lam_subtitulo_aire(titulo, sub)
  if (y_sub + 0.32 <= y_enc || y_enc + 0.26 <= y_sub) return(x)   # no comparten franja
  fin_sub <- .std_geom("margen_izq") + 0.1 + max(.lam_ancho_tinta(as.character(sub)[1], 12.5))
  max(x, fin_sub + 0.3)
}
