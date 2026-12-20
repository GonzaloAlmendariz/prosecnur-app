# =============================================================================
# graficos_radar_calor.R — el radar entre públicos con muchos públicos se dibuja como mapa de calor
# =============================================================================
#
# Prueba de Acreditación (2026-12-20): con muchos públicos la tabla no cabe al costado, la paleta repite colores desde
# 7 y el radar ya no se lee. Gonzalo eligió: hasta 5 públicos, radar con la tabla al costado; desde 6, mapa de calor. Es
# la regla de la casa: cuando una forma no se ve bien, el motor no la prohíbe, la cambia por otra que sí se lee sin
# perder lo armado. Como con los criterios fuera de rango (5 a 8), en la forma automática el radar con más de
# `.RADAR_MAX_PUBLICOS` públicos se dibuja como el mapa de calor nativo de la casa (lamina_heatmap_cruce.R): criterios
# en filas, públicos en columnas, la cifra en cada celda, con las mismas cifras y redondeo, y lo avisa. El plan guardado
# no cambia; si el analista eligió la forma "radar", sigue siendo radar.

.RADAR_MAX_PUBLICOS <- 5L

#' ¿El radar automático pasa a mapa de calor por la cantidad de públicos?
#' @keywords internal
.radar_mb_calor_procede <- function(n_publicos, forma = "auto") {
  n <- suppressWarnings(as.integer(n_publicos)[1])
  identical(forma %||% "auto", "auto") && is.finite(n) && n > .RADAR_MAX_PUBLICOS
}

#' Aviso del cambio a mapa de calor (en minúscula: `.aviso_en_lamina()` antepone la lámina)
#' @keywords internal
.radar_mb_aviso_calor <- function(n_publicos) {
  sprintf(paste0("un radar con más de %d públicos no se lee bien; esta lámina tiene %d, así que se ",
                 "dibuja como mapa de calor con las mismas cifras."), .RADAR_MAX_PUBLICOS, as.integer(n_publicos))
}

#' El mapa de calor nativo de la casa (lamina_heatmap_cruce.R) con los datos del radar
#'
#' Criterios en filas, públicos en columnas, la cifra en cada celda y la escala de cinco tramos
#' debajo: la misma lámina del mapa de calor por cruce, nativa en el PPT y en el Word. Las cifras son las del radar
#' (`.radar_mb_datos`), redondeadas mitad hacia arriba con sus decimales.
#' @return ggplot de respaldo con `attr(, "pulso_espec")` `heatmap/1`.
#' @keywords internal
.radar_mb_calor <- function(datos, titulo = NULL, indicador = "", decimales = 0L) {
  e <- .radar_mb_calor_espec(datos, indicador, decimales)
  df <- expand.grid(fila = seq_along(e$filas), col = seq_len(ncol(e$valores)))
  df$v <- e$valores[cbind(df$fila, df$col)]
  df$f <- factor(e$filas[df$fila], levels = rev(e$filas)); df$c <- factor(e$columnas$rotulo[df$col], levels = e$columnas$rotulo)
  tramos <- unlist(.std_paleta("calor")$tramos)
  p <- ggplot2::ggplot(df, ggplot2::aes(x = .data$c, y = .data$f, fill = .data$v)) +
    ggplot2::geom_tile(colour = .std_color("fondo"), linewidth = 1) +
    ggplot2::geom_text(ggplot2::aes(label = paste0(.data$v, "%")), size = 11 / ggplot2::.pt, fontface = "bold",
                       colour = ifelse(df$v > mean(e$rango), "white", .std_color("azul"))) +
    ggplot2::scale_fill_gradientn(colours = tramos, limits = e$rango, guide = "none") +
    ggplot2::scale_x_discrete(position = "top", labels = function(x) vapply(x, function(s) paste(strwrap(s, 14), collapse = "\n"), "")) +
    ggplot2::scale_y_discrete(labels = function(x) vapply(x, function(s) paste(strwrap(s, 34), collapse = "\n"), "")) +
    ggplot2::labs(x = NULL, y = NULL, title = titulo) + ggplot2::theme_minimal(base_family = "Arial") +
    ggplot2::theme(axis.text = ggplot2::element_text(colour = .std_color("azul"), size = 11, face = "bold"),
                   panel.grid = ggplot2::element_blank(), plot.background = ggplot2::element_rect(fill = NA, colour = NA))
  attr(p, "pulso_espec") <- e
  p
}

#' Especificación `heatmap/1` (tipo `heatmap_dim`) del radar entre públicos
#' @keywords internal
.radar_mb_calor_espec <- function(datos, indicador = "", decimales = 0L) {
  dec <- suppressWarnings(as.integer(decimales)[1]); if (!is.finite(dec)) dec <- 0L; dec <- max(0L, min(3L, dec))
  ejes <- levels(datos$eje); grupos <- levels(datos$grupo)
  crudo <- matrix(NA_real_, length(ejes), length(grupos), dimnames = list(ejes, .radar_mb_capitalizar(grupos)))
  crudo[cbind(as.integer(datos$eje), as.integer(datos$grupo))] <- datos$valor
  v <- crudo; v[] <- .pulso_round_half_up(as.vector(crudo), dec)
  fin <- crudo[is.finite(crudo)]
  lo <- max(0, floor(min(fin) / 5) * 5); hi <- min(100, ceiling(max(fin) / 5) * 5)
  if (hi <= lo) { lo <- max(0, lo - 5); hi <- min(100, hi + 5) }
  ind <- trimws(as.character(indicador %||% "")[1]); if (is.na(ind) || !nzchar(ind)) ind <- "%"
  list(version = "heatmap/1", tipo = "heatmap_dim", variante = "radar_publicos", filas = ejes,
       # Los casos de cada público ya van en la base del pie: bajo un encabezado de dos líneas se montaban.
       columnas = data.frame(rotulo = colnames(crudo), n = NA_real_, stringsAsFactors = FALSE),
       valores = v, valores_crudos = crudo, col_total = NA_integer_, bloques = list(), rango = c(lo, hi),
       rotulo_escala = ind, encabezado_dos_lineas = TRUE, ancho_filas = .heatmap_pc_ancho_filas(ejes))
}
