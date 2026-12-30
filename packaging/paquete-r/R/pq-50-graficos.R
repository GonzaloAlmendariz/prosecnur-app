# Gráficos sueltos: dibujos de ggplot2 con las cifras de las tablas del
# paquete y los colores de la aplicación. Se dibujan aquí y no con las láminas de
# la aplicación, que son composiciones para PowerPoint: así cada gráfico admite
# más capas y otro tema con `+`.

.data <- rlang::.data

.pq_titulo <- function(estudio, titulo, variable) {
  if (is.null(titulo)) return(.pq_etiqueta(estudio, variable))
  if (!is.character(titulo) || length(titulo) != 1L || is.na(titulo)) .pq_error("`titulo` es un texto. Con \"\" el gráfico sale sin título.")
  if (nzchar(titulo)) titulo
}

.pq_partir <- function(x, ancho = 80L) {
  if (is.null(x)) return(NULL)
  vapply(as.character(x), function(z) paste(strwrap(z, ancho), collapse = "\n"), "", USE.NAMES = FALSE)
}

.PQ_TINTA <- "#081F5C"

.pq_tema <- function(rejilla = c("ninguna", "x", "y")) {
  rejilla <- match.arg(rejilla)
  linea <- ggplot2::element_line(colour = "#E3E7EE", linewidth = 0.4)
  nada <- ggplot2::element_blank()
  t <- ggplot2::theme_minimal(base_size = 12) + ggplot2::theme(
    text = ggplot2::element_text(colour = .PQ_TINTA), axis.text = ggplot2::element_text(colour = .PQ_TINTA, size = 11),
    plot.title = ggplot2::element_text(size = 15, face = "bold", margin = ggplot2::margin(b = 12)), plot.title.position = "plot",
    plot.caption = ggplot2::element_text(size = 10, hjust = 0, margin = ggplot2::margin(t = 12)), plot.caption.position = "plot",
    plot.margin = ggplot2::margin(14, 18, 12, 14), plot.background = ggplot2::element_rect(fill = "white", colour = NA),
    legend.position = "bottom", legend.title = nada, legend.text = ggplot2::element_text(size = 11), legend.key.size = ggplot2::unit(0.42, "cm"),
    axis.title = nada, axis.ticks = nada, panel.grid = nada)
  if (rejilla == "y") t <- t + ggplot2::theme(panel.grid.major.y = linea) else t <- t + ggplot2::theme(axis.text.x = nada)
  if (rejilla == "x") t <- t + ggplot2::theme(axis.text.x = nada)
  t
}

.pq_pct <- function(x, decimales = 1L) paste0(formatC(x, format = "f", digits = decimales), " %")

.pq_bases_texto <- function(estudio, grupos, n) paste0("Base: ", paste0(grupos, " (", format(n, big.mark = ",", trim = TRUE), ")", collapse = ", "), if (.pq_ponderado(estudio)) ". Porcentajes ponderados")

.pq_base_texto <- function(estudio, n) {
  n <- range(n)
  paste0("Base: ", if (n[1] == n[2]) .pq_plural(n[1], "caso", "casos") else paste("de", format(n[1], big.mark = ","), "a", .pq_plural(n[2], "caso", "casos")),
         if (.pq_ponderado(estudio)) ". Porcentajes ponderados")
}

# Los colores de la aplicación: dos polos para una escala, la gama nominal para
# el resto y gris para los códigos especiales.
.pq_colores <- function(estudio, variable, opciones) {
  o <- .pq_opciones(estudio, variable)
  especial <- .equiv_bloques_es_especial(names(o)[match(opciones, o)])
  especial[is.na(especial)] <- FALSE
  escala <- .pq_lista_de(estudio, variable) %in% .orden_categorias_ordinal_set(.pq_inst(estudio), estudio$cfg)
  propias <- opciones[!especial]
  col <- stats::setNames(rep("#B8BEC9", length(opciones)), opciones)
  if (length(propias)) col[propias] <- unname(if (escala) .paleta_likert_recetario(propias) else .graficos_mk_palette(propias))
  col
}

# Las opciones largas pasan a otra fila de la leyenda en vez de cortarse.
.pq_leyenda <- function(rotulos) {
  largo <- sum(nchar(rotulos) + 6L)
  list(ggplot2::guides(fill = ggplot2::guide_legend(nrow = ceiling(largo / 104), byrow = TRUE)), ggplot2::theme(legend.location = "plot", legend.justification = "left"))
}

.pq_medida <- function(g, ancho, alto) {
  attr(g, "pq_medida") <- c(ancho, alto)
  g
}

.pq_eje <- function(tope) ggplot2::scale_x_continuous(limits = c(0, tope), expand = ggplot2::expansion(mult = c(0, 0.14)))

#' @export
grafico_barras <- function(estudio, variables, orden = "formulario", titulo = NULL) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  f <- tabla_frecuencias(e, variables, orden)
  f <- f[f$casos > 0, ]
  f$opcion <- factor(f$opcion, rev(f$opcion))
  g <- ggplot2::ggplot(f, ggplot2::aes(x = .data$porcentaje, y = .data$opcion)) +
    ggplot2::geom_col(fill = .PQ_TINTA, width = 0.68) +
    ggplot2::geom_text(ggplot2::aes(label = .pq_pct(.data$porcentaje)), hjust = -0.15, size = 4, colour = .PQ_TINTA) +
    .pq_eje(max(f$porcentaje)) + ggplot2::scale_y_discrete(labels = function(x) .pq_partir(x, 36L)) + .pq_tema() +
    ggplot2::labs(title = .pq_partir(.pq_titulo(e, titulo, variables)), caption = paste0(.pq_base_texto(e, f$base), if (grepl("^select_multiple", .pq_tipo(e, variables))) ". Respuesta múltiple"))
  .pq_medida(g, 9, max(3.2, 1.6 + 0.42 * nrow(f)))
}

#' @export
grafico_apiladas <- function(estudio, variables, cruces = NULL, titulo = NULL) {
  e <- .pq_estudio(estudio)
  .pq_preguntas(e, .pq_variables(e, variables))
  if (any(grepl("^select_multiple", .pq_tipo(e, variables)))) .pq_error("Las barras apiladas suman 100 %: no sirven para una pregunta con varias respuestas. Usa grafico_barras().")
  if (is.null(cruces)) {
    t <- tabla_frecuencias(e, variables)
    t$fila <- t$pregunta
    if (length(unique(t$fila)) < length(variables)) t$fila <- t$variable
    titulo <- if (length(variables) > 1L && is.null(titulo)) NULL else .pq_titulo(e, titulo, variables[1])
  } else {
    if (length(variables) != 1L) .pq_error("Con `cruces`, `variables` lleva una sola pregunta.")
    .pq_cruces(e, cruces)
    t <- tabla_cruces(e, variables, cruces)
    t <- t[t$base > 0, ]
    t$fila <- t$grupo
    titulo <- .pq_titulo(e, titulo, variables)
  }
  op <- unique(t$opcion)
  juegos <- tapply(t$opcion, t$fila, paste, collapse = "|")
  if (length(unique(juegos)) > 1L) .pq_error("Las preguntas de un mismo gráfico necesitan las mismas opciones.")
  t <- t[t$casos > 0, ]
  op <- op[op %in% t$opcion]
  base <- t$base[!duplicated(t$fila)]
  fila <- t$fila[!duplicated(t$fila)]
  rotulo <- paste0(.pq_partir(fila, 38L), if (length(unique(base)) > 1L) paste0(" (", format(base, big.mark = ",", trim = TRUE), ")"))
  t$rotulo <- factor(rotulo[match(t$fila, fila)], rev(rotulo))
  t$opcion <- factor(t$opcion, op)
  col <- .pq_colores(e, variables[1], op)
  luz <- colSums(grDevices::col2rgb(col) * c(0.299, 0.587, 0.114))
  t$tinta <- ifelse(luz[as.integer(t$opcion)] < 140, "white", .PQ_TINTA)
  g <- ggplot2::ggplot(t, ggplot2::aes(x = .data$porcentaje, y = .data$rotulo, fill = .data$opcion)) +
    ggplot2::geom_col(width = 0.7, colour = "white", linewidth = 0.4, position = ggplot2::position_stack(reverse = TRUE)) +
    # Un tramo menor de 5 % no tiene sitio para su cifra: está en la tabla.
    ggplot2::geom_text(ggplot2::aes(label = ifelse(.data$porcentaje >= 5, .pq_pct(.data$porcentaje, 0L), ""), colour = .data$tinta),
      position = ggplot2::position_stack(vjust = 0.5, reverse = TRUE), size = 3.9) +
    ggplot2::scale_colour_identity() + ggplot2::scale_fill_manual(values = col, breaks = op) +
    ggplot2::scale_x_continuous(expand = ggplot2::expansion(0)) + .pq_tema() + .pq_leyenda(op) +
    ggplot2::labs(title = .pq_partir(titulo), caption = if (length(unique(base)) > 1L) paste0("Entre paréntesis, la base de cada barra", if (.pq_ponderado(e)) ". Porcentajes ponderados") else .pq_base_texto(e, base))
  .pq_medida(g, 10, max(3, 1.7 + 0.55 * length(fila)))
}

#' @export
grafico_agrupadas <- function(estudio, variables, cruces, titulo = NULL) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  .pq_preguntas(e, variables)
  .pq_cruces(e, cruces)
  if (length(cruces) != 1L) .pq_error("`cruces` admite una sola variable en esta función.")
  t <- tabla_cruces(e, variables, cruces)
  t <- t[t$cruce == cruces & t$base > 0, ]
  op <- unique(t$opcion[t$casos > 0]); gr <- unique(t$grupo)
  if (length(gr) > 6L) .pq_error("\"", cruces, "\" tiene ", length(gr), " grupos. Las barras agrupadas se leen hasta con 6: usa grafico_apiladas().")
  t <- t[t$opcion %in% op, ]
  t$opcion <- factor(t$opcion, rev(op))
  t$grupo <- factor(t$grupo, gr)
  g <- ggplot2::ggplot(t, ggplot2::aes(x = .data$porcentaje, y = .data$opcion, fill = .data$grupo)) +
    ggplot2::geom_col(width = 0.76, position = ggplot2::position_dodge2(reverse = TRUE, padding = 0.12)) +
    ggplot2::geom_text(ggplot2::aes(label = .pq_pct(.data$porcentaje)), position = ggplot2::position_dodge2(width = 0.76, reverse = TRUE, padding = 0.12), hjust = -0.15, size = 3.7, colour = .PQ_TINTA) +
    ggplot2::scale_fill_manual(values = stats::setNames(unname(.std_paleta_nominal(length(gr)))[seq_along(gr)], gr)) +
    .pq_eje(max(t$porcentaje)) + ggplot2::scale_y_discrete(labels = function(x) .pq_partir(x, 36L)) + .pq_tema() + .pq_leyenda(gr) +
    ggplot2::labs(title = .pq_partir(.pq_titulo(e, titulo, variables)), caption = .pq_partir(.pq_bases_texto(e, gr, t$base[match(gr, t$grupo)]), 120L))
  .pq_medida(g, 9, max(3.6, 1.8 + 0.27 * length(op) * length(gr)))
}

#' @export
grafico_anillo <- function(estudio, variables, titulo = NULL) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  if (grepl("^select_multiple", .pq_tipo(e, variables))) .pq_error("Un anillo suma 100 %: no sirve para una pregunta con varias respuestas. Usa grafico_barras().")
  f <- tabla_frecuencias(e, variables)
  f <- f[f$casos > 0, ]
  if (nrow(f) > 6L) .pq_error("\"", variables, "\" tiene ", nrow(f), " opciones con casos. Un anillo se lee hasta con 6: usa grafico_barras().")
  f$opcion <- factor(f$opcion, f$opcion)
  col <- .pq_colores(e, variables, as.character(f$opcion))
  luz <- colSums(grDevices::col2rgb(col) * c(0.299, 0.587, 0.114))
  f$tinta <- ifelse(luz < 140, "white", .PQ_TINTA)
  g <- ggplot2::ggplot(f, ggplot2::aes(x = 2, y = .data$porcentaje, fill = .data$opcion)) +
    ggplot2::geom_col(width = 1, colour = "white", linewidth = 0.8, position = ggplot2::position_stack(reverse = TRUE)) +
    ggplot2::geom_text(ggplot2::aes(label = ifelse(.data$porcentaje >= 5, .pq_pct(.data$porcentaje, 0L), ""), colour = .data$tinta), position = ggplot2::position_stack(vjust = 0.5, reverse = TRUE), size = 4.4) +
    ggplot2::coord_polar(theta = "y") + ggplot2::xlim(0.6, 2.5) + ggplot2::scale_colour_identity() +
    ggplot2::scale_fill_manual(values = col, breaks = levels(f$opcion), labels = paste0(levels(f$opcion), " (", .pq_pct(f$porcentaje), ")")) + .pq_tema() +
    ggplot2::theme(axis.text = ggplot2::element_blank(), legend.position = "right") +
    ggplot2::labs(title = .pq_partir(.pq_titulo(e, titulo, variables), 70L), caption = .pq_base_texto(e, f$base))
  .pq_medida(g, 8, 4.8)
}

.pq_columna_numero <- function(e, variables) {
  .pq_variables(e, variables, una = TRUE)
  if (nzchar(.pq_lista_de(e, variables))) .pq_error("\"", variables, "\" es una pregunta con opciones: usa grafico_barras().")
  x <- suppressWarnings(as.numeric(as.character(e$datos[[variables]])))
  if (all(is.na(x))) .pq_error("\"", variables, "\" no tiene números.")
  x
}

#' @export
grafico_histograma <- function(estudio, variables, titulo = NULL) {
  e <- .pq_estudio(estudio)
  x <- .pq_columna_numero(e, variables)
  d <- data.frame(valor = x, peso = if (.pq_ponderado(e)) .pq_pesar(e)$peso else 1)
  d <- d[!is.na(d$valor) & d$peso > 0, ]
  # Intervalos de ancho entero cuando los datos lo son, para que los rótulos se lean.
  entero <- all(d$valor == round(d$valor))
  if (entero) {
    ancho <- max(1, ceiling((diff(range(d$valor)) + 1) / 12))
    desde <- seq(floor(min(d$valor) / ancho) * ancho, max(d$valor), by = ancho)
    rotulo <- if (ancho == 1) as.character(desde) else paste(desde, "a", desde + ancho - 1)
  } else {
    cortes <- pretty(d$valor, 10L)
    desde <- cortes[-length(cortes)]
    rotulo <- paste(format(desde, trim = TRUE), "a", format(cortes[-1], trim = TRUE))
  }
  k <- findInterval(d$valor, desde)
  p <- data.frame(tramo = factor(rotulo, rotulo), porcentaje = 100 * vapply(seq_along(desde), function(i) sum(d$peso[k == i]), 1) / sum(d$peso))
  g <- ggplot2::ggplot(p, ggplot2::aes(x = .data$tramo, y = .data$porcentaje)) +
    ggplot2::geom_col(fill = .PQ_TINTA, width = 0.94) +
    ggplot2::geom_text(ggplot2::aes(label = ifelse(.data$porcentaje > 0, .pq_pct(.data$porcentaje), "")), vjust = -0.5, size = 3.7, colour = .PQ_TINTA) +
    ggplot2::scale_y_continuous(expand = ggplot2::expansion(mult = c(0, 0.1))) + .pq_tema() +
    ggplot2::theme(axis.text.y = ggplot2::element_blank(), axis.text.x = ggplot2::element_text(size = 10, colour = .PQ_TINTA)) +
    ggplot2::labs(title = .pq_partir(.pq_titulo(e, titulo, variables)), caption = .pq_base_texto(e, nrow(d)))
  .pq_medida(g, 10, 4.8)
}

#' @export
grafico_cajas <- function(estudio, variables, cruces = NULL, titulo = NULL) {
  e <- .pq_estudio(estudio)
  x <- .pq_columna_numero(e, variables)
  if (is.null(cruces)) {
    grupo <- factor(rep("Total", length(x)))
  } else {
    .pq_cruces(e, cruces)
    if (length(cruces) != 1L) .pq_error("`cruces` admite una sola variable en esta función.")
    if (grepl("^select_multiple", .pq_tipo(e, cruces))) .pq_error("\"", cruces, "\" admite varias respuestas: sus grupos se cruzan entre sí.")
    o <- .pq_opciones(e, cruces)
    grupo <- factor(as.character(e$datos[[cruces]]), names(o), unname(o))
  }
  d <- data.frame(grupo = grupo, valor = x, peso = if (.pq_ponderado(e)) .pq_pesar(e)$peso else 1)
  d <- droplevels(d[!is.na(d$grupo) & !is.na(d$valor) & d$peso > 0, ])
  base <- table(d$grupo)
  media <- vapply(split(d, d$grupo), function(z) sum(z$valor * z$peso) / sum(z$peso), 1)
  m <- data.frame(grupo = factor(names(media), levels(d$grupo)), valor = unname(media))
  partes <- lapply(split(d, d$grupo), function(z) {
    q <- vapply(c(0.25, 0.5, 0.75), function(p) .indicadores_cuantil_ponderado(z$valor, z$peso, p), 1)
    dentro <- z$valor >= q[1] - 1.5 * (q[3] - q[1]) & z$valor <= q[3] + 1.5 * (q[3] - q[1])
    list(caja = data.frame(grupo = z$grupo[1], minimo = min(z$valor[dentro]), q1 = q[1], q2 = q[2], q3 = q[3], maximo = max(z$valor[dentro])), lejos = z[!dentro, ])
  })
  cajas <- do.call(rbind, lapply(partes, `[[`, "caja"))
  lejos <- do.call(rbind, lapply(partes, `[[`, "lejos"))
  g <- ggplot2::ggplot(d, ggplot2::aes(x = .data$grupo, y = .data$valor)) +
    ggplot2::geom_boxplot(data = cajas, ggplot2::aes(x = .data$grupo, ymin = .data$minimo, lower = .data$q1, middle = .data$q2, upper = .data$q3, ymax = .data$maximo),
      stat = "identity", inherit.aes = FALSE, width = 0.5, fill = "#DCE4F2", colour = .PQ_TINTA, linewidth = 0.5) +
    ggplot2::geom_point(data = lejos, size = 1.6, colour = .PQ_TINTA) +
    ggplot2::geom_point(data = m, shape = 23, size = 3.2, fill = "#D9534F", colour = "white") +
    ggplot2::geom_text(data = m, ggplot2::aes(label = formatC(.data$valor, format = "f", digits = 1)), nudge_x = 0.32, hjust = 0, size = 4, colour = .PQ_TINTA) +
    ggplot2::scale_x_discrete(labels = function(x) .pq_partir(x, 20L)) + .pq_tema("y") +
    ggplot2::labs(title = .pq_partir(.pq_titulo(e, titulo, variables)), caption = .pq_partir(paste0("El rombo es el promedio. ", sub("Porcentajes ponderados", "Datos ponderados", .pq_bases_texto(e, names(base), as.integer(base)))), 120L))
  .pq_medida(g, 9, 5)
}

#' @export
exportar_grafico <- function(grafico, archivo, ancho = NULL, alto = NULL) {
  if (!inherits(grafico, "ggplot")) .pq_error("`grafico` es lo que devuelve una función grafico_, por ejemplo grafico_barras(estudio, \"sexo\").")
  archivo <- .pq_archivo(archivo, c("png", "pdf", "svg"))
  m <- attr(grafico, "pq_medida") %||% c(10, 6)
  if (!is.null(ancho)) .pq_numero(ancho, "ancho")
  if (!is.null(alto)) .pq_numero(alto, "alto")
  ext <- tolower(tools::file_ext(archivo))
  .pq_motor(ggplot2::ggsave(archivo, grafico, width = ancho %||% m[1], height = alto %||% m[2], units = "in", dpi = 300, bg = "white",
    device = switch(ext, png = if (requireNamespace("ragg", quietly = TRUE)) ragg::agg_png else "png", pdf = grDevices::cairo_pdf, svg = grDevices::svg)))
  message("Archivo escrito: ", archivo)
  invisible(grafico)
}
