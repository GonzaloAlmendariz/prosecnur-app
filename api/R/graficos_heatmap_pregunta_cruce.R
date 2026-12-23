# =============================================================================
# graficos_heatmap_pregunta_cruce.R — mapa de calor de una pregunta por un cruce (L10-6, bandeja CCSS 2026-10-24)
# =============================================================================
#
# Tabla de calor de una pregunta de respuesta única por los grupos de otra: los grupos del cruce en las filas
# (precedidos por el Total) y las opciones de la pregunta en las columnas, en el orden del instrumento. Cada fila es la
# distribución de ese grupo (suma 100 %), calculada con `.plan_freq_tabla()` —el mismo helper que `.tab_freq()` del
# motor: mismo peso, mismas exclusiones, mismo orden—. Los casos de cada fila (sin ponderar) van entre paréntesis y la
# base de la lámina la declara la especificación.
#
# Nació como variante del heatmap de dimensiones (CCSS Perfil 2026, L10-6); desde el ADR 0137 la dibuja el tipo "Mapa de calor
# por cruce" (`p_heatmap_cruce`, graficos_heatmap_cruce.R).

#' ¿El objetivo es una pregunta de respuesta única de la base, y el cruce otra?
#' @keywords internal
.heatmap_objetivo_es_pregunta <- function(args) {
  obj <- as.character(args$objetivo %||% "")[1]; cr <- as.character(args$cruce %||% "")[1]
  sv <- (args$instrumento %||% list())$survey
  if (is.na(obj) || !nzchar(obj) || is.na(cr) || !nzchar(cr) || !is.data.frame(args$data) || !is.data.frame(sv)) return(FALSE)
  if (!all(c(obj, cr) %in% names(args$data))) return(FALSE)
  tipo <- function(v) trimws(as.character(sv$type[which(sv$name == v)][1]))
  all(grepl("^select_one(\\s|$)", c(tipo(obj), tipo(cr))))
}

#' Tabla de calor de una pregunta por los grupos de un cruce
#'
#' @param data Base (la de la fuente, con su peso).
#' @param instrumento Instrumento de la base (`survey`, `choices`, `orders_list`).
#' @param var Pregunta de respuesta única (columnas).
#' @param cruce Pregunta que define los grupos (filas), en el orden del instrumento.
#' @param filtros Filtros nombrados de la lámina.
#' @param box `list(top2box, top2box_labels)`: la columna Top Two Box (graficos_heatmap_top2box.R).
#' @return ggplot de respaldo con `attr(, "pulso_espec")` `heatmap/1` (filas = Total y grupos, columnas = opciones).
#' @keywords internal
graficar_heatmap_pregunta_cruce <- function(data, instrumento, var, cruce, filtros = list(), box = NULL) {
  e <- .heatmap_pc_espec(data, instrumento, var, cruce, filtros, box = box)
  df <- expand.grid(fila = seq_along(e$filas), col = seq_len(ncol(e$valores)))
  df$v <- e$valores[cbind(df$fila, df$col)]
  df$v_color <- ifelse(df$col %in% e$col_box, NA_real_, df$v)   # el Top Two Box no entra a la escala de color
  df$f <- factor(e$filas[df$fila], levels = rev(e$filas)); df$c <- factor(e$columnas$rotulo[df$col], levels = e$columnas$rotulo)
  tramos <- unlist(.std_paleta("calor")$tramos)
  p <- ggplot2::ggplot(df, ggplot2::aes(x = .data$c, y = .data$f, fill = .data$v_color)) +
    ggplot2::geom_tile(colour = .std_color("fondo"), linewidth = 1) +
    ggplot2::geom_text(ggplot2::aes(label = paste0(.data$v, "%")), size = 11 / ggplot2::.pt, fontface = "bold",
                       colour = ifelse(df$col %in% e$col_box, .std_color("verde_top_two_box"),
                                                     ifelse(df$v > mean(e$rango), "white", .std_color("azul")))) +
    ggplot2::scale_fill_gradientn(colours = tramos, limits = e$rango, guide = "none", na.value = "transparent") +
    ggplot2::scale_x_discrete(position = "top", labels = function(x) vapply(x, function(s) paste(strwrap(s, 16), collapse = "\n"), "")) +
    ggplot2::labs(x = NULL, y = NULL) + ggplot2::theme_minimal(base_family = "Arial") +
    ggplot2::theme(axis.text = ggplot2::element_text(colour = .std_color("azul"), size = 11, face = "bold"),
                   panel.grid = ggplot2::element_blank(),
                   plot.background = ggplot2::element_rect(fill = NA, colour = NA))
  attr(p, "pulso_espec") <- e
  attr(p, "note_outside") <- e$nota   # la base va al pie de la lámina (canal de las notas del motor)
  p
}

#' Ancho de la columna de filas: 2.75 in del recetario o, si un grupo con sus casos no cabe en una línea a 13 pt, lo
#' que pida (hasta 3.6 in); así cada fila mide una línea y la tabla entra entera
#' @keywords internal
.heatmap_pc_ancho_filas <- function(filas) {
  w <- max(.lam_ancho_txt(filas, 13, TRUE)) + 0.15
  min(3.6, max(2.75, ceiling(w * 20) / 20))
}

#' Especificación `heatmap/1` de la variante pregunta × cruce
#' @keywords internal
.heatmap_pc_espec <- function(data, instrumento, var, cruce, filtros = list(), box = NULL) {
  # Las frecuencias salen de `.tab_freq()` del motor cuando el render la expone (mismo peso, exclusiones, rótulos y orden
  # que el resto del mazo); fuera del render, de `.plan_freq_tabla()`, que es lo que ella llama.
  tab_freq <- dynGet(".tab_freq", ifnotfound = NULL)
  frec <- function(extra = list()) {
    t <- if (is.function(tab_freq)) tab_freq(var, filtros = c(filtros %||% list(), extra)) else {
      dd <- .apply_named_filters_safe(data, filters = c(filtros %||% list(), extra), arg_name = "filtros del mapa de calor")
      if (!nrow(dd)) NULL else .plan_freq_tabla(dd, var, survey = instrumento$survey, sm_vars_force = NULL,
                                                orders_list = instrumento$orders_list, mostrar_todo = TRUE, casos = TRUE)
    }
    if (is.null(t) || !nrow(t)) return(NULL)
    t <- as.data.frame(t, stringsAsFactors = FALSE)
    tot <- trimws(as.character(t$Opciones)) == "Total"
    list(opciones = as.character(t$Opciones[!tot]), pct = 100 * suppressWarnings(as.numeric(t$pct[!tot])),
         casos = suppressWarnings(as.numeric((t$n_casos %||% t$n)[tot][1])))
  }
  total <- frec()
  if (is.null(total) || !is.finite(total$casos) || total$casos <= 0) {
    stop("mapa de calor: la pregunta `", var, "` no tiene respuestas con los filtros de la lámina.", call. = FALSE)
  }
  opciones <- .equiv_escala_opciones(instrumento, cruce)
  cod <- vapply(opciones, function(o) as.character(o$codigo %||% "")[1], character(1))
  etq <- vapply(opciones, function(o) as.character(o$etiqueta %||% "")[1], character(1))
  etq[!nzchar(etq)] <- cod[!nzchar(etq)]
  filas <- list(c(list(rotulo = "Total"), total)); omitidos <- character(0)
  for (k in seq_along(cod)) {
    f <- frec(stats::setNames(list(cod[k]), cruce))
    if (is.null(f) || !is.finite(f$casos) || f$casos <= 0) next
    # Piso de casos (Gonzalo, 2026-12-22, DCI p78): un grupo con menos de 5 casos no sale; el pie dice cuál se omitió.
    if (f$casos < .COMPARACION_PISO_CASOS) { omitidos <- c(omitidos, sprintf("%s (%s)", etq[k], .dumbbell_fmt_casos(f$casos))); next }
    filas[[length(filas) + 1L]] <- c(list(rotulo = etq[k]), f)
  }
  crudo <- do.call(rbind, lapply(filas, function(f) f$pct[match(total$opciones, f$opciones)]))
  crudo[!is.finite(crudo)] <- 0
  casos <- vapply(filas, function(f) f$casos, 0)
  chica <- casos < 15
  rot <- sprintf("%s (%s%s)", vapply(filas, `[[`, "", "rotulo"), .dumbbell_fmt_casos(casos), ifelse(chica, "*", ""))
  dimnames(crudo) <- list(rot, total$opciones)
  v <- crudo; v[] <- .pulso_round_half_up(as.vector(crudo), 0)
  lo <- max(0, floor(min(crudo) / 5) * 5); hi <- min(100, ceiling(max(crudo) / 5) * 5)
  if (hi <= lo) { lo <- max(0, lo - 5); hi <- min(100, hi + 5) }
  nota <- paste0("Base: ", .dumbbell_fmt_casos(total$casos), " casos que respondieron. Entre paréntesis, los casos de cada fila",
                 if (any(chica)) ". * Menos de 15 casos" else "",
                 if (length(omitidos)) paste0(". Se ", if (length(omitidos) == 1L) "omite " else "omiten ", paste(omitidos, collapse = " y "),
                                              ", con menos de ", .COMPARACION_PISO_CASOS, " casos") else "", ".")
  e <- list(version = "heatmap/1", tipo = "heatmap_dim", variante = "pregunta_cruce", filas = rot,
            columnas = data.frame(rotulo = total$opciones, n = NA_real_, stringsAsFactors = FALSE),
            valores = v, valores_crudos = crudo, col_total = NA_integer_, bloques = list(), rango = c(lo, hi),
            rotulo_escala = "% de cada fila", encabezado_dos_lineas = TRUE, n_casos_filas = unname(casos), nota = nota,
            ancho_filas = .heatmap_pc_ancho_filas(rot))
  # L10-10: la columna Top Two Box, al final y fuera de la escala de color (graficos_heatmap_top2box.R).
  .heatmap_pc_con_box(e, .heatmap_pc_box_cols(total$opciones, box))
}
