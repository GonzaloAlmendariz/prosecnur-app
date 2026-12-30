# =============================================================================
# graficador_ranking.R — gráfico de una pregunta de ordenamiento (p_ranking)
# =============================================================================
#
# PROBLEMA. Una pregunta de ordenamiento ("Ordene de más a menos importante") no tenía gráfico propio: como opción
# múltiple sólo decía quién la marcó, nunca en qué lugar, y el orden elegido se perdía.
#
# DISEÑO. Seis lecturas del mismo resumen (graficos_ranking_orden.R), todas ordenadas por el ranking (la opción con
# más puntaje arriba) y numeradas con su puesto:
#   - `distribucion` (de fábrica): una barra al 100 % por opción con la parte que la puso en cada lugar, del primer
#     lugar en azul oscuro al último en celeste, y la posición promedio en una columna a la derecha. Es la que cuenta
#     todo en una lámina: quién lidera, con cuánta ventaja y qué tan dividido está el orden.
#   - `promedio` (rotulado "Lugar en el eje"): un punto por opción en un eje de lugares (1.er lugar a la izquierda) en
#     su posición promedio (o en su posición mediana, con una banda del primer al tercer cuartil).
#   - `primeros`: el porcentaje que la ubicó en el primer lugar (o entre los `primeros` lugares), como ranking con
#     puntos. Es la lámina 72 del recetario, así que sale con su pieza nativa.
#   - `mapa`: la tabla opción por lugar (la matriz de marginales de Marden, 1995) con cada celda teñida según su %.
#   - `pares`: preferencia por pares (Condorcet): % que puso la opción de la fila antes que la de la columna, y a
#     cuántas les gana cada una.
#   - `dos_tonos`: el primer lugar en azul oscuro y los demás lugares en azul claro, con las dos cifras a la derecha
#     (aprobado por Gonzalo, 2026-12-29). Los encabezados son del analista.
# CENTRO. De fábrica, la posición promedio: es el rango medio de Friedman y equivale al orden de Borda con
# ordenamientos completos (Gonzalo, 2026-12-18). Como los lugares son ordinales (Stevens, 1946), la posición
# mediana con el rango intercuartílico queda como `centro = "mediana"`.
# La pieza nativa de las dos primeras vive en lamina_ranking.R; este archivo arma la especificación y el dibujo ggplot
# de respaldo (ranuras de dos gráficos y Word).

.RANKING_ESTILOS <- c("distribucion", "promedio", "primeros", "mapa", "pares", "dos_tonos")
.RANKING_REALCES <- c("ninguno", "insignias", "coral", "llave", "contorno", "banda", "filete")
.RANKING_CENTROS <- c("promedio", "mediana")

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

#' Tono de una celda del mapa o de los pares: del fondo claro (0) al azul de la casa (`v` igual a `tope`)
#' @keywords internal
.ranking_tono_celda <- function(v, tope = 1) {
  out <- rep(NA_character_, length(v)); ok <- is.finite(v)
  if (!any(ok)) return(out)
  t <- pmin(1, pmax(0, v[ok] / max(tope, 1e-9)))
  # Pasa por el celeste de la paleta `ranking`: la mezcla directa del gris claro al azul daba tonos medios grisáceos.
  m <- grDevices::colorRamp(c(.std_color("banda_clara"), rev(unname(.std_paleta("ranking")))))(t)
  out[ok] <- grDevices::rgb(m[, 1], m[, 2], m[, 3], maxColorValue = 255)
  out
}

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
#' @param estilo `distribucion`, `promedio`, `primeros`, `mapa`, `pares` o `dos_tonos`.
#' @param centro Centro de los lugares: `mediana` (posición mediana, con el rango intercuartílico en el estilo
#'   `promedio`) o `promedio` (posición promedio).
#' @param primeros En el estilo `primeros`, cuántos lugares suman (1 = el primer lugar); también en la columna
#'   derecha cuando `cifra_derecha = "primeros"`. Se acota al número de lugares.
#' @param cifra_derecha Qué dice la columna derecha de la barra y del mapa: `auto` (la posición promedio o mediana;
#'   con ordenamientos parciales, qué parte la ubicó), `centro` (siempre la posición) o `primeros` (% entre los
#'   `primeros` lugares).
#' @param top_n Conserva sólo las primeras N opciones del ranking. `NULL` = todas.
#' @param resaltar Opciones (por rótulo o nombre) que se dibujan con el color de énfasis.
#' @param mostrar_sin_ubicar En un ordenamiento parcial, dibuja la parte que no ubicó la opción.
#' @param realce Cómo se distinguen las primeras `realce_n` opciones del ranking en la lámina, sin tocar las demás:
#'   `ninguno`, `insignias` (puesto en azul lleno), `coral` (puesto en coral), `llave` (una llave a la izquierda con
#'   "Los tres primeros"), `contorno` (un filo azul alrededor de la barra), `banda` (fondo blanco detrás de esas filas)
#'   o `filete` (una línea tras la última). En todas, el rótulo de las primeras va en negrita.
#' @param realce_n Cuántas opciones se realzan (de partida, las tres primeras).
#' @param encabezado_primero,encabezado_total En `dos_tonos`, los encabezados de las dos columnas; vacío, los de fábrica. El
#'   primero nombra también su color en la leyenda.
#' @param rotulo_otro_lugar,rotulo_sin_ubicar En `dos_tonos`, los otros dos textos de la leyenda.
#' @param mostrar_total En `dos_tonos`, la segunda columna: la parte que la ubicó en cualquier lugar.
#' @family graficador
#' @export
graficar_ranking <- function(
    resumen,
    estilo = c("distribucion", "promedio", "primeros", "mapa", "pares", "dos_tonos"),
    centro = c("promedio", "mediana"),
    primeros = 1L,
    cifra_derecha = c("auto", "centro", "primeros"),
    top_n = NULL,
    resaltar = NULL,
    mostrar_sin_ubicar = TRUE,
    realce = c("insignias", "coral", "llave", "contorno", "banda", "filete", "ninguno"),
    realce_n = 3L,
    encabezado_primero = NULL,
    encabezado_total = NULL,
    rotulo_otro_lugar = NULL,
    rotulo_sin_ubicar = NULL,
    mostrar_total = TRUE,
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
  centro <- match.arg(centro)
  cifra_derecha <- match.arg(cifra_derecha)
  realce <- match.arg(realce)
  realce_n <- suppressWarnings(as.integer(realce_n)[1]); if (!is.finite(realce_n) || realce_n < 1L) realce_n <- 3L
  face <- .graficos_face_de(textos_negrita)
  if (!is.list(resumen) || !is.data.frame(resumen$opciones) || !nrow(resumen$opciones)) {
    stop("`resumen` debe ser el resumen de una pregunta de ordenamiento con al menos una opción.", call. = FALSE)
  }
  ops <- resumen$opciones; dist <- resumen$dist; sin <- resumen$sin_ubicar; L <- resumen$lugares
  total <- nrow(ops)
  if (identical(estilo, "dos_tonos")) {   # se ordena por el primer lugar y los demás lugares se juntan
    o <- order(-dist[, 1L], -rowSums(dist), seq_len(total))
    ops <- ops[o, , drop = FALSE]; dist <- dist[o, , drop = FALSE]; sin <- sin[o]; ops$puesto <- seq_len(total)
    if (L > 1L) { dist <- cbind(dist[, 1L], rowSums(dist[, -1L, drop = FALSE])); L <- 2L }
  }
  k <- suppressWarnings(as.integer(top_n)[1])
  nota_recorte <- NULL
  if (is.finite(k) && k > 0L && k < total) {
    ops <- ops[seq_len(k), , drop = FALSE]; dist <- dist[seq_len(k), , drop = FALSE]; sin <- sin[seq_len(k)]
    nota_recorte <- sprintf("Se muestran las %d primeras de %d opciones.", k, total)
  }
  dos <- identical(estilo, "dos_tonos")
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
    # La lámina nativa usa la misma geometría que las otras lecturas del ranking (puesto, rótulo a la izquierda, barra
    # y columna de cifras): la pieza del lollipop dejaba media lámina vacía a la izquierda. El ggplot de respaldo
    # (ranuras de dos gráficos y Word) sigue siendo el lollipop. El puesto es el de esta lectura.
    o <- order(-pct, seq_along(pct))
    attr(p, "pulso_espec") <- list(
      tipo = "ranking", forma = "primeros", graficador = "ranking",
      rotulos = ops$etiqueta[o], puestos = seq_along(o), destacadas = destacada[o], lugares = L,
      valores = unname(pct[o]), anchos_rel = unname(pct[o]),   # la pista es el 100 % de la base
      encabezado = .ranking_encabezado_primeros(p_lug),
      columna = list(encabezado = if (p_lug <= 1L) "En primer lugar" else sprintf("Entre los %s primeros", .ranking_numero_en_letras(p_lug)),
                     cifras = .pulso_fmt_pct_half_up(unname(pct[o]), 0L)),
      completo = isTRUE(resumen$completo), nota = nota, nota_recorte = nota_recorte,
      realce = realce, realce_n = min(realce_n, nrow(ops))
    )
    return(p)
  }

  if (identical(estilo, "pares")) {
    p <- .ranking_grafico_pares(resumen, ops, destacada, rot, nota, nota_recorte, titulo, subtitulo, pos_nota_pie,
                                mostrar_valores, size_ejes, size_valores, color_titulo, size_titulo, face, font_family)
    e <- attr(p, "pulso_espec"); e$realce <- realce; e$realce_n <- min(realce_n, nrow(ops))
    attr(p, "pulso_espec") <- e
    return(p)
  }
  cols_lug <- if (dos) c(.std_color("azul"), .std_paleta("categorica")[4])[seq_len(L)] else .ranking_colores_lugares(L)
  con_sin <- isTRUE(mostrar_sin_ubicar) && any(sin > 0.0005)
  propio <- function(x, fabrica) { x <- trimws(as.character(x %||% "")[1]); if (is.na(x) || !nzchar(x)) fabrica else x }
  lug_rot <- if (dos) c(propio(encabezado_primero, "En primer lugar"), propio(rotulo_otro_lugar, "En otro lugar"))[seq_len(L)] else .ranking_rotulo_posicion(seq_len(L))
  anchos <- if (con_sin) cbind(dist, sin) else dist
  colnames(anchos) <- c(lug_rot, if (con_sin) propio(if (dos) rotulo_sin_ubicar, "No la ubicó"))
  colores <- c(cols_lug, if (con_sin) .ranking_color_sin_ubicar())
  cifras <- matrix(.pulso_fmt_pct_half_up(anchos, 0L), nrow = nrow(anchos))
  espec <- list(
    tipo = "ranking", forma = estilo, graficador = "ranking",
    rotulos = ops$etiqueta, puestos = ops$puesto, destacadas = destacada,
    lugares = L, categorias = data.frame(rotulo = colnames(anchos), color = colores, stringsAsFactors = FALSE),
    anchos = unname(anchos), cifras = cifras,
    centro = centro,
    promedios = if (identical(centro, "mediana")) ops$mediana else ops$promedio,
    cifras_promedio = if (identical(centro, "mediana")) .ranking_rotulo_posicion(ops$mediana, corto = TRUE) else .ranking_fmt_promedio(ops$promedio),
    rango = if (identical(centro, "mediana")) list(desde = ops$q1, hasta = ops$q3) else NULL,
    pct_primero = ops$pct_primero, completo = isTRUE(resumen$completo),
    nota = nota, nota_recorte = nota_recorte,
    realce = realce, realce_n = min(realce_n, nrow(ops))
  )
  # La columna de la derecha: con ordenamientos completos, la posición mediana (o la posición promedio); con parciales
  # ("las tres más importantes") el centro sólo cuenta a quienes la ubicaron y premia a la que pocos eligieron, así que
  # la columna dice qué parte la ubicó entre sus lugares. En el estilo `promedio`, el punto ya es el centro: la columna
  # dice el primer lugar.
  # Con `cifra_derecha = "primeros"` el analista elige cuántos lugares suma la columna (los dos o tres primeros).
  p_col <- suppressWarnings(as.integer(primeros)[1]); if (!is.finite(p_col)) p_col <- 1L
  p_col <- max(1L, min(L, p_col))
  espec$columna <- if (dos) {
    if (isTRUE(mostrar_total) && any(.pulso_fmt_pct_half_up(rowSums(dist), 0L) != "100%")) espec$columna2 <- list(encabezado = propio(encabezado_total, "En cualquier lugar"), cifras = .pulso_fmt_pct_half_up(rowSums(dist), 0L))
    list(encabezado = propio(encabezado_primero, "En primer lugar"), cifras = .pulso_fmt_pct_half_up(dist[, 1L], 0L))
  } else if (identical(estilo, "promedio")) {
    list(encabezado = "En primer lugar", cifras = .pulso_fmt_pct_half_up(ops$pct_primero, 0L))
  } else if (identical(cifra_derecha, "primeros")) {
    list(encabezado = if (p_col <= 1L) "En primer lugar" else sprintf("Entre los %s primeros", .ranking_numero_en_letras(p_col)),
         cifras = .pulso_fmt_pct_half_up(rowSums(dist[, seq_len(p_col), drop = FALSE]), 0L))
  } else if (isTRUE(resumen$completo) || identical(cifra_derecha, "centro")) {
    list(encabezado = if (identical(centro, "mediana")) "Posición mediana" else "Posición promedio", cifras = espec$cifras_promedio)
  } else {
    list(encabezado = sprintf("Entre los %s primeros", .ranking_numero_en_letras(L)), cifras = .pulso_fmt_pct_half_up(ops$pct_ubico, 0L))
  }
  if (identical(estilo, "promedio")) {
    entre <- if (isTRUE(resumen$completo)) "" else " entre quienes la ubicaron"
    nota_centro <- if (identical(centro, "mediana")) {
      sprintf("Punto: posición mediana%s. Banda: del primer al tercer cuartil.", entre)
    } else if (nzchar(entre)) sprintf("Posición promedio%s.", entre) else NULL
    nota <- paste(c(nota, nota_centro), collapse = " ")
    if (!nzchar(nota)) nota <- NULL
    espec$nota <- nota
  }
  if (identical(estilo, "mapa")) {
    tope <- max(dist, 0)
    espec$tonos <- matrix(.ranking_tono_celda(as.numeric(anchos), tope), nrow = nrow(anchos))
    if (con_sin) espec$tonos[, ncol(anchos)] <- .ranking_color_sin_ubicar()
    espec$cabeceras <- colnames(anchos)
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
    df <- data.frame(rot = factor(rot, levels = y_lev), prom = espec$promedios, lab = espec$cifras_promedio,
                     desde = espec$rango$desde %||% NA_real_, hasta = espec$rango$hasta %||% NA_real_,
                     tono = ifelse(destacada, "resalte", "base"), stringsAsFactors = FALSE)
    df <- df[is.finite(df$prom), , drop = FALSE]
    p <- ggplot2::ggplot(df, ggplot2::aes(x = .data$prom, y = .data$rot)) +
      ggplot2::geom_segment(ggplot2::aes(x = 1, xend = L, yend = .data$rot), colour = .std_color("filete"), linewidth = 0.8, lineend = "round") +
      ggplot2::geom_segment(data = df[is.finite(df$desde), , drop = FALSE], ggplot2::aes(x = .data$desde, xend = .data$hasta, yend = .data$rot),
                            colour = unname(.std_paleta("ranking"))[2], linewidth = 3.2, lineend = "round") +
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

  if (identical(estilo, "mapa")) {
    largo <- data.frame(rot = factor(rep(rot, ncol(anchos)), levels = y_lev),
                        lugar = factor(rep(colnames(anchos), each = nrow(anchos)), levels = colnames(anchos)),
                        tono = as.character(espec$tonos), cifra = as.character(cifras), stringsAsFactors = FALSE)
    largo$color_texto <- vapply(largo$tono, .lam_texto_sobre, "")
    p <- ggplot2::ggplot(largo, ggplot2::aes(x = .data$lugar, y = .data$rot)) +
      ggplot2::geom_tile(ggplot2::aes(fill = I(.data$tono)), colour = "white", linewidth = 1.2) +
      ggplot2::scale_x_discrete(position = "top") + ggplot2::scale_y_discrete(labels = etiquetas_y) +
      ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota, x = NULL, y = NULL) + tema +
      ggplot2::theme(panel.grid = ggplot2::element_blank())
    if (isTRUE(mostrar_valores)) {
      p <- p + ggplot2::geom_text(ggplot2::aes(label = .data$cifra, colour = I(.data$color_texto)), size = size_valores,
                                  fontface = "bold", family = font_family)
    }
    attr(p, "pulso_espec") <- espec
    return(p)
  }

  # distribución
  largo <- data.frame(rot = rep(rot, ncol(anchos)), lugar = rep(colnames(anchos), each = nrow(anchos)),
                      valor = as.numeric(anchos), cifra = as.character(cifras), stringsAsFactors = FALSE)
  largo$rot <- factor(largo$rot, levels = y_lev)
  largo$lugar <- factor(largo$lugar, levels = rev(colnames(anchos)))
  largo$texto <- ifelse(largo$valor >= 0.06 & !dos, largo$cifra, "")   # en dos tonos la cifra ya va en su columna, como en la lámina
  largo$color_texto <- vapply(colores[match(as.character(largo$lugar), colnames(anchos))], .lam_texto_sobre, "")
  p <- ggplot2::ggplot(largo, ggplot2::aes(x = .data$valor, y = .data$rot, fill = .data$lugar)) +
    ggplot2::geom_col(width = 0.66, colour = "white", linewidth = 0.3) +
    ggplot2::scale_fill_manual(values = stats::setNames(colores, colnames(anchos)), breaks = colnames(anchos)) +
    ggplot2::scale_x_continuous(limits = c(0, if (is.null(espec$columna2)) 1.18 else 1.36), breaks = seq(0, 1, 0.25), labels = function(x) paste0(round(x * 100), "%"), expand = c(0, 0)) +
    ggplot2::scale_y_discrete(labels = etiquetas_y) +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota, x = NULL, y = NULL) + tema +
    ggplot2::guides(fill = ggplot2::guide_legend(nrow = if (ncol(anchos) > 6L) 2L else 1L))
  if (dos) p <- p + ggplot2::theme(panel.grid.major.x = ggplot2::element_blank(), axis.text.x = ggplot2::element_blank())
  if (isTRUE(mostrar_valores)) {
    # El encabezado va sobre su columna, en las líneas que pida y sin que el borde del panel lo corte.
    enc <- function(x) paste(strwrap(x, 12), collapse = "\n"); lineas <- max(1L, lengths(strsplit(c(enc(espec$columna$encabezado), enc(espec$columna2$encabezado %||% "")), "\n", fixed = TRUE)))
    p <- p + ggplot2::coord_cartesian(clip = "off") + ggplot2::theme(plot.margin = ggplot2::margin(6 + 11 * lineas, 16, 8, 12))
    p <- p + ggplot2::geom_text(ggplot2::aes(label = .data$texto, colour = I(.data$color_texto)),
                                position = ggplot2::position_stack(vjust = 0.5), size = size_valores, fontface = "bold", family = font_family) +
      ggplot2::annotate("text", x = 1.1, y = rot, label = espec$columna$cifras, size = size_valores + 0.4,
                        colour = .std_color("azul"), fontface = "bold", family = font_family) +
      ggplot2::annotate("text", x = 1.1, y = length(rot) + 0.45, vjust = 0, lineheight = 0.9, label = enc(espec$columna$encabezado), size = size_valores - 0.2,
                        colour = .std_color("texto_suave"), fontface = "bold", family = font_family)
    if (!is.null(espec$columna2)) p <- p +
      ggplot2::annotate("text", x = 1.27, y = rot, label = espec$columna2$cifras, size = size_valores + 0.4, colour = .std_color("texto_suave"), family = font_family) +
      ggplot2::annotate("text", x = 1.27, y = length(rot) + 0.45, vjust = 0, lineheight = 0.9, label = enc(espec$columna2$encabezado), size = size_valores - 0.2,
                        colour = .std_color("texto_suave"), fontface = "bold", family = font_family)
  }
  attr(p, "pulso_espec") <- espec
  p
}

#' Preferencia por pares: matriz opción contra opción y a cuántas les gana cada una
#'
#' La celda (fila, columna) es el % de la base que puso la fila antes que la columna; las celdas por encima del 50 %
#' van en el tono de la casa y las de abajo en el claro. La columna derecha cuenta los duelos que la opción gana
#' (más de la mitad de quienes ubicaron alguna de las dos la prefieren).
#' @keywords internal
.ranking_grafico_pares <- function(resumen, ops, destacada, rot, nota, nota_recorte, titulo, subtitulo, pos_nota_pie,
                                   mostrar_valores, size_ejes, size_valores, color_titulo, size_titulo, face, font_family) {
  sel <- match(ops$codigo, rownames(resumen$pares))
  P <- resumen$pares[sel, sel, drop = FALSE]
  k <- nrow(P)
  # Gana el duelo quien supera a la otra opción (empates no suman). Con ordenamientos parciales, P[a,b] + P[b,a] < 1.
  gana <- vapply(seq_len(k), function(a) sum(P[a, -a] > t(P)[a, -a] + 1e-9), numeric(1))
  tonos <- matrix(.ranking_tono_celda(as.numeric(P), 1), nrow = k)
  tonos[is.na(P)] <- NA_character_
  cifras <- matrix(.pulso_fmt_pct_half_up(as.numeric(P), 0L), nrow = k); cifras[is.na(P)] <- ""
  nota_pares <- "Cada celda: % que puso la opción de la fila antes que la de la columna."
  nota <- paste(c(nota, nota_pares), collapse = " ")
  espec <- list(
    tipo = "ranking", forma = "pares", graficador = "ranking",
    rotulos = ops$etiqueta, puestos = ops$puesto, destacadas = destacada, lugares = resumen$lugares,
    anchos = unname(P), cifras = cifras, tonos = tonos, cabeceras = as.character(ops$puesto),
    completo = isTRUE(resumen$completo), nota = nota, nota_recorte = nota_recorte,
    columna = list(encabezado = "Gana a", cifras = sprintf("%d de %d", as.integer(gana), k - 1L))
  )
  y_lev <- rev(rot)
  largo <- data.frame(rot = factor(rep(rot, k), levels = y_lev), col = factor(rep(as.character(ops$puesto), each = k), levels = as.character(ops$puesto)),
                      tono = as.character(tonos), cifra = as.character(cifras), stringsAsFactors = FALSE)
  largo <- largo[!is.na(largo$tono), , drop = FALSE]
  largo$color_texto <- vapply(largo$tono, .lam_texto_sobre, "")
  p <- ggplot2::ggplot(largo, ggplot2::aes(x = .data$col, y = .data$rot)) +
    ggplot2::geom_tile(ggplot2::aes(fill = I(.data$tono)), colour = "white", linewidth = 1.2) +
    ggplot2::scale_x_discrete(position = "top", drop = FALSE) +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota, x = NULL, y = NULL) +
    ggplot2::theme_minimal(base_family = font_family) +
    ggplot2::theme(panel.grid = ggplot2::element_blank(),
                   plot.title = ggplot2::element_text(colour = color_titulo, size = size_titulo, face = face("titulo"), hjust = 0.5),
                   plot.caption = ggplot2::element_text(colour = .PULSO_COLOR_TEXTO, size = 8, hjust = .graficos_hjust_nota(pos_nota_pie)),
                   axis.text = ggplot2::element_text(colour = .PULSO_COLOR_EJES, size = size_ejes, face = face("ejes")),
                   axis.text.y = ggplot2::element_text(hjust = 0),
                   plot.background = ggplot2::element_rect(fill = NA, colour = NA))
  if (isTRUE(mostrar_valores)) {
    p <- p + ggplot2::geom_text(ggplot2::aes(label = .data$cifra, colour = I(.data$color_texto)), size = size_valores,
                                fontface = "bold", family = font_family)
  }
  attr(p, "pulso_espec") <- espec
  p
}
