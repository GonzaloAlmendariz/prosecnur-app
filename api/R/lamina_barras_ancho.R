# =============================================================================
# lamina_barras_ancho.R — las barras de una categórica usan el ancho útil de la lámina (CCSS-8, 2026-10-25)
# =============================================================================
#
# CCSS Perfil 2026 (láminas 7, 19, 20, 28, 32, 33, 35, 36 y 52 del mazo actual): las barras horizontales de una serie
# ocupaban la mitad del ancho y dejaban media lámina vacía. Dos causas:
#   1. La columna de rótulos medía la tinta del más largo, hasta 6.3 in (la mitad de la lámina): ahora se acota SIEMPRE al
#      35 % del ancho útil y el rótulo se envuelve hasta en tres líneas; si ni así cabe en su fila, el cuerpo baja de a medio
#      punto hasta 11 pt; si tampoco, vuelve la columna de antes (nunca se trunca ni se pisa con la barra).
#   2. La espec de `p_barras_agrupadas` con una sola serie trae `escala_completa` (0 a 100 %, recetario p74, Gonzalo
#      2026-10-09: «El recetario es la fuente de verdad»): Economía, con 46 %, mide el 46 % del área. Ese defecto SE CONSERVA;
#      las barras sólo ganan el ancho que libera la columna acotada. Con el eje libre (`usar_eje_libre = TRUE`, que deja
#      `escala_completa = FALSE`) el eje va al máximo observado × 1.15, la cifra de la mayor cabe en ese aire y, con tres
#      categorías o menos, el bloque no se estira: mide el 75 % del ancho útil y se centra.
# Sólo cambian posiciones y tamaños: cifras, base, orden y categorías salen intactas de la espec.

#' Constantes de la norma de uso del ancho (CCSS-8)
#' @keywords internal
.LAM_BARRAS_ANCHO <- list(aire = 1.15, tope_rotulo = 0.35, lineas = 3L, piso_pt = 12, pocas = 3L, frac_pocas = 0.75,
                          sep_barra = 0.12, sep_cifra = 0.04)

#' Tope de la columna de rótulos (fracción del ancho útil): el 35 % de la norma; con un panel lateral (ADR 0129) el ancho
#' útil se acorta y la columna puede llegar a la mitad (en pulgadas sigue siendo menos que la del mazo a lo ancho)
#' @keywords internal
.lam_barras_tope_rotulo <- function() if (.std_reserva_derecha() > 0) 0.5 else .LAM_BARRAS_ANCHO$tope_rotulo

#' ¿El eje de la lámina completa escala al máximo? Sólo con el eje libre: con `escala_completa` (el defecto) va de 0 a 100 %
#' @keywords internal
.lam_barras_ancho_aplica <- function(espec) !isTRUE(espec$escala_completa)

#' Ancho de la columna de cifras de `.lam_barras_h` (misma cuenta: 0.8 in o lo que mida la cifra más ancha)
#' @keywords internal
.lam_barras_ancho_cifra <- function(cifras, size) max(0.8, max(.lam_ancho_tinta(cifras, size, TRUE)) + 0.12)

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

#' Columna de rótulos acotada: el ancho de su tinta, con tope del 35 % del ancho útil y envoltorio de hasta 3 líneas
#'
#' Normas en orden (Gonzalo, 2026-12-23: con nueve opciones o más los textos ocupaban más de la mitad del ancho):
#' la columna no pasa de `columna` del ancho útil; el cuerpo baja hasta 12 pt; las filas toman el aire de arriba y de
#' abajo del gráfico (`fila_max`); y solo entonces la columna crece, a 12 pt y lo justo para que cada rótulo quepa.
#' Con ocho opciones o menos hay alto para dos líneas a 14 pt y la columna se queda en el 35 %.
#'
#' @param rotulos Rótulos. @param ancho Ancho útil (in). @param size Cuerpo pedido. @param fila Alto de la fila (in).
#' @param nb ¿Rótulos en negrita? @param previa Columna de antes (respaldo si con el tope no cabe).
#' @param fila_max Alto al que puede crecer la fila si cede el aire de la zona de datos.
#' @return `list(wlab, size, acotada, fila)`.
#' @keywords internal
.lam_barras_ancho_rotulos <- function(rotulos, ancho, size, fila, nb = FALSE, previa = NULL, declarada = NULL, fila_max = fila) {
  U <- .LAM_BARRAS_ANCHO; K <- .std_comp("barras_rotulos"); tope <- .lam_barras_tope_rotulo() * ancho
  # v7.25, ítem 8: el ancho declarado por el gráfico (`canvas_w_etiquetas`, "Espacio para etiquetas") manda también en
  # la lámina nativa de barras; si sus rótulos no caben ahí ni en tres líneas, se avisa y sigue el ancho automático.
  if (!is.null(declarada) && is.finite(declarada) && declarada > 0) {
    d <- .lam_barras_ancho_en(rotulos, max(0.8, declarada), size, fila, nb)
    if (!is.null(d)) return(c(d, list(acotada = TRUE, fila = fila)))
    if (exists(".pulso_aviso", mode = "function")) .pulso_aviso(sprintf("Barras: los rótulos no caben en el espacio para etiquetas declarado (%.1f cm); va el automático.", declarada * 2.54))
  }
  natural <- max(1.4, max(.lam_ancho_tinta(rotulos, size, nb)) + 0.3)
  if (natural <= tope) return(list(wlab = natural, size = size, acotada = FALSE, fila = fila))
  fila_max <- max(fila, fila_max)
  hecha <- function(w, s, f) {
    # v7.25, ítem 8: la columna se ajusta a la tinta de los rótulos ya partidos, no al tope.
    w_t <- .lam_barras_ancho_tinta_partida(rotulos, w, s, nb)
    if (w_t < w && any(.lam_barras_fila_rotulo(rotulos, w_t, s, nb) > f + 0.005)) w_t <- w
    list(wlab = w_t, size = s, acotada = TRUE, fila = f)
  }
  topes <- unique(pmax(tope, unlist(K$columna) * ancho))
  una_linea <- function(limite) {   # todos en una línea, con un punto menos de letra como mucho
    for (s in seq(size, max(.lam_barras_piso_pt(size), size - 1), by = -0.5)) {
      una <- max(.lam_ancho_tinta(rotulos, s, nb)) + 0.3
      if (una <= limite && s * 1.2 / 72 <= fila) return(list(wlab = una, size = s, acotada = TRUE, fila = fila))
    }
  }
  partidos <- function(aire, desde = 0) {   # en dos o tres líneas: el ancho con la letra más grande
    for (f in unique(c(fila, fila_max))) {
      op <- lapply(topes, function(tp) c(.lam_barras_ancho_en(rotulos, tp, size, f, nb, aire), list(tope = tp)))
      op <- op[vapply(op, function(r) !is.null(r$size) && r$size >= desde, TRUE)]
      if (!length(op)) next
      # Con el aire mínimo, el que junta menos rótulos partidos: dos seguidos se leían como un párrafo.
      lin <- vapply(op, function(r) { l <- .lam_lineas_tinta(rotulos, r$tope, r$size, nb) > 1L; sum(l[-1] & l[-length(l)]) }, 0)
      cuerpos <- vapply(op, `[[`, 0, "size")   # un punto de letra no vale una columna más ancha
      r <- op[[if (aire == "minimo") which.min(lin) else which(cuerpos >= max(cuerpos) - 1)[1]]]
      return(hecha(r$tope, r$size, f))
    }
  }
  # Con ocho opciones o menos hay alto para partir el texto: ni la letra ni las barras ceden. Con más, una línea si cabe
  # en el segundo ancho; si no, partidos con un punto y medio menos de letra; y recién después el tercer ancho.
  bajas <- length(topes) > 1L && fila < 2 * size * 1.2 / 72 + K$aire_lineas$preferido
  r <- (if (bajas) una_linea(topes[2]) %||% partidos("preferido", size - 1.5) %||% una_linea(max(topes))) %||% partidos("preferido") %||% partidos("minimo")
  if (!is.null(r)) return(r)
  piso <- .lam_barras_piso_pt(size)
  for (tp in seq(max(topes), max(topes, K$columna_max * ancho), by = K$paso * ancho)) {
    r <- .lam_barras_ancho_en(rotulos, tp, piso, fila_max, nb)
    if (!is.null(r)) return(hecha(tp, piso, fila_max))
  }
  list(wlab = previa %||% natural, size = size, acotada = FALSE, fila = fila)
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
  w <- if (length(v) <= U$pocas) U$frac_pocas * ancho else ancho
  dx <- (ancho - w) / 2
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
.lam_barras_ancho_x_encabezado <- function(x, sub = NULL, titulo = NULL) {
  if (is.null(sub) || !nzchar(sub %||% "")) return(x)
  # Misma cuenta que `.lam_titulo`: el subtítulo baja lo que miden las líneas de más del título.
  pt <- .lam_titulo_pt(titulo); g_ <- .std_geom
  baja <- (max(1L, .lam_lineas_tinta(trimws(as.character(titulo %||% "")[1]), 10.4, pt, TRUE)) - 1L) * pt * 1.2 / 72
  y_sub <- g_("titulo_y") + 0.55 + baja + .lam_subtitulo_aire(titulo, sub); y_enc <- g_("zona_datos_y0") - 0.25
  if (y_sub + 0.32 <= y_enc || y_enc + 0.26 <= y_sub) return(x)   # no comparten franja
  fin_sub <- .std_geom("margen_izq") + 0.1 + max(.lam_ancho_tinta(as.character(sub)[1], 12.5))
  max(x, fin_sub + 0.3)
}
