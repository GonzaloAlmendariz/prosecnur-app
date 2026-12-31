# lamina_paneles_reparto.R — la lámina de dos escalas lado a lado reparte su alto y no repite la pregunta.
#
# Las barras arrancaban bajo la pregunta y la leyenda iba fija al pie de la zona: con dos o tres filas quedaba vacío el
# tercio de abajo, y el panel con menos filas terminaba antes que su vecino. Si los dos paneles preguntan lo mismo, la
# pregunta salía dos veces (DCI, lámina 77, 2026-12-28). Ahora la pregunta común va una vez, a todo el ancho; los dos
# paneles ocupan el mismo alto; la leyenda sigue a las barras y el conjunto queda centrado en la zona de datos, como en
# la lámina de una sola escala.

.LAM_PANELES_FILA <- c(1.2, 1.2, 1.05, 0.9)   # alto máximo de fila con 1, 2, 3 y 4 o más filas (in); 0.9 es el del recetario
.LAM_PANELES_ESTIRA <- 2                      # hasta cuánto se separan las filas del panel con menos filas para terminar junto al otro

#' Las preguntas de los paneles sin repetir la lámina: la común a todos aparte, y ninguna que ya sea el título
#' @return `list(comun, preguntas)`; `comun` es `NULL` si no la hay y las que no se escriben quedan en "".
#' @keywords internal
.lam_paneles_preguntas <- function(preguntas, titulo = NULL) {
  p <- vapply(preguntas, function(x) { x <- as.character(x %||% "")[1]; if (is.na(x)) "" else trimws(x) }, "")
  p[vapply(p, .lam_mismo_texto_alguno, TRUE, bs = titulo)] <- ""
  comun <- length(p) > 1L && nzchar(p[1]) && all(vapply(p[-1], .lam_mismo_texto, TRUE, b = p[1]))
  list(comun = if (comun) p[[1]], preguntas = if (comun) rep("", length(p)) else unname(p))
}

#' Cuánto baja la zona de datos de la lámina de dos gráficos para dejar sitio a su subtítulo (pulgadas)
#'
#' Con un título de dos líneas el subtítulo termina en el borde de la zona y la pregunta de cada panel quedaba pegada a él.
#' @param slide Lámina del plan. @param titulo El título que se dibuja, si no es el de la lámina.
#' @keywords internal
.lam_slide_2_baja <- function(slide, titulo = NULL) {
  vigente <- getOption("prosecnur.lam_desplazo_titulo", 0)
  slots <- slide$slots %||% list(); sub <- .lam_texto_plano(slots$subtitle)
  if (is.null(sub) || is.na(sub) || !nzchar(trimws(sub))) return(vigente)
  titulo <- .lam_texto_plano(titulo %||% slots$title) %||% ""
  max(vigente, .lam_titulo_fin(titulo, sub) + 0.15 - .std_valor("ppt", "geometria", "zona_datos_y0"))
}

#' Alturas de la lámina: pregunta, filas de cada panel y leyenda (pulgadas)
#' @param n Filas de cada panel. @param pr Salida de `.lam_paneles_preguntas`. @param w Ancho de cada panel.
#' @return `list(y0, y, g, fila, cab, y_fin, y_leyenda)`: inicio de la pregunta y de los paneles, grosor, alto de fila de
#'   cada panel y distancia a su primera fila, fin de las barras y la leyenda.
#' @keywords internal
.lam_paneles_reparto <- function(n, pr, w) {
  g_ <- .std_geom; y0 <- g_("zona_datos_y0"); fin <- g_("leyenda_y"); cab <- 0.3
  lineas <- if (!is.null(pr$comun)) .lam_panel_lineas(pr$comun, g_("ancho") - g_("margen_izq") - g_("margen_der")) else
    if (any(nzchar(pr$preguntas))) max(mapply(.lam_panel_lineas, pr$preguntas, w)) else 0L
  preg <- if (lineas > 0L) 0.5 + 0.22 * (lineas - 1L) else 0
  # Recetario: g 0.46 y fila 0.9 con cuatro públicos; con menos se separan un poco más y con más filas la fila se acorta para caber sobre la
  # leyenda, y la barra nunca baja del piso de panel (`ppt.grosor.piso_panel_cm`, 0,66 cm como Contabilidad).
  aire <- g_("aire_cifra_chica")
  fila <- min(.LAM_PANELES_FILA[min(4L, max(1L, n))], (fin - 0.1 - y0 - preg - cab) / max(1L, n)); g <- max(.std_piso_panel_in(), min(0.46, fila - aire))
  fila <- max(fila, g + aire); bloque <- max(n) * fila
  # El panel con menos filas empieza y termina a la altura del otro; si así quedaran muy separadas, van al centro.
  filas <- ifelse(n > 1L, fila * (max(n) - 1L) / pmax(1L, n - 1L), fila)
  filas[filas > .LAM_PANELES_ESTIRA * fila + 1e-9] <- 1.5 * fila
  cabs <- cab + (bloque - n * filas) / 2
  # El conjunto, de la pregunta a la leyenda, se centra en lo que sobra.
  sobra <- max(0, fin + 0.26 - (y0 + preg + cab + bloque + 0.1 + 0.3)) / 2
  list(y0 = y0 + sobra, y = y0 + sobra + preg, g = g, fila = filas, cab = cabs,
       y_fin = y0 + sobra + preg + cab + bloque, y_leyenda = min(fin - 0.04, y0 + sobra + preg + cab + bloque + 0.1))
}
