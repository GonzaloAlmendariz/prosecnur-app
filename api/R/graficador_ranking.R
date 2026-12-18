# =============================================================================
# graficador_ranking.R — gráfico de una pregunta de ordenamiento (p_ranking)
# =============================================================================
#
# PROBLEMA. Una pregunta de ordenamiento ("Ordene de más a menos importante") no tenía gráfico propio: como opción
# múltiple sólo decía quién la marcó, nunca en qué lugar, y el orden elegido se perdía.
#
# DISEÑO. Tres lecturas del mismo resumen (graficos_ranking_orden.R), todas ordenadas por el ranking (la opción con
# más puntaje arriba) y numeradas con su puesto:
#   - `distribucion` (de fábrica): una barra al 100 % por opción con la parte que la puso en cada lugar, del primer
#     lugar en azul oscuro al último en celeste, y la posición promedio en una columna a la derecha. Es la que cuenta
#     todo en una lámina: quién lidera, con cuánta ventaja y qué tan dividido está el orden.
#   - `promedio`: un punto por opción en un eje de lugares (1.er lugar a la izquierda) con su posición promedio.
#   - `primeros`: el porcentaje que la ubicó en el primer lugar (o entre los `primeros` lugares), como ranking con
#     puntos. Es la lámina 72 del recetario, así que sale con su pieza nativa.
# La pieza nativa de las dos primeras vive en lamina_ranking.R; este archivo arma la especificación y el dibujo ggplot
# de respaldo (ranuras de dos gráficos y Word).

.RANKING_ESTILOS <- c("distribucion", "promedio", "primeros")

#' Colores de los lugares: del azul oscuro del primero al celeste del último (paleta `ranking` del estándar)
#' @keywords internal
.ranking_colores_lugares <- function(lugares) {
  ext <- unname(.std_paleta("ranking"))
  if (lugares <= 1L) return(ext[1])
  grDevices::colorRampPalette(ext)(lugares)
}

#' Color de quienes no ubicaron la opción
#' @keywords internal
.ranking_color_sin_ubicar <- function() .std_valor("ppt", "paletas", "ranking", "sin_ubicar")

#' Posición promedio con un decimal y la regla de la casa (el 0.5 sube)
#' @keywords internal
.ranking_fmt_promedio <- function(x) .pulso_fmt_half_up(x, 1L)

#' Texto del encabezado del estilo `primeros`
#' @keywords internal
.ranking_encabezado_primeros <- function(primeros) {
  if (primeros <= 1L) "% que la ubicó en primer lugar" else sprintf("%% que la ubicó entre los %s primeros lugares", .ranking_numero_en_letras(primeros))
}

#' Número de lugares en letras hasta diez ("los tres primeros"); de ahí en adelante, en cifras
#' @keywords internal
.ranking_numero_en_letras <- function(n) {
  letras <- c("uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez")
  n <- as.integer(n); if (is.finite(n) && n >= 1L && n <= 10L) letras[n] else as.character(n)
}

#' Gráfico de una pregunta de ordenamiento
#'
#' @param resumen Resumen de `.ranking_resumen()`.
#' @param estilo `distribucion`, `promedio` o `primeros`.
#' @param primeros En el estilo `primeros`, cuántos lugares suman (1 = el primer lugar).
#' @param top_n Conserva sólo las primeras N opciones del ranking. `NULL` = todas.
#' @param resaltar Opciones (por rótulo o nombre) que se dibujan con el color de énfasis.
#' @param mostrar_sin_ubicar En un ordenamiento parcial, dibuja la parte que no ubicó la opción.
#' @family graficador
#' @export
graficar_ranking <- function(
    resumen,
    estilo = c("distribucion", "promedio", "primeros"),
    primeros = 1L,
    top_n = NULL,
    resaltar = NULL,
    mostrar_sin_ubicar = TRUE,
    mostrar_valores = TRUE,
    titulo = NULL,
    subtitulo = NULL,
    nota_pie = NULL,
    pos_nota_pie = "derecha",
    color_resalte = .std_color("coral"),
    size_ejes = 9,
    size_valores = 3.0,
    color_titulo = .PULSO_COLOR_TEXTO,
    size_titulo = 11,
    textos_negrita = NULL,
    font_family = "Arial"
) {
  estilo <- match.arg(estilo)
  face <- .graficos_face_de(textos_negrita)
  if (!is.list(resumen) || !is.data.frame(resumen$opciones) || !nrow(resumen$opciones)) {
    stop("`resumen` debe ser el resumen de una pregunta de ordenamiento con al menos una opción.", call. = FALSE)
  }
  ops <- resumen$opciones; dist <- resumen$dist; sin <- resumen$sin_ubicar; L <- resumen$lugares
  total <- nrow(ops)
  k <- suppressWarnings(as.integer(top_n)[1])
  nota_recorte <- NULL
  if (is.finite(k) && k > 0L && k < total) {
    ops <- ops[seq_len(k), , drop = FALSE]; dist <- dist[seq_len(k), , drop = FALSE]; sin <- sin[seq_len(k)]
    nota_recorte <- sprintf("Se muestran las %d primeras de %d opciones.", k, total)
  }
  resaltar <- .ranking_norm(unlist(resaltar %||% character(0), use.names = FALSE))
  destacada <- .ranking_norm(ops$etiqueta) %in% resaltar | .ranking_norm(ops$codigo) %in% resaltar
  rot <- paste0(ops$puesto, ". ", ops$etiqueta)
  nota <- paste(c(as.character(nota_pie %||% character(0)), nota_recorte), collapse = "\n")
  if (!nzchar(nota)) nota <- NULL

  if (identical(estilo, "primeros")) {
    p_lug <- suppressWarnings(as.integer(primeros)[1]); if (!is.finite(p_lug)) p_lug <- 1L
    p_lug <- max(1L, min(L, p_lug))
    pct <- rowSums(dist[, seq_len(p_lug), drop = FALSE])
    df <- data.frame(cat = ops$etiqueta, pct = pct, stringsAsFactors = FALSE)
    df <- df[order(-df$pct, seq_len(nrow(df))), , drop = FALSE]
    p <- graficar_lollipop(df, "cat", "pct", escala_valor = "proporcion_1", orden = "declarado",
                           resaltar = ops$etiqueta[destacada], titulo = titulo, subtitulo = subtitulo, nota_pie = nota,
                           pos_nota_pie = pos_nota_pie, mostrar_valores = mostrar_valores, size_ejes = size_ejes,
                           size_valores = size_valores, color_titulo = color_titulo, size_titulo = size_titulo,
                           textos_negrita = textos_negrita, font_family = font_family)
    e <- attr(p, "pulso_espec")
    if (!is.null(e)) {
      e$encabezado <- .ranking_encabezado_primeros(p_lug)
      e$nota_recorte <- nota_recorte
      e$graficador <- "ranking"
      attr(p, "pulso_espec") <- e
    }
    return(p)
  }

  cols_lug <- .ranking_colores_lugares(L)
  con_sin <- isTRUE(mostrar_sin_ubicar) && any(sin > 0.0005)
  lug_rot <- .ranking_rotulo_posicion(seq_len(L))
  anchos <- if (con_sin) cbind(dist, sin) else dist
  colnames(anchos) <- c(lug_rot, if (con_sin) "No la ubicó")
  colores <- c(cols_lug, if (con_sin) .ranking_color_sin_ubicar())
  cifras <- matrix(.pulso_fmt_pct_half_up(anchos, 0L), nrow = nrow(anchos))
  espec <- list(
    tipo = "ranking", forma = estilo, graficador = "ranking",
    rotulos = ops$etiqueta, puestos = ops$puesto, destacadas = destacada,
    lugares = L, categorias = data.frame(rotulo = colnames(anchos), color = colores, stringsAsFactors = FALSE),
    anchos = unname(anchos), cifras = cifras,
    promedios = ops$promedio, cifras_promedio = .ranking_fmt_promedio(ops$promedio),
    pct_primero = ops$pct_primero, completo = isTRUE(resumen$completo),
    nota = nota, nota_recorte = nota_recorte
  )
  # La columna de la derecha: con ordenamientos completos, la posición promedio; con parciales ("las tres más
  # importantes") el promedio sólo cuenta a quienes la ubicaron y premia a la que pocos eligieron, así que la columna
  # dice qué parte la ubicó entre sus lugares. En el estilo `promedio`, el punto ya es el promedio: la columna dice el
  # primer lugar.
  espec$columna <- if (identical(estilo, "promedio")) {
    list(encabezado = "En primer lugar", cifras = .pulso_fmt_pct_half_up(ops$pct_primero, 0L))
  } else if (isTRUE(resumen$completo)) {
    list(encabezado = "Posición promedio", cifras = espec$cifras_promedio)
  } else {
    list(encabezado = sprintf("Entre los %s primeros", .ranking_numero_en_letras(L)), cifras = .pulso_fmt_pct_half_up(ops$pct_ubico, 0L))
  }
  if (identical(estilo, "promedio") && !isTRUE(resumen$completo)) {
    nota <- paste(c(nota, "Posición promedio entre quienes la ubicaron."), collapse = " ")
    espec$nota <- nota
  }

  y_lev <- rev(rot)
  tema <- ggplot2::theme_minimal(base_family = font_family) +
    ggplot2::theme(
      plot.title = ggplot2::element_text(colour = color_titulo, size = size_titulo, face = face("titulo"), hjust = 0.5),
      plot.caption = ggplot2::element_text(colour = .PULSO_COLOR_TEXTO, size = 8, hjust = .graficos_hjust_nota(pos_nota_pie)),
      axis.text = ggplot2::element_text(colour = .PULSO_COLOR_EJES, size = size_ejes, face = face("ejes")),
      axis.text.y = ggplot2::element_text(hjust = 0),
      panel.grid.minor = ggplot2::element_blank(), panel.grid.major.y = ggplot2::element_blank(),
      legend.position = "bottom", legend.title = ggplot2::element_blank(),
      legend.text = ggplot2::element_text(size = size_ejes, colour = .PULSO_COLOR_EJES),
      plot.margin = ggplot2::margin(10, 16, 8, 12),
      plot.background = ggplot2::element_rect(fill = NA, colour = NA), panel.background = ggplot2::element_rect(fill = NA, colour = NA)
    )
  etiquetas_y <- function(x) x

  if (identical(estilo, "promedio")) {
    df <- data.frame(rot = factor(rot, levels = y_lev), prom = ops$promedio, lab = espec$cifras_promedio,
                     tono = ifelse(destacada, "resalte", "base"), stringsAsFactors = FALSE)
    df <- df[is.finite(df$prom), , drop = FALSE]
    p <- ggplot2::ggplot(df, ggplot2::aes(x = .data$prom, y = .data$rot)) +
      ggplot2::geom_segment(ggplot2::aes(x = 1, xend = L, yend = .data$rot), colour = .std_color("filete"), linewidth = 0.8, lineend = "round") +
      ggplot2::geom_point(ggplot2::aes(colour = .data$tono), size = 4, show.legend = FALSE) +
      ggplot2::scale_colour_manual(values = c(base = .std_color("azul"), resalte = color_resalte)) +
      ggplot2::scale_x_continuous(limits = c(0.8, L + 0.35), breaks = seq_len(L), labels = .ranking_rotulo_posicion(seq_len(L), corto = TRUE)) +
      ggplot2::scale_y_discrete(labels = etiquetas_y) +
      ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota, x = NULL, y = NULL) + tema +
      ggplot2::theme(panel.grid.major.x = ggplot2::element_line(colour = .PULSO_COLOR_GRID, linewidth = 0.3))
    if (isTRUE(mostrar_valores)) {
      p <- p + ggplot2::geom_text(ggplot2::aes(label = .data$lab), vjust = -1.1, size = size_valores, colour = .std_color("azul"),
                                  family = font_family, fontface = "bold")
    }
    attr(p, "pulso_espec") <- espec
    return(p)
  }

  # distribución
  largo <- data.frame(rot = rep(rot, ncol(anchos)), lugar = rep(colnames(anchos), each = nrow(anchos)),
                      valor = as.numeric(anchos), cifra = as.character(cifras), stringsAsFactors = FALSE)
  largo$rot <- factor(largo$rot, levels = y_lev)
  largo$lugar <- factor(largo$lugar, levels = rev(colnames(anchos)))
  largo$texto <- ifelse(largo$valor >= 0.06, largo$cifra, "")
  largo$color_texto <- vapply(colores[match(as.character(largo$lugar), colnames(anchos))], .lam_texto_sobre, "")
  p <- ggplot2::ggplot(largo, ggplot2::aes(x = .data$valor, y = .data$rot, fill = .data$lugar)) +
    ggplot2::geom_col(width = 0.66, colour = "white", linewidth = 0.3) +
    ggplot2::scale_fill_manual(values = stats::setNames(colores, colnames(anchos)), breaks = colnames(anchos)) +
    ggplot2::scale_x_continuous(limits = c(0, 1.18), breaks = seq(0, 1, 0.25), labels = function(x) paste0(round(x * 100), "%"), expand = c(0, 0)) +
    ggplot2::scale_y_discrete(labels = etiquetas_y) +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota, x = NULL, y = NULL) + tema +
    ggplot2::guides(fill = ggplot2::guide_legend(nrow = if (ncol(anchos) > 6L) 2L else 1L))
  if (isTRUE(mostrar_valores)) {
    p <- p + ggplot2::geom_text(ggplot2::aes(label = .data$texto, colour = I(.data$color_texto)),
                                position = ggplot2::position_stack(vjust = 0.5), size = size_valores, fontface = "bold", family = font_family) +
      ggplot2::annotate("text", x = 1.1, y = rot, label = espec$columna$cifras, size = size_valores + 0.4,
                        colour = .std_color("azul"), fontface = "bold", family = font_family) +
      ggplot2::annotate("text", x = 1.1, y = length(rot) + 0.6, label = espec$columna$encabezado, size = size_valores - 0.2,
                        colour = .std_color("texto_suave"), fontface = "bold", family = font_family)
  }
  attr(p, "pulso_espec") <- espec
  p
}
