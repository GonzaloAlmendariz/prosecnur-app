# Etiqueta de segmento: porcentaje solo, o porcentaje con la frecuencia entre
# paréntesis.
#
# La decisión es de `mostrar_n_en_etiquetas` y de nada más. Antes la tomaba
# también `etiquetas_arriba_si_no_caben`, que es un ajuste de POSICIÓN —qué
# hacer cuando la etiqueta no entra en su segmento— y que el preset de la casa
# trae encendido: bastaba con eso para que todas las láminas de apiladas
# salieran «98% (51)» aunque el switch de frecuencia estuviera apagado y el
# propio motor de plan pidiera `mostrar_n_en_etiquetas = FALSE` en sus cinco
# llamadas. Dónde va el texto y qué dice el texto son dos decisiones distintas.
#
# `lab_arriba` es la variante que se usa cuando la etiqueta se desplaza fuera
# del segmento; lleva frecuencia bajo la misma condición, para que mover una
# etiqueta no cambie lo que informa.
.apiladas_etiquetas_con_frecuencia <- function(lab, n_txt, mostrar_n_en_etiquetas) {
  lab <- as.character(lab)
  n_txt <- as.character(n_txt)
  con_n <- nzchar(n_txt) & !is.na(n_txt) & !is.na(lab) & nzchar(lab)
  if (!isTRUE(mostrar_n_en_etiquetas)) {
    return(list(lab = lab, lab_arriba = lab))
  }
  lab_arriba <- lab
  lab_arriba[con_n] <- paste0(lab[con_n], " (", n_txt[con_n], ")")
  list(lab = lab_arriba, lab_arriba = lab_arriba)
}

# internal helpers for top/bottom box presets
.normalize_box_label <- function(x) {
  x <- as.character(x %||% "")[1]
  x <- iconv(x, from = "", to = "ASCII//TRANSLIT")
  x <- tolower(trimws(x))
  gsub("[^a-z0-9]+", " ", x)
}

.extract_special_code <- function(x) {
  x <- as.character(x %||% "")[1]
  if (!nzchar(trimws(x))) return(NA_real_)
  m <- regexec("^\\s*([0-9]{1,3})\\b", x, perl = TRUE)
  got <- regmatches(x, m)[[1]]
  if (length(got) < 2L) return(NA_real_)
  suppressWarnings(as.numeric(got[2]))
}

.is_special_box_choice <- function(col_name, label) {
  lab_norm <- .normalize_box_label(label)
  patterns <- c(
    "sin inf",
    "sin informacion",
    "valor perdido",
    "missing",
    "no sabe",
    "no contesta",
    "no responde",
    "ns nc",
    "ns nr",
    "no sabe no contesta",
    "no sabe no responde"
  )
  has_special_label <- any(vapply(patterns, grepl, logical(1), x = lab_norm, fixed = TRUE))
  code_candidates <- c(.extract_special_code(label), .extract_special_code(col_name))
  has_special_code <- any(is.finite(code_candidates) & code_candidates > 60)
  has_special_label || has_special_code
}

.default_box_cols <- function(cols_porcentaje,
                              etiquetas_grupos,
                              n = 2L,
                              side = c("top", "bottom")) {
  side <- match.arg(side)
  n <- suppressWarnings(as.integer(n)[1])
  if (!is.finite(n) || is.na(n) || n < 1L) n <- 1L

  labels_map <- etiquetas_grupos[cols_porcentaje]
  labels_map <- as.character(labels_map)
  if (!length(labels_map)) labels_map <- rep("", length(cols_porcentaje))
  labels_map[is.na(labels_map)] <- ""

  keep <- !.graficos_no_sustantivos_box(  # graficos_no_sustantivos.R: el no sustantivo (9, 77, «No sé»…) nunca suma
    cols_porcentaje, labels_map
  )

  eligible <- cols_porcentaje[keep]
  if (!length(eligible)) eligible <- cols_porcentaje

  # Una escala escrita de lo positivo a lo negativo (1 = Muy satisfecho ... 5 = Muy insatisfecho) tiene sus dos mejores
  # al principio: tomar las dos últimas sumaba la insatisfacción (prueba DCI, 2026-12-20). El sentido se lee de los
  # extremos con el mismo criterio que la armonización de escalas.
  sentido <- tryCatch(.escala_arm_sentido(labels_map[keep]), error = function(e) NA_character_)
  if (identical(sentido, "positivo_negativo")) side <- if (side == "top") "bottom" else "top"

  if (side == "top") {
    tail(eligible, min(n, length(eligible)))
  } else {
    head(eligible, min(n, length(eligible)))
  }
}

.auto_bar_width_apiladas <- function(n_categorias,
                                     grosor_barras_mult = 1,
                                     usar_grupos_canvas = TRUE,
                                     n_reales = n_categorias) {
  n_eff <- suppressWarnings(as.numeric(n_categorias)[1])
  if (!is.finite(n_eff) || is.na(n_eff) || n_eff <= 0) n_eff <- 1

  n_reales_eff <- suppressWarnings(as.numeric(n_reales)[1])
  if (!is.finite(n_reales_eff) || is.na(n_reales_eff) || n_reales_eff <= 0) {
    n_reales_eff <- n_eff
  }

  mult_eff <- suppressWarnings(as.numeric(grosor_barras_mult)[1])
  if (!is.finite(mult_eff) || is.na(mult_eff) || mult_eff <= 0) mult_eff <- 1

  # Calibracion suave, anclada a uso en PPT:
  # - pocas categorias: barras claramente visibles, sin quedar enclenques
  # - muchas categorias: sostener grosor para que no se afinen demasiado
  base <- stats::approx(
    x = c(1, 3, 5, 9, 12, 20),
    y = c(0.64, 0.70, 0.71, 0.72, 0.74, 0.78),
    xout = n_eff,
    rule = 2
  )$y

  if (!isTRUE(usar_grupos_canvas)) {
    # En barras sin columna de grupos, el mismo width se percibe mas grueso.
    # Compensamos suavemente para acercar el look al modo multi-fuente.
    base <- base * 0.88
  }

  out <- max(0.40, min(0.85, base * mult_eff))

  # Una sola fila REAL (dicotomicas apiladas tipicas): las filas virtuales
  # que evitan la "barra gigante aislada" (min_filas_layout = 2) dejaban una
  # cinta enclenque de ~22% del panel — feedback directo B36/G-2 ("barra muy
  # delgada y poco profesional"). Ensanchamos a una banda con cuerpo (~35%
  # del panel con 2 filas virtuales) conservando el centrado vertical. El
  # multiplicador del usuario sigue mandando por encima del piso.
  if (n_reales_eff == 1 && n_eff > n_reales_eff) {
    out <- max(out, min(1.20, 0.95 * mult_eff))
  }

  out
}

.estimate_label_width_apiladas <- function(labels, size) {
  labels <- as.character(labels)
  if (!length(labels)) return(numeric(0))

  size <- suppressWarnings(as.numeric(size))
  if (!length(size)) size <- 3
  size <- rep_len(size, length(labels))
  size[!is.finite(size)] <- 3

  chars <- nchar(labels, type = "width", allowNA = FALSE, keepNA = FALSE)
  chars[!is.finite(chars)] <- 0

  # Aproximación visual del ancho de etiqueta sobre escala 0-1.
  # Se usa para detectar colisiones entre etiquetas internas.
  est <- 0.005 + 0.0045 * pmax(chars, 2) + 0.0035 * pmax(size, 1)
  pmax(0.018, pmin(0.07, est))
}

.estimate_label_fit_width_apiladas <- function(labels, size) {
  labels <- as.character(labels)
  base <- .estimate_label_width_apiladas(labels, size)
  has_freq <- grepl("\\([^)]*\\d", labels)
  # Las etiquetas con frecuencia (% (n)) ocupan mucho mas que el porcentaje
  # solo. Si subestimamos este ancho terminan invadiendo el segmento vecino.
  base * ifelse(has_freq, 2.40, 0.72)
}

# Cuanto puede estirarse el panel sobre su alto natural cuando sobra hueco. Sin
# tope, una premisa sola en un hueco alto salia con la barra mas gruesa del mazo.
# Medido: subirlo a 2.4 no cambia nada, porque el limite real no es este sino el
# hueco disponible menos lo que ya reservan cabecera, leyenda y pie.
#
# CONFIRMADO en 2.6 sobre el mazo de Conta, persiguiendo la mitad inferior vacia
# (P23): el contenido paso de morir al 85.7 % de la zona util a morir al 86.2 %
# —la mediana no se movio— y la vara subio de 21 a 22 con una B3 mas. Trazado el
# presupuesto vertical de sus 25 graficos, el canvas YA llena su hueco: mediana
# 97.2 %. Lo que queda vacio no es hueco sin repartir, es la reserva de pie
# DENTRO del canvas. No volver a subir este tope por ese sintoma.
.BARRAS_PANEL_ESTIRA_MAX <- 1.8

# Rotulo de la columna extra. El entregable aprobado de 2021 lo escribia «TOP TWO
# BOX» (estilo fiel); el recetario moderno, que es el estandar (ADR 0092), lo
# escribe «Top Two Box» (recetario_piezas.R:14). Quien mida contra el aprobado
# debe buscar sin distinguir mayusculas.
.PPT_ROTULO_TOP_TWO_BOX <- "Top Two Box"

# Ancho de cada columna cuando van Top Two Box y Bottom Two Box juntas
# (filas_pulso, propuestas_rescatables.R:24: `wcol <- 1.25`).
.BTB_COLUMNA_IN <- 1.25

.finalizar_estado_labels_apiladas <- function(df_lab,
                                             color_texto_barras,
                                             color_texto_barras_fuera,
                                             fit_padding = 0.003,
                                             colores_grupos = NULL) {
  if (!NROW(df_lab)) return(df_lab)

  hjust <- suppressWarnings(as.numeric(df_lab$.hjust_label))
  hjust[!is.finite(hjust)] <- 0.5
  hjust <- pmax(0, pmin(1, hjust))

  width_est <- .estimate_label_fit_width_apiladas(df_lab$lab, df_lab$.size_label)
  if (".label_fit_scale" %in% names(df_lab)) {
    scale_width <- suppressWarnings(as.numeric(df_lab$.label_fit_scale))
    scale_width[!is.finite(scale_width) | is.na(scale_width)] <- 1
    width_est <- width_est * scale_width
  }
  span_left <- df_lab$x_label - hjust * width_est
  span_right <- df_lab$x_label + (1 - hjust) * width_est

  tol <- max(0.0015, suppressWarnings(as.numeric(fit_padding)[1]) %||% 0.003)
  inside_bar <- is.finite(span_left) &
    is.finite(span_right) &
    span_left >= 0 - tol &
    span_right <= 1 + tol &
    df_lab$x_label >= 0 - tol &
    df_lab$x_label <= 1 + tol
  inside_bar[is.na(inside_bar)] <- FALSE

  forced_out <- if (".forzar_fuera" %in% names(df_lab)) as.logical(df_lab$.forzar_fuera) else FALSE
  if (length(forced_out) != nrow(df_lab)) forced_out <- rep(FALSE, nrow(df_lab))
  forced_out[is.na(forced_out)] <- FALSE

  df_lab$.label_fuera <- forced_out | !inside_bar

  df_lab$.col_label <- ifelse(df_lab$.label_fuera, color_texto_barras_fuera,
                              color_texto_barras)
  df_lab$.span_label_left <- span_left
  df_lab$.span_label_right <- span_right
  df_lab
}

.limitar_una_label_fuera_por_barra_apiladas <- function(df_lab,
                                                        var_categoria,
                                                        color_texto_barras,
                                                        fit_padding = 0.003,
                                                        etiquetas_peq_padding = 0.012) {
  if (!NROW(df_lab) || !".label_fuera" %in% names(df_lab)) return(df_lab)

  grupos <- if (var_categoria %in% names(df_lab)) {
    split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
  } else {
    list(seq_len(nrow(df_lab)))
  }

  fit_padding <- max(0.002, suppressWarnings(as.numeric(fit_padding)[1]) %||% 0.003)
  gap <- max(0.010, suppressWarnings(as.numeric(etiquetas_peq_padding)[1]) %||% 0.012)

  for (idx in grupos) {
    fuera <- idx[df_lab$.label_fuera[idx] %in% TRUE]
    if (length(fuera) <= 1L) next

    forced <- integer(0)
    if (".forzar_fuera" %in% names(df_lab)) {
      forced <- fuera[df_lab$.forzar_fuera[fuera] %in% TRUE]
    }
    keep_out <- if (length(forced)) {
      forced[which.min(df_lab$x_label[forced])]
    } else {
      span_left <- if (".span_label_left" %in% names(df_lab)) df_lab$.span_label_left[fuera] else df_lab$x_label[fuera]
      span_right <- if (".span_label_right" %in% names(df_lab)) df_lab$.span_label_right[fuera] else df_lab$x_label[fuera]
      overflow <- pmax(0, -span_left) + pmax(0, span_right - 1)
      overflow[!is.finite(overflow)] <- 0
      fuera[which.max(overflow + (1 - df_lab$x_left[fuera]) * 1e-6)]
    }

    inside <- setdiff(fuera, keep_out)
    if (!length(inside)) next

    ord_left <- inside[df_lab$x_center[inside] <= 0.5]
    ord_left <- ord_left[order(df_lab$x_left[ord_left], seq_along(ord_left))]
    cursor_left <- fit_padding

    for (id in ord_left) {
      width <- .estimate_label_fit_width_apiladas(df_lab$lab[id], df_lab$.size_label[id]) * 1.15
      width <- min(max(width, 0.020), 0.12)
      x_max <- max(fit_padding, 1 - width - fit_padding)
      x_inside <- min(max(cursor_left, df_lab$x_left[id] + fit_padding), x_max)

      df_lab$x_label[id] <- x_inside
      df_lab$.hjust_label[id] <- 0
      df_lab$.label_fuera[id] <- FALSE
      df_lab$.col_label[id] <- color_texto_barras
      if (".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera[id] <- FALSE
      if (".fijar_label" %in% names(df_lab)) df_lab$.fijar_label[id] <- TRUE
      if (".repel_x_min" %in% names(df_lab)) df_lab$.repel_x_min[id] <- x_inside
      if (".repel_x_max" %in% names(df_lab)) df_lab$.repel_x_max[id] <- x_inside
      if (".span_label_left" %in% names(df_lab)) df_lab$.span_label_left[id] <- x_inside
      if (".span_label_right" %in% names(df_lab)) df_lab$.span_label_right[id] <- x_inside + width

      cursor_left <- x_inside + width + gap
    }

    ord_right <- inside[df_lab$x_center[inside] > 0.5]
    ord_right <- ord_right[order(df_lab$x_right[ord_right], decreasing = TRUE)]
    cursor_right <- 1 - fit_padding

    for (id in ord_right) {
      width <- .estimate_label_fit_width_apiladas(df_lab$lab[id], df_lab$.size_label[id]) * 1.15
      width <- min(max(width, 0.020), 0.12)
      x_min <- min(1 - fit_padding, width + fit_padding)
      x_inside <- max(min(cursor_right, df_lab$x_right[id] - fit_padding), x_min)

      df_lab$x_label[id] <- x_inside
      df_lab$.hjust_label[id] <- 1
      df_lab$.label_fuera[id] <- FALSE
      df_lab$.col_label[id] <- color_texto_barras
      if (".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera[id] <- FALSE
      if (".fijar_label" %in% names(df_lab)) df_lab$.fijar_label[id] <- TRUE
      if (".repel_x_min" %in% names(df_lab)) df_lab$.repel_x_min[id] <- x_inside
      if (".repel_x_max" %in% names(df_lab)) df_lab$.repel_x_max[id] <- x_inside
      if (".span_label_left" %in% names(df_lab)) df_lab$.span_label_left[id] <- x_inside - width
      if (".span_label_right" %in% names(df_lab)) df_lab$.span_label_right[id] <- x_inside

      cursor_right <- x_inside - width - gap
    }
  }

  df_lab
}

.acomodar_labels_dentro_barra_apiladas <- function(df_lab,
                                                   var_categoria,
                                                   color_texto_barras,
                                                   fit_padding = 0.003,
                                                   etiquetas_peq_padding = 0.012,
                                                   width_factor = 2.10) {
  if (!NROW(df_lab) || !".label_fuera" %in% names(df_lab)) return(df_lab)

  grupos <- if (var_categoria %in% names(df_lab)) {
    split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
  } else {
    list(seq_len(nrow(df_lab)))
  }

  fit_padding <- max(0.002, suppressWarnings(as.numeric(fit_padding)[1]) %||% 0.003)
  gap <- max(0.024, suppressWarnings(as.numeric(etiquetas_peq_padding)[1]) %||% 0.012)
  width_factor <- max(1, suppressWarnings(as.numeric(width_factor)[1]) %||% 1.35)

  for (idx in grupos) {
    inside <- idx[!(df_lab$.label_fuera[idx] %in% TRUE)]
    if (length(inside) < 2L) next

    widths <- .estimate_label_width_apiladas(
      df_lab$lab[inside],
      df_lab$.size_label[inside]
    ) * width_factor
    widths[!is.finite(widths) | is.na(widths)] <- 0.05

    hjust <- suppressWarnings(as.numeric(df_lab$.hjust_label[inside]))
    hjust[!is.finite(hjust) | is.na(hjust)] <- 0.5
    hjust <- pmax(0, pmin(1, hjust))

    span_left <- df_lab$x_label[inside] - hjust * widths
    span_right <- df_lab$x_label[inside] + (1 - hjust) * widths
    ord_local <- order(span_left, df_lab$x_label[inside], seq_along(inside))
    if (all(diff(span_left[ord_local]) >= 0) &&
        all(span_left[ord_local][-1] - span_right[ord_local][-length(ord_local)] >= gap)) {
      next
    }

    total_need <- sum(widths) + (length(widths) - 1L) * gap
    if (!is.finite(total_need) || total_need > (1 - 2 * fit_padding)) next

    ord <- inside[ord_local]
    widths_ord <- widths[ord_local]
    hjust_ord <- hjust[ord_local]
    cursor <- fit_padding

    for (pos in seq_along(ord)) {
      id <- ord[pos]
      width <- widths_ord[pos]
      hj <- hjust_ord[pos]
      x_min <- cursor + hj * width
      x_max <- 1 - fit_padding - (1 - hj) * width
      x_target <- max(df_lab$x_label[id], x_min)
      if (is.finite(x_max)) x_target <- min(x_target, x_max)

      df_lab$x_label[id] <- x_target
      df_lab$.hjust_label[id] <- hj
      df_lab$.label_fuera[id] <- FALSE
      df_lab$.col_label[id] <- color_texto_barras
      if (".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera[id] <- FALSE
      span_left_target <- x_target - hj * width
      span_right_target <- x_target + (1 - hj) * width
      if (".span_label_left" %in% names(df_lab)) df_lab$.span_label_left[id] <- span_left_target
      if (".span_label_right" %in% names(df_lab)) df_lab$.span_label_right[id] <- span_right_target

      cursor <- span_right_target + gap
    }
  }

  df_lab
}

.forzar_labels_dentro_barra_apiladas <- function(df_lab,
                                                 var_categoria,
                                                 color_texto_barras,
                                                 fit_padding = 0.003,
                                                 etiquetas_peq_padding = 0.012,
                                                 width_factor = 2.10) {
  if (!NROW(df_lab)) return(df_lab)

  grupos <- if (var_categoria %in% names(df_lab)) {
    split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
  } else {
    list(seq_len(nrow(df_lab)))
  }

  fit_padding <- max(0.002, suppressWarnings(as.numeric(fit_padding)[1]) %||% 0.003)
  gap <- max(0.016, suppressWarnings(as.numeric(etiquetas_peq_padding)[1]) %||% 0.012)
  width_factor <- max(1, suppressWarnings(as.numeric(width_factor)[1]) %||% 1.35)

  for (idx in grupos) {
    visible <- idx[nzchar(df_lab$lab[idx] %||% "")]
    if (!length(visible)) next

    base_widths <- .estimate_label_width_apiladas(
      df_lab$lab[visible],
      df_lab$.size_label[visible]
    )
    base_widths[!is.finite(base_widths) | is.na(base_widths)] <- 0.05

    available <- 1 - 2 * fit_padding - gap * max(0L, length(visible) - 1L)
    dyn_factor <- if (sum(base_widths) > 0 && is.finite(available) && available > 0) {
      min(width_factor, max(0.82, available / sum(base_widths)))
    } else {
      width_factor
    }

    widths <- base_widths * dyn_factor
    lower <- fit_padding + widths / 2
    upper <- 1 - fit_padding - widths / 2

    target <- suppressWarnings(as.numeric(df_lab$x_label[visible]))
    bad_target <- !is.finite(target)
    if (any(bad_target)) target[bad_target] <- df_lab$x_center[visible][bad_target]
    target <- pmin(upper, pmax(lower, target))

    x_adj <- .repel_label_positions_apiladas(
      x = target,
      labels = df_lab$lab[visible],
      label_size = df_lab$.size_label[visible],
      movable = rep(TRUE, length(visible)),
      hjust = rep(0.5, length(visible)),
      max_shift = 1,
      x_min = rep(fit_padding, length(visible)),
      x_max = rep(1 - fit_padding, length(visible)),
      padding = gap,
      max_iter = 24L,
      bias_right = 0.72,
      edge_margin = 0,
      width_factor = dyn_factor,
      bias_toward_center = TRUE,
      center_ref = 0.5
    )

    x_adj <- pmin(upper, pmax(lower, x_adj))
    df_lab$x_label[visible] <- x_adj
    df_lab$.hjust_label[visible] <- 0.5
    df_lab$.label_fuera[visible] <- FALSE
    df_lab$.col_label[visible] <- color_texto_barras
    if (".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera[visible] <- FALSE
    if (".span_label_left" %in% names(df_lab)) df_lab$.span_label_left[visible] <- x_adj - widths / 2
    if (".span_label_right" %in% names(df_lab)) df_lab$.span_label_right[visible] <- x_adj + widths / 2
  }

  df_lab
}

.posicionar_labels_arriba_si_no_caben_apiladas <- function(df_lab,
                                                           var_categoria,
                                                           usar_y_numerico,
                                                           grosor_eff,
                                                           fit_padding = 0.003,
                                                           etiquetas_peq_padding = 0.012,
                                                           color_texto_barras_fuera,
                                                           colores_grupos = NULL,
                                                           color_conectores_etiquetas = c("tenue", "segmento", "azul_pulso"),
                                                           posicion_conector_etiquetas = c("centro", "izquierda", "derecha"),
                                                           offset_y = 0.17,
                                                           connector_gap_y = 0.060,
                                                           width_factor = 2.15) {
  if (!NROW(df_lab)) return(df_lab)

  color_conectores_etiquetas <- match.arg(color_conectores_etiquetas)
  posicion_conector_etiquetas <- match.arg(posicion_conector_etiquetas)

  if (!".label_arriba" %in% names(df_lab)) df_lab$.label_arriba <- FALSE
  if (!"y_label" %in% names(df_lab)) {
    df_lab$y_label <- if (".y_plot" %in% names(df_lab)) df_lab$.y_plot else NA_real_
  }
  if (!"x_conector_label" %in% names(df_lab)) df_lab$x_conector_label <- NA_real_
  if (!"x_conector_barra" %in% names(df_lab)) df_lab$x_conector_barra <- NA_real_
  if (!"y_conector_label" %in% names(df_lab)) df_lab$y_conector_label <- NA_real_
  if (!"y_conector_barra" %in% names(df_lab)) df_lab$y_conector_barra <- NA_real_
  if (!".col_conector" %in% names(df_lab)) df_lab$.col_conector <- color_texto_barras_fuera

  if (!isTRUE(usar_y_numerico) || !".y_plot" %in% names(df_lab)) {
    return(df_lab)
  }

  fit_padding <- max(0.002, suppressWarnings(as.numeric(fit_padding)[1]) %||% 0.003)
  gap <- max(0.016, suppressWarnings(as.numeric(etiquetas_peq_padding)[1]) %||% 0.012)
  offset_y <- suppressWarnings(as.numeric(offset_y)[1])
  if (!is.finite(offset_y) || is.na(offset_y) || offset_y <= 0) offset_y <- 0.13
  connector_gap_y <- suppressWarnings(as.numeric(connector_gap_y)[1])
  if (!is.finite(connector_gap_y) || is.na(connector_gap_y) || connector_gap_y < 0) connector_gap_y <- 0.035
  width_factor <- max(1, suppressWarnings(as.numeric(width_factor)[1]) %||% 1.55)

  grosor_eff <- suppressWarnings(as.numeric(grosor_eff)[1])
  if (!is.finite(grosor_eff) || is.na(grosor_eff) || grosor_eff <= 0) grosor_eff <- 0.70

  color_segmento <- rep(color_texto_barras_fuera, nrow(df_lab))
  if (!is.null(colores_grupos)) {
    cg <- colores_grupos
    if (!is.null(names(cg)) && length(names(cg))) {
      hit <- as.character(cg[match(as.character(df_lab$.grupo), names(cg))])
      ok <- !is.na(hit) & nzchar(hit)
      color_segmento[ok] <- hit[ok]
    }
  }

  grupos <- if (var_categoria %in% names(df_lab)) {
    split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
  } else {
    list(seq_len(nrow(df_lab)))
  }

  top_y <- df_lab$.y_plot + grosor_eff / 2

  for (idx in grupos) {
    visible <- idx[nzchar(df_lab$lab[idx] %||% "")]
    if (!length(visible)) next
    mover <- visible[df_lab$.label_fuera[visible] %in% TRUE]
    if (!length(mover)) next

    if (".lab_arriba" %in% names(df_lab)) {
      lab_arriba <- as.character(df_lab$.lab_arriba[mover])
      usar_lab_arriba <- !is.na(lab_arriba) & nzchar(lab_arriba)
      if (any(usar_lab_arriba)) {
        df_lab$lab[mover[usar_lab_arriba]] <- lab_arriba[usar_lab_arriba]
      }
    }

    label_widths <- .estimate_label_width_apiladas(
      df_lab$lab[mover],
      df_lab$.size_label[mover]
    )
    widths <- label_widths * width_factor
    if (".label_fit_scale" %in% names(df_lab)) {
      scale_width <- suppressWarnings(as.numeric(df_lab$.label_fit_scale[mover]))
      scale_width[!is.finite(scale_width) | is.na(scale_width)] <- 1
      label_widths <- label_widths * scale_width
      widths <- widths * scale_width
    }
    label_widths[!is.finite(label_widths) | is.na(label_widths)] <- 0.05
    widths[!is.finite(widths) | is.na(widths)] <- 0.05

    lower <- fit_padding + widths / 2
    upper <- 1 - fit_padding - widths / 2
    impossible <- lower > upper
    if (any(impossible)) {
      lower[impossible] <- 0.5
      upper[impossible] <- 0.5
    }

    target <- suppressWarnings(as.numeric(df_lab$x_center[mover]))
    target[!is.finite(target)] <- 0.5
    target <- pmin(upper, pmax(lower, target))

    x_adj <- .repel_label_positions_apiladas(
      x = target,
      labels = df_lab$lab[mover],
      label_size = df_lab$.size_label[mover],
      movable = rep(TRUE, length(mover)),
      hjust = rep(0.5, length(mover)),
      max_shift = 1,
      x_min = rep(fit_padding, length(mover)),
      x_max = rep(1 - fit_padding, length(mover)),
      padding = gap,
      max_iter = 28L,
      bias_right = 0.55,
      edge_margin = 0,
      width_factor = width_factor,
      bias_toward_center = TRUE,
      center_ref = 0.5
    )
    x_adj <- pmin(upper, pmax(lower, x_adj))
    x_conector_label <- switch(
      posicion_conector_etiquetas,
      izquierda = x_adj - label_widths / 2,
      derecha = x_adj + label_widths / 2,
      centro = x_adj
    )
    x_conector_label <- pmin(1 - fit_padding, pmax(fit_padding, x_conector_label))

    df_lab$x_label[mover] <- x_adj
    df_lab$.hjust_label[mover] <- 0.5
    df_lab$.label_fuera[mover] <- TRUE
    df_lab$.label_arriba[mover] <- TRUE
    df_lab$.col_label[mover] <- color_texto_barras_fuera
    # «tenue» es la guía del recetario (gris tenue, barra_apilada() de recetario.R); las otras dos son de antes.
    df_lab$.col_conector[mover] <- switch(color_conectores_etiquetas,
      azul_pulso = color_texto_barras_fuera,
      segmento = color_segmento[mover],
      .std_color("texto_tenue"))
    df_lab$y_label[mover] <- top_y[mover] + offset_y
    df_lab$x_conector_label[mover] <- x_conector_label
    df_lab$x_conector_barra[mover] <- df_lab$x_center[mover]
    df_lab$y_conector_label[mover] <- top_y[mover] + connector_gap_y
    df_lab$y_conector_barra[mover] <- top_y[mover] - max(0.010, connector_gap_y * 0.15)
    if (".fijar_label" %in% names(df_lab)) df_lab$.fijar_label[mover] <- TRUE
    if (".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera[mover] <- TRUE
  }

  df_lab
}

.finalizar_labels_interiores_apiladas <- function(df_lab,
                                                  var_categoria,
                                                  color_texto_barras,
                                                  color_texto_barras_fuera,
                                                  colores_grupos = NULL,
                                                  fit_padding = 0.003,
                                                  etiquetas_peq_padding = 0.012,
                                                  width_factor = 2.10) {
  if (!NROW(df_lab)) return(df_lab)

  df_lab <- .finalizar_estado_labels_apiladas(
    df_lab,
    color_texto_barras = color_texto_barras,
    color_texto_barras_fuera = color_texto_barras_fuera,
    fit_padding = fit_padding,
    colores_grupos = colores_grupos
  )
  df_lab <- .limitar_una_label_fuera_por_barra_apiladas(
    df_lab,
    var_categoria = var_categoria,
    color_texto_barras = color_texto_barras,
    fit_padding = fit_padding,
    etiquetas_peq_padding = etiquetas_peq_padding
  )
  df_lab <- .acomodar_labels_dentro_barra_apiladas(
    df_lab,
    var_categoria = var_categoria,
    color_texto_barras = color_texto_barras,
    fit_padding = fit_padding,
    etiquetas_peq_padding = etiquetas_peq_padding
  )
  df_lab <- .forzar_labels_dentro_barra_apiladas(
    df_lab,
    var_categoria = var_categoria,
    color_texto_barras = color_texto_barras,
    fit_padding = fit_padding,
    etiquetas_peq_padding = etiquetas_peq_padding,
    width_factor = width_factor
  )

  # El contraste va AQUI y no antes: cinco pasos de acomodo reasignan
  # `.col_label` al color fijo cuando meten una etiqueta dentro de su barra, y
  # cualquier decision tomada antes se pierde. Ver `graficador_contraste_texto.R`.
  df_lab <- .aplicar_contraste_labels_apiladas(df_lab, color_texto_barras,
                                               colores_grupos)

  df_lab
}


#' Recolorea las cifras interiores segun el segmento sobre el que caen
#' @keywords internal
.aplicar_contraste_labels_apiladas <- function(df_lab, color_texto_barras,
                                               colores_grupos = NULL) {
  if (!NROW(df_lab) || is.null(colores_grupos)) return(df_lab)
  if (!length(names(colores_grupos)) || !(".grupo" %in% names(df_lab))) return(df_lab)
  if (!(".col_label" %in% names(df_lab))) return(df_lab)

  dentro <- if (".label_fuera" %in% names(df_lab)) !as.logical(df_lab$.label_fuera) else rep(TRUE, nrow(df_lab))
  dentro[is.na(dentro)] <- TRUE
  if (!any(dentro)) return(df_lab)

  fill <- as.character(colores_grupos[match(as.character(df_lab$.grupo),
                                            names(colores_grupos))])
  hay <- dentro & !is.na(fill) & nzchar(fill)
  if (!any(hay)) return(df_lab)

  # Familia primero: un color unico para todo el grafico. Solo si los rellenos
  # no son de ninguna de las dos familias conocidas decide la luminancia,
  # segmento a segmento. Ver `graficador_contraste_texto.R`.
  fijo <- .contraste_familia(unname(colores_grupos))
  df_lab$.col_label[hay] <- if (!is.null(fijo)) {
    fijo
  } else {
    .contraste_texto(fill[hay], sobre_oscuro = color_texto_barras)
  }
  df_lab
}

.centrar_labels_interiores_segmento_apiladas <- function(df_lab,
                                                         color_texto_barras) {
  if (!NROW(df_lab)) return(df_lab)

  df_lab$x_label <- df_lab$x_center
  df_lab$.hjust_label <- 0.5
  df_lab$.label_fuera <- FALSE
  df_lab$.col_label <- color_texto_barras
  if (".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera <- FALSE
  if (".fijar_label" %in% names(df_lab)) df_lab$.fijar_label <- TRUE
  if (".repel_x_min" %in% names(df_lab)) df_lab$.repel_x_min <- df_lab$x_center
  if (".repel_x_max" %in% names(df_lab)) df_lab$.repel_x_max <- df_lab$x_center
  if (".span_label_left" %in% names(df_lab)) df_lab$.span_label_left <- NA_real_
  if (".span_label_right" %in% names(df_lab)) df_lab$.span_label_right <- NA_real_
  df_lab
}

.dejar_max_una_label_fuera_izq_apiladas <- function(df_lab,
                                                    idx_izq,
                                                    label_offset,
                                                    fit_padding,
                                                    etiquetas_peq_padding,
                                                    color_texto_barras) {
  if (!length(idx_izq) || length(idx_izq) < 2L) return(df_lab)

  first <- idx_izq[which.min(df_lab$x_left[idx_izq])]
  if (!is.finite(df_lab$x_left[first]) || df_lab$x_left[first] > 0.015) return(df_lab)

  ord_edge <- idx_izq[order(df_lab$x_left[idx_izq], seq_along(idx_izq))]
  gap <- max(etiquetas_peq_padding, 0.016)
  widths_all <- .estimate_label_width_apiladas(
    df_lab$lab[ord_edge],
    df_lab$.size_label[ord_edge]
  ) * 1.18
  widths_all[!is.finite(widths_all) | is.na(widths_all)] <- 0.05
  start_inside <- max(0.006, min(df_lab$x_left[first] + max(fit_padding, 0.003), 0.03))
  keep_out <- integer(0)
  inside <- ord_edge

  if (!".fijar_label" %in% names(df_lab)) df_lab$.fijar_label <- FALSE
  if (!".forzar_fuera" %in% names(df_lab)) df_lab$.forzar_fuera <- FALSE
  if (!".repel_x_min" %in% names(df_lab)) df_lab$.repel_x_min <- NA_real_
  if (!".repel_x_max" %in% names(df_lab)) df_lab$.repel_x_max <- NA_real_

  if (length(keep_out)) {
    df_lab$x_label[keep_out] <- df_lab$x_left[keep_out] - max(label_offset, 0.008)
    df_lab$.hjust_label[keep_out] <- 1
    df_lab$.repel_x_min[keep_out] <- max(-0.20, df_lab$x_label[keep_out])
    df_lab$.repel_x_max[keep_out] <- df_lab$x_label[keep_out]
    df_lab$.fijar_label[keep_out] <- TRUE
    df_lab$.forzar_fuera[keep_out] <- TRUE
  }

  if (length(inside)) {
    widths_inside <- .estimate_label_width_apiladas(
      df_lab$lab[inside],
      df_lab$.size_label[inside]
    ) * 1.35
    cursor <- if (length(keep_out)) {
      max(0.006, df_lab$x_right[keep_out] + max(fit_padding, 0.003))
    } else {
      start_inside
    }

    for (pos in seq_along(inside)) {
      id <- inside[pos]
      w <- widths_inside[pos]
      if (!is.finite(w) || is.na(w)) w <- 0.05
      x_inside <- min(max(cursor, 0.003), max(0.003, 1 - w - fit_padding))
      df_lab$x_label[id] <- x_inside
      df_lab$.hjust_label[id] <- 0
      df_lab$.label_fuera[id] <- FALSE
      df_lab$.col_label[id] <- color_texto_barras
      df_lab$.repel_x_min[id] <- x_inside
      df_lab$.repel_x_max[id] <- x_inside
      df_lab$.fijar_label[id] <- TRUE
      df_lab$.forzar_fuera[id] <- FALSE
      cursor <- x_inside + w + gap
    }
  }

  df_lab
}

.repel_label_positions_apiladas <- function(x,
                                            labels,
                                            label_size,
                                            movable,
                                            hjust = 0.5,
                                            max_shift = 0.05,
                                            x_min = 0,
                                            x_max = 1,
                                            padding = 0.003,
                                            max_iter = 16L,
                                            bias_right = 0.5,
                                            edge_margin = 0,
                                            width_factor = 1,
                                            bias_toward_center = FALSE,
                                            center_ref = 0.5) {
  x <- suppressWarnings(as.numeric(x))
  n <- length(x)
  if (!n) return(x)
  if (n == 1L) return(x)

  movable <- as.logical(movable)
  movable[is.na(movable)] <- FALSE
  if (!any(movable)) return(x)

  max_shift <- suppressWarnings(as.numeric(max_shift)[1])
  if (!is.finite(max_shift) || is.na(max_shift) || max_shift < 0) max_shift <- 0.05

  padding <- suppressWarnings(as.numeric(padding)[1])
  if (!is.finite(padding) || is.na(padding) || padding < 0) padding <- 0.003

  bias_right <- suppressWarnings(as.numeric(bias_right)[1])
  if (!is.finite(bias_right) || is.na(bias_right)) bias_right <- 0.5
  bias_right <- max(0, min(1, bias_right))

  edge_margin <- suppressWarnings(as.numeric(edge_margin)[1])
  if (!is.finite(edge_margin) || is.na(edge_margin) || edge_margin < 0) edge_margin <- 0

  width_factor <- suppressWarnings(as.numeric(width_factor)[1])
  if (!is.finite(width_factor) || is.na(width_factor) || width_factor <= 0) width_factor <- 1
  bias_toward_center <- isTRUE(bias_toward_center)
  center_ref <- suppressWarnings(as.numeric(center_ref)[1])
  if (!is.finite(center_ref) || is.na(center_ref)) center_ref <- 0.5
  center_ref <- max(0, min(1, center_ref))

  ord <- order(x, seq_along(x))
  inv <- order(ord)

  x_ord <- x[ord]
  labels_ord <- rep_len(as.character(labels), n)[ord]
  size_ord <- rep_len(suppressWarnings(as.numeric(label_size)), n)[ord]
  movable_ord <- movable[ord]
  hjust_ord <- rep_len(suppressWarnings(as.numeric(hjust)), n)[ord]
  hjust_ord[!is.finite(hjust_ord)] <- 0.5
  hjust_ord <- pmax(0, pmin(1, hjust_ord))

  x_min_vec <- rep_len(suppressWarnings(as.numeric(x_min)), n)
  x_max_vec <- rep_len(suppressWarnings(as.numeric(x_max)), n)
  x_min_vec[!is.finite(x_min_vec)] <- 0
  x_max_vec[!is.finite(x_max_vec)] <- 1

  x_min_ord <- x_min_vec[ord]
  x_max_ord <- x_max_vec[ord]
  swap_idx <- x_min_ord > x_max_ord
  if (any(swap_idx)) {
    tmp <- x_min_ord[swap_idx]
    x_min_ord[swap_idx] <- x_max_ord[swap_idx]
    x_max_ord[swap_idx] <- tmp
  }

  # Margen interno para que la etiqueta no toque el borde del segmento.
  x_min_ord <- pmin(x_max_ord - 1e-6, x_min_ord + edge_margin)
  x_max_ord <- pmax(x_min_ord + 1e-6, x_max_ord - edge_margin)

  width_est <- .estimate_label_width_apiladas(labels_ord, size_ord) * width_factor

  lower <- pmax(x_min_ord + hjust_ord * width_est, x_ord - max_shift)
  upper <- pmin(x_max_ord - (1 - hjust_ord) * width_est, x_ord + max_shift)

  impossible <- lower > upper
  if (any(impossible)) {
    seg_center_imp <- (x_min_ord[impossible] + x_max_ord[impossible]) / 2
    push_to_center <- ifelse(seg_center_imp <= center_ref, x_max_ord[impossible], x_min_ord[impossible])
    center_fix <- pmin(
      x_max_ord[impossible],
      pmax(x_min_ord[impossible], push_to_center)
    )
    lower[impossible] <- center_fix
    upper[impossible] <- center_fix
  }

  x_adj <- pmin(upper, pmax(lower, x_ord))

  max_iter <- suppressWarnings(as.integer(max_iter)[1])
  if (!is.finite(max_iter) || is.na(max_iter) || max_iter < 1L) max_iter <- 16L

  for (iter in seq_len(max_iter)) {
    changed <- FALSE

    for (i in seq_len(n - 1L)) {
      span_right_i <- x_adj[i] + (1 - hjust_ord[i]) * width_est[i]
      span_left_next <- x_adj[i + 1L] - hjust_ord[i + 1L] * width_est[i + 1L]
      current_gap <- span_left_next - span_right_i

      if (!is.finite(current_gap) || current_gap + 1e-9 >= padding) next

      overlap <- padding - current_gap
      left_room <- if (movable_ord[i]) max(0, x_adj[i] - lower[i]) else 0
      right_room <- if (movable_ord[i + 1L]) max(0, upper[i + 1L] - x_adj[i + 1L]) else 0

      if (left_room <= 0 && right_room <= 0) next

      shift_left <- 0
      shift_right <- 0

      if (movable_ord[i] && movable_ord[i + 1L]) {
        bias_eff <- bias_right
        if (isTRUE(bias_toward_center)) {
          pair_mid <- (x_adj[i] + x_adj[i + 1L]) / 2
          center_bias <- if (pair_mid < center_ref) {
            0.9
          } else if (pair_mid > center_ref) {
            0.1
          } else {
            0.5
          }
          bias_eff <- (bias_right + center_bias * 2) / 3
        }
        target_right <- overlap * bias_eff
        target_left <- overlap - target_right
        shift_right <- min(target_right, right_room)
        shift_left <- min(target_left, left_room)

        rem <- overlap - shift_left - shift_right
        if (rem > 1e-9 && right_room > shift_right) {
          extra <- min(rem, right_room - shift_right)
          shift_right <- shift_right + extra
          rem <- rem - extra
        }
        if (rem > 1e-9 && left_room > shift_left) {
          extra <- min(rem, left_room - shift_left)
          shift_left <- shift_left + extra
        }
      } else if (movable_ord[i]) {
        shift_left <- min(overlap, left_room)
      } else if (movable_ord[i + 1L]) {
        shift_right <- min(overlap, right_room)
      }

      if (shift_left > 0) x_adj[i] <- x_adj[i] - shift_left
      if (shift_right > 0) x_adj[i + 1L] <- x_adj[i + 1L] + shift_right
      if (shift_left > 0 || shift_right > 0) changed <- TRUE
    }

    x_adj <- pmin(upper, pmax(lower, x_adj))

    if (n > 1L) {
      for (i in 2:n) {
        prev_right <- x_adj[i - 1L] + (1 - hjust_ord[i - 1L]) * width_est[i - 1L]
        this_left <- x_adj[i] - hjust_ord[i] * width_est[i]
        if (this_left < prev_right + padding) {
          x_adj[i] <- min(upper[i], x_adj[i] + (prev_right + padding - this_left))
        }
      }
      for (i in seq.int(n - 1L, 1L)) {
        this_right <- x_adj[i] + (1 - hjust_ord[i]) * width_est[i]
        next_left <- x_adj[i + 1L] - hjust_ord[i + 1L] * width_est[i + 1L]
        if (this_right > next_left - padding) {
          x_adj[i] <- max(lower[i], x_adj[i] - (this_right - next_left + padding))
        }
      }
    }

    if (!changed) break
  }

  x_adj[inv]
}

#' Graficar barras apiladas (100%) con canvas opcional y exportación
#'
#' Construye un gráfico de **barras apiladas horizontales** normalizadas a 100% por categoría.
#' El insumo esperado es un `data.frame` en formato **ancho** con:
#' una columna de categorías (`var_categoria`), una columna de base (`var_n`) y varias columnas
#' de porcentajes (`cols_porcentaje`). Las columnas de porcentaje pueden venir como proporción
#' (`0–1`) o como porcentaje (`0–100`), controlado por `escala_valor`.
#'
#' La función convierte a formato largo, **normaliza** cada fila a suma 1, aplica un **cierre exacto**
#' para corregir residuos numéricos (ajustando el último segmento del stack), y luego grafica con
#' `geom_col()`. Las etiquetas de porcentaje internas se asignan de forma **exacta** para que, con los
#' decimales definidos, la suma sea 100.0/100.00/etc. por barra.
#'
#' En modo estándar (`usar_canvas = FALSE`) se devuelve un `ggplot` convencional con título/subtítulo
#' y leyenda inferior (si corresponde). En modo `usar_canvas = TRUE` se arma un **canvas** con
#' `cowplot` que separa placeholders internos (encabezado, etiquetas Y, panel de barras, columna extra,
#' leyenda y caption), permitiendo un control fino del layout (útil para exportación a PPT).
#'
#' Además, se puede agregar una columna de **barra extra** (por defecto, N) o indicadores tipo
#' `top2box`, `top3box` o `bottom2box` a partir de los segmentos apilados.
#'
#' Desde esta versión, el repelido de etiquetas pequenas es configurable: se puede ajustar el
#' detector de colisión (ancho estimado), el padding mínimo, el número de iteraciones, el sesgo
#' izquierda/derecha y un modo **confinado por segmento** para que las etiquetas no crucen a
#' segmentos vecinos ni se salgan visualmente de su barra. Además, `etiquetas_uniformes = TRUE`
#' activa un modo opt-in sin split `peq/grande`, con sesgo de empuje hacia el centro para
#' reducir choques. Por compatibilidad, el comportamiento legacy se mantiene cuando
#' `etiquetas_uniformes = FALSE` (default).
#'
#' @param data `data.frame` o `tibble` en formato ancho con columnas de categorías, base y porcentajes.
#' @param var_categoria Nombre de la columna categórica (eje Y).
#' @param var_etiqueta_categoria Columna opcional con la etiqueta visible de cada categoría.
#' @param var_n Nombre de la columna base (por ejemplo, N por categoría).
#' @param cols_porcentaje Vector con los nombres de columnas de porcentajes (segmentos apilados).
#' @param etiquetas_grupos Vector nombrado que mapea `cols_porcentaje` → etiqueta visible de cada segmento.
#'   Sus `names()` deben coincidir con `cols_porcentaje`.
#' @param etiquetas_leyenda Vector opcional con etiquetas visibles solo para la
#'   leyenda. Puede venir nombrado por las etiquetas finales de
#'   `etiquetas_grupos` o tener el mismo largo y orden que la escala.
#' @param cols_n Vector opcional que mapea cada columna de porcentaje a una
#'   columna de frecuencia absoluta. Si no tiene nombres, debe tener el mismo
#'   largo y orden que `cols_porcentaje`.
#' @param mostrar_n_en_etiquetas Si `TRUE`, agrega la frecuencia entre parentesis
#'   a las etiquetas de porcentaje, por ejemplo `9% (16)`.
#'
#' @param escala_valor Indica la escala de los porcentajes en `cols_porcentaje`:
#'   `"proporcion_1"` para `0–1` o `"proporcion_100"` para `0–100`.
#' @param colores_grupos Vector de colores opcional (idealmente nombrado por etiqueta final).
#' @param mostrar_valores Si `TRUE`, dibuja etiquetas internas de porcentaje.
#' @param decimales Decimales para etiquetas de porcentaje internas.
#' @param umbral_etiqueta Umbral mínimo de proporción para usar una etiqueta de tamano normal.
#'   Se mantiene por compatibilidad y actúa como alias de `umbral_etiqueta_normal`.
#' @param umbral_etiqueta_peq Umbral mínimo de proporción para mostrar una etiqueta pequena.
#'   Se mantiene por compatibilidad y actúa como alias de `umbral_mostrar_etiqueta`.
#' @param umbral_mostrar_etiqueta Umbral de proporción para reubicar etiquetas fuera del segmento.
#'   Los valores positivos por debajo de este umbral se etiquetan dentro del ancho total de la barra.
#' @param umbral_etiqueta_normal Umbral mínimo de proporción para usar una etiqueta de tamano normal.
#'   Controla tamaño de fuente y puede ser menor que `umbral_mostrar_etiqueta`.
#' @param umbral_ocultar_etiqueta Umbral de proporción bajo el cual se oculta solo
#'   la etiqueta de porcentaje, manteniendo visible el segmento de la barra.
#'
#' @param mostrar_barra_extra Si `TRUE`, dibuja una columna extra a la derecha (por defecto, basada en `var_n`).
#' @param barra_extra_preset Tipo de barra/indicador extra: `"ninguno"`, `"totales"`, `"top2box"`, `"top3box"` o `"bottom2box"`.
#' @param prefijo_barra_extra Prefijo del texto extra (por ejemplo, `"N = "`).
#' @param titulo_barra_extra Título de la columna extra en el canvas.
#'
#' @param titulo,subtitulo,nota_pie Textos del encabezado y caption (izquierda).
#' @param nota_pie_derecha Texto adicional para caption (derecha), concatenado cuando corresponda.
#' @param pos_titulo Alineación del encabezado: `"centro"`, `"izquierda"` o `"derecha"`.
#' @param pos_nota_pie Alineación del caption: `"derecha"`, `"izquierda"` o `"centro"`.
#' @param centro_cowplot Centro horizontal opcional para leyenda en canvas (coordenadas npc).
#'
#' @param color_titulo,size_titulo,color_subtitulo,size_subtitulo,color_nota_pie,size_nota_pie
#'   Estilos de texto del encabezado y caption.
#' @param color_leyenda,size_leyenda Estilos de texto de leyenda.
#' @param color_texto_barras,size_texto_barras,size_texto_barras_peq Estilos de etiquetas internas.
#' @param etiquetas_uniformes Si `TRUE`, activa modo uniforme de etiquetas:
#'   no separa entre etiquetas grandes/pequenas, muestra todo valor positivo
#'   y aplica el repelido dentro del ancho total de la barra.
#' @param repeler_etiquetas_peq Si `TRUE`, intenta separar horizontalmente las etiquetas pequenas
#'   cuando se superponen, manteniendolas cerca de su centro original. En modo uniforme,
#'   este repelido se aplica a todas las etiquetas visibles.
#' @param desplazamiento_max_etiquetas_peq Corrimiento horizontal maximo permitido para etiquetas
#'   pequenas, en la escala `0-1` de la barra normalizada.
#' @param etiquetas_peq_factor_ancho Multiplicador del ancho estimado de etiquetas pequenas para
#'   detectar colisiones. Valores mayores a `1` vuelven el detector más conservador y tienden a
#'   separar mejor textos como `2%`, `4%`, `5%`.
#' @param etiquetas_peq_padding Espacio horizontal mínimo adicional entre etiquetas pequenas
#'   (escala `0-1` de la barra).
#' @param etiquetas_peq_max_iter Número máximo de iteraciones del algoritmo de repelido.
#' @param etiquetas_peq_sesgo_derecha Sesgo de ajuste cuando dos etiquetas pequenas chocan.
#'   `0.5` reparte el movimiento de forma equilibrada; valores mayores desplazan más la etiqueta
#'   de la derecha (útil cuando se desea “empujar hacia adentro”).
#' @param etiquetas_peq_confinadas Si `TRUE`, las etiquetas pequenas solo se mueven dentro de su
#'   propio segmento apilado y no pueden cruzar a segmentos vecinos.
#' @param etiquetas_peq_margen_interno Margen de seguridad dentro del segmento cuando
#'   `etiquetas_peq_confinadas = TRUE`, para evitar textos pegados al borde.
#' @param etiquetas_arriba_si_no_caben Si `TRUE`, cuando una barra tiene al menos
#'   una etiqueta que no cabe en su segmento, mueve todas las etiquetas visibles de
#'   esa barra encima y las conecta con su segmento mediante una línea corta.
#' @param etiquetas_arriba_offset Separación vertical entre el borde superior de la
#'   barra y las etiquetas superiores, en unidades del eje Y interno.
#' @param color_conectores_etiquetas Color de las líneas que conectan etiquetas
#'   superiores con su segmento. `"segmento"` hereda el color del segmento;
#'   `"azul_pulso"` usa el color de texto fuera de barra.
#' @param posicion_conector_etiquetas Punto del texto superior desde donde sale
#'   la línea guía: `"centro"`, `"izquierda"` o `"derecha"`.
#' @param linewidth_conectores_etiquetas Grosor de las líneas que conectan etiquetas
#'   superiores con su segmento.
#' @param color_barra_extra,size_barra_extra,size_titulo_extra Estilos de la columna extra.
#' @param color_ejes,size_ejes Estilos de las etiquetas de categorías (dibujadas en canvas).
#' @param color_titulos_grupo,size_titulos_grupo Estilos para títulos de bloque izquierdo en canvas.
#' @param color_fondo Color de fondo (útil en exportación).
#'
#' @param grosor_barras Grosor manual de barras en `geom_col()`.
#' @param extra_derecha_rel Espacio extra al lado derecho cuando no se usa canvas y hay barra extra.
#' @param espacio_izquierda_rel Espacio relativo al lado izquierdo cuando no se usa canvas.
#' @param ancho_max_eje_y Ancho de wrap para etiquetas de categorías (requiere `stringr`).
#'
#' @param mostrar_leyenda Si `TRUE`, incluye leyenda (en no-canvas: abajo; en canvas: placeholder propio).
#' @param invertir_leyenda Si `TRUE`, invierte el orden de la leyenda.
#' @param invertir_barras Si `TRUE`, invierte el orden de categorías.
#' @param invertir_segmentos Si `TRUE`, invierte el orden del stack (segmentos).
#' @param textos_negrita Vector con tokens para forzar negrita por componente (por ejemplo,
#'   `"titulo"`, `"leyenda"`, `"porcentajes"`/`"valores"`, `"eje_y"`, `"barra_extra"`).
#'
#' @param usar_canvas Si `TRUE`, arma el gráfico con `cowplot` en placeholders internos.
#' @param var_grupo_id,var_grupo_titulo Columnas opcionales para agrupar categorías en bloques
#'   y dibujar un título por bloque en el canvas.
#' @param canvas_w_grupo,canvas_w_buf_grupo_etq Ancho relativo de la columna de bloque y su
#'   separación respecto a las etiquetas del cruce.
#' @param canvas_gap_grupos Separación vertical adicional entre bloques, expresada en “altos de fila”.
#' @param canvas_w_etiquetas,canvas_w_buf_etq_bars,canvas_w_buf_bars_extra,canvas_w_bars,canvas_w_extra
#'   Anchos relativos de columnas del canvas (etiquetas, buffers, panel, extra).
#' @param canvas_h_header_in,canvas_h_legend_in,canvas_h_caption_in,canvas_h_panel_in,canvas_h_toprow_in
#'   Alturas relativas (en pulgadas “virtuales”) para encabezado, panel, leyenda, caption y fila superior.
#' @param canvas_min_filas Mínimo de filas virtuales cuando `usar_canvas = TRUE`.
#'   Sirve para mantener alineación y grosor visual consistente entre gráficos
#'   con una sola barra y gráficos con múltiples barras.
#' @param canvas_pad_bars_y_in Padding vertical (in) dentro del placeholder del panel de barras (top/bottom).
#'
#' @param grosor_modo `"manual"` o `"auto"` para ajustar grosor según número de categorías.
#' @param grosor_barras_mult Multiplicador adicional para grosor en modo auto.
#'
#' @param legend_key_cm Tamaño de “key” de la leyenda.
#' @param legend_espaciado Espaciado lateral del texto de leyenda (pt).
#' @param legend_n_por_fila Número de ítems por fila en la leyenda.
#' @param legend_ancho_rel Ancho relativo mínimo reservado para la leyenda
#'   manual compacta en canvas. Si es `NULL`, se calcula con las etiquetas.
#' @param legend_gap_npc Separación horizontal entre ítems de leyenda manual
#'   compacta, en coordenadas normalizadas del canvas.
#' @param legend_key_aspect_yx Relación alto/ancho física usada para cuadrar
#'   la marca de color de la leyenda manual. Si es `NULL`, usa `alto / ancho`.
#'
#' @param encabezado_desplazamiento_in Ajuste vertical del encabezado (in).
#' @param encabezado_separacion_in Separación vertical entre título y subtítulo (in).
#' @param leyenda_desplazamiento_in Ajuste vertical de la leyenda (in).
#'
#' @param debug_ph_bordes Si `TRUE`, dibuja bordes de depuración de placeholders del canvas.
#' @param debug_ph_col,debug_ph_lwd Color y grosor de bordes de depuración.
#'
#' @param exportar Tipo de salida: `"rplot"` (devuelve el objeto), `"png"`, `"ppt"` o `"word"`.
#' @param path_salida Ruta de salida para exportaciones no-`rplot`.
#' @param ancho,alto Dimensiones (en pulgadas) para exportación.
#' @param alto_por_categoria Altura sugerida por categoría para el cálculo de panel en canvas.
#' @param grosor_min_in Piso de grosor de barra en PULGADAS, no en fracción de
#'   fila. El recetario declara 0.32 in para la familia de escala; una fracción
#'   equivalente no protege nada, porque depende de cuánto mida la fila. `0` o
#'   `NULL` lo desactiva. Ver `graficador_grosor_piso.R`.
#' @param dpi Resolución para PNG.
#'
#' @param ppt_append Si `TRUE` y el archivo existe, agrega una diapositiva; si no, crea un nuevo PPT.
#' @param ppt_layout,ppt_master Layout y master para la diapositiva en exportación a PPT.
#'
#' @return Si `exportar = "rplot"`, devuelve un objeto `ggplot` (en no-canvas) o un objeto `cowplot`
#'   (en canvas). En otros modos, exporta el archivo y retorna invisiblemente el gráfico.
#'
#' @examples
#' \dontrun{
#' p <- graficar_barras_apiladas(
#'   data = df_wide,
#'   var_categoria = "pregunta",
#'   var_n = "n_base",
#'   cols_porcentaje = c("pct_1","pct_2","pct_3"),
#'   etiquetas_grupos = c(pct_1="Sí", pct_2="No", pct_3="NS/NP"),
#'   usar_canvas = TRUE,
#'   exportar = "ppt",
#'   path_salida = "salida.pptx"
#' )
#' }
#' @family graficador
#' @export
graficar_barras_apiladas <- function(
    data,
    var_categoria,
    var_etiqueta_categoria = NULL,
    var_n,
    cols_porcentaje,
    etiquetas_grupos,
    etiquetas_leyenda     = NULL,
    cols_n                = NULL,
    mostrar_n_en_etiquetas = FALSE,
    escala_valor          = c("proporcion_1", "proporcion_100"),
    colores_grupos        = NULL,
    mostrar_valores       = TRUE,
    decimales             = 0,
    umbral_etiqueta       = 0.001,
    # Apagado por defecto: mostrar todos los porcentajes es el comportamiento
    # esperado, y ocultar los pequeños una decisión que se toma a mano.
    ocultar_etiquetas_pequenas = FALSE,
    # Enseña las categorías que se rotularían 0 %, con ancho visible y
    # conservando la suma 100 %. Es el ESCAPE de la regla de abajo: apagado
    # —el default— un segmento que redondea a 0 % no se dibuja.
    mostrar_categorias_en_cero = FALSE,
    # «N respuestas» junto a cada público en la lámina nativa (M10 de la maqueta; Gonzalo, 2026-10-13). Apagado por
    # defecto (N3b, 2026-10-22: «lo conversamos»); sólo `TRUE` lo escribe, como switcher opcional por gráfico.
    mostrar_respuestas    = FALSE,
    # N2 (Renzo, 2026-10-22): la línea gris entre un tema y el siguiente de la multiapilada. N2b: apagada por defecto (pedido expreso: sin líneas
    # entre temas); sólo `TRUE` explícito la dibuja. El filete del Total no depende de esto.
    filete_temas          = FALSE,
    # N1 (Renzo, 2026-10-22): piso de grosor de la barra en la lámina nativa de escala, en cm. NULL = el del informe o ninguno;
    # 0 = sin piso aunque el informe lo declare. Con piso, la lámina se parte en vez de apretar la barra (`.std_grosor()`).
    grosor_piso_cm        = NULL,
    # v7.25, ítem 4: dónde va el enunciado en la lámina nativa: «auto» (encima de su barra cuando la batería lleva
    # tarjetas), «arriba» (siempre encima) o «izquierda» (siempre en su columna). lamina_escala_premisa_arriba_ajuste.R
    premisa_posicion      = "auto",
    piso_categoria_cero   = .BARRAS_PISO_CERO,
    # `estandar` (cada cifra se redondea sola, el 0,5 sube) o `reparto` (resto
    # mayor, las cifras suman exactamente 100 %). Ver `.pulso_pct_metodo()`.
    metodo_redondeo       = "estandar",
    umbral_etiqueta_peq   = NULL,
    umbral_mostrar_etiqueta = NULL,
    umbral_etiqueta_normal  = NULL,
    umbral_ocultar_etiqueta = 0,
    mostrar_barra_extra   = TRUE,
    barra_extra_preset    = c("ninguno", "totales", "top2box", "top3box", "bottom2box"),
    prefijo_barra_extra   = NULL,
    titulo_barra_extra    = NULL,
    titulo                = NULL,
    subtitulo             = NULL,
    nota_pie              = NULL,
    # Marca del plan con la nota de redondeo (texto y si va solo cuando una
    # barra no suma 100 %): ver `.calculos_nota_resolver()`.
    nota_redondeo_pie     = NULL,
    nota_pie_derecha      = NULL,
    pos_titulo            = c("centro", "izquierda", "derecha"),
    pos_nota_pie          = c("derecha", "izquierda", "centro"),
    centro_cowplot        = NA_real_,

    # Estilo de texto y layout
    color_titulo          = .std_color("azul"),
    size_titulo           = 11,
    color_subtitulo       = .std_color("azul"),
    size_subtitulo        = 9,
    # Italica, como en barras agrupadas: el subtitulo es una acotacion sobre la
    # pregunta —«Pregunta de opcion multiple»—, no un segundo titulo. El formal
    # NO existia, asi que el `face` que le mandaba el motor se descartaba en
    # silencio y el aviso salia en redonda.
    face_subtitulo        = "italic",
    color_nota_pie        = .std_color("azul"),
    size_nota_pie         = 8,
    color_leyenda         = .std_color("azul"),
    size_leyenda          = 8,
    color_texto_barras    = "white",
    color_texto_barras_fuera = NULL,
    size_texto_barras     = 3,
    size_texto_barras_peq = NULL,
    # Sufijo POR CELDA, cuando cada segmento necesita el suyo: el caso de las
    # letras de significancia, donde el sufijo depende de la barra y del
    # segmento. Data frame con la columna de categoria, `.col_pct` y `.sufijo`.
    sufijos_etiqueta      = NULL,
    etiquetas_uniformes   = FALSE,
    repeler_etiquetas_peq = TRUE,
    desplazamiento_max_etiquetas_peq = 0.07,
    etiquetas_peq_factor_ancho = 1.25,
    etiquetas_peq_padding = 0.008,
    etiquetas_peq_max_iter = 16L,
    etiquetas_peq_sesgo_derecha = 0.5,
    etiquetas_peq_confinadas = FALSE,
    etiquetas_peq_margen_interno = 0,
    etiquetas_arriba_si_no_caben = TRUE,
    # Paso entre filas forzado desde fuera. Lo usa `multilista` para que todos
    # sus bloques compartan paso: sin esto cada uno lo calcula con SUS
    # categorias y las barras salen de distinto grosor en la misma lamina.
    row_step_forzado      = NULL,
    # Mapa `publico -> base` de la lamina entera, que el renderer de multilista
    # calcula recorriendo todos los bloques. Ver `graficador_n_por_barra.R`.
    bases_publico         = NULL,
    etiquetas_arriba_offset = 0.13,
    color_conectores_etiquetas = c("tenue", "segmento", "azul_pulso"),
    posicion_conector_etiquetas = c("centro", "izquierda", "derecha"),
    linewidth_conectores_etiquetas = 0.32,
    color_barra_extra     = .std_color("azul"),
    # 3 pt no es un tamano, es un borron. La columna extra lleva la cifra que
    # resume la lamina —el top-two-box— y salia mas pequena que cualquier otro
    # texto del grafico; dos rutas del motor ya la subian a 11 a mano, senal de
    # que el defecto nunca sirvio. Se alinea con `size_ejes` para que la cifra
    # pese lo que pesa un rotulo de barra.
    # La columna extra convive con un grafico cuyo texto va a 14 pt. Con los
    # defaults viejos —10 y 8.5— sus cifras y su titulo salian mas pequenos que
    # todo lo demas de la lamina, y eran el residuo mas grande de tipografia del
    # mazo: 202 cifras a 10 pt y 38 titulos a 8.5.
    #
    # No es que nadie los declarara: `.PRESETS_DEFAULT_PULSO` ya los pone a 16.
    # Lo que
    # pasa es que esa capa solo se aplica si el proyecto la trae en su config;
    # cuando no, se cae a estos defaults de firma, que nadie habia calibrado
    # contra el entregable. El aprobado no baja de 11 pt en ningun texto de
    # gráfico, asi que estos tampoco.
    size_barra_extra      = 12,
    size_titulo_extra     = 11,
    # Comparativo interanual de la columna extra (`graficos_top2box_comparativo.R`).
    # NULL deja la columna como siempre: una sola cifra, sin rejilla ni semaforo.
    barra_extra_comparativo = NULL,
    barra_extra_semaforo    = NULL,
    barra_extra_semaforo_colores = NULL,
    # Los umbrales también como escalares: `barra_extra_semaforo` es un vector
    # y la config de Gráficos no tiene input para eso. Con estos dos, la UI
    # puede mover el corte sin que nadie escriba un vector a mano.
    barra_extra_umbral_alto  = NULL,
    barra_extra_umbral_medio = NULL,
    barra_extra_tendencia   = TRUE,
    barra_extra_tolerancia_pp = 0,
    color_ejes            = .std_color("azul"),
    size_ejes             = 9,
    preservar_tamanos_texto = FALSE,
    color_titulos_grupo   = NULL,
    size_titulos_grupo    = NULL,
    color_fondo           = NA,
    font_family           = "Arial",

    grosor_barras         = 0.7,
    extra_derecha_rel     = 0.10,
    espacio_izquierda_rel = 0,
    ancho_max_eje_y       = NULL,

    mostrar_leyenda       = TRUE,
    leyenda_posicion      = c("abajo", "arriba", "derecha", "izquierda", "ninguna"),
    invertir_leyenda      = FALSE,
    invertir_barras       = FALSE,
    invertir_segmentos    = FALSE,
    textos_negrita        = NULL,

    # ==========================
    # BOXES POR LABEL
    # ==========================
    top2box_labels     = NULL,  # ej: c("De acuerdo","Muy de acuerdo")
    top3box_labels     = NULL,  # ej: c("Algo de acuerdo","De acuerdo","Muy de acuerdo")
    bottom2box_labels  = NULL,   # ej: c("Nada de acuerdo","En desacuerdo")

    # ==========================
    # CANVAS CONTROLADO
    # ==========================
    usar_canvas           = FALSE,
    var_grupo_id          = NULL,
    var_grupo_titulo      = NULL,
    canvas_w_grupo        = 0,
    # Porcion de la lamina que ocupa este grafico. El motor la pasa a cada
    # sub-bloque de escalas mixtas, donde la fila mide la mitad y el titulo tiene
    # que encogerse igual.
    titulos_grupo_alto_rel = 1,
    canvas_w_buf_grupo_etq= 0,
    # Medido sobre el entregable aprobado: separa 1.76 cm entre premisas contra
    # los 0.97 que daba el 0. La unidad son «altos de fila» y la fila mide
    # ~1.57 cm, asi que medio alto cubre la diferencia. Es lo que hay detras de
    # «se ve muy apretado» y «mas separacion entre pregunta y pregunta».
    canvas_gap_grupos     = 0.5,

    canvas_w_etiquetas      = 0.38,
    canvas_w_buf_etq_bars   = 0.00,
    canvas_w_buf_bars_extra = 0.00,
    canvas_w_bars           = 0.52,
    canvas_w_extra          = 0.10,

    canvas_h_header_in    = 0.75,
    canvas_h_legend_in    = 0.75,
    canvas_h_caption_in   = 0.40,
    canvas_h_reserva_pie_in = 0,
    canvas_h_panel_in     = NULL,
    canvas_h_panel_in_min = 0,
    canvas_h_toprow_in    = 0.18,
    canvas_min_filas      = 1L,
    canvas_pad_bars_y_in  = 0.08,

    # ==========================
    # CONTROL DE GROSOR
    # ==========================
    grosor_modo           = c("manual", "auto"),
    grosor_barras_mult    = 1.00,

    # ==========================
    # LEYENDA
    # ==========================
    legend_key_cm         = 0.30,
    # 6 pt y no 0.20: mismo criterio editorial que agrupadas (P13) — con 0.20
    # el swatch quedaba pegado al texto.
    legend_espaciado      = 6,
    legend_n_por_fila     = 6L,
    legend_ancho_rel      = NULL,
    legend_gap_npc        = 0.018,
    legend_key_aspect_yx  = NULL,

    # ==========================
    # AJUSTES POSICIONALES
    # ==========================
    encabezado_desplazamiento_in = 0,
    encabezado_separacion_in     = 0.14,
    leyenda_desplazamiento_in    = 0,

    # ==========================
    # DEBUG PH
    # ==========================
    debug_ph_bordes       = FALSE,
    # Plano, no subrayador: linea fina y fria. El magenta de 0.6 pintaba una
    # banda que tapaba lo que se auditaba. Ver `graficador_guia_arquitectonica.R`.
    debug_ph_col          = .GUIA_COL,
    debug_ph_lwd          = .GUIA_LWD,

    # ==========================
    # EXPORTAR
    # ==========================
    exportar              = c("rplot", "png", "ppt", "word"),
    path_salida           = NULL,
    ancho                 = 10,
    alto                  = 6,
    alto_por_categoria    = NULL,
    grosor_min_in         = 0.32,
    # ADR 0092: el grosor sale de la tabla del estándar por número de filas.
    # FALSE vuelve a la fracción de fila con piso y techo (comportamiento previo).
    grosor_estandar       = TRUE,
    # ADR 0092 (F2.4): la columna Top Two Box mide 1 in, a 0.1 in de la barra
    # (recetario_piezas.R:12-13). NULL vuelve al reparto proporcional previo.
    columna_extra_in      = .std_geom("columna_top_two_box"),
    # ADR 0092 (F2.5): junto a la columna Top Two Box, la Bottom Two Box del
    # recetario (filas_pulso, propuestas_rescatables.R:23-47): dos columnas de
    # 1.25 in con su rótulo y sus cifras en naranja.
    columna_bottom2box    = FALSE,
    # ADR 0092 (F2.5): fila «Total» ponderada por la base de cada actor, primera
    # y separada por un filete (graficador_fila_total.R).
    fila_total            = FALSE,
    # D-a (graficador_fila_total.R): con la fila Total encendida, "varias" pesa cada fila por sus casos (filas de bases
    # distintas) y "una" por su suma de pesos. NULL lo deduce de la columna `.base` si la tabla la trae.
    fila_total_bases      = NULL,
    # Contrato base-sin-ponderar F6: columnas de casos sin ponderar de la fila (`N_casos`) y de cada segmento (`nc_i`,
    # nombradas por la columna de porcentaje). Lo que el gráfico CUENTA va en casos; sin ellas, `var_n` y `cols_n`.
    var_n_casos           = NULL,
    cols_n_casos          = NULL,
    # ADR 0093: orden de la especificación nativa. Por defecto el declarado: los niveles de un cruce
    # (ciclo, sexo) no se reordenan. La batería de afirmaciones la ordena el compositor (lámina 221).
    orden_escala          = c("declarado", "auto", "top_two_box"),
    dpi                   = 300,

    ppt_append            = TRUE,
    ppt_layout            = "Blank",
    ppt_master            = "Office Theme"
) {

  `%||%` <- function(x, y) if (!is.null(x)) x else y
  hjust_from_pos <- function(x) switch(x, "izquierda" = 0, "centro" = 0.5, "derecha" = 1, 0.5)
  normalizar_umbral_prop <- function(x, nombre, default = NULL) {
    if (is.null(x)) return(default)
    x_num <- suppressWarnings(as.numeric(x)[1])
    if (!is.finite(x_num) || is.na(x_num)) {
      stop(sprintf("`%s` debe ser numerico finito.", nombre), call. = FALSE)
    }
    if (x_num < 0 || x_num > 1) {
      stop(sprintf("`%s` debe estar en escala 0-1.", nombre), call. = FALSE)
    }
    x_num
  }

  # deps
  if (!requireNamespace("ggplot2", quietly = TRUE)) stop("Requiere ggplot2.", call. = FALSE)
  if (!requireNamespace("dplyr", quietly = TRUE))  stop("Requiere dplyr.", call. = FALSE)
  if (!requireNamespace("tidyr", quietly = TRUE))  stop("Requiere tidyr.", call. = FALSE)
  if (!requireNamespace("grid", quietly = TRUE))   stop("Requiere grid.", call. = FALSE)

  escala_valor       <- match.arg(escala_valor)
  exportar           <- match.arg(exportar)
  barra_extra_preset <- match.arg(barra_extra_preset)
  pos_titulo         <- match.arg(pos_titulo)
  pos_nota_pie       <- match.arg(pos_nota_pie)
  grosor_modo        <- match.arg(grosor_modo)
  leyenda_posicion   <- match.arg(leyenda_posicion)
  color_conectores_etiquetas <- match.arg(color_conectores_etiquetas)
  posicion_conector_etiquetas <- match.arg(posicion_conector_etiquetas)
  font_family <- as.character(font_family %||% "Arial")[1]
  if (is.na(font_family) || !nzchar(trimws(font_family))) font_family <- "Arial"
  if (identical(leyenda_posicion, "ninguna")) mostrar_leyenda <- FALSE
  legend_pos_gg <- switch(
    leyenda_posicion,
    abajo = "bottom",
    arriba = "top",
    derecha = "right",
    izquierda = "left",
    ninguna = "none",
    "bottom"
  )
  legend_is_top  <- identical(leyenda_posicion, "arriba")
  legend_is_side <- leyenda_posicion %in% c("derecha", "izquierda")

  legend_ancho_rel <- suppressWarnings(as.numeric(legend_ancho_rel)[1])
  if (!is.finite(legend_ancho_rel) || is.na(legend_ancho_rel) || legend_ancho_rel <= 0) {
    legend_ancho_rel <- NA_real_
  } else {
    legend_ancho_rel <- max(0.15, min(0.98, legend_ancho_rel))
  }
  legend_gap_npc <- suppressWarnings(as.numeric(legend_gap_npc)[1])
  if (!is.finite(legend_gap_npc) || is.na(legend_gap_npc) || legend_gap_npc < 0) {
    legend_gap_npc <- 0.018
  }
  legend_gap_npc <- min(0.12, legend_gap_npc)


  # normalizaciones
  decimales <- suppressWarnings(as.integer(decimales))
  if (length(decimales) < 1L || !is.finite(decimales[1]) || decimales[1] < 0L) decimales <- 0L else decimales <- decimales[1]
  size_texto_barras_peq <- size_texto_barras_peq %||% size_texto_barras
  color_texto_barras_fuera <- color_texto_barras_fuera %||% color_ejes %||% .std_color("azul")
  etiquetas_uniformes <- isTRUE(etiquetas_uniformes)
  repeler_etiquetas_peq <- isTRUE(repeler_etiquetas_peq)
  desplazamiento_max_etiquetas_peq <- suppressWarnings(as.numeric(desplazamiento_max_etiquetas_peq)[1])
  if (!is.finite(desplazamiento_max_etiquetas_peq) || is.na(desplazamiento_max_etiquetas_peq) || desplazamiento_max_etiquetas_peq < 0) {
    desplazamiento_max_etiquetas_peq <- 0.07
  }
  etiquetas_peq_factor_ancho <- suppressWarnings(as.numeric(etiquetas_peq_factor_ancho)[1])
  if (!is.finite(etiquetas_peq_factor_ancho) || is.na(etiquetas_peq_factor_ancho) || etiquetas_peq_factor_ancho <= 0) {
    etiquetas_peq_factor_ancho <- 1.25
  }
  etiquetas_peq_padding <- suppressWarnings(as.numeric(etiquetas_peq_padding)[1])
  if (!is.finite(etiquetas_peq_padding) || is.na(etiquetas_peq_padding) || etiquetas_peq_padding < 0) {
    etiquetas_peq_padding <- 0.008
  }
  etiquetas_peq_max_iter <- suppressWarnings(as.integer(etiquetas_peq_max_iter)[1])
  if (!is.finite(etiquetas_peq_max_iter) || is.na(etiquetas_peq_max_iter) || etiquetas_peq_max_iter < 1L) {
    etiquetas_peq_max_iter <- 16L
  }
  etiquetas_peq_sesgo_derecha <- suppressWarnings(as.numeric(etiquetas_peq_sesgo_derecha)[1])
  if (!is.finite(etiquetas_peq_sesgo_derecha) || is.na(etiquetas_peq_sesgo_derecha)) {
    etiquetas_peq_sesgo_derecha <- 0.5
  }
  etiquetas_peq_sesgo_derecha <- max(0, min(1, etiquetas_peq_sesgo_derecha))
  etiquetas_peq_confinadas <- isTRUE(etiquetas_peq_confinadas)
  etiquetas_peq_margen_interno <- suppressWarnings(as.numeric(etiquetas_peq_margen_interno)[1])
  if (!is.finite(etiquetas_peq_margen_interno) || is.na(etiquetas_peq_margen_interno) || etiquetas_peq_margen_interno < 0) {
    etiquetas_peq_margen_interno <- 0
  }
  umbral_etiqueta_legacy <- normalizar_umbral_prop(
    if (missing(umbral_etiqueta)) NULL else umbral_etiqueta,
    "umbral_etiqueta",
    default = NULL
  )
  umbral_etiqueta_peq_legacy <- normalizar_umbral_prop(
    if (missing(umbral_etiqueta_peq)) NULL else umbral_etiqueta_peq,
    "umbral_etiqueta_peq",
    default = NULL
  )
  umbral_mostrar_etiqueta <- normalizar_umbral_prop(
    if (missing(umbral_mostrar_etiqueta)) NULL else umbral_mostrar_etiqueta,
    "umbral_mostrar_etiqueta",
    default = NULL
  )
  umbral_etiqueta_normal <- normalizar_umbral_prop(
    if (missing(umbral_etiqueta_normal)) NULL else umbral_etiqueta_normal,
    "umbral_etiqueta_normal",
    default = NULL
  )
  umbral_ocultar_etiqueta_eff <- .barras_umbral_ocultar_efectivo(
    ocultar_etiquetas_pequenas,
    normalizar_umbral_prop(
      if (missing(umbral_ocultar_etiqueta)) NULL else umbral_ocultar_etiqueta,
      "umbral_ocultar_etiqueta",
      default = 0
    )
  )

  usa_umbrales_explicitos <- !is.null(umbral_mostrar_etiqueta) || !is.null(umbral_etiqueta_normal)
  if (usa_umbrales_explicitos) {
    umbral_mostrar_etiqueta_eff <- umbral_mostrar_etiqueta %||% umbral_etiqueta_peq_legacy %||% 0.001
    umbral_etiqueta_normal_eff  <- umbral_etiqueta_normal %||% umbral_etiqueta_legacy %||% umbral_mostrar_etiqueta_eff
  } else {
    umbral_etiqueta_normal_eff  <- umbral_etiqueta_legacy %||% 0.001
    umbral_mostrar_etiqueta_eff <- umbral_etiqueta_peq_legacy %||% umbral_etiqueta_normal_eff
  }
  # `umbral_mostrar_etiqueta` controla ubicacion dentro/fuera del segmento,
  # mientras `umbral_etiqueta_normal` controla tamano. Pueden ser distintos.

  hjust_titulo  <- hjust_from_pos(pos_titulo)
  hjust_caption <- hjust_from_pos(pos_nota_pie)

  textos_negrita <- textos_negrita %||% character(0)
  if ("valores" %in% textos_negrita && !("porcentajes" %in% textos_negrita)) {
    textos_negrita <- c(textos_negrita, "porcentajes")
  }

  pulso_azul  <- "#002768"
  pulso_verde <- .std_paleta("likert")[4]

  # validaciones
  if (!var_categoria %in% names(data)) stop("`var_categoria` no existe en `data`.", call. = FALSE)
  if (is.null(var_etiqueta_categoria)) var_etiqueta_categoria <- var_categoria
  if (!var_etiqueta_categoria %in% names(data)) stop("`var_etiqueta_categoria` no existe en `data`.", call. = FALSE)
  if (!var_n %in% names(data))         stop("`var_n` no existe en `data`.", call. = FALSE)
  if (!all(cols_porcentaje %in% names(data))) {
    faltan <- cols_porcentaje[!cols_porcentaje %in% names(data)]
    stop("Faltan columnas en `data`: ", paste(faltan, collapse = ", "), call. = FALSE)
  }
  if (!all(names(etiquetas_grupos) %in% cols_porcentaje)) {
    stop("Los names de `etiquetas_grupos` deben coincidir con `cols_porcentaje`.", call. = FALSE)
  }
  cols_n_map <- NULL
  if (!is.null(cols_n)) {
    if (is.list(cols_n) && !is.data.frame(cols_n)) cols_n <- unlist(cols_n, use.names = TRUE)
    cols_n <- as.character(cols_n)
    cols_n <- cols_n[nzchar(trimws(cols_n))]
    if (length(cols_n)) {
      nm_cols_n <- names(cols_n)
      if (is.null(nm_cols_n) || !all(nzchar(trimws(nm_cols_n)))) {
        if (length(cols_n) != length(cols_porcentaje)) {
          stop("`cols_n` sin nombres debe tener el mismo largo que `cols_porcentaje`.", call. = FALSE)
        }
        names(cols_n) <- cols_porcentaje
      }
      names(cols_n) <- trimws(names(cols_n))
      cols_n <- trimws(cols_n)
      if (!all(names(cols_n) %in% cols_porcentaje)) {
        stop("Los names de `cols_n` deben coincidir con `cols_porcentaje`.", call. = FALSE)
      }
      if (!all(cols_porcentaje %in% names(cols_n))) {
        faltan_map <- cols_porcentaje[!cols_porcentaje %in% names(cols_n)]
        stop("`cols_n` no define frecuencia para: ", paste(faltan_map, collapse = ", "), call. = FALSE)
      }
      faltan_n <- unname(cols_n)[!unname(cols_n) %in% names(data)]
      if (length(faltan_n)) {
        stop("Faltan columnas de frecuencia en `data`: ", paste(faltan_n, collapse = ", "), call. = FALSE)
      }
      cols_n_map <- cols_n[cols_porcentaje]
    }
  }
  usar_grupos_canvas <- isTRUE(usar_canvas) &&
    is.character(var_grupo_id) && length(var_grupo_id) == 1L && nzchar(trimws(var_grupo_id))
  if (usar_grupos_canvas) {
    var_grupo_id <- trimws(var_grupo_id)
    if (!var_grupo_id %in% names(data)) stop("`var_grupo_id` no existe en `data`.", call. = FALSE)
    if (!is.character(var_grupo_titulo) || length(var_grupo_titulo) != 1L || !nzchar(trimws(var_grupo_titulo))) {
      stop("`var_grupo_titulo` debe ser character(1) no vacío cuando se usa `var_grupo_id`.", call. = FALSE)
    }
    var_grupo_titulo <- trimws(var_grupo_titulo)
    if (!var_grupo_titulo %in% names(data)) stop("`var_grupo_titulo` no existe en `data`.", call. = FALSE)
  } else {
    var_grupo_id     <- NULL
    var_grupo_titulo <- NULL
  }
  color_titulos_grupo <- color_titulos_grupo %||% color_ejes
  size_titulos_grupo  <- size_titulos_grupo  %||% size_ejes

  # Casos sin ponderar (contrato base-sin-ponderar F6): el porcentaje ya llega ponderado en `cols_porcentaje`; lo que
  # el gráfico cuenta (N por barra, «(n)», la columna «N») va en casos. El `var_n` ponderado sólo pesa la fila Total.
  var_n_pond <- var_n; cols_n_map_pond <- cols_n_map
  var_n_casos <- .graficos_col_casos(data, var_n, var_n_casos)
  cols_n_casos <- .graficos_cols_casos(data, cols_n_map, cols_n_casos)
  bases_fila <- if (".base" %in% names(data)) unique(stats::na.omit(as.character(data$.base))) else character(0)
  fila_total_bases <- fila_total_bases %||% (if (length(bases_fila) > 1L) "varias" else "una")
  fila_total_activa <- isTRUE(fila_total) && !is.null(var_n) && nrow(data) >= 2L && is.null(var_grupo_id)
  df <- if (fila_total_activa) {
    .apiladas_fila_total(data, var_categoria, var_etiqueta_categoria, var_n, cols_porcentaje, c(cols_n, cols_n_casos),
                         var_n_casos = var_n_casos, varias_bases = identical(fila_total_bases, "varias"))
  } else {
    data
  }
  var_n <- var_n_casos
  if (!is.null(cols_n_map)) cols_n_map <- cols_n_casos
  row_id_col <- ".pulso_tmp_row_id"
  while (row_id_col %in% names(df)) row_id_col <- paste0(row_id_col, "_")
  df[[row_id_col]] <- seq_len(nrow(df))
  cat_map <- df |>
    dplyr::mutate(
      .cat_id    = as.character(.data[[var_categoria]]),
      .cat_label = as.character(.data[[var_etiqueta_categoria]])
    ) |>
    dplyr::mutate(
      .cat_label = ifelse(is.na(.data$.cat_label), "", .data$.cat_label),
      .group_id = if (!is.null(var_grupo_id)) as.character(.data[[var_grupo_id]]) else NA_character_,
      .group_title = if (!is.null(var_grupo_titulo)) as.character(.data[[var_grupo_titulo]]) else NA_character_
    ) |>
    # `.n_cat` viaja con el layout para que la anotacion de N por barra pueda
    # colgarse de la fila: ver `graficador_n_por_barra.R`.
    dplyr::mutate(.n_cat = suppressWarnings(as.numeric(.data[[var_n]]))) |>
    dplyr::select(".cat_id", ".cat_label", ".group_id", ".group_title", ".n_cat") |>
    dplyr::distinct(.data$.cat_id, .keep_all = TRUE)

  # ---------------------------------------------------------------------------
  # 1) Ancho -> Largo
  # ---------------------------------------------------------------------------
  df_long <- df |>
    dplyr::select(dplyr::all_of(c(row_id_col, var_categoria, var_n, cols_porcentaje))) |>
    tidyr::pivot_longer(
      cols      = dplyr::all_of(cols_porcentaje),
      names_to  = ".col_pct",
      values_to = ".valor"
    ) |>
    dplyr::mutate(.grupo = dplyr::recode(.data$.col_pct, !!!etiquetas_grupos))

  if (!is.numeric(df_long$.valor)) stop("Las columnas de porcentaje deben ser numéricas.", call. = FALSE)

  df_long$.valor_raw_plot <- if (escala_valor == "proporcion_100") df_long$.valor / 100 else df_long$.valor
  df_long$.valor_plot <- df_long$.valor_raw_plot
  df_long$.valor_plot[!is.finite(df_long$.valor_plot) | is.na(df_long$.valor_plot)] <- 0

  if (!is.null(cols_n_map)) {
    n_long <- do.call(rbind, lapply(cols_porcentaje, function(col_pct) {
      data.frame(
        .pulso_tmp_join_id = df[[row_id_col]],
        .col_pct = col_pct,
        .n_label_val = suppressWarnings(as.numeric(df[[cols_n_map[[col_pct]]]])),
        stringsAsFactors = FALSE
      )
    }))
    names(n_long)[names(n_long) == ".pulso_tmp_join_id"] <- row_id_col
    df_long <- dplyr::left_join(df_long, n_long, by = c(row_id_col, ".col_pct"))
  } else if (isTRUE(mostrar_n_en_etiquetas)) {
    df_long$.n_label_val <- suppressWarnings(as.numeric(df_long[[var_n]]) * df_long$.valor_raw_plot)
  }

  # Normalizar por categoría a suma 1
  df_long <- df_long |>
    dplyr::group_by(.data[[var_categoria]]) |>
    dplyr::mutate(
      .suma_raw   = sum(.valor_plot, na.rm = TRUE),
      .valor_plot = dplyr::if_else(.suma_raw > 0, .valor_plot / .suma_raw, 0)
    ) |>
    dplyr::ungroup()

  # Blindaje
  df_long$.valor_plot <- pmax(0, pmin(1, df_long$.valor_plot))

  # El ancho y la cifra dejan de ser la misma columna. `.valor_plot` gobierna la
  # geometría y puede llevar el piso de los ceros; `.valor_pct_real` conserva la
  # proporción de verdad y es la que se rotula.
  df_long$.valor_pct_real <- df_long$.valor_plot

  # La cifra y el segmento cuentan la misma historia o no cuentan ninguna.
  #
  # Las unidades se calculan UNA vez, aquí, y son las mismas que se rotulan más
  # abajo: si la geometría y la etiqueta las calcularan por separado aparecerían
  # segmentos rotulados 0 % con ancho y segmentos con ancho sin rótulo, que es
  # justo la incoherencia que esto viene a evitar.
  metodo_redondeo <- .pulso_pct_metodo(metodo_redondeo)
  df_long <- df_long |>
    dplyr::group_by(.data[[var_categoria]]) |>
    dplyr::mutate(.pct_units = .pulso_pct_unidades(.valor_pct_real, decimales,
                                                   metodo_redondeo)) |>
    dplyr::ungroup()
  # La nota de redondeo se decide con estas mismas cifras, barra por barra.
  # Sin cifras rotuladas no hay suma que pueda faltar.
  nota_pie_previa <- nota_pie
  nota_pie <- .calculos_nota_resolver(nota_pie, nota_redondeo_pie, isTRUE(mostrar_valores) && any(vapply(
    split(df_long$.valor_pct_real, df_long[[var_categoria]], drop = TRUE),
    .calculos_no_cierra, logical(1), dec = decimales, metodo = metodo_redondeo)))

  # Un segmento que se rotularía 0 % NO se dibuja (decisión de Gonzalo,
  # 2026-08-14). El razonamiento: el segmento existe en función de lo que la
  # cifra declara, así que dibujar una astilla y rotularla 0 % —o dibujarla sin
  # rótulo— es afirmar dos cosas contradictorias en la misma barra. La masa que
  # pierde se recomprime en el cierre exacto de más abajo, de modo que la barra
  # sigue ocupando el 100 % de su ancho.
  #
  # Esto revierte a propósito la regla anterior, que daba piso obligatorio a los
  # ceros con casos para no perderlos. Aquel criterio protegía el dato a costa
  # de contradecir la cifra; el escape para verlos ahora es explícito y es
  # `mostrar_categorias_en_cero`, que además pone la frecuencia al lado.
  if (isTRUE(mostrar_categorias_en_cero)) {
    df_long <- df_long |>
      dplyr::group_by(.data[[var_categoria]]) |>
      dplyr::mutate(.valor_plot = .barras_inflar_ceros(
        .valor_plot, mostrar = TRUE, piso = piso_categoria_cero,
        cero_rotulado = .pct_units == 0L)) |>
      dplyr::ungroup()
  } else {
    df_long$.valor_plot[df_long$.pct_units == 0L] <- 0
    # La masa liberada se reparte EN PROPORCIÓN entre los segmentos que quedan,
    # aquí y no en el cierre exacto de más abajo. Aquél absorbe todo el faltante
    # en un solo segmento —el último del stack— porque nació para tapar residuo
    # de coma flotante, que es del orden de 1e-16. Un segmento aplastado libera
    # bastante más: en la lámina de Egresados de ACRD CONTA el segmento vecino
    # pasaba de 0,56 % a 1,12 % de ancho mientras su etiqueta seguía diciendo
    # 1 %, que es el mismo divorcio entre cifra y geometría que esta regla viene
    # a cerrar.
    df_long <- df_long |>
      dplyr::group_by(.data[[var_categoria]]) |>
      dplyr::mutate(
        .suma_viva = sum(.valor_plot, na.rm = TRUE),
        .valor_plot = dplyr::if_else(.suma_viva > 0,
                                     .valor_plot / .suma_viva,
                                     .valor_plot)
      ) |>
      dplyr::ungroup() |>
      dplyr::select(-.suma_viva)
  }

  # Orden de segmentos (DEBE IR ANTES del cierre exacto)
  niveles_originales <- unname(etiquetas_grupos)
  niveles_stack      <- if (invertir_segmentos) niveles_originales else rev(niveles_originales)
  niveles_leyenda    <- if (invertir_leyenda)  rev(niveles_originales) else niveles_originales
  etiquetas_leyenda_resueltas <- niveles_leyenda

  # Paleta EFECTIVA de los segmentos, la misma que acabara en `scale_fill_manual`.
  # Hace falta aqui —y no solo al pintar— porque el color de la cifra que va
  # dentro de la barra se decide por contraste con su segmento, y `colores_grupos`
  # crudo suele venir vacio: el proyecto declara los colores por paleta de lista.
  colores_efectivos <- tryCatch(
    .graficos_mk_palette(niveles_leyenda, pal_user = colores_grupos),
    error = function(e) NULL
  )
  if (!is.null(etiquetas_leyenda)) {
    etiquetas_leyenda_names <- names(etiquetas_leyenda)
    etiquetas_leyenda <- if (is.list(etiquetas_leyenda) && !is.data.frame(etiquetas_leyenda)) {
      unlist(etiquetas_leyenda, use.names = FALSE)
    } else {
      as.character(etiquetas_leyenda)
    }
    etiquetas_leyenda <- as.character(etiquetas_leyenda)
    if (!is.null(etiquetas_leyenda_names) &&
        length(etiquetas_leyenda_names) == length(etiquetas_leyenda)) {
      names(etiquetas_leyenda) <- etiquetas_leyenda_names
    }
    etiquetas_leyenda[is.na(etiquetas_leyenda)] <- ""
    if (!is.null(names(etiquetas_leyenda)) && any(nzchar(names(etiquetas_leyenda)))) {
      hit <- etiquetas_leyenda[niveles_leyenda]
      ok <- !is.na(hit) & nzchar(trimws(hit))
      etiquetas_leyenda_resueltas[ok] <- unname(hit[ok])
    } else if (length(etiquetas_leyenda) == length(niveles_originales)) {
      vals <- if (invertir_leyenda) rev(etiquetas_leyenda) else etiquetas_leyenda
      ok <- nzchar(trimws(vals))
      etiquetas_leyenda_resueltas[ok] <- vals[ok]
    }
  }
  df_long$.grupo     <- factor(df_long$.grupo, levels = niveles_stack)

  # ---------------------------------------------------------------------------
  # 1.05) CIERRE EXACTO A 1
  # Ajusta SOLO el ÚLTIMO del stack (derecha) para absorber residuo numérico.
  # ---------------------------------------------------------------------------
  target_level <- tail(niveles_stack, 1)

  df_long <- df_long |>
    dplyr::group_by(.data[[var_categoria]]) |>
    dplyr::mutate(
      .sum1  = sum(.valor_plot, na.rm = TRUE),
      .delta = 1 - .sum1,
      .valor_plot = dplyr::if_else(
        .data$.grupo == target_level,
        .valor_plot + .delta,
        .valor_plot
      ),
      .valor_plot = pmax(0, .valor_plot)
    ) |>
    dplyr::mutate(
      .sum2 = sum(.valor_plot, na.rm = TRUE),
      .valor_plot = dplyr::if_else(.sum2 > 0, .valor_plot / .sum2, 0)
    ) |>
    dplyr::ungroup() |>
    dplyr::select(-.sum1, -.delta, -.sum2)

  # P53. El cierre de arriba devuelve el residuo (1,11e-16) al ultimo nivel del
  # stack, y cuando ese nivel es uno de los que se aplanaron por rotularse 0 %
  # lo resucita: cruza la guarda `.valor_plot > 0` de las etiquetas y sale un
  # «0%» dibujado sobre un segmento de ancho 0 EMU. Se reafirma la invariante
  # aqui, que es donde se rompia. Medido: 22 renders y 24 etiquetas de 232.
  df_long$.valor_plot <- .barras_reaplanar_cifras_cero(
    df_long$.valor_plot, df_long$.pct_units, mostrar_categorias_en_cero)

  # ---------------------------------------------------------------------------
  # 1.1) ORDEN MASTER de categorías (FIJO)
  # ---------------------------------------------------------------------------
  cat_lvls <- unique(as.character(cat_map$.cat_id))
  if (invertir_barras) cat_lvls <- rev(cat_lvls)

  cat_layout <- cat_map[match(cat_lvls, cat_map$.cat_id), , drop = FALSE]
  rownames(cat_layout) <- NULL
  n_categorias <- length(cat_lvls)
  plot_cat_lvls <- cat_lvls

  wrap_eje_y_eff <- ancho_max_eje_y
  ancho_eje_y_num <- suppressWarnings(as.numeric(ancho_max_eje_y)[1])
  if (!is.finite(ancho_eje_y_num) || is.na(ancho_eje_y_num) || ancho_eje_y_num <= 0) {
    ancho_eje_y_num <- NA_real_
  }
  size_ejes_num <- suppressWarnings(as.numeric(size_ejes)[1])
  if (!is.finite(size_ejes_num) || is.na(size_ejes_num) || size_ejes_num <= 0) {
    size_ejes_num <- 9
  }
  cat_label_chars <- nchar(as.character(cat_layout$.cat_label), type = "width", allowNA = FALSE, keepNA = FALSE)
  cat_label_chars[!is.finite(cat_label_chars)] <- 0
  max_cat_label_chars <- if (length(cat_label_chars)) max(cat_label_chars, na.rm = TRUE) else 0
  if (!is.finite(max_cat_label_chars)) max_cat_label_chars <- 0

  if (isTRUE(usar_canvas) && is.finite(ancho_eje_y_num) &&
      n_categorias <= 4L && max_cat_label_chars >= 95) {
    # En OE y competencias largas, un wrap demasiado ancho corta el texto por
    # la izquierda. Preferimos mas lineas y compensamos con mayor alto/separacion.
    ancho_eje_y_num <- min(ancho_eje_y_num, 40)
    wrap_eje_y_eff <- ancho_eje_y_num
  }
  lineas_eje_y_est <- if (is.finite(ancho_eje_y_num) && ancho_eje_y_num > 0) {
    pmax(1, ceiling(cat_label_chars / ancho_eje_y_num))
  } else {
    rep(1, length(cat_label_chars))
  }
  max_lineas_eje_y_est <- if (length(lineas_eje_y_est)) max(lineas_eje_y_est, na.rm = TRUE) else 1
  if (!is.finite(max_lineas_eje_y_est) || is.na(max_lineas_eje_y_est)) max_lineas_eje_y_est <- 1
  needs_tall_label_slot <- isTRUE(usar_canvas) && n_categorias <= 4L && max_lineas_eje_y_est >= 5

  min_filas_canvas <- suppressWarnings(as.integer(canvas_min_filas)[1])
  if (!is.finite(min_filas_canvas) || is.na(min_filas_canvas) || min_filas_canvas < 1L) {
    min_filas_canvas <- 1L
  }

  usar_y_numerico <- isTRUE(usar_canvas)
  # ADR 0092 (F2.3): el aire para las cifras que suben se reserva sólo si alguna
  # va a subir. Antes toda fila crecía 1.72 veces con la opción encendida, hubiera
  # o no cifras chicas, y desde cinco filas la barra adelgazaba a 0.19-0.43 in.
  arriba_layout <- isTRUE(etiquetas_arriba_si_no_caben) &&
    .apiladas_hay_cifras_chicas(df_long$.valor_plot, ancho)
  # Subir sólo es posible sobre el lienzo (eje Y numérico). Sin lienzo, la opción
  # encendida saltaba el reparto que separa las cifras de adentro y las dejaba
  # encimadas: ahí rige el reparto de siempre.
  arriba_efectivo <- isTRUE(usar_canvas) && arriba_layout
  min_filas_layout <- min_filas_canvas
  if (usar_y_numerico && n_categorias == 1L) {
    min_filas_layout <- max(min_filas_layout, 2L)
  }
  y_axis_max <- max(1, n_categorias)
  if (usar_y_numerico) {
    gap_grupos_eff <- if (isTRUE(usar_grupos_canvas)) suppressWarnings(as.numeric(canvas_gap_grupos)) else 0
    if (!is.finite(gap_grupos_eff) || is.na(gap_grupos_eff) || gap_grupos_eff < 0) gap_grupos_eff <- 0
    row_step_eff <- if (arriba_layout) 1.72 else 1
    # El hueco entre bloques se mide contra la fila BASE, no contra la inflada.
    #
    # `row_step_eff` crece hasta 3,2× cuando hay pocas categorías con etiquetas
    # de eje largas: eso es para que quepa el texto de la fila. El hueco entre
    # bloques se multiplicaba por el mismo factor sin que nada suyo lo pidiera,
    # así que en una multiapilada de pocos bloques y pocas barras los bloques
    # acababan a tres veces la distancia prevista —el espacio que faltaba luego
    # a la leyenda, que salía truncada.
    row_step_gap <- row_step_eff
    row_step_eff <- .apiladas_row_step(
      n_categorias, max_lineas_eje_y_est,
      etiquetas_arriba = arriba_layout
    )
    # Un paso impuesto desde fuera gana, pero nunca por debajo del que este
    # bloque necesita para su propio texto: se toma el mayor.
    rsf <- suppressWarnings(as.numeric(row_step_forzado %||% NA_real_)[1])
    if (is.finite(rsf) && rsf > 0) row_step_eff <- max(row_step_eff, rsf)

    y_from_top <- numeric(n_categorias)
    offset_top <- 0
    for (i in seq_len(n_categorias)) {
      y_from_top[i] <- offset_top
      offset_top <- offset_top + row_step_eff
      # Aire bajo el Total para su filete (filas_pulso: 0.22 in con filas de ~0.6).
      if (i == 1L && fila_total_activa) offset_top <- offset_top + 0.35 * row_step_eff
      if (i < n_categorias) {
        grp_i <- cat_layout$.group_id[i] %||% ""
        grp_n <- cat_layout$.group_id[i + 1] %||% ""
        if (!identical(grp_i, grp_n)) offset_top <- offset_top + gap_grupos_eff * row_step_gap
      }
    }
    max_from_top_obs <- if (length(y_from_top)) max(y_from_top) else 0
    filas_obs <- max_from_top_obs + 1
    if (!is.finite(filas_obs) || is.na(filas_obs) || filas_obs < 1) filas_obs <- 1

    # Reservar filas virtuales evita que un gráfico con una sola categoría se
    # vea como una barra gigante aislada dentro del panel PPT.
    y_axis_max <- max(filas_obs, if (isTRUE(usar_canvas)) min_filas_layout else 1)
    y_shift <- (y_axis_max - filas_obs) / 2
    cat_layout$.y_plot <- ((max_from_top_obs - y_from_top) + 1) + y_shift
    df_long$.y_plot <- cat_layout$.y_plot[match(as.character(df_long[[var_categoria]]), cat_layout$.cat_id)]
  } else {
    cat_chr  <- as.character(df_long[[var_categoria]])
    # En ejes discretos, ggplot dibuja el ultimo nivel arriba. Invertimos los
    # levels de ploteo para que el primer elemento de `cat_lvls` quede arriba,
    # igual que en el modo con y numerico (grupos canvas).
    plot_cat_lvls <- rev(cat_lvls)
    df_long[[var_categoria]] <- factor(cat_chr, levels = plot_cat_lvls)
    cat_layout$.y_plot <- match(cat_layout$.cat_id, plot_cat_lvls)
    y_axis_max <- max(1, n_categorias)
  }

  # ---------------------------------------------------------------------------
  # 1.5) Grosor de barras
  # ---------------------------------------------------------------------------
  n_categorias_grosor <- if (isTRUE(usar_canvas)) max(n_categorias, min_filas_layout) else n_categorias
  if (grosor_modo == "auto") {
    grosor_eff <- .auto_bar_width_apiladas(
      n_categorias = n_categorias_grosor,
      grosor_barras_mult = grosor_barras_mult,
      usar_grupos_canvas = usar_grupos_canvas,
      n_reales = n_categorias
    )
  } else {
    grosor_eff <- grosor_barras
  }

  # Piso editorial para UNA fila real bajo filas virtuales (B36/G-2): tanto el
  # 0.7 manual por defecto como el auto (~0.59) dejaban la banda en ~22-26%
  # del panel — "barra muy delgada y poco profesional". Subimos a ~35%
  # conservando el centrado. Solo pisamos la banda tipica de defaults
  # [0.55, 0.85]: un grosor explicito fuera de ese rango es intencion del
  # analista y se respeta.
  if (isTRUE(usar_canvas) && n_categorias == 1L && min_filas_layout > 1L &&
      is.finite(grosor_eff) && grosor_eff >= 0.55 && grosor_eff <= 0.85) {
    grosor_eff <- 0.95
  }

  # Piso declarado en PULGADAS (ver `graficador_grosor_piso.R`). Los pisos de
  # arriba son fracciones de fila y no dicen nada sobre lo que se ve: 0.70 de
  # una fila corta sigue siendo una cinta. Este traduce el piso del recetario
  # —0.32 in en escala— a la fraccion que haga falta, sabiendo cuanto mide la
  # fila. Se aplica al final para que no pueda bajar ninguno de los anteriores.
  alto_por_cat_grosor <- .grosor_alto_por_categoria(
    alto_por_categoria    = alto_por_categoria,
    needs_tall_label_slot = needs_tall_label_slot,
    max_lineas_eje_y      = max_lineas_eje_y_est
  )
  grosor_eff <- .grosor_con_piso_in(grosor_eff, alto_por_cat_grosor, grosor_min_in)
  # Y el TECHO en el mismo sitio, con el mismo alto de fila. El piso evita la
  # cinta; el techo evita el ladrillo. Que estuvieran separados era la razon de
  # que el techo no tuviera consumidor: se habia intentado enganchar en el
  # bloque de estirado, 1000 lineas mas abajo, donde recorta el PANEL en vez de
  # la fraccion y devuelve el hueco vacio de P23.
  #
  # Medido sobre el mazo de Conta al ponerlo aqui: el p90 del grosor azul cae de
  # 2.20 a 1.51 cm —el aprobado esta en 1.43— sin que se mueva ninguna regla, y
  # sin que aparezca ni un R5: piso y techo no pueden cruzarse, porque 0.32 in
  # es siempre menor que 0.7087.
  #
  # LIMITE, medido: el maximo sigue en 2.75. Ese sale del ESTIRADO, que ocurre
  # despues y no ve esta fraccion —es el mismo diagnostico de `.GROSOR_TECHO_IN`
  # y los dos R10 que quedan viven ahi—.
  grosor_eff <- .grosor_con_techo_in(grosor_eff, alto_por_cat_grosor)

  label_fit_scale <- 1
  if (isTRUE(usar_canvas)) {
    raw_group <- if (isTRUE(usar_grupos_canvas)) canvas_w_grupo else 0
    raw_buf0  <- if (isTRUE(usar_grupos_canvas)) canvas_w_buf_grupo_etq else 0
    raw_sum <- raw_group + raw_buf0 + canvas_w_etiquetas + canvas_w_buf_etq_bars +
      canvas_w_bars + canvas_w_buf_bars_extra + canvas_w_extra
    if (is.finite(raw_sum) && raw_sum > 0 && is.finite(canvas_w_bars) && canvas_w_bars > 0) {
      bar_width_rel <- canvas_w_bars / raw_sum
      label_fit_scale <- 0.59 / max(0.25, bar_width_rel)
      label_fit_scale <- max(0.55, min(1.35, label_fit_scale))
    }
  }
  # Ancho físico de la barra para medir la cifra en pulgadas (graficador_barras_apiladas_ancho_cifra.R).
  ancho_barras_cifra_in <- if (isTRUE(usar_canvas)) .apiladas_ancho_barras_in(
    ancho, if (isTRUE(usar_grupos_canvas)) canvas_w_grupo else 0, if (isTRUE(usar_grupos_canvas)) canvas_w_buf_grupo_etq else 0,
    if (missing(canvas_w_etiquetas)) .barras_ancho_etiquetas(cat_layout$.cat_label, size_ejes_num, ancho) else canvas_w_etiquetas,
    canvas_w_buf_etq_bars, canvas_w_bars, canvas_w_buf_bars_extra, canvas_w_extra,
    if (isTRUE(mostrar_leyenda) && legend_is_side) 0.18 else 0,
    if (isTRUE(mostrar_barra_extra)) columna_extra_in else NA_real_) else NA_real_
  cifra_negrita <- "porcentajes" %in% textos_negrita

  # ---------------------------------------------------------------------------
  # 2) BARRAS
  # ---------------------------------------------------------------------------
  y_axis_extra_top <- 0
  y_axis_extra_bottom <- 0
  if (usar_y_numerico && arriba_layout) {
    offset_top_labels <- suppressWarnings(as.numeric(etiquetas_arriba_offset)[1])
    if (!is.finite(offset_top_labels) || is.na(offset_top_labels) || offset_top_labels <= 0) {
      offset_top_labels <- 0.13
    }
    y_axis_extra_top <- max(0.16, offset_top_labels + 0.06)
    y_axis_extra_bottom <- 0.55
  }

  max_suma <- 1
  x_max_bars <- if (usar_canvas) 1 else if (mostrar_barra_extra) max_suma * (1 + extra_derecha_rel) else max_suma

  expand_x <- if (usar_canvas) {
    ggplot2::expansion(mult = c(0, 0), add = c(0, 0))
  } else {
    ggplot2::expansion(mult = c(espacio_izquierda_rel, 0.05))
  }

  p_bars <- ggplot2::ggplot(
    df_long,
    ggplot2::aes(
      x    = .data$.valor_plot,
      y    = if (usar_y_numerico) .data$.y_plot else .data[[var_categoria]],
      fill = .data$.grupo
    )
  ) +
    ggplot2::geom_col(width = grosor_eff, orientation = "y",
                      key_glyph = .graficos_key_glyph_cuadrado(legend_key_cm)) +
    ggplot2::scale_x_continuous(expand = expand_x) +
    {
      if (usar_y_numerico) {
        ggplot2::scale_y_continuous(
          breaks = cat_layout$.y_plot,
          labels = rep("", n_categorias),
          limits = c(0.5 - y_axis_extra_bottom, y_axis_max + 0.5 + y_axis_extra_top),
          expand = ggplot2::expansion(mult = c(0, 0), add = c(0, 0))
        )
      } else {
        ggplot2::scale_y_discrete(
          limits = plot_cat_lvls, drop = FALSE,
          expand = ggplot2::expansion(mult = c(0, 0), add = c(0, 0))
        )
      }
    } +
    ggplot2::coord_cartesian(
      xlim = c(0, x_max_bars),
      clip = "off"
    ) +
    ggplot2::theme_minimal(base_size = 9, base_family = font_family) +
    ggplot2::theme(
      panel.grid.major = ggplot2::element_blank(),
      panel.grid.minor = ggplot2::element_blank(),
      axis.title       = ggplot2::element_blank(),
      axis.text.x      = ggplot2::element_blank(),
      axis.ticks.x     = ggplot2::element_blank(),
      legend.position  = "none",
      axis.text.y      = ggplot2::element_blank(),
      axis.ticks.y     = ggplot2::element_blank(),
      plot.background  = ggplot2::element_rect(fill = color_fondo, color = NA),
      panel.background = ggplot2::element_rect(fill = color_fondo, color = NA),
      plot.margin      = ggplot2::margin(0,0,0,0)
    )

  # ---------------------------------------------------------------------------
  # 3) Etiquetas internas (%) con asignación exacta (suma 100.00 si decimales=2, etc.)
  # ---------------------------------------------------------------------------
  labels_arriba_activas <- FALSE
  labels_rendered <- character(0)
  if (isTRUE(mostrar_valores)) {

    niveles_fill       <- levels(df_long$.grupo)
    niveles_stack_real <- rev(niveles_fill)

    df_lab <- df_long |>
      dplyr::group_by(.data[[var_categoria]]) |>
      dplyr::arrange(factor(.grupo, levels = niveles_stack_real), .by_group = TRUE) |>
      dplyr::mutate(
        x_right = cumsum(.valor_plot),
        x_left = x_right - .valor_plot,
        x_center = x_left + .valor_plot / 2
      ) |>
      dplyr::ungroup()

    # La regla vive en `.pulso_fmt_pct_unidades()` (helpers_calc_comunes.R):
    # aqui era una closure y no habia forma de verificarla sin renderizar.
    .fmt_units_pct <- function(units, dec) .pulso_fmt_pct_unidades(units, dec)

    .fmt_count_label <- function(x) {
      x <- suppressWarnings(as.numeric(x))
      out <- rep("", length(x))
      ok <- is.finite(x) & !is.na(x)
      out[ok] <- format(round(x[ok]), big.mark = ",", scientific = FALSE, trim = TRUE)
      out
    }

    # `.pct_units` ya viene calculado desde arriba con el método pedido, sobre
    # `.valor_pct_real` y no sobre `.valor_plot` —el segundo puede llevar el
    # piso de los ceros y rotularía «0.5%» donde el dato es 0 %—. Recalcularlo
    # aquí era la puerta por la que geometría y cifra se desincronizaban.
    df_lab$lab <- .fmt_units_pct(df_lab$.pct_units, decimales)

    # Sufijo por celda (letras de significancia). Va antes de la frecuencia para
    # que el orden sea "35% B (140)" y no "35% (140) B": la letra califica al
    # porcentaje, que es lo que se compara entre grupos.
    if (!is.null(sufijos_etiqueta) && is.data.frame(sufijos_etiqueta) &&
        nrow(sufijos_etiqueta) && all(c(".col_pct", ".sufijo") %in% names(sufijos_etiqueta)) &&
        var_categoria %in% names(sufijos_etiqueta)) {
      idx <- match(
        paste0(df_lab[[var_categoria]], "\r", df_lab$.col_pct),
        paste0(sufijos_etiqueta[[var_categoria]], "\r", sufijos_etiqueta$.col_pct)
      )
      extra <- sufijos_etiqueta$.sufijo[idx]
      con_extra <- !is.na(extra) & nzchar(df_lab$lab)
      df_lab$lab[con_extra] <- paste0(df_lab$lab[con_extra], extra[con_extra])
    }

    if (".n_label_val" %in% names(df_lab)) {
      etiquetas <- .apiladas_etiquetas_con_frecuencia(
        df_lab$lab,
        .fmt_count_label(df_lab$.n_label_val),
        mostrar_n_en_etiquetas
      )
      df_lab$lab <- etiquetas$lab
      df_lab$.lab_arriba <- etiquetas$lab_arriba
    } else {
      df_lab$.lab_arriba <- df_lab$lab
    }

    if (isTRUE(etiquetas_uniformes)) {
      label_offset <- min(0.012, max(0.004, etiquetas_peq_padding * 0.5))
      fit_padding <- min(0.004, max(0.002, etiquetas_peq_padding * 0.25))
      df_lab <- df_lab |>
        dplyr::mutate(
          .mostrar = .valor_plot > umbral_ocultar_etiqueta_eff,
          .size_label = size_texto_barras,
          .label_fit_scale = label_fit_scale,
          .label_fit_width = pmax(.estimate_label_fit_width_apiladas(lab, .size_label) * .label_fit_scale,
                                  .apiladas_ancho_cifra_frac(lab, .size_label, cifra_negrita, ancho_barras_cifra_in)),
          .entra_segmento = .mostrar &
            is.finite(.valor_plot) &
            .valor_plot >= (.label_fit_width + 2 * fit_padding),
          .label_fuera = .mostrar & !.entra_segmento,
          x_label = dplyr::case_when(
            .label_fuera & x_center <= 0.5 ~ pmin(0.985, pmax(0.015, x_right + label_offset)),
            .label_fuera                   ~ pmax(0.015, pmin(0.985, x_left - label_offset)),
            TRUE                          ~ x_center
          ),
          .hjust_label = dplyr::case_when(
            .label_fuera & x_center <= 0.5 ~ 0,
            .label_fuera                   ~ 1,
            TRUE                           ~ 0.5
          ),
          .repel_x_min = dplyr::case_when(
            .label_fuera & x_center > 0.5  ~ -0.08,
            .label_fuera & x_center <= 0.5 ~ x_right + label_offset,
            TRUE                           ~ x_left + fit_padding
          ),
          .repel_x_max = dplyr::case_when(
            .label_fuera & x_center <= 0.5 ~ 1.08,
            .label_fuera & x_center > 0.5  ~ x_left - label_offset,
            TRUE                           ~ x_right - fit_padding
          ),
          .col_label = dplyr::if_else(.label_fuera, color_texto_barras_fuera, color_texto_barras),
          .fijar_label = FALSE,
          .forzar_fuera = FALSE
        ) |>
        dplyr::filter(.mostrar, is.finite(x_center))

      if (!arriba_efectivo && nrow(df_lab) > 1L) {
        idx_por_cat_borde <- split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
        for (idx in idx_por_cat_borde) {
          idx_izq <- idx[df_lab$.label_fuera[idx] & df_lab$x_center[idx] <= 0.5]
          if (length(idx_izq) < 2L) next
          df_lab <- .dejar_max_una_label_fuera_izq_apiladas(
            df_lab,
            idx_izq = idx_izq,
            label_offset = label_offset,
            fit_padding = fit_padding,
            etiquetas_peq_padding = etiquetas_peq_padding,
            color_texto_barras = color_texto_barras
          )
        }
      }

      if (nrow(df_lab) > 1L) {
        idx_por_cat_colision <- split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
        collision_padding <- max(etiquetas_peq_padding, 0.018)
        for (idx in idx_por_cat_colision) {
          if (length(idx) < 2L) next
          ord <- idx[order(df_lab$x_label[idx], seq_along(idx))]
          widths <- .estimate_label_width_apiladas(df_lab$lab[ord], df_lab$.size_label[ord]) * 1.35
          for (pos in seq_len(length(ord) - 1L)) {
            i <- ord[pos]
            j <- ord[pos + 1L]
            if (!is.finite(df_lab$x_label[i]) || !is.finite(df_lab$x_label[j])) next
            if (df_lab$x_label[i] < df_lab$x_left[i]) next
            if (df_lab$x_center[i] > 0.5) next
            if (!isTRUE(df_lab$.label_fuera[i])) next

            span_right_i <- df_lab$x_label[i] + (1 - df_lab$.hjust_label[i]) * widths[pos]
            span_left_j <- df_lab$x_label[j] - df_lab$.hjust_label[j] * widths[pos + 1L]
            if (is.finite(span_left_j - span_right_i) && span_left_j - span_right_i >= collision_padding) next

            anchor <- max(fit_padding, min(df_lab$x_right[i] + label_offset, 1 - fit_padding))
            df_lab$x_label[i] <- anchor
            df_lab$.hjust_label[i] <- 0
            df_lab$.repel_x_min[i] <- max(fit_padding, df_lab$x_left[i] + fit_padding)
            df_lab$.repel_x_max[i] <- 1 - fit_padding
          }
        }
      }

      if (isTRUE(repeler_etiquetas_peq) &&
          desplazamiento_max_etiquetas_peq > 0 &&
          nrow(df_lab) > 1L) {
        idx_por_cat <- split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
        for (idx in idx_por_cat) {
          if (length(idx) < 2L) next
          repel_width_factor <- if (any(df_lab$.label_fuera[idx])) {
            max(etiquetas_peq_factor_ancho, 1.65)
          } else {
            min(etiquetas_peq_factor_ancho, 0.90)
          }
          df_lab$x_label[idx] <- .repel_label_positions_apiladas(
            x = df_lab$x_label[idx],
            labels = df_lab$lab[idx],
            label_size = df_lab$.size_label[idx],
            movable = {
              fijo <- as.logical(df_lab$.fijar_label[idx])
              fijo[is.na(fijo)] <- FALSE
              !fijo
            },
            hjust = df_lab$.hjust_label[idx],
            max_shift = desplazamiento_max_etiquetas_peq,
            x_min = df_lab$.repel_x_min[idx],
            x_max = df_lab$.repel_x_max[idx],
            padding = etiquetas_peq_padding,
            max_iter = etiquetas_peq_max_iter,
            bias_right = etiquetas_peq_sesgo_derecha,
            edge_margin = if (etiquetas_peq_confinadas) etiquetas_peq_margen_interno else 0,
            width_factor = repel_width_factor,
            bias_toward_center = TRUE
          )
        }
      }

      df_lab <- .posicionar_labels_arriba_si_no_caben_apiladas(
        df_lab,
        var_categoria = var_categoria,
        usar_y_numerico = arriba_efectivo,
        grosor_eff = grosor_eff,
        fit_padding = fit_padding,
        etiquetas_peq_padding = etiquetas_peq_padding,
        color_texto_barras_fuera = color_texto_barras_fuera,
        colores_grupos = colores_grupos,
        color_conectores_etiquetas = color_conectores_etiquetas,
        posicion_conector_etiquetas = posicion_conector_etiquetas,
        offset_y = etiquetas_arriba_offset
      )
      # A1a (ola 4): dos cifras de fuera de la misma fila no se montan (graficador_barras_apiladas_medio_espacio.R).
      df_lab <- .apiladas_arriba_sin_choque(df_lab, var_categoria, ancho_barras_cifra_in, cifra_negrita)
      arriba_idx <- if (".label_arriba" %in% names(df_lab)) df_lab$.label_arriba %in% TRUE else rep(FALSE, nrow(df_lab))
      df_lab_arriba <- df_lab[arriba_idx, , drop = FALSE]
      df_lab_dentro <- df_lab[!arriba_idx, , drop = FALSE]
      df_lab_dentro <- if (arriba_efectivo) {
        # Contraste igual que en la otra rama: centrar devuelve el color fijo y
        # dejaba cifras blancas sobre el amarillo y el verde claro (ADR 0092, F2.3).
        .aplicar_contraste_labels_apiladas(
          .centrar_labels_interiores_segmento_apiladas(
            df_lab_dentro,
            color_texto_barras = color_texto_barras
          ),
          color_texto_barras, colores_efectivos
        )
      } else {
        .finalizar_labels_interiores_apiladas(
          df_lab_dentro,
          var_categoria = var_categoria,
          color_texto_barras = color_texto_barras,
          color_texto_barras_fuera = color_texto_barras_fuera,
          colores_grupos = colores_efectivos,
          fit_padding = fit_padding,
          etiquetas_peq_padding = etiquetas_peq_padding,
          width_factor = 2.10
        )
      }
      df_lab <- dplyr::bind_rows(df_lab_dentro, df_lab_arriba)

      if (nrow(df_lab) > 0) {
        arriba_plot_idx <- if (".label_arriba" %in% names(df_lab)) {
          df_lab$.label_arriba %in% TRUE
        } else {
          rep(FALSE, nrow(df_lab))
        }
        df_lab_arriba_plot <- df_lab[arriba_plot_idx, , drop = FALSE]
        if (nrow(df_lab_arriba_plot) > 0) {
          labels_arriba_activas <- TRUE
          # Guía en codo, como el recetario: vertical desde el segmento y horizontal hasta la cifra.
          p_bars <- p_bars + .apiladas_guia_codo(df_lab_arriba_plot, linewidth = linewidth_conectores_etiquetas)
        }
        labels_rendered <- as.character(df_lab$lab)
        p_bars <- p_bars +
          ggplot2::geom_text(
            data    = df_lab,
            mapping = ggplot2::aes(
              x = x_label,
              y = if (usar_y_numerico) .data$y_label else .data[[var_categoria]],
              label = lab,
              colour = .data$.col_label,
              hjust = .data$.hjust_label
            ),
            size    = size_texto_barras,
            family  = font_family,
            fontface = if ("porcentajes" %in% textos_negrita) "bold" else "plain",
            inherit.aes = FALSE,
            show.legend = FALSE
          ) +
          ggplot2::scale_colour_identity(guide = "none")
      }
    } else {
      label_offset <- min(0.012, max(0.004, etiquetas_peq_padding * 0.5))
      fit_padding <- min(0.004, max(0.002, etiquetas_peq_padding * 0.25))
      df_lab <- df_lab |>
        dplyr::mutate(
          .tamano_etq = dplyr::case_when(
            .valor_plot <= umbral_ocultar_etiqueta_eff ~ "ninguna",
            .valor_plot >= umbral_etiqueta_normal_eff  ~ "grande",
            .valor_plot > umbral_ocultar_etiqueta_eff  ~ "peq",
            TRUE                                        ~ "ninguna"
          ),
          .size_label = dplyr::if_else(.tamano_etq == "grande", size_texto_barras, size_texto_barras_peq),
          .label_fit_scale = label_fit_scale,
          .label_fit_width = pmax(.estimate_label_fit_width_apiladas(lab, .size_label) * .label_fit_scale,
                                  .apiladas_ancho_cifra_frac(lab, .size_label, cifra_negrita, ancho_barras_cifra_in)),
          .entra_segmento = .tamano_etq != "ninguna" &
            is.finite(.valor_plot) &
            .valor_plot >= (.label_fit_width + 2 * fit_padding),
          .label_fuera = .tamano_etq != "ninguna" & !.entra_segmento,
          x_label = dplyr::case_when(
            .label_fuera & x_center <= 0.5 ~ pmin(0.985, pmax(0.015, x_right + label_offset)),
            .label_fuera                   ~ pmax(0.015, pmin(0.985, x_left - label_offset)),
            TRUE                          ~ x_center
          ),
          .hjust_label = dplyr::case_when(
            .label_fuera & x_center <= 0.5 ~ 0,
            .label_fuera                   ~ 1,
            TRUE                           ~ 0.5
          ),
          .col_label = dplyr::if_else(.label_fuera, color_texto_barras_fuera, color_texto_barras),
          .fijar_label = FALSE,
          .forzar_fuera = FALSE
        ) |>
        dplyr::filter(.tamano_etq != "ninguna", is.finite(x_center))

      if (!arriba_efectivo && nrow(df_lab) > 1L) {
        idx_por_cat_borde <- split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
        for (idx in idx_por_cat_borde) {
          idx_izq <- idx[df_lab$.label_fuera[idx] & df_lab$x_center[idx] <= 0.5]
          if (length(idx_izq) < 2L) next
          df_lab <- .dejar_max_una_label_fuera_izq_apiladas(
            df_lab,
            idx_izq = idx_izq,
            label_offset = label_offset,
            fit_padding = fit_padding,
            etiquetas_peq_padding = etiquetas_peq_padding,
            color_texto_barras = color_texto_barras
          )
        }
      }

      if (nrow(df_lab) > 1L) {
        idx_por_cat_colision <- split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
        collision_padding <- max(etiquetas_peq_padding, 0.018)
        for (idx in idx_por_cat_colision) {
          if (length(idx) < 2L) next
          ord <- idx[order(df_lab$x_label[idx], seq_along(idx))]
          widths <- .estimate_label_width_apiladas(df_lab$lab[ord], df_lab$.size_label[ord]) * 1.35
          for (pos in seq_len(length(ord) - 1L)) {
            i <- ord[pos]
            j <- ord[pos + 1L]
            if (!is.finite(df_lab$x_label[i]) || !is.finite(df_lab$x_label[j])) next
            if (df_lab$x_label[i] < df_lab$x_left[i]) next
            if (df_lab$x_center[i] > 0.5) next
            if (!isTRUE(df_lab$.label_fuera[i])) next

            span_right_i <- df_lab$x_label[i] + (1 - df_lab$.hjust_label[i]) * widths[pos]
            span_left_j <- df_lab$x_label[j] - df_lab$.hjust_label[j] * widths[pos + 1L]
            if (is.finite(span_left_j - span_right_i) && span_left_j - span_right_i >= collision_padding) next

            df_lab$x_label[i] <- max(fit_padding, min(df_lab$x_right[i] + label_offset, 1 - fit_padding))
            df_lab$.hjust_label[i] <- 0
          }
        }
      }

      if (isTRUE(repeler_etiquetas_peq) &&
          desplazamiento_max_etiquetas_peq > 0 &&
          nrow(df_lab) > 1L &&
          any(df_lab$.tamano_etq == "peq")) {
        idx_por_cat <- split(seq_len(nrow(df_lab)), as.character(df_lab[[var_categoria]]))
        for (idx in idx_por_cat) {
          if (length(idx) < 2L) next
          repel_width_factor <- if (any(df_lab$.label_fuera[idx])) {
            max(etiquetas_peq_factor_ancho, 1.65)
          } else {
            min(etiquetas_peq_factor_ancho, 0.90)
          }
          fijo_idx <- as.logical(df_lab$.fijar_label[idx])
          fijo_idx[is.na(fijo_idx)] <- FALSE
          movable_idx <- df_lab$.tamano_etq[idx] == "peq" & !fijo_idx
          x_min_idx <- dplyr::if_else(
            df_lab$.label_fuera[idx] & df_lab$x_label[idx] < df_lab$x_left[idx],
            -0.20,
            dplyr::if_else(
              df_lab$.label_fuera[idx] & df_lab$.hjust_label[idx] == 0.5,
              df_lab$x_label[idx],
              dplyr::if_else(
                df_lab$.label_fuera[idx] & df_lab$x_center[idx] <= 0.5,
                df_lab$x_right[idx] + label_offset,
                dplyr::if_else(
                  df_lab$.label_fuera[idx],
                  -0.08,
                  df_lab$x_left[idx] + fit_padding
                )
              )
            )
          )
          x_max_idx <- dplyr::if_else(
            df_lab$.label_fuera[idx] & df_lab$x_label[idx] < df_lab$x_left[idx],
            df_lab$x_label[idx],
            dplyr::if_else(
              df_lab$.label_fuera[idx] & df_lab$.hjust_label[idx] == 0.5,
              df_lab$x_label[idx],
              dplyr::if_else(
                df_lab$.label_fuera[idx] & df_lab$x_center[idx] > 0.5,
                df_lab$x_left[idx] - label_offset,
                dplyr::if_else(
                  df_lab$.label_fuera[idx],
                  1.08,
                  df_lab$x_right[idx] - fit_padding
                )
              )
            )
          )
          x_min_idx[fijo_idx] <- df_lab$x_label[idx][fijo_idx]
          x_max_idx[fijo_idx] <- df_lab$x_label[idx][fijo_idx]
          df_lab$x_label[idx] <- .repel_label_positions_apiladas(
            x = df_lab$x_label[idx],
            labels = df_lab$lab[idx],
            label_size = df_lab$.size_label[idx],
            movable = movable_idx,
            hjust = df_lab$.hjust_label[idx],
            max_shift = desplazamiento_max_etiquetas_peq,
            x_min = x_min_idx,
            x_max = x_max_idx,
            padding = etiquetas_peq_padding,
            max_iter = etiquetas_peq_max_iter,
            bias_right = etiquetas_peq_sesgo_derecha,
            edge_margin = if (etiquetas_peq_confinadas) etiquetas_peq_margen_interno else 0,
            width_factor = repel_width_factor
          )
        }
      }

      df_lab <- .posicionar_labels_arriba_si_no_caben_apiladas(
        df_lab,
        var_categoria = var_categoria,
        usar_y_numerico = arriba_efectivo,
        grosor_eff = grosor_eff,
        fit_padding = fit_padding,
        etiquetas_peq_padding = etiquetas_peq_padding,
        color_texto_barras_fuera = color_texto_barras_fuera,
        colores_grupos = colores_grupos,
        color_conectores_etiquetas = color_conectores_etiquetas,
        posicion_conector_etiquetas = posicion_conector_etiquetas,
        offset_y = etiquetas_arriba_offset
      )
      # A1a (ola 4): dos cifras de fuera de la misma fila no se montan (graficador_barras_apiladas_medio_espacio.R).
      df_lab <- .apiladas_arriba_sin_choque(df_lab, var_categoria, ancho_barras_cifra_in, cifra_negrita)
      arriba_idx <- if (".label_arriba" %in% names(df_lab)) df_lab$.label_arriba %in% TRUE else rep(FALSE, nrow(df_lab))
      df_lab_arriba <- df_lab[arriba_idx, , drop = FALSE]
      df_lab_dentro <- df_lab[!arriba_idx, , drop = FALSE]
      df_lab_dentro <- if (arriba_efectivo) {
        # Contraste igual que en la otra rama: centrar devuelve el color fijo y
        # dejaba cifras blancas sobre el amarillo y el verde claro (ADR 0092, F2.3).
        .aplicar_contraste_labels_apiladas(
          .centrar_labels_interiores_segmento_apiladas(
            df_lab_dentro,
            color_texto_barras = color_texto_barras
          ),
          color_texto_barras, colores_efectivos
        )
      } else {
        .finalizar_labels_interiores_apiladas(
          df_lab_dentro,
          var_categoria = var_categoria,
          color_texto_barras = color_texto_barras,
          color_texto_barras_fuera = color_texto_barras_fuera,
          colores_grupos = colores_efectivos,
          fit_padding = fit_padding,
          etiquetas_peq_padding = etiquetas_peq_padding,
          width_factor = 2.10
        )
      }
      df_lab <- dplyr::bind_rows(df_lab_dentro, df_lab_arriba)

      if (nrow(df_lab) > 0) {
        arriba_plot_idx <- if (".label_arriba" %in% names(df_lab)) {
          df_lab$.label_arriba %in% TRUE
        } else {
          rep(FALSE, nrow(df_lab))
        }
        df_lab_arriba_plot <- df_lab[arriba_plot_idx, , drop = FALSE]
        if (nrow(df_lab_arriba_plot) > 0) {
          labels_arriba_activas <- TRUE
          # Guía en codo, como el recetario: vertical desde el segmento y horizontal hasta la cifra.
          p_bars <- p_bars + .apiladas_guia_codo(df_lab_arriba_plot, linewidth = linewidth_conectores_etiquetas)
        }
        labels_rendered <- as.character(df_lab$lab)
        p_bars <- p_bars +
          ggplot2::geom_text(
            data    = df_lab,
            mapping = ggplot2::aes(
              x = x_label,
              y = if (usar_y_numerico) .data$y_label else .data[[var_categoria]],
              label = lab,
              colour = .data$.col_label,
              size = .data$.size_label,
              hjust = .data$.hjust_label
            ),
            family = font_family,
            fontface = if ("porcentajes" %in% textos_negrita) "bold" else "plain",
            inherit.aes = FALSE,
            show.legend = FALSE
          ) +
          ggplot2::scale_colour_identity(guide = "none") +
          ggplot2::scale_size_identity(guide = "none")
      }
    }
  }

  # ---------------------------------------------------------------------------
  # 4) Colores + leyenda (para extraer grob) — con separación horizontal REAL
  # ---------------------------------------------------------------------------
  wrap_fun <- NULL
  if (requireNamespace("stringr", quietly = TRUE)) wrap_fun <- function(x) stringr::str_wrap(x, width = 40)
  labels_leyenda <- etiquetas_leyenda_resueltas
  if (!is.null(wrap_fun)) labels_leyenda <- wrap_fun(labels_leyenda)
  labels_leyenda <- stats::setNames(labels_leyenda, niveles_leyenda)
  colores_leyenda_manual <- NULL

  if (!is.null(colores_grupos)) {
    if (is.null(names(colores_grupos))) colores_grupos <- stats::setNames(colores_grupos, niveles_originales)
    # El override del usuario puede venir corto, sin nombres o como el deparse
    # de un vector; se sanea y rellena con el helper compartido para no abortar
    # scale_fill_manual con "Insufficient values in manual scale".
    valores_leyenda <- .graficos_mk_palette(niveles_leyenda, pal_user = colores_grupos)
    colores_leyenda_manual <- unname(valores_leyenda)
    p_bars <- p_bars +
      ggplot2::scale_fill_manual(
        breaks = niveles_leyenda,
        values = valores_leyenda,
        labels = labels_leyenda
      )
  } else {
    p_bars <- p_bars +
      ggplot2::scale_fill_discrete(
        breaks = niveles_leyenda,
        labels = labels_leyenda
      )
  }

  # La N baja al grafico en las preguntas con salto de cuestionario. El
  # graficador ve UNA pregunta por llamada, asi que la base por publico se la
  # pasa el renderer de multilista, que si recorre todos los bloques.
  if (!is.null(bases_publico) && length(bases_publico) &&
      !is.null(cat_layout$.n_cat)) {
    base_fila <- .n_barra_base_de_fila(cat_layout$.cat_id, bases_publico)
    procede_n <- .n_barra_procede_por_pregunta(
      n_por_fila = cat_layout$.n_cat,
      base_por_fila = base_fila,
      pregunta = rep("lamina", length(base_fila))
    )
    if (any(procede_n)) {
      capa_n <- .n_barra_capa(
        y_pos = cat_layout$.y_plot[procede_n],
        n_por_fila = cat_layout$.n_cat[procede_n],
        n_base = Inf,
        x = 1.01,
        color = color_ejes
      )
      if (!is.null(capa_n)) p_bars <- p_bars + capa_n
    }
  }

  n_items_leyenda <- length(niveles_leyenda)
  n_por_fila <- as.integer(legend_n_por_fila)
  if (!is.finite(n_por_fila) || n_por_fila < 1L) n_por_fila <- 6L
  legend_key_side_cm <- max(0.30, legend_key_cm)
  legend_key_w_cm <- legend_key_side_cm
  legend_key_h_cm <- legend_key_side_cm

  p_for_legend <- p_bars +
    ggplot2::theme(
      legend.position = if (legend_is_side) "right" else "bottom",
      legend.title    = ggplot2::element_blank(),
      legend.text = ggplot2::element_text(
        color = color_leyenda,
        size  = size_leyenda,
        family = font_family,
        face  = if ("leyenda" %in% textos_negrita) "bold" else "plain",
        margin = ggplot2::margin(l = legend_espaciado/2, r = legend_espaciado/2, unit = "pt")
      ),

      legend.key.width  = grid::unit(legend_key_w_cm, "cm"),
      legend.key.height = grid::unit(legend_key_h_cm, "cm"),

      legend.key.spacing.x = grid::unit(0.10, "cm"),

      plot.margin = ggplot2::margin(0, 0, 0, 0)
    ) +
    ggplot2::guides(
      fill = ggplot2::guide_legend(
        byrow = TRUE,
        ncol  = if (legend_is_side) 1L else n_por_fila,
        keywidth  = grid::unit(legend_key_w_cm, "cm"),
        keyheight = grid::unit(legend_key_h_cm, "cm")
      )
    )

  # Un «box» que abarca la escala entera no es un dato: es 100 % por
  # construcción.
  #
  # `top2box` suma las dos primeras categorías; sobre una escala de dos son las
  # dos, y la columna sale «100 %» en todas las filas. Con
  # `barra_extra_preset = "top2box"` de defecto (`.PRESETS_DEFAULT_PULSO`) eso
  # aparece en TODA pregunta Sí/No de todo proyecto — visto en el mazo de
  # acreditación, cuatro filas con 100 % en «¿Conoce los propósitos…?».
  #
  # La regla general: un box de N sobre una escala de N o menos categorías no
  # informa. Se apaga la columna en vez de mostrar un número vacío, y se avisa
  # por `message()` porque el renderer se traga los `warning()`.
  # Solo aplica al reparto POR DEFECTO. Quien declara `top2box_labels` esta
  # eligiendo que suma —`c("Si")` sobre una escala de dos es un subconjunto
  # legitimo, no la escala entera— y esa declaracion manda.
  .barra_extra_minimo <- c(top2box = 3L, top3box = 4L, bottom2box = 3L)
  .barra_extra_etiquetas <- list(top2box = top2box_labels, top3box = top3box_labels,
                                 bottom2box = bottom2box_labels)
  # Una sola decision, en `graficador_box_cobertura.R`: si el box no informa no
  # se dibuja, y el motivo dice si hay algo que el analista pueda hacer.
  if (isTRUE(mostrar_barra_extra) && barra_extra_preset %in% names(.barra_extra_minimo)) {
    .box_dec <- .box_decidir(
      labels           = .barra_extra_etiquetas[[barra_extra_preset]],
      etiquetas_grupos = etiquetas_grupos,
      cols_porcentaje  = cols_porcentaje,
      minimo           = .barra_extra_minimo[[barra_extra_preset]]
    )
    if (!isTRUE(.box_dec$dibujar)) {
      # Solo avisa lo accionable. Que un Top 2 Box no informe sobre una escala
      # de dos es ARITMETICA: el analista enciende la columna una vez para todo
      # el mazo —es lo correcto para sus escalas de acuerdo— y no puede hacer
      # nada con un aviso por cada pregunta Si/No. Eran 13 por mazo, todos
      # pidiendo lo mismo y ninguno accionable; el ruido tapaba los que si lo
      # son.
      if (identical(.box_dec$motivo, "sin_declaracion")) {
        .pulso_aviso(.aviso_en_lamina(sprintf(
          paste0("la columna «%s» se omite: no hay categorías declaradas. Elígelas en la ",
                 "pestaña Gráfico de la lámina; el motor ya no las deduce del orden de la escala."),
          c(top2box = "Top Two Box", top3box = "Top Three Box", bottom2box = "Bottom Two Box")[[barra_extra_preset]]
        )))
      }
      barra_extra_preset <- "ninguno"
      mostrar_barra_extra <- FALSE
    }
  }

  # ---------------------------------------------------------------------------
  # 5) Etiquetas Y y extra como texto (sin ggplot)
  # ---------------------------------------------------------------------------
  etiquetas_vec <- cat_layout$.cat_label
  # El comparativo se alinea contra la etiqueta SIN envolver: el plan declara
  # «Estudiantes», no «Estu\ndiantes». Se resuelve aqui, antes del wrap.
  # Solo tiene sentido sobre un box: con `totales` la columna lleva conteos y
  # un semáforo de 80/70 sobre un N no significa nada.
  t2b_comparativo <- if (isTRUE(mostrar_barra_extra) &&
                         barra_extra_preset %in% c("top2box", "top3box", "bottom2box")) {
    # `.cat_id` es como el plan nombra la categoría (en una batería, el nombre
    # de la variable): se pasa como alias para poder declarar el histórico con
    # esa clave en vez de repetir el enunciado completo.
    .t2b_normalizar_comparativo(
      barra_extra_comparativo,
      cat_layout$.cat_label,
      alias = cat_layout$.cat_id
    )
  } else {
    NULL
  }
  # El wrap se acota al ancho REAL del canal.
  #
  # `ancho_max_eje_y` mide en caracteres y `canvas_w_etiquetas` en fraccion del
  # canvas: describen la misma caja y nadie los conciliaba, asi que el motor
  # obedecia a los dos. Con el wrap en 60 y el canal en 0,332 —el proyecto de
  # acreditacion— el canal daba 4,4" y el texto envuelto media 5,85": los
  # enunciados salian POR FUERA del borde izquierdo de la lamina.
  #
  # Solo acota, nunca amplia: quien pidio 40 caracteres quiere 40. Y cuando
  # nadie declaro wrap pero si canal, se envuelve a lo que entra, porque una
  # sola linea larga se sale igual.
  cabe_en_canal <- if (missing(canvas_w_etiquetas)) {
    NA_integer_
  } else {
    .barras_chars_en_canal(canvas_w_etiquetas, ancho, size_ejes_num)
  }
  if (is.finite(cabe_en_canal)) {
    wrap_eje_y_eff <- if (is.null(wrap_eje_y_eff)) cabe_en_canal else min(wrap_eje_y_eff, cabe_en_canal)
  }
  if (!is.null(wrap_eje_y_eff)) {
    if (!requireNamespace("stringr", quietly = TRUE)) stop("Para `ancho_max_eje_y` se requiere stringr.", call. = FALSE)
    etiquetas_vec <- stringr::str_wrap(etiquetas_vec, width = wrap_eje_y_eff)
  }

  df_wide_extra <- df |>
    dplyr::select(dplyr::all_of(c(var_categoria, var_n, cols_porcentaje))) |>
    dplyr::mutate(valor_extra = .data[[var_n]])

  prefijo_extra_int     <- prefijo_barra_extra %||% ""
  titulo_extra_int      <- titulo_barra_extra
  color_barra_extra_int <- color_barra_extra
  fontface_barra_extra  <- if ("barra_extra" %in% textos_negrita) "bold" else "plain"

  if (barra_extra_preset != "ninguno") {
    if (barra_extra_preset == "totales") {
      if (is.null(titulo_barra_extra) || !nzchar(titulo_barra_extra)) titulo_extra_int <- "Total"
      if (is.null(prefijo_barra_extra)) prefijo_extra_int <- "N = "
      if (is.null(color_barra_extra))   color_barra_extra_int <- pulso_azul
      fontface_barra_extra <- "bold"
    } else {

      base_mat <- df_wide_extra[, cols_porcentaje, drop = FALSE]
      if (escala_valor == "proporcion_100") base_mat <- base_mat / 100

      # labels disponibles por columna: names(etiquetas_grupos)=cols, values=labels
      # El emparejamiento IGNORA mayusculas y tildes. En un estudio real la
      # misma categoria convive escrita de dos formas —medido en el mazo del
      # 10-08: «De acuerdo» y «De Acuerdo», «Si» y «SI»— porque cada lista se
      # escribio por separado. Comparando literal, declarar una ortografia
      # dejaba fuera a la otra EN SILENCIO: el box sumaba una columna en vez
      # de dos y el numero salia mal sin que nadie lo notara.
      #
      # Vive en `graficador_box_cobertura.R` porque el guardia que apaga la
      # columna necesita el MISMO emparejamiento: si uno de los dos cambia y el
      # otro no, el guardia deja pasar lo que el selector sí suma.
      .cols_from_labels <- .box_cols_desde_etiquetas

      # defaults: prioriza categorías sustantivas y excluye especiales
      .default_top2 <- function(cols_porcentaje, etiquetas_grupos) {
        .default_box_cols(cols_porcentaje, etiquetas_grupos, n = 2L, side = "top")
      }
      .default_top3 <- function(cols_porcentaje, etiquetas_grupos) {
        .default_box_cols(cols_porcentaje, etiquetas_grupos, n = 3L, side = "top")
      }
      .default_bottom2 <- function(cols_porcentaje, etiquetas_grupos) {
        .default_box_cols(cols_porcentaje, etiquetas_grupos, n = 2L, side = "bottom")
      }

      if (barra_extra_preset == "top2box") {

        cols_sel <- .cols_from_labels(top2box_labels, etiquetas_grupos, cols_porcentaje)
        if (!length(cols_sel)) cols_sel <- .default_top2(cols_porcentaje, etiquetas_grupos)

        df_wide_extra$valor_extra <- rowSums(as.matrix(base_mat[, cols_sel, drop = FALSE]), na.rm = TRUE)
        # «TOP TWO BOX» y no «Top 2 Box»: es como lo escribe el entregable
        # aprobado en sus 40 laminas. Ademas de coherencia, la forma importa
        # para medir: buscando «Top 2 Box» el conteo sobre el aprobado daba 0
        # columnas cuando tiene 40.
        if (is.null(titulo_barra_extra) || !nzchar(titulo_barra_extra)) {
          titulo_extra_int <- .PPT_ROTULO_TOP_TWO_BOX
        }

      } else if (barra_extra_preset == "top3box") {

        cols_sel <- .cols_from_labels(top3box_labels, etiquetas_grupos, cols_porcentaje)
        if (!length(cols_sel)) cols_sel <- .default_top3(cols_porcentaje, etiquetas_grupos)

        df_wide_extra$valor_extra <- rowSums(as.matrix(base_mat[, cols_sel, drop = FALSE]), na.rm = TRUE)
        if (is.null(titulo_barra_extra) || !nzchar(titulo_barra_extra)) titulo_extra_int <- "Top 3 Box"

      } else if (barra_extra_preset == "bottom2box") {

        cols_sel <- .cols_from_labels(bottom2box_labels, etiquetas_grupos, cols_porcentaje)
        if (!length(cols_sel)) cols_sel <- .default_bottom2(cols_porcentaje, etiquetas_grupos)

        df_wide_extra$valor_extra <- rowSums(as.matrix(base_mat[, cols_sel, drop = FALSE]), na.rm = TRUE)
        if (is.null(titulo_barra_extra) || !nzchar(titulo_barra_extra)) titulo_extra_int <- "Bottom 2 Box"
      }

      df_wide_extra$valor_extra <- df_wide_extra$valor_extra * 100
      if (is.null(color_barra_extra) || !nzchar(trimws(as.character(color_barra_extra)[1]))) {
        color_barra_extra_int <- pulso_verde
      } else {
        color_barra_extra_int <- as.character(color_barra_extra)[1]
      }
      fontface_barra_extra  <- "bold"
    }
  }

  # La barra extra (Top2Box/Bottom2Box) es un porcentaje independiente y no
  # forma parte de ninguna distribución que cierre a 100 %, así que no admite
  # reparto: siempre sigue el redondeo de la casa, donde el 0,5 sube. Las
  # etiquetas DENTRO de la barra apilada sí eligen método y se calculan arriba
  # (`.pct_units`, vía `.pulso_pct_unidades()`).
  .format_pct_clean <- function(x, dec) .pulso_fmt_half_up(x, dec)

  extra_map <- df_wide_extra |>
    dplyr::mutate(.cat_chr = as.character(.data[[var_categoria]])) |>
    dplyr::select(.cat_chr, valor_extra)

  extra_vals <- vapply(cat_lvls, function(cc) {
    vv <- extra_map$valor_extra[match(cc, extra_map$.cat_chr)]
    if (length(vv) == 0 || is.na(vv)) vv <- NA_real_
    vv
  }, numeric(1))

  extra_labels <- rep("", length(cat_lvls))
  if (isTRUE(mostrar_barra_extra)) {
    extra_labels <- if (barra_extra_preset %in% c("top2box", "top3box", "bottom2box")) {
      paste0(prefijo_extra_int, .format_pct_clean(extra_vals, decimales), "%")
    } else {
      paste0(prefijo_extra_int, format(extra_vals, big.mark = ",", scientific = FALSE, trim = TRUE))
    }
    extra_labels[!is.finite(extra_vals)] <- ""
  }

  # Segunda columna: Bottom Two Box, sólo junto a un Top Two Box y si sus
  # categorías están declaradas (mismo guardia que la primera).
  btb_activa <- isTRUE(columna_bottom2box) && isTRUE(mostrar_barra_extra) &&
    identical(barra_extra_preset, "top2box") && is.null(t2b_comparativo)
  btb_labels <- rep("", length(cat_lvls))
  if (btb_activa) {
    btb_dec <- .box_decidir(labels = bottom2box_labels, etiquetas_grupos = etiquetas_grupos,
                            cols_porcentaje = cols_porcentaje, minimo = 3L)
    if (!isTRUE(btb_dec$dibujar)) {
      # Con el Top Two Box declarado la escala tiene orden por definición: la
      # heurística de orden (que calla en género o carrera) no vale aquí, y
      # una Bottom Two Box pedida sin categorías se avisa.
      t2b_declarado <- length(top2box_labels) > 0L
      if (identical(btb_dec$motivo, "sin_declaracion") ||
          (identical(btb_dec$motivo, "sin_orden") && t2b_declarado)) {
        .pulso_aviso(.aviso_en_lamina("la columna «Bottom Two Box» se omite: no hay categorías declaradas. Decláralas en «Categorías del Bottom 2 Box»."))
      }
      btb_activa <- FALSE
    }
  }
  if (btb_activa) {
    base_btb <- df[, cols_porcentaje, drop = FALSE]
    if (escala_valor == "proporcion_100") base_btb <- base_btb / 100
    cols_btb <- .box_cols_desde_etiquetas(bottom2box_labels, etiquetas_grupos, cols_porcentaje)
    v_btb <- rowSums(as.matrix(base_btb[, cols_btb, drop = FALSE]), na.rm = TRUE) * 100
    btb_vals <- v_btb[match(cat_lvls, as.character(df[[var_categoria]]))]
    btb_labels <- paste0(.format_pct_clean(btb_vals, decimales), "%")
    btb_labels[!is.finite(btb_vals)] <- ""
  }

  # ---------------------------------------------------------------------------
  # 6.9) ESPECIFICACIÓN (ADR 0093): lo que afirma el gráfico, con las reglas del
  # recetario. La lámina nativa la dibuja; aquí la columna del box la lee para
  # que la cifra sea la misma en las dos rutas: la suma de las cifras rotuladas
  # (lámina 19 del recetario, «90% = 35% + 55%»), no el redondeo de la suma.
  # ---------------------------------------------------------------------------
  espec_escala <- tryCatch(preparar_escala(
    data, var_categoria = var_categoria, var_n = var_n_pond, cols_porcentaje = cols_porcentaje,
    var_n_casos = var_n_casos, cols_n_casos = if (!identical(cols_n_casos, cols_n_map_pond)) cols_n_casos,
    fila_total_bases = fila_total_bases,
    etiquetas_grupos = etiquetas_grupos, var_etiqueta_categoria = var_etiqueta_categoria,
    var_grupo_id = var_grupo_id, var_grupo_titulo = var_grupo_titulo, escala_valor = escala_valor,
    colores_grupos = colores_grupos, etiquetas_leyenda = etiquetas_leyenda, decimales = decimales,
    metodo_redondeo = metodo_redondeo, mostrar_categorias_en_cero = mostrar_categorias_en_cero,
    piso_categoria_cero = piso_categoria_cero, mostrar_barra_extra = mostrar_barra_extra,
    barra_extra_preset = barra_extra_preset, top2box_labels = top2box_labels, top3box_labels = top3box_labels,
    bottom2box_labels = bottom2box_labels, columna_bottom2box = columna_bottom2box,
    sufijos_etiqueta = sufijos_etiqueta, fila_total = fila_total_activa, orden = match.arg(orden_escala),
    invertir_barras = invertir_barras, invertir_segmentos = invertir_segmentos, invertir_leyenda = invertir_leyenda
  ), error = function(e) {
    # Si la especificación falla, el gráfico ggplot conserva su cálculo previo y la lámina
    # nativa cae a la imagen; el mensaje deja el defecto a la vista en vez de tragarlo.
    message("[espec escala] ", conditionMessage(e))
    NULL
  })
  if (!is.null(espec_escala)) espec_escala$mostrar_respuestas <- isTRUE(mostrar_respuestas)
  if (!is.null(espec_escala)) espec_escala$filete_temas <- isTRUE(filete_temas)
  if (!is.null(espec_escala)) espec_escala$premisa_posicion <- .lam_premisa_posicion(list(premisa_posicion = premisa_posicion))
  if (!is.null(espec_escala) && is.numeric(grosor_piso_cm) && length(grosor_piso_cm) == 1L && is.finite(grosor_piso_cm)) espec_escala$grosor_piso_cm <- grosor_piso_cm
  # G8: en la lámina nativa la leyenda de la escala baja lo que pida el analista ("Mover leyenda", en pulgadas).
  if (!is.null(espec_escala) && is.numeric(leyenda_desplazamiento_in) && length(leyenda_desplazamiento_in) == 1L &&
      is.finite(leyenda_desplazamiento_in) && leyenda_desplazamiento_in > 0) espec_escala$leyenda_bajar_in <- leyenda_desplazamiento_in
  if (isTRUE(mostrar_barra_extra) && barra_extra_preset %in% c("top2box", "top3box", "bottom2box") &&
      !is.null(espec_escala$box$unidades)) {
    i_esp <- match(cat_lvls, espec_escala$filas$id)
    extra_vals <- unname(espec_escala$box$unidades[i_esp]) / 10^espec_escala$redondeo$decimales
    extra_labels <- paste0(prefijo_extra_int, unname(espec_escala$box$cifras[i_esp]))
    extra_labels[is.na(i_esp)] <- ""
  }
  if (isTRUE(btb_activa) && !is.null(espec_escala$box2$unidades)) {
    i_esp <- match(cat_lvls, espec_escala$filas$id)
    btb_labels <- unname(espec_escala$box2$cifras[i_esp]); btb_labels[is.na(i_esp)] <- ""
  }
  if (exportar == "rplot" && !is.null(solo <- .lienzo_solo_espec(espec_escala))) return(solo)   # la maqueta: sin dibujo

  # ---------------------------------------------------------------------------
  # 7) Caption (texto)
  # ---------------------------------------------------------------------------
  caption_text <- NULL
  if (!is.null(nota_pie) && nzchar(nota_pie) && !is.null(nota_pie_derecha) && nzchar(nota_pie_derecha)) {
    caption_text <- paste0(nota_pie, "   ", nota_pie_derecha)
  } else if (!is.null(nota_pie) && nzchar(nota_pie)) {
    caption_text <- nota_pie
  } else if (!is.null(nota_pie_derecha) && nzchar(nota_pie_derecha)) {
    caption_text <- nota_pie_derecha
  }

  # ---------------------------------------------------------------------------
  # 8) No canvas
  # ---------------------------------------------------------------------------
  if (!isTRUE(usar_canvas)) {
    out <- p_bars +
      ggplot2::theme(legend.position = if (mostrar_leyenda) legend_pos_gg else "none") +
      ggplot2::labs(title = titulo, subtitle = subtitulo, caption = caption_text)

    attr(out, "pulso_espec") <- espec_escala
    out <- .calculos_nota_al_grafico(out, nota_pie_previa, nota_pie)
    if (exportar == "rplot") return(out)

    # EXPORT PNG / PPT / WORD (sin canvas): se exporta el ggplot directamente
    if (is.null(path_salida) || !nzchar(path_salida)) stop("`path_salida` es requerido para exportar.", call. = FALSE)

    if (exportar == "png") {
      ggplot2::ggsave(filename = path_salida, plot = out, width = ancho, height = alto, units = "in", dpi = dpi, bg = "transparent")
      return(invisible(out))
    }

    if (exportar %in% c("ppt", "word")) {
      if (!requireNamespace("officer", quietly = TRUE)) stop("Para exportar a PPT/Word se requiere officer.", call. = FALSE)
      if (!requireNamespace("rvg", quietly = TRUE))     stop("Para exportar a PPT/Word se requiere rvg (dml).", call. = FALSE)

      if (exportar == "ppt") {
        doc <- if (ppt_append && file.exists(path_salida)) officer::read_pptx(path_salida) else officer::read_pptx()
        doc <- officer::add_slide(doc, layout = ppt_layout, master = ppt_master)
        doc <- officer::ph_with(
          doc,
          value = rvg::dml(ggobj = out),
          location = officer::ph_location_fullsize()
        )
        print(doc, target = path_salida)
        return(invisible(out))
      }

      if (exportar == "word") {
        doc <- if (file.exists(path_salida)) officer::read_docx(path_salida) else officer::read_docx()
        doc <- officer::body_add_par(doc, value = "", style = "Normal")
        doc <- officer::body_add_dml(
          doc,
          value = rvg::dml(ggobj = out),
          width = ancho, height = alto
        )
        print(doc, target = path_salida)
        return(invisible(out))
      }
    }

    stop("Tipo de exportación no soportado.", call. = FALSE)
  }

  # ---------------------------------------------------------------------------
  # 9) CANVAS (cowplot)
  # ---------------------------------------------------------------------------
  if (!requireNamespace("cowplot", quietly = TRUE)) stop("Para `usar_canvas=TRUE` se requiere cowplot.", call. = FALSE)

  # barras “panel puro”
  p_bars_panel <- p_bars +
    ggplot2::theme_void() +
    ggplot2::theme(
      legend.position  = "none",
      plot.background  = ggplot2::element_rect(fill = color_fondo, color = NA),
      panel.background = ggplot2::element_rect(fill = color_fondo, color = NA),
      # Margen lateral para que etiquetas al borde no se corten visualmente.
      plot.margin      = ggplot2::margin(0, 4, 0, 18)
    )

  # Ver `graficador_guia_arquitectonica.R`: la guia se dibuja como un plano —
  # linea fina y cada caja con su cota en pulgadas— y no como un subrayador.
  # Antes habia que exportar y medir el XML en EMU para saber cuanto media un
  # hueco; ahora lo dice la propia caja.
  # Una lamina, un registro de bandas: dos cajas que comparten borde superior
  # escribian su nota una encima de la otra.
  .guia_nivel <- .guia_registro_notas()
  .ph_border <- function(x, y, w, h, etiqueta = NULL, nota = NULL,
                         nivel_extra = 0L) {
    grobs <- .guia_ph_grobs(
      x = x, y = y, w = w, h = h,
      ancho_in = suppressWarnings(as.numeric(ancho)[1]),
      alto_in  = suppressWarnings(as.numeric(alto)[1]),
      etiqueta = etiqueta, nota = nota,
      col = debug_ph_col %||% .GUIA_COL,
      lwd = debug_ph_lwd %||% .GUIA_LWD,
      nivel = .guia_nivel(y + h) + nivel_extra
    )
    lapply(grobs, function(g) {
      cowplot::draw_grob(g, x = x, y = y, width = w, height = h,
                         hjust = 0, vjust = 0)
    })
  }

  # alturas en pulgadas — mismo helper que usó el piso de grosor, para que las
  # dos lecturas del alto de fila no puedan divergir.
  alto_por_cat_eff <- .grosor_alto_por_categoria(
    alto_por_categoria    = alto_por_categoria,
    needs_tall_label_slot = needs_tall_label_slot,
    max_lineas_eje_y      = max_lineas_eje_y_est
  )
  n_filas_virtuales <- if (isTRUE(usar_canvas)) y_axis_max else max(1L, n_categorias)
  h_panel_in <- if (!is.null(canvas_h_panel_in) && is.finite(canvas_h_panel_in) && canvas_h_panel_in > 0) {
    canvas_h_panel_in
  } else {
    n_filas_virtuales * alto_por_cat_eff
  }

  # Mínimo configurable del panel (para Word, donde charts con 1 barra quedan muy chicos)
  panel_min <- suppressWarnings(as.numeric(canvas_h_panel_in_min))
  if (is.finite(panel_min) && panel_min > 0) {
    h_panel_in <- max(h_panel_in, panel_min)
  }

  titulo_canvas <- as.character(titulo %||% "")[1]
  title_lines <- if (nzchar(trimws(titulo_canvas))) 1L else 0L
  if (title_lines > 0L && requireNamespace("stringr", quietly = TRUE)) {
    chart_width <- suppressWarnings(as.numeric(ancho)[1])
    if (!is.finite(chart_width) || chart_width <= 0) chart_width <- 10
    wrap_width <- max(24L, as.integer(floor(chart_width * 7.2)))
    titulo_canvas <- stringr::str_wrap(titulo_canvas, width = wrap_width)
    title_lines <- length(strsplit(titulo_canvas, "\n", fixed = TRUE)[[1]])
  }

  has_header  <- nzchar(trimws(titulo_canvas)) || (!is.null(subtitulo) && nzchar(subtitulo))
  has_legend  <- isTRUE(mostrar_leyenda) && length(niveles_leyenda) > 0
  has_caption <- !is.null(caption_text) && nzchar(caption_text)

  h_header_in  <- if (has_header)  canvas_h_header_in  else 0
  if (title_lines > 1L) {
    subtitle_extra_in <- if (!is.null(subtitulo) && nzchar(subtitulo)) 0.16 else 0
    h_header_in <- max(
      h_header_in,
      title_lines * suppressWarnings(as.numeric(size_titulo)[1]) / 72 * 1.18 + subtitle_extra_in
    )
  }
  h_legend_in  <- if (has_legend && !legend_is_side)  canvas_h_legend_in  else 0
  # El fijo de 0.75in se lleva un cuarto del placeholder para dibujar UNA linea
  # de texto, y las barras se aprietan arriba dejando media lamina en blanco
  # (visto con `debug_ph_bordes`). Se ajusta a las filas que la leyenda necesita,
  # sin pasar nunca del valor declarado: quien pida mas alto lo conserva.
  if (h_legend_in > 0) {
    # Se le pasan los MISMOS parametros con los que dibuja: con otros, la
    # estimacion se equivoca justo en el limite entre una fila y dos.
    #
    # El alto necesario MANDA en las dos direcciones. Con `min()` sola la banda
    # se apretaba bien cuando bastaba una fila, pero cuando el dibujo repartia
    # dos y el preset declaraba menos (`canvas_h_legend_in = 0.272` del mazo de
    # acreditacion, cinco categorias) las dos filas entraban en una banda que no
    # daba ni para una y «SIN INF» salia pisando «En desacuerdo». Cuantas filas
    # ocupa la leyenda no es una preferencia: es un hecho del reparto.
    h_legend_in <- .barras_leyenda_alto_in(
      niveles_leyenda, size_leyenda, ancho,
      key_cm = legend_key_cm, gap_npc = legend_gap_npc,
      aspect_yx = legend_key_aspect_yx %||% (suppressWarnings(as.numeric(alto)[1] / as.numeric(ancho)[1])),
      n_por_fila = legend_n_por_fila)
  }
  # B44/G-21: sin caption propio, la Base del SLIDE vive justo debajo del
  # canvas; canvas_h_reserva_pie_in deja esa banda vacia para que la
  # leyenda no choque con el texto de Base (antes la fila caption
  # simplemente desaparecia y cualquier reserva era un no-op).
  reserva_pie_in <- suppressWarnings(as.numeric(canvas_h_reserva_pie_in)[1])
  if (!is.finite(reserva_pie_in) || reserva_pie_in < 0) reserva_pie_in <- 0
  # Con base propia y reserva (el pie de una plantilla de cliente), la base va encima de la franja reservada.
  h_caption_in <- if (has_caption) canvas_h_caption_in + reserva_pie_in else reserva_pie_in
  if (isTRUE(needs_tall_label_slot) && has_legend && !legend_is_side) {
    h_legend_in <- max(h_legend_in, 0.40)
  }

  # Un alto de panel FIJADO por quien llama no lo toca nadie: es un alto fijo,
  # no una sugerencia. Lo consultan los tres bloques que crecen el panel.
  panel_fijado_in <- !is.null(canvas_h_panel_in) &&
    is.finite(suppressWarnings(as.numeric(canvas_h_panel_in)[1])) &&
    suppressWarnings(as.numeric(canvas_h_panel_in)[1]) > 0

  # El canvas se coloca conservando su proporcion, asi que un alto intrinseco
  # corto deja el resto del hueco en blanco: medido, 3.56 de 6 pulgadas. El
  # sobrante se reparte a las filas hasta un grosor maximo, y solo cuando el alto
  # del panel es el intrinseco (nadie lo fijo a mano).
  if (!panel_fijado_in) {
    alto_por_cat_eff <- .barras_alto_fila_ajustado(
      alto_por_cat_eff, n_filas_virtuales, alto,
      alto_fijo_in = h_header_in + h_legend_in + h_caption_in)
    h_panel_in <- max(h_panel_in, n_filas_virtuales * alto_por_cat_eff)
    if (is.finite(panel_min) && panel_min > 0) h_panel_in <- max(h_panel_in, panel_min)
  }

  h_total_in <- h_header_in + h_panel_in + h_legend_in + h_caption_in

  # El canvas se construia con el alto que NECESITA —filas por alto de fila— y
  # no con el que TIENE. Medido sobre el mazo de acreditacion: con un hueco de
  # 6.00 in, una lamina de dos premisas dejaba 3.62 in sin usar, y ahi es donde
  # se perdian a la vez el grosor de barra y el aire entre premisas. El
  # entregable aprobado llena su hueco: 2.18 cm por barra contra 1.86.
  #
  # El sobrante va al panel, que es lo unico que crece bien: header, leyenda y
  # pie tienen su alto propio y estirarlos solo deja huecos.
  #
  # W-6 (B54): el estirado rige sobre el panel INTRINSECO, igual que el bloque
  # de arriba. Sobre uno fijado se comia justo la proporcion que alguien acababa
  # de declarar: en Word, dos bloques multiactor vecinos entran con panel 2.2in
  # (4 actores) y 1.1in (2 actores) y salian con 2.69 y 1.98 —cada uno estirado
  # contra el mismo hueco fisico—, o sea el de 2 actores con barras 44 % mas
  # gruesas que el de 4 en la misma pagina, que es el defecto que W-6 reparo.
  alto_hueco <- suppressWarnings(as.numeric(alto)[1])
  if (isTRUE(usar_canvas) && !panel_fijado_in &&
      is.finite(alto_hueco) && alto_hueco > 0 &&
      h_total_in > 0 && h_total_in < alto_hueco && n_filas_virtuales >= 1) {
    panel_disponible <- alto_hueco - h_header_in - h_legend_in - h_caption_in
    # Con tope: una premisa sola no puede ocupar media lamina, y sin el una
    # dicotomica en un hueco alto salia con la barra mas gruesa del mazo.
    panel_max <- h_panel_in * .BARRAS_PANEL_ESTIRA_MAX
    panel_nuevo <- min(panel_disponible, panel_max)
    if (is.finite(panel_nuevo) && panel_nuevo > h_panel_in) {
      alto_por_cat_eff <- panel_nuevo / n_filas_virtuales
      h_panel_in <- panel_nuevo
      h_total_in <- h_header_in + h_panel_in + h_legend_in + h_caption_in
    }
  }
  if (h_total_in <= 0) h_total_in <- 1

  # B46/G-21: con 1-2 filas reales, estirar el canvas al alto fisico del
  # slot dejaba una cinta perdida entre dos vacios enormes (feedback
  # directo: "sigue escueta la barra sola"). Si el alto fisico inyectado
  # por el slide supera al contenido intrinseco, el excedente se va a
  # MARGENES simetricos arriba y abajo — el bloque queda centrado y las
  # filas conservan su proporcion editorial.
  pad_flex_h <- 0
  alto_fisico <- suppressWarnings(as.numeric(alto)[1])
  if (is.finite(alto_fisico) && alto_fisico > 0 &&
      n_categorias <= 2L && !panel_fijado_in) {
    # Piso fisico del panel: el area de barras real descuenta el pad interno
    # que protege etiquetas de eje altas (B48: con una etiqueta de 5+ lineas
    # el pad llegaba a 0.63in por lado y la banda quedaba en 0.29in aunque
    # el grosor efectivo fuera 0.95). El piso garantiza area de barras, no
    # solo panel: piso = area_deseada + 2*pad_estimado.
    pad_est_in <- suppressWarnings(as.numeric(canvas_pad_bars_y_in)[1])
    if (!is.finite(pad_est_in) || pad_est_in < 0) pad_est_in <- 0
    if (isTRUE(needs_tall_label_slot)) {
      size_pad_est <- suppressWarnings(as.numeric(size_ejes)[1])
      if (!is.finite(size_pad_est) || size_pad_est <= 0) size_pad_est <- 13.8
      size_pad_est <- min(size_pad_est, 13.8)
      pad_est_in <- max(pad_est_in, max_lineas_eje_y_est * size_pad_est * 0.80 / 72 / 2 + 0.25)
    }
    area_deseada_in <- if (n_categorias == 1L) 1.5 else 2.1
    panel_floor_in <- max(if (n_categorias == 1L) 2.2 else 2.8,
                          area_deseada_in + 2 * pad_est_in)
    if (h_panel_in < panel_floor_in) {
      h_total_in <- h_total_in - h_panel_in + panel_floor_in
      h_panel_in <- panel_floor_in
    }
    if (alto_fisico > h_total_in) {
      pad_total_in <- alto_fisico - h_total_in
      h_total_in <- alto_fisico
      # Antes: dos margenes iguales. Con una sola barra eso dejaba el grafico
      # como una tira flotando en el centro. El grosor NO se toca —el ADR 0065
      # existe para que una barra mida lo mismo en toda la presentacion—; lo que
      # cambia es donde queda el aire: arriba poco y abajo el resto, que es como
      # se lee una lamina.
      pad_flex_h <- .barras_pad_superior(pad_total_in / h_total_in)
    }
  }

  # A1b (ola 4): sin cupo, cede el panel y no la letra de cabecera, leyenda y pie (graficador_barras_apiladas_medio_espacio.R).
  .cede <- list(cedio = FALSE)
  if (isTRUE(usar_canvas) && !panel_fijado_in) {
    .cede <- .apiladas_panel_cede_alto(h_header_in, h_panel_in, h_legend_in, h_caption_in, alto)
    h_panel_in <- .cede$h_panel_in; h_total_in <- .cede$h_total_in
  }
  header_h  <- h_header_in  / h_total_in
  panel_h   <- h_panel_in   / h_total_in
  legend_h  <- h_legend_in  / h_total_in
  caption_h <- h_caption_in / h_total_in

  y_header0 <- 1 - pad_flex_h - header_h
  if (has_legend && legend_is_top && !legend_is_side) {
    y_legend0  <- y_header0 - legend_h
    y_panel0   <- y_legend0 - panel_h
    y_caption0 <- y_panel0 - caption_h
  } else {
    y_panel0   <- y_header0 - panel_h
    y_legend0  <- y_panel0  - legend_h
    y_caption0 <- y_legend0 - caption_h
  }

  # widths (6 columnas efectivas) — grupo + etiquetas + buffers + barras + extra
  w_group <- if (usar_grupos_canvas) canvas_w_grupo else 0
  w_buf0  <- if (usar_grupos_canvas) canvas_w_buf_grupo_etq else 0
  # El canal de etiquetas se dimensiona por su CONTENIDO cuando nadie declaro
  # uno. El defecto de 0.38 era el 38 % del ancho fuera cual fuera el texto: en
  # una lamina cuyo eje dice una frase corta, eso es cuatro veces lo necesario, y
  # ese ancho se lo quita a las barras, que son el dato.
  #
  # Un valor declarado por la lamina o por el preset manda: aqui solo se rellena
  # el hueco que dejaba un defecto fijo.
  # `missing()` y no una bandera: la pregunta es si la lamina o el preset lo
  # declararon, y esa es la unica forma de saberlo sin anadir un flag que haya
  # que mantener sincronizado. Un valor declarado manda siempre.
  w_etq   <- canvas_w_etiquetas
  if (missing(canvas_w_etiquetas)) {
    w_etq <- .barras_ancho_etiquetas(etiquetas_vec, size_ejes_num, ancho)
  }
  w_buf1  <- canvas_w_buf_etq_bars
  w_bars  <- canvas_w_bars
  w_buf2  <- canvas_w_buf_bars_extra
  w_extra <- canvas_w_extra
  w_legend_side <- if (has_legend && legend_is_side) 0.18 else 0

  w_sum <- w_legend_side + w_group + w_buf0 + w_etq + w_buf1 + w_bars + w_buf2 + w_extra
  if (!is.finite(w_sum) || w_sum <= 0) w_sum <- 1

  w_legend_side <- w_legend_side / w_sum
  w_group <- w_group / w_sum
  w_buf0  <- w_buf0  / w_sum
  w_etq   <- w_etq   / w_sum
  w_buf1  <- w_buf1  / w_sum
  w_bars  <- w_bars  / w_sum
  w_buf2  <- w_buf2  / w_sum
  w_extra <- w_extra / w_sum

  # ADR 0092 (F2.4): la columna extra mide lo que pide el recetario en pulgadas,
  # no una fracción del lienzo (con 0.12 salía de ~1.5 a 2 in en la lámina
  # ancha); el resto del ancho se reparte en las mismas proporciones.
  col_in <- suppressWarnings(as.numeric(columna_extra_in %||% NA_real_)[1])
  ancho_num <- suppressWarnings(as.numeric(ancho)[1])
  if (isTRUE(btb_activa)) col_in <- 2 * .BTB_COLUMNA_IN + 0.05
  if (isTRUE(mostrar_barra_extra) && w_extra > 0 && is.finite(col_in) && col_in > 0 &&
      is.finite(ancho_num) && ancho_num > col_in + 1) {
    w_extra_std <- col_in / ancho_num
    w_buf2_std <- 0.1 / ancho_num
    escala_resto <- (1 - w_extra_std - w_buf2_std) / (1 - w_extra - w_buf2)
    w_legend_side <- w_legend_side * escala_resto
    w_group <- w_group * escala_resto
    w_buf0  <- w_buf0  * escala_resto
    w_etq   <- w_etq   * escala_resto
    w_buf1  <- w_buf1  * escala_resto
    w_bars  <- w_bars  * escala_resto
    w_buf2  <- w_buf2_std
    w_extra <- w_extra_std
  }

  # G-c (ola 3): el canal de rótulos mide lo que su rótulo más largo (graficador_barras_apiladas_canal.R); lo declarado es
  # el tope y lo que sobra va a las barras.
  canal <- .apiladas_canal_dinamico(w_etq, w_bars, etiquetas_vec, size_ejes_num, ancho_num, w_buf1)
  w_etq <- canal$w_etq; w_bars <- canal$w_bars; w_buf1 <- canal$w_buf1
  x_legend_side0 <- if (identical(leyenda_posicion, "izquierda")) 0 else NA_real_
  x_group0 <- if (identical(leyenda_posicion, "izquierda")) w_legend_side else 0
  x_buf00  <- x_group0 + w_group
  x_etq0   <- x_buf00 + w_buf0
  x_buf10  <- x_etq0 + w_etq
  x_bars0  <- x_buf10 + w_buf1
  x_buf20  <- x_bars0 + w_bars
  x_extra0 <- x_buf20 + w_buf2
  if (identical(leyenda_posicion, "derecha")) x_legend_side0 <- x_extra0 + w_extra

  # top row (título del extra)
  top_in <- canvas_h_toprow_in %||% 0
  if (!is.finite(top_in) || is.na(top_in) || top_in < 0) top_in <- 0
  if (isTRUE(mostrar_barra_extra) && !is.null(titulo_extra_int) && nzchar(titulo_extra_int)) {
    # Reserva mínima compacta para que el título de barra extra no aleje el gráfico.
    top_in <- max(top_in, max(0.09, (size_titulo_extra %||% 9) * 0.012))
    # E4 (ola 2): con una cifra elevada en la primera fila la cabecera se aleja (graficador_barras_apiladas_cabecera_aire.R).
    if (.apiladas_arriba_en_fila1(if (exists("df_lab", inherits = FALSE)) df_lab)) top_in <- top_in + .APILADAS_CABECERA_AIRE_IN
  }
  if (!is.null(t2b_comparativo)) {
    # El encabezado de períodos es una celda con rejilla, no una línea de texto:
    # necesita más aire que el título simple o la caja se come su propio borde.
    top_in <- max(top_in, max(0.16, (size_titulo_extra %||% 9) * 0.020))
  }
  top_in <- min(top_in, h_panel_in * 0.45)
  top_h  <- if (top_in > 0) top_in / h_total_in else 0

  main_h  <- panel_h - top_h
  y_top0  <- y_panel0 + main_h
  y_main0 <- y_panel0

  # leyenda grob
  usar_leyenda_manual <- has_legend &&
    !legend_is_side &&
    !is.null(colores_leyenda_manual) &&
    length(colores_leyenda_manual) == length(niveles_leyenda) &&
    all(!is.na(colores_leyenda_manual) & nzchar(colores_leyenda_manual))
  leg_grob <- NULL
  if (has_legend && !usar_leyenda_manual) {
    leg_grob <- .pulso_leyenda_grob(
      p_for_legend + ggplot2::theme(
        legend.position  = if (legend_is_side) "right" else "bottom",
        legend.direction = if (legend_is_side) "vertical" else "horizontal",
        legend.box       = if (legend_is_side) "vertical" else "horizontal"
      )
    )
  }

  canvas <- cowplot::ggdraw()

  # ============================================================
  # HEADER: centrado + desplazamiento + separación
  # ============================================================
  if (has_header) {
    y_header_center <- y_header0 + (header_h * 0.5)
    dy_head <- encabezado_desplazamiento_in / h_total_in
    sep     <- encabezado_separacion_in     / h_total_in

    has_t <- nzchar(trimws(titulo_canvas))
    has_s <- (!is.null(subtitulo) && nzchar(subtitulo))

    # Con los dos textos, `sep` es la distancia ENTRE ellos: cero los dibuja en
    # la misma coordenada y salen uno encima del otro. El piso se deriva de los
    # cuerpos de letra —no es una constante— para que valga igual si alguien
    # sube el tamano del titulo.
    if (has_t && has_s) {
      sep_min <- (as.numeric(size_titulo)[1] + as.numeric(size_subtitulo)[1]) *
        0.5 * 1.15 / 72 / h_total_in
      if (!is.finite(sep) || sep < sep_min) sep <- sep_min
    }

    if (has_t && has_s) {
      y_title <- y_header_center + (sep * 0.5) + dy_head
      y_sub   <- y_header_center - (sep * 0.5) + dy_head
    } else if (has_t) {
      y_title <- y_header_center + dy_head
      y_sub   <- NA_real_
    } else {
      y_title <- NA_real_
      y_sub   <- y_header_center + dy_head
    }

    if (has_t) {
      canvas <- canvas + cowplot::draw_text(
        text  = titulo_canvas,
        x     = hjust_titulo,
        y     = y_title,
        hjust = hjust_titulo,
        vjust = 0.5,
        size  = size_titulo,
        colour= color_titulo,
        family = font_family,
        fontface = if ("titulo" %in% textos_negrita) "bold" else "plain"
      )
    }

    if (has_s) {
      canvas <- canvas + cowplot::draw_text(
        text  = subtitulo,
        x     = hjust_titulo,
        y     = y_sub,
        hjust = hjust_titulo,
        vjust = 0.5,
        size  = size_subtitulo,
        colour= color_subtitulo,
        family = font_family,
        fontface = .graficos_face_subtitulo(textos_negrita, face_subtitulo)
      )
    }

    if (debug_ph_bordes) {
      canvas <- canvas + .ph_border(0, y_header0, 1, header_h, etiqueta = "cabecera",
                                    nota = .guia_nota(texto_pt = size_titulo))
    }
  }

  # TOP ROW (título extra)
  if (top_h > 0) {

    if (debug_ph_bordes) {
      canvas <- canvas +
        .ph_border(x_group0, y_top0, w_group, top_h) +
        .ph_border(x_etq0,   y_top0, w_etq,   top_h) +
        .ph_border(x_bars0,  y_top0, w_bars,  top_h) +
        .ph_border(x_extra0, y_top0, w_extra, top_h)
    }

    # Con comparativo el encabezado son los dos períodos, y lo dibuja
    # `.t2b_capas_extra()` junto con su rejilla: un título «Top 2 Box» encima
    # de una tabla que ya dice 2021 | 2018 es rótulo repetido.
    if (isTRUE(mostrar_barra_extra) && is.null(t2b_comparativo) &&
        !is.null(titulo_extra_int) && nzchar(titulo_extra_int)) {
      canvas <- canvas + cowplot::draw_text(
        # G5 (ola 2): en la lámina la cabecera se escribe de una sola forma, «TOP TWO BOX», como la nativa (G20).
        text     = if (identical(titulo_extra_int, .PPT_ROTULO_TOP_TWO_BOX)) .lam_rotulo_box(titulo_extra_int) else titulo_extra_int,
        x        = if (isTRUE(btb_activa)) x_extra0 + .BTB_COLUMNA_IN / (2 * as.numeric(ancho)) else x_extra0 + (w_extra * 0.5),
        y        = y_top0 + (top_h * 0.5),
        hjust    = 0.5,
        vjust    = 0.5,
        size     = size_titulo_extra,
        colour   = color_barra_extra_int,
        family = font_family,
        fontface = "bold"
      )
      if (isTRUE(btb_activa)) {
        canvas <- canvas + cowplot::draw_text(
          text = "Bottom Two Box", x = x_extra0 + w_extra - .BTB_COLUMNA_IN / (2 * as.numeric(ancho)),
          y = y_top0 + (top_h * 0.5), hjust = 0.5, vjust = 0.5, size = size_titulo_extra,
          colour = .std_color("naranja_bottom_two_box_texto"), family = font_family, fontface = "bold"
        )
      }
    }
  }

  # ============================================================
  # MAIN ROW: sub-placeholders verticales (pad_top + bars_area + pad_bottom)
  # ============================================================

  # padding en pulgadas -> npc (respecto al alto total del canvas)
  pad_in <- canvas_pad_bars_y_in %||% 0
  if (!is.finite(pad_in) || is.na(pad_in) || pad_in < 0) pad_in <- 0
  if (isTRUE(needs_tall_label_slot)) {
    label_size_for_pad <- size_ejes_num
    if (max_lineas_eje_y_est >= 9L) {
      label_size_for_pad <- min(label_size_for_pad, 11.8)
    } else if (max_lineas_eje_y_est >= 8L) {
      label_size_for_pad <- min(label_size_for_pad, 12.4)
    } else if (max_lineas_eje_y_est >= 7L) {
      label_size_for_pad <- min(label_size_for_pad, 12.9)
    } else {
      label_size_for_pad <- min(label_size_for_pad, 13.8)
    }
    label_half_height_in <- max_lineas_eje_y_est * label_size_for_pad * 0.80 / 72 / 2
    pad_in <- max(pad_in, label_half_height_in + 0.25)
  }
  pad_npc <- pad_in / h_total_in

  # clamp: no permitir que el padding "mate" el área útil
  pad_npc <- min(pad_npc, main_h * 0.45)

  # sub-PH
  y_padbot0 <- y_main0
  h_padbot  <- pad_npc

  y_bars_area0 <- y_padbot0 + h_padbot
  h_bars_area  <- main_h - 2 * pad_npc

  y_padtop0 <- y_bars_area0 + h_bars_area
  h_padtop  <- pad_npc

  # ADR 0092 (F2.1): la barra mide lo que pide la tabla del estándar según las
  # filas de la lámina. Se decide aquí y no al armar el geom porque recién aquí se
  # conoce el alto físico de la fila: el área de barras, el rango del eje y el alto
  # con que se coloca el lienzo (la misma cuenta que la guía de `debug_ph_bordes`).
  if (isTRUE(grosor_estandar) && h_bars_area > 0) {
    y_rng_std <- ggplot2::ggplot_build(p_bars_panel)$layout$panel_params[[1]]$y.range
    den_std <- if (is.numeric(y_rng_std) && length(y_rng_std) == 2L) diff(y_rng_std) else NA_real_
    fila_in <- h_bars_area * suppressWarnings(as.numeric(alto)[1]) / den_std
    paso_in <- if (arriba_layout) fila_in * row_step_eff else NA_real_
    g_std <- .grosor_fraccion_estandar(n_categorias, fila_in, "escala_apilada", paso_in = paso_in)
    # A1 (ola 4): si el panel cedió alto, la barra cede lo justo para que la cifra que sube no toque la barra de arriba.
    if (isTRUE(.cede$cedio) && isTRUE(arriba_layout)) {
      g_std <- .apiladas_grosor_sin_montar(g_std, fila_in, paso_in, suppressWarnings(as.numeric(size_texto_barras)[1]) * ggplot2::.pt,
                                           offset_u = etiquetas_arriba_offset)
    }
    if (is.finite(g_std)) {
      # Las cifras que suben y sus guías se ubicaron contra el techo de la barra
      # con el grosor anterior: se corren lo que se movió el techo (verificador
      # de F2: con 5 filas la cifra montaba la barra, con 3 la guía no la tocaba).
      p_bars_panel <- .grosor_reubicar_cifras_arriba(p_bars_panel, (g_std - grosor_eff) / 2,
                                                     fila_in = fila_in,
                                                     size_pt = suppressWarnings(as.numeric(size_texto_barras)[1]) * ggplot2::.pt)
      grosor_eff <- g_std
      p_bars_panel <- .grosor_reemplazar_ancho_col(p_bars_panel, grosor_eff)
    }
  }

  # dibujar barras SOLO en el área útil
  if (h_bars_area > 0) {
    canvas <- canvas +
      cowplot::draw_plot(
        p_bars_panel,
        x = x_bars0, y = y_bars_area0,
        width = w_bars, height = h_bars_area
      )
  }

  # ============================================================
  # Y del panel: usar y.range NUMÉRICO del panel (estable)
  # ============================================================
  gb <- ggplot2::ggplot_build(p_bars_panel)

  pp <- gb$layout$panel_params[[1]]
  y_rng <- pp$y.range  # <- numérico (ej: c(0.5, n+0.5))

  if (!is.numeric(y_rng) || length(y_rng) != 2 || any(!is.finite(y_rng))) {
    # fallback ultra seguro
    y_rng <- c(0.5, max(cat_layout$.y_plot, na.rm = TRUE) + 0.5)
  }

  den <- diff(y_rng); if (!is.finite(den) || den <= 0) den <- 1
  if (usar_y_numerico) {
    y_npc <- (cat_layout$.y_plot - y_rng[1]) / den
  } else {
    y_centros <- cat_layout$.y_plot
    y_npc <- (y_centros - y_rng[1]) / den
  }
  y_npc <- pmax(0, pmin(1, y_npc))

  # llevar a coordenadas absolutas del canvas (área útil)
  y_abs <- y_bars_area0 + y_npc * h_bars_area
  cat_layout$.y_abs <- y_abs

  # debug: bordes del PH total + pads + área útil
  if (debug_ph_bordes) {
    # borde total (ya lo tienes abajo; si quieres, lo puedes dejar duplicado o remover el viejo)
    canvas <- canvas +
      # El area de barras es la unica caja que puede decir las dos cosas: el
      # cuerpo con que se escriben las cifras dentro de la barra y el grosor de
      # la barra misma, que es `grosor_eff` de su fila en pulgadas.
      #
      # `alto_por_cat_eff` y NO `alto_por_cat_grosor`: el segundo es el alto
      # NOMINAL, el que se uso para calibrar la fraccion, y el panel se estira
      # despues para llenar el hueco —el bloque de «el sobrante va al panel»—.
      # Con el nominal la guia cantaba 1.29 cm en casi todas las laminas
      # mientras el mazo dibujaba de 0.693 a 2.068. Es el mismo alto que usa
      # `.barras_acotar_titulo_grupo()` unas lineas mas abajo, con el comentario
      # «el alto de fila que de verdad se dibujo».
      #
      # Importa mas que un decimal: la guia es con lo que se verifica el mazo, y
      # una cota que no mide lo dibujado convierte la herramienta de medir en
      # una fuente de ruido.
      .ph_border(x_bars0, y_main0, w_bars, main_h, etiqueta = "barras",
                 nota = .guia_nota(
                   texto_pt = suppressWarnings(as.numeric(size_texto_barras)[1]) * 2.845,
                   # El MISMO calculo que la regla barra por barra de mas
                   # abajo, y no `grosor_eff * alto_por_cat_eff`: ese daba 1.48
                   # cm donde la regla medía 1.36 sobre la misma lamina, y dos
                   # cifras distintas para lo mismo es exactamente lo que hace
                   # criptica a una guia. La regla lee la POSICION real en el
                   # canvas, que es la que se dibuja.
                   barra_in = (grosor_eff / den) * h_bars_area *
                     suppressWarnings(as.numeric(alto)[1])
                 )) +
      .ph_border(x_bars0, y_padtop0,    w_bars, h_padtop) +
      .ph_border(x_bars0, y_bars_area0, w_bars, h_bars_area) +
      .ph_border(x_bars0, y_padbot0,    w_bars, h_padbot)

    # Y la regla barra por barra. La nota de arriba canta UN grosor, y una cifra
    # unica no puede desmentirse a si misma: si dos barras de la lamina difieren
    # —que es justo lo que hay que poder ver— la nota sigue cantando un solo
    # numero. Esta acota CADA barra con su medida propia, leida de su posicion
    # real en el canvas.
    grosor_npc_barra <- (grosor_eff / den) * h_bars_area
    reglas <- .guia_regla_por_barra(
      y_centros = cat_layout$.y_abs,
      grosor_npc = grosor_npc_barra,
      alto_in = suppressWarnings(as.numeric(alto)[1]),
      x = x_bars0 + 0.006,
      col = debug_ph_col %||% .GUIA_COL,
      lwd = debug_ph_lwd %||% .GUIA_LWD
    )
    for (g in reglas) {
      canvas <- canvas + cowplot::draw_grob(g, x = 0, y = 0, width = 1, height = 1)
    }
  }

  if (usar_grupos_canvas && w_group > 0) {
    group_df <- cat_layout |>
      dplyr::filter(!is.na(.data$.group_id) & nzchar(trimws(.data$.group_id))) |>
      dplyr::group_by(.data$.group_id) |>
      dplyr::summarise(
        .group_title = dplyr::first(.data$.group_title),
        y_min = min(.data$.y_abs, na.rm = TRUE),
        y_max = max(.data$.y_abs, na.rm = TRUE),
        n_cat = dplyr::n(),
        .groups = "drop"
      )

    x_group_txt <- x_group0 + (w_group * 0.5)

    # P46: cuerpo y lineas se deciden JUNTOS y sobre el alto REAL. Dos intentos
    # anteriores fallaron por estimar ese alto como `n_cat * alto_fila`: el
    # texto se dibuja centrado en `mean(y_min, y_max)`, asi que lo que de verdad
    # tiene cada bloque es la mitad de la distancia a cada vecino.
    .centros_blq <- (group_df$y_min + group_df$y_max) / 2
    .alto_disp <- .barras_alto_disponible_real(
      .centros_blq, suppressWarnings(as.numeric(alto)[1]),
      borde_inf = y_bars_area0, borde_sup = y_bars_area0 + h_bars_area
    )
    .ajuste_tit <- .titulo_grupo_ajuste(
      textos   = as.character(group_df$.group_title),
      altos_in = .alto_disp,
      wrap_fun = function(x, pt) .barras_wrap_titulo_grupo(x, w_group, ancho, pt, font_family),
      size_pt  = size_titulos_grupo
    )
    size_titulos_grupo <- .ajuste_tit$size_pt

    # P46: el cuerpo del enunciado se decide UNA VEZ para toda la lamina, antes
    # de envolver, acotar y dibujar. Si el declarado no deja caber algun bloque,
    # baja hasta que quepan todos —que es lo que hace el entregable aprobado:
    # 12 pt donde el motor pone 14—. Sin esto el cupo de mas abajo corta y marca
    # con «…»: 21 enunciados truncados en 16 laminas contra CERO del aprobado.
    size_titulos_grupo <- .titulo_grupo_size_que_cabe(
      textos   = as.character(group_df$.group_title),
      # El alto que sostiene cada bloque, en pulgadas: sus filas por el alto
      # real de fila, por la porcion de lamina que le toca. Es el mismo trio con
      # el que `.barras_acotar_titulo_grupo()` calcula su cupo.
      altos_in = group_df$n_cat * suppressWarnings(as.numeric(alto_por_cat_eff)[1]) *
        min(1, suppressWarnings(as.numeric(titulos_grupo_alto_rel)[1])),
      wrap_fun = function(x, pt) .barras_wrap_titulo_grupo(x, w_group, ancho, pt, font_family),
      size_pt  = size_titulos_grupo
    )

    # P46: el cuerpo del enunciado se decide UNA VEZ para toda la lamina, antes
    # de envolver, acotar y dibujar. Si el declarado no deja caber algun bloque,
    # baja hasta que quepan todos —que es lo que hace el entregable aprobado:
    # 12 pt donde el motor pone 14—. Sin esto el cupo de mas abajo corta y marca
    # con «…»: 21 enunciados truncados en 16 laminas contra CERO del aprobado.
    # El titulo se dibuja centrado en su bloque, y `draw_text` no recorta: un
    # titulo mas alto que su bloque invade los vecinos. Con enunciados completos
    # como nombre de tema —el caso de la matriz de equivalencias— los titulos de
    # tres bloques seguidos se escribian unos encima de otros y quedaban
    # ilegibles. Cada uno se acota a las lineas que su bloque sostiene.
    for (i in seq_len(nrow(group_df))) {
      title_i <- as.character(group_df$.group_title[i])
      if (is.na(title_i)) title_i <- ""
      if (!nzchar(trimws(title_i))) next
      # El cupo se cuenta por FILAS de barras, que es lo que el titulo comparte
      # de verdad. Medir la distancia entre la primera y la ultima categoria
      # daba cero en un bloque de una sola barra —justo el caso donde el titulo
      # largo invade a los vecinos—.
      # R3: el wrap se CALCULA aqui, donde `ancho`, el cuerpo y el ancho del
      # canal son los de verdad. El plan lo hacia con un factor calibrado contra
      # una sola columna y ensancharla no cambiaba el texto.
      if (requireNamespace("stringr", quietly = TRUE)) {
        title_i <- stringr::str_wrap(gsub("\n", " ", title_i, fixed = TRUE), width =
          .barras_wrap_titulo_grupo(title_i, w_group, ancho, size_titulos_grupo, font_family))
      }
      title_i <- .barras_acotar_titulo_grupo(
        title_i, group_df$n_cat[i],
        alto_rel = titulos_grupo_alto_rel,
        # El alto de fila que de verdad se dibujo, no el de por defecto.
        alto_fila_in = alto_por_cat_eff,
        cuerpo_pt = size_titulos_grupo,
        cupo_forzado = .ajuste_tit$cupos[i]
      )
      canvas <- canvas + cowplot::draw_text(
        text     = title_i,
        x        = x_group_txt,
        y        = mean(c(group_df$y_min[i], group_df$y_max[i])),
        hjust    = 0.5,
        vjust    = 0.5,
        size     = size_titulos_grupo,
        colour   = color_titulos_grupo,
        family = font_family,
        # El multiflag declaraba `titulos_grupo` y aquí la negrita era fija: el
        # interruptor existía y no hacía nada.
        fontface = .graficos_face_legado(textos_negrita, "titulos_grupo")
      )
    }
  }

  # Etiquetas (columna izquierda)
  pad_x <- 0.004
  x_lab <- x_etq0 + w_etq * (1 - pad_x)
  fontface_etq <- if ("eje_y" %in% textos_negrita) "bold" else "plain"
  # `preservar_tamanos_texto` fija el tamano para TODO el mazo. Sin el, cada
  # bloque se encoge por su cuenta cuando no cabe, y dos bloques contiguos de
  # la misma lamina acaban con tipografias distintas. Medido sobre el mazo del
  # 10-08: 46 de 67 laminas mezclaban tamanos de etiqueta dentro de si mismas.
  # Con esto activo el espacio cede —canal mas ancho, mas alto— y la letra no.
  size_ejes_eff <- size_ejes_num
  ceder_letra <- !isTRUE(preservar_tamanos_texto)
  lineheight_eje_y_eff <- if (isTRUE(needs_tall_label_slot)) 0.80 else 0.86
  lineas_eje_y <- vapply(strsplit(as.character(etiquetas_vec), "\n", fixed = TRUE), length, integer(1))
  lineas_eje_y[!is.finite(lineas_eje_y) | is.na(lineas_eje_y) | lineas_eje_y < 1L] <- 1L
  if (ceder_letra && isTRUE(needs_tall_label_slot)) {
    max_lines_eje_y <- max(lineas_eje_y, na.rm = TRUE)
    size_cap <- if (max_lines_eje_y >= 9L) {
      11.8
    } else if (max_lines_eje_y >= 8L) {
      12.4
    } else if (max_lines_eje_y >= 7L) {
      12.9
    } else {
      13.8
    }
    size_ejes_eff <- min(size_ejes_eff, size_cap)
  }
  if (ceder_letra && isTRUE(usar_canvas) && n_categorias > 1L && any(lineas_eje_y >= 4L)) {
    y_sorted <- sort(as.numeric(y_abs))
    gaps_in <- diff(y_sorted) * h_total_in
    gaps_in <- gaps_in[is.finite(gaps_in) & gaps_in > 0]
    if (length(gaps_in)) {
      min_gap_in <- min(gaps_in)
      max_lines <- max(lineas_eje_y, na.rm = TRUE)
      size_fit <- (min_gap_in * 72 * 0.82) / (max(1, max_lines) * lineheight_eje_y_eff)
      if (is.finite(size_fit) && size_fit > 0) {
        floor_size <- if (max_lines >= 7L) 8.8 else 9.6
        size_ejes_eff <- max(floor_size, min(size_ejes_eff, size_fit))
      }
    }
  }

  draw_y_labels <- is.finite(w_etq) && w_etq > sqrt(.Machine$double.eps)
  if (draw_y_labels) {
    for (i in seq_len(n_categorias)) {
      canvas <- canvas + cowplot::draw_text(
        text     = etiquetas_vec[i],
        x        = x_lab,
        y        = y_abs[i],
        hjust    = 1,
        vjust    = 0.5,
        size     = size_ejes_eff,
        colour   = color_ejes,
        family = font_family,
        fontface = fontface_etq,
        lineheight = lineheight_eje_y_eff
      )
    }
  }

  # Filete bajo la barra del Total, a 0.08 in, de los rótulos al borde derecho.
  if (fila_total_activa && length(y_abs)) {
    y_filete <- y_abs[1] - (grosor_eff / den) * h_bars_area / 2 - 0.08 / as.numeric(alto)
    canvas <- canvas + cowplot::draw_line(
      x = c(x_etq0, x_extra0 + w_extra), y = c(y_filete, y_filete),
      colour = .std_color("filete"), linewidth = 0.6
    )
  }

  # Extra (columna derecha). Con Bottom Two Box, la primera ocupa la mitad izquierda.
  x_extra_txt <- if (isTRUE(btb_activa)) x_extra0 + .BTB_COLUMNA_IN / (2 * as.numeric(ancho)) else x_extra0 + (w_extra * 0.5)
  if (isTRUE(btb_activa)) {
    x_btb_txt <- x_extra0 + w_extra - .BTB_COLUMNA_IN / (2 * as.numeric(ancho))
    for (i in seq_len(n_categorias)) {
      if (nzchar(btb_labels[i])) {
        canvas <- canvas + cowplot::draw_text(
          text = btb_labels[i], x = x_btb_txt, y = y_abs[i], hjust = 0.5, vjust = 0.5,
          size = size_barra_extra, colour = .std_color("naranja_bottom_two_box_texto"),
          family = font_family, fontface = fontface_barra_extra
        )
      }
    }
  }
  if (!is.null(t2b_comparativo)) {
    # Tabla comparativa: dos columnas con rejilla, semáforo por umbral y
    # triángulo de tendencia. Reemplaza a la cifra suelta, no se suma a ella.
    for (capa in .t2b_capas_extra(
      x0 = x_extra0,
      w = w_extra,
      y = y_abs,
      valores_actual = extra_vals,
      comparativo = t2b_comparativo,
      size_valor = size_barra_extra,
      size_encabezado = size_titulo_extra,
      font_family = font_family,
      umbrales = .t2b_umbrales_efectivos(
        barra_extra_semaforo, barra_extra_umbral_alto, barra_extra_umbral_medio
      ),
      colores_semaforo = barra_extra_semaforo_colores %||% .t2b_semaforo_colores(),
      color_encabezado = color_ejes,
      mostrar_tendencia = isTRUE(barra_extra_tendencia),
      tolerancia_pp = barra_extra_tolerancia_pp,
      y_encabezado = if (top_h > 0) y_top0 + (top_h * 0.5) else NULL,
      w_total_in = ancho,
      h_total_in = h_total_in,
      decimales = decimales
    )) {
      canvas <- canvas + capa
    }
  } else {
    for (i in seq_len(n_categorias)) {
      if (nzchar(extra_labels[i])) {
        canvas <- canvas + cowplot::draw_text(
          text     = extra_labels[i],
          x        = x_extra_txt,
          y        = y_abs[i],
          hjust    = 0.5,
          vjust    = 0.5,
          size     = size_barra_extra,
          colour   = color_barra_extra_int,
          family = font_family,
          fontface = fontface_barra_extra
        )
      }
    }
  }

  if (debug_ph_bordes) {
    canvas <- canvas +
      .ph_border(x_group0, y_main0, w_group, main_h, etiqueta = "grupo",
                 nota = .guia_nota(texto_pt = size_titulos_grupo)) +
      .ph_border(x_buf00,  y_main0, w_buf0,  main_h) +
      # Igual que la columna extra: la primera etiqueta de categoria ocupa la
      # linea de arriba.
      .ph_border(x_etq0,   y_main0, w_etq,   main_h, etiqueta = "eje",
                 nivel_extra = 1L,
                 nota = .guia_nota(texto_pt = size_ejes_eff)) +
      .ph_border(x_buf10,  y_main0, w_buf1,  main_h) +
      .ph_border(x_buf20,  y_main0, w_buf2,  main_h) +
      # Una linea mas abajo: el rotulo de la columna («TOP TWO BOX») ocupa la
      # primera y la nota se lo comia. Al fondo tampoco cabe —ahi esta el ultimo
      # valor—, asi que va al hueco entre el rotulo y la primera fila.
      .ph_border(x_extra0, y_main0, w_extra, main_h, etiqueta = "extra",
                 nota = .guia_nota(texto_pt = size_barra_extra),
                 nivel_extra = 1L)
  }

  # ============================================================
  # LEYENDA: centrada + desplazamiento
  # ============================================================
  legend_manual_layout <- NULL
  if (has_legend && (usar_leyenda_manual || !is.null(leg_grob))) {

    dy_leg <- leyenda_desplazamiento_in / h_total_in
    if (isTRUE(needs_tall_label_slot) && !legend_is_side) {
      dy_leg <- dy_leg - (0.08 / h_total_in)
    }
    if (legend_is_side) {
      canvas <- canvas + cowplot::draw_grob(
        leg_grob,
        x = x_legend_side0 + (w_legend_side * 0.5),
        y = y_main0 + (main_h * 0.5) + dy_leg,
        width  = w_legend_side,
        height = main_h,
        hjust  = 0.5,
        vjust  = 0.5
      )
      if (debug_ph_bordes) canvas <- canvas + .ph_border(x_legend_side0, y_main0, w_legend_side, main_h)
    } else if (usar_leyenda_manual) {
      n_capas_antes_leyenda <- length(canvas$layers)
      labels_manual <- unname(labels_leyenda)
      fills_manual <- unname(colores_leyenda_manual)
      n_items <- length(labels_manual)
      n_per_row <- min(max(1L, n_por_fila), n_items)
      aspect_yx <- suppressWarnings(as.numeric(legend_key_aspect_yx)[1])
      if (!is.finite(aspect_yx) || aspect_yx <= 0) {
        aspect_yx <- suppressWarnings(as.numeric(alto)[1] / as.numeric(ancho)[1])
      }
      if (!is.finite(aspect_yx) || aspect_yx <= 0) aspect_yx <- 0.6
      key_size_mm <- max(2.4, suppressWarnings(as.numeric(legend_key_cm)[1]) * 10)
      if (!is.finite(key_size_mm)) key_size_mm <- 3
      fontface_ley <- if ("leyenda" %in% textos_negrita) "bold" else "plain"
      chart_width_in <- suppressWarnings(as.numeric(ancho)[1])
      if (!is.finite(chart_width_in) || chart_width_in <= 0) chart_width_in <- 10
      estimate_text_width <- function(label_chars) {
        # Average glyph width is roughly 0.52 em. Convert points to inches and
        # then to the canvas' normalized x coordinates so narrow PPT slots do
        # not incorrectly keep long legends on a single row.
        pmax(0.016, label_chars * size_leyenda * 0.52 / 72 / chart_width_in)
      }

      # Se itera sobre el NUMERO DE FILAS y el reparto sale de ahi, no al reves:
      # bajando los items por fila de uno en uno, cinco categorias daban 4+1 y
      # la ultima quedaba sola en su renglon. Espeja a `.barras_leyenda_filas()`,
      # que estima esto mismo antes de dibujar; las dos se mueven juntas.
      n_rows <- max(1L, ceiling(n_items / n_per_row))
      repeat {
        row_ids <- .barras_leyenda_reparto(n_items, n_rows)
        n_rows_real <- max(row_ids)
        row_h <- legend_h / max(1, n_rows_real)
        key_side_y <- min(row_h * 0.82, max(0.034, legend_key_cm * 0.11))
        key_h <- key_side_y
        key_w <- key_side_y * aspect_yx
        key_gap <- min(0.012, max(0.007, legend_gap_npc * 0.60))
        slot_gap <- min(0.040, max(0.026, legend_gap_npc * 1.80))
        label_chars_all <- nchar(
          gsub("\\s+", " ", gsub("\n", " ", labels_manual)),
          type = "width"
        )
        text_w_all <- estimate_text_width(label_chars_all)
        item_w_all <- key_w + key_gap + text_w_all
        row_widths <- vapply(seq_len(n_rows_real), function(row_index) {
          idx <- which(row_ids == row_index)
          sum(item_w_all[idx], na.rm = TRUE) + slot_gap * max(0L, length(idx) - 1L)
        }, numeric(1))
        if (n_rows >= n_items || max(row_widths, na.rm = TRUE) <= 0.96) break
        n_rows <- n_rows + 1L
      }
      n_rows <- n_rows_real

      # El cuerpo de letra se acomoda a la fila que le toco.
      #
      # `row_h` sale de repartir la banda entre las filas que hicieron falta, y
      # la banda no siempre da: en una lamina multilista cada subbloque se mete
      # en su hueco de `plot_grid()`, y un bloque de dos barras con una leyenda
      # de dos filas termina con ~0,30" por fila. El texto, en cambio, se dibuja
      # a su tamano nominal —16 pt en el mazo de acreditacion, 0,22" solo de
      # cuerpo— y la segunda fila se monta sobre la primera («SIN INF» encima de
      # «En desacuerdo»). Aqui el tamano cede ante el espacio real: bajar dos
      # puntos se lee, dos filas superpuestas no. Nunca crece, solo se achica,
      # asi que el reparto en filas de arriba sigue siendo valido.
      alto_fisico_leyenda_in <- suppressWarnings(as.numeric(alto)[1])
      if (!is.finite(alto_fisico_leyenda_in) || alto_fisico_leyenda_in <= 0) {
        alto_fisico_leyenda_in <- 7.5
      }
      # Se comprueba SIEMPRE, no solo con varias filas. La guarda `n_rows > 1`
      # dejaba fuera el caso mas comun —una fila en una lamina de varios
      # bloques— y ahi la leyenda salia a su tamano nominal, cortada por abajo.
      size_leyenda_eff <- .barras_leyenda_size_ajustado(
        size_leyenda, row_h, alto_fisico_leyenda_in,
        minimo_pt = .apiladas_leyenda_piso_pt(size_leyenda))   # A1b (ola 4): nunca bajo el cuerpo del estándar

      for (r in seq_len(n_rows)) {
        idx_row <- which(row_ids == r)
        n_row <- length(idx_row)
        if (!n_row) next
        labels_row <- labels_manual[idx_row]
        label_chars <- nchar(gsub("\\s+", " ", gsub("\n", " ", labels_row)), type = "width")
        text_w <- estimate_text_width(label_chars)
        item_w <- key_w + key_gap + text_w
        row_w <- sum(item_w, na.rm = TRUE) + slot_gap * max(0L, n_row - 1L)
        if (is.finite(legend_ancho_rel)) row_w <- max(row_w, legend_ancho_rel)
        row_w <- max(0.12, min(0.98, row_w))
        # Centrada sobre el AREA DE BARRAS, no sobre el canvas. Con el 0.5 la
        # leyenda de cinco categorias entraba 1.50 in en la columna de
        # etiquetas —lamina 60 del mazo de Conta, cuya cuarta premisa ocupa
        # cuatro lineas y quedaba pisada—. El aprobado la centra sobre sus
        # barras: las suyas arrancan en 5.50 in y su leyenda en 6.98.
        #
        # ESTA es la rama viva: el mazo compone su leyenda item a item aqui, y
        # el `pos_leyenda_x` de mas abajo —donde se probo primero— vive en el
        # `else`, que este mazo no toma. Trazado: 232 llamadas con
        # `canvas=TRUE leyenda=TRUE pos=abajo` y CERO en la otra rama.
        .centro_barras <- x_bars0 + (w_bars / 2)
        if (!is.finite(.centro_barras) || .centro_barras <= 0 || .centro_barras >= 1) {
          .centro_barras <- 0.5
        }
        x_origin <- .centro_barras - row_w / 2
        # Sin salirse por ningun lado: una leyenda mas ancha que su area vuelve
        # a apoyarse en el borde antes que desbordar la lamina.
        x_origin <- max(0, min(x_origin, 1 - row_w))
        y_row <- y_legend0 + legend_h - ((r - 0.5) * row_h) + dy_leg
        x_offsets <- c(0, cumsum(item_w + slot_gap))
        for (j in seq_along(idx_row)) {
          idx <- idx_row[j]
          x_left <- x_origin + x_offsets[j]
          legend_manual_layout <- rbind(
            legend_manual_layout,
            data.frame(
              row = r,
              idx = idx,
              label = labels_manual[idx],
              x_left = x_left,
              x_key_right = x_left + key_w,
              key_width = key_w,
              key_height = key_h,
              key_width_physical_in = key_w * as.numeric(ancho)[1],
              key_height_physical_in = key_h * as.numeric(alto)[1],
              key_square_width_unit = key_w / aspect_yx,
              key_square_height_unit = key_h,
              key_aspect_yx = aspect_yx,
              key_marker = "rect_square",
              key_size_mm = key_size_mm,
              x_text = x_left + key_w + key_gap,
              x_item_right = x_left + item_w[j],
              stringsAsFactors = FALSE
            )
          )
          canvas <- canvas + ggplot2::annotate(
            "rect",
            xmin = x_left,
            xmax = x_left + key_w,
            ymin = y_row - key_h * 0.5,
            ymax = y_row + key_h * 0.5,
            fill = fills_manual[idx],
            colour = NA
          )
          canvas <- canvas + cowplot::draw_text(
            labels_manual[idx],
            x = x_left + key_w + key_gap,
            y = y_row,
            size = size_leyenda_eff,
            color = color_leyenda,
            family = font_family,
            fontface = fontface_ley,
            hjust = 0,
            vjust = 0.5
          )
        }
      }
      # ADR 0092 (F3): la lámina puede dibujar esta leyenda con formas nativas a
      # 12 pt (reporte_lamina_leyenda.R) en el mismo lugar; aquí se declara qué
      # capas son y dónde va. Centro: el bloque entero, columna extra incluida.
      x_fin_bloque <- if (isTRUE(mostrar_barra_extra) && w_extra > 0) x_extra0 + w_extra else x_bars0 + w_bars
      attr(canvas, "pulso_leyenda_nativa") <- list(
        etiquetas = labels_manual, colores = fills_manual, filas = row_ids,
        y_filas_npc = vapply(seq_len(n_rows), function(r) y_legend0 + legend_h - ((r - 0.5) * row_h) + dy_leg, numeric(1)),
        x_centro_npc = (x_bars0 + x_fin_bloque) / 2,
        banda_npc = c(y0 = y_legend0 + dy_leg, alto = legend_h),
        # Aire libre bajo la banda (sin pie dibujado, hasta el borde inferior):
        # la leyenda a su tamaño real puede bajar ahí, nunca subir a las barras.
        libre_abajo_npc = if (has_legend && legend_is_top && !legend_is_side) 0 else
          if (has_caption) max(0, dy_leg) else max(0, y_legend0 + dy_leg),
        capas = seq.int(n_capas_antes_leyenda + 1L, length(canvas$layers))
      )
      if (debug_ph_bordes) canvas <- canvas + .ph_border(0, y_legend0, 1, legend_h)
    } else {
      # P40, MEDIDO Y SIN REPARAR TODAVIA: este 0.5 centra la leyenda sobre TODO
      # el canvas, y con cinco categorias es lo bastante ancha para meterse en la
      # columna de etiquetas. En la lamina 60 del mazo de Conta —«Vinculacion con
      # el medio»— su cuarta premisa ocupa cuatro lineas y la leyenda se le monta
      # encima. Medido en el render:
      #
      #              barras arrancan   leyenda arranca
      #   aprobado        5.50 in          6.98 in    (a la DERECHA de las barras)
      #   motor           3.45 in          1.95 in    (1.50 in DENTRO de las etiquetas)
      #
      # La leyenda cabe en el canvas —mide 9.28 in de 13.33—, asi que no es un
      # problema de ancho: es de centro. El aprobado la centra sobre el AREA DE
      # BARRAS. Repararlo pide centrar en `w_etq + (1 - w_etq) / 2` y pasarle esa
      # anchura a `.barras_leyenda_filas()` para que envuelva dentro de ella; el
      # riesgo a medir es que gane una fila y le quite alto al panel (P23/B3).
      # Centrada sobre el AREA DE BARRAS, no sobre el canvas. El 0.5 de antes la
      # metia 1.50 in dentro de la columna de etiquetas —lamina 60 del mazo de
      # Conta, cuya cuarta premisa ocupa cuatro lineas y quedaba pisada—. El
      # aprobado la centra sobre sus barras: las suyas arrancan en 5.50 in y su
      # leyenda en 6.98, a la derecha. No era problema de ancho: la leyenda mide
      # 9.28 in de las 13.33 del canvas.
      #
      # Se toca SOLO el centro y no el ancho que se le pasa a
      # `.barras_leyenda_filas()`: cambiar ese ancho le haria ganar una fila y
      # comerle alto al panel, que es territorio de P23 y B3.
      pos_leyenda_x <- x_bars0 + (w_bars / 2)
      if (!is.finite(pos_leyenda_x) || pos_leyenda_x <= 0 || pos_leyenda_x >= 1) {
        pos_leyenda_x <- 0.5
      }
      if (!is.na(centro_cowplot) && is.finite(centro_cowplot)) pos_leyenda_x <- centro_cowplot

      y_legend_center <- y_legend0 + (legend_h * 0.5)

      canvas <- canvas + cowplot::draw_grob(
        leg_grob,
        x = pos_leyenda_x,
        y = y_legend_center + dy_leg,
        width  = 1,
        height = legend_h,
        hjust  = 0.5,
        vjust  = 0.5
      )

      if (debug_ph_bordes) canvas <- canvas + .ph_border(0, y_legend0, 1, legend_h)
    }
  }

  # CAPTION
  if (has_caption) {
    # Mismo defecto que arrastraba agrupadas: el pie se anclaba al borde
    # absoluto del lienzo. Se alinea con la columna de contenido
    # (ver `.graficos_caption_x` en graficador_helpers.R).
    cap <- .graficos_caption_x(hjust_caption, x_etq0, x_extra0 + w_extra)

    canvas <- canvas + cowplot::draw_text(
      text  = caption_text,
      x     = cap$x,
      y     = y_caption0 + ((reserva_pie_in + (h_caption_in - reserva_pie_in) * 0.35) / h_total_in),
      hjust = hjust_caption,
      vjust = 0.5,
      size  = size_nota_pie,
      family = font_family,
      colour= color_nota_pie
    )
    if (debug_ph_bordes) canvas <- canvas + .ph_border(cap$x0, y_caption0, cap$x1 - cap$x0, caption_h)
  }

  # ---------------------------------------------------------------------------
  # 10) EXPORT
  # ---------------------------------------------------------------------------
  if (exportar == "rplot") {
    attr(canvas, "alto_word_sugerido") <- h_total_in
    attr(canvas, "pulso_labels_above_bars") <- isTRUE(labels_arriba_activas)
    attr(canvas, "pulso_needs_tall_plot_slot") <- isTRUE(labels_arriba_activas) || isTRUE(needs_tall_label_slot)
    attr(canvas, "pulso_title_lines") <- as.integer(title_lines)
    attr(canvas, "pulso_canvas_title_height_in") <- as.numeric(h_header_in)
    attr(canvas, "pulso_draw_y_labels") <- isTRUE(draw_y_labels)
    attr(canvas, "pulso_umbral_ocultar_etiqueta") <- as.numeric(umbral_ocultar_etiqueta_eff)
    # Geometria RESUELTA de los canales, para poder auditarla sin adivinar.
    #
    # Se anade porque el wrap del titulo de bloque se calibra a ojo y para
    # calcularlo hace falta saber que `ancho` y que cuerpo recibe de verdad el
    # graficador. Trazarlo con `message()` o `cat()` no sirve: el renderer llama
    # envuelto en `suppressMessages(suppressWarnings(...))` y se los come. Como
    # atributo viaja en el objeto y se lee desde `reporte_ppt_plan(solo_lista =
    # TRUE)`, que es lo que ya devuelve la lista de graficos renderizados.
    attr(canvas, "pulso_geometria_canales") <- list(
      ancho_in           = as.numeric(ancho),
      alto_in            = as.numeric(alto),
      size_titulos_grupo = as.numeric(size_titulos_grupo),
      size_ejes          = as.numeric(size_ejes_num),
      font_family        = as.character(font_family),
      w_grupo            = as.numeric(w_group),
      w_etiquetas        = as.numeric(w_etq)
    )
    attr(canvas, "pulso_labels_rendered") <- labels_rendered
    attr(canvas, "pulso_barras_apiladas_layout") <- list(
      n_categorias = n_categorias,
      y_axis_max = y_axis_max,
      grosor_eff = grosor_eff,
      h_panel_in = h_panel_in,
      pad_in = pad_in,
      h_bars_area_in = h_bars_area * h_total_in,
      # Lo que se dibuja, en pulgadas de la lámina (fila física ya colocada): es
      # lo que se compara con `.std_grosor()` en el banco de F2 (ADR 0092).
      alto_fila_in = h_bars_area * as.numeric(alto) / den,
      grosor_in = grosor_eff * h_bars_area * as.numeric(alto) / den,
      h_total_in = h_total_in,
      ancho_columna_extra_in = if (isTRUE(mostrar_barra_extra)) w_extra * as.numeric(ancho) else 0,
      bottom2box = if (isTRUE(btb_activa)) btb_labels else NULL
    )
    if (!is.null(legend_manual_layout)) {
      layout_attr <- attr(canvas, "pulso_barras_apiladas_layout")
      layout_attr$legend_manual <- legend_manual_layout
      attr(canvas, "pulso_barras_apiladas_layout") <- layout_attr
    }
    # Traza del banco de grosor (scripts/qa_estandar_grosor.R): apagada salvo que
    # la opción nombre un archivo. Va por archivo porque el renderer se traga los
    # mensajes y el objeto no siempre vuelve a quien mide.
    .traza_grosor_apiladas(n_categorias, y_axis_max, grosor_eff, h_bars_area * as.numeric(alto) / den, h_total_in, alto)
    attr(canvas, "pulso_espec") <- espec_escala
    canvas <- .calculos_nota_al_grafico(canvas, nota_pie_previa, nota_pie)
    return(canvas)
  }

  if (is.null(path_salida) || !nzchar(path_salida)) stop("`path_salida` es requerido para exportar.", call. = FALSE)

  if (exportar == "png") {
    ggplot2::ggsave(filename = path_salida, plot = canvas, width = ancho, height = alto, units = "in", dpi = dpi, bg = "transparent")
    return(invisible(canvas))
  }

  if (exportar %in% c("ppt", "word")) {
    if (!requireNamespace("officer", quietly = TRUE)) stop("Para exportar a PPT/Word se requiere officer.", call. = FALSE)
    if (!requireNamespace("rvg", quietly = TRUE))     stop("Para exportar a PPT/Word se requiere rvg (dml).", call. = FALSE)

    if (exportar == "ppt") {
      doc <- if (ppt_append && file.exists(path_salida)) officer::read_pptx(path_salida) else officer::read_pptx()
      doc <- officer::add_slide(doc, layout = ppt_layout, master = ppt_master)
      doc <- officer::ph_with(
        doc,
        value = rvg::dml(ggobj = canvas),
        location = officer::ph_location_fullsize()
      )
      print(doc, target = path_salida)
      return(invisible(canvas))
    }

    if (exportar == "word") {
      doc <- if (file.exists(path_salida)) officer::read_docx(path_salida) else officer::read_docx()
      doc <- officer::body_add_par(doc, value = "", style = "Normal")
      doc <- officer::body_add_dml(
        doc,
        value = rvg::dml(ggobj = canvas),
        width = ancho, height = alto
      )
      print(doc, target = path_salida)
      return(invisible(canvas))
    }
  }

  stop("Tipo de exportación no soportado.", call. = FALSE)
}
