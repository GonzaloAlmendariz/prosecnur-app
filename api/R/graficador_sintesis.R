# =============================================================================
# graficador_sintesis.R: los cuatro dibujos de "Síntesis" (decisión D3 del revamp de Gráficos)
# =============================================================================
#
# Cada `graficar_sintesis_<forma>()` recibe una fila por (público, pregunta) con `publico`, `item` (identificador de
# la pregunta), `rotulo` y `valor` (0 a 100), y devuelve un ggplot con su espec en `attr(, "pulso_espec")`. La cifra
# viene calculada (`.panorama_datos`, graficos_sintesis_plan.R); aquí sólo se ordena, se redondea para leer con el
# redondeo de la casa (`.pulso_fmt_pct_half_up`) y se dibuja.
#
# Estética sobria de Pulso: paleta de la casa, Arial, cifras a 10 pt o más, sin naranja ni triángulos, y sin leyenda
# cuando el rótulo del panel o de la columna ya dice de qué público es cada cifra.

.SINTESIS_PT_CIFRA <- 10
.SINTESIS_PT_ROTULO <- 10

#' Tamaño de `geom_text` para un cuerpo en puntos
#' @keywords internal
.sintesis_pt <- function(pt) pt / ggplot2::.pt

#' Valida `data` y devuelve sus columnas normalizadas (publico factor, item, rotulo, valor)
#' @keywords internal
.sintesis_normalizar <- function(data, var_publico = "publico", var_item = "item", var_rotulo = "rotulo", var_valor = "valor",
                                 fn = "graficar_sintesis") {
  if (!is.data.frame(data) || !nrow(data)) stop(fn, "(): `data` debe ser un data frame con al menos una fila.", call. = FALSE)
  for (col in c(var_publico, var_item, var_valor)) {
    if (!col %in% names(data)) stop(fn, "(): la columna `", col, "` no existe en `data`.", call. = FALSE)
  }
  pub <- data[[var_publico]]
  niveles <- if (is.factor(pub)) intersect(levels(pub), unique(as.character(pub))) else unique(as.character(pub))
  niveles <- niveles[!is.na(niveles) & nzchar(niveles)]
  item <- as.character(data[[var_item]])
  rot <- if (var_rotulo %in% names(data)) as.character(data[[var_rotulo]]) else item
  rot[is.na(rot) | !nzchar(rot)] <- item[is.na(rot) | !nzchar(rot)]
  # Casos sin ponderar de cada celda, si vienen: los usan el "N =" de cada público y el trato de los públicos con pocos casos.
  casos <- data[["n_casos"]] %||% rep(NA_real_, nrow(data))
  d <- data.frame(publico = factor(as.character(pub), levels = niveles), item = item, rotulo = rot,
                  valor = suppressWarnings(as.numeric(data[[var_valor]])), n = suppressWarnings(as.numeric(casos)), stringsAsFactors = FALSE)
  d <- d[!is.na(d$publico) & !is.na(d$item), , drop = FALSE]
  dup <- duplicated(d[, c("publico", "item")])
  if (any(dup)) {
    stop(fn, "(): cada (público, pregunta) va una sola vez; se repite: ",
         paste(unique(paste(d$publico[dup], d$item[dup], sep = " / ")), collapse = ", "), ".", call. = FALSE)
  }
  d
}

#' Orden de las preguntas: mayor a menor, menor a mayor o el declarado (primera aparición)
#'
#' @param referencia Cifra que ordena, con nombre = identificador de la pregunta. Una pregunta sin cifra de referencia
#'   va al final, en su orden declarado.
#' @keywords internal
.sintesis_orden_items <- function(items, referencia, orden = "mayor") {
  items <- unique(as.character(items))
  if (identical(orden, "declarado")) return(items)
  ref <- unname(referencia[items])
  clave <- if (identical(orden, "menor")) ref else -ref
  items[order(is.na(clave), clave, seq_along(items))]
}

#' Rótulo de cada pregunta por identificador (el primero que trae `d`)
#' @keywords internal
.sintesis_rotulo_de <- function(d) {
  r <- d$rotulo[!duplicated(d$item)]
  stats::setNames(r, d$item[!duplicated(d$item)])
}

#' Celdas (público, pregunta) que no tienen cifra
#' @keywords internal
.sintesis_vacios <- function(d, items) {
  todas <- expand.grid(publico = levels(d$publico), item = items, stringsAsFactors = FALSE)
  hay <- paste(d$publico, d$item)[is.finite(d$valor)]
  todas[!paste(todas$publico, todas$item) %in% hay, , drop = FALSE]
}

#' Nota del pie: qué es cada cifra y, si falta alguna, por qué
#' @keywords internal
.sintesis_nota <- function(indicador, vacios, nota_pie = NULL, tipo = "cifras", quien = "público") {
  if (!is.null(nota_pie)) return(nota_pie)
  # La frase del indicador es la del resto de las láminas de resumen (lamina_pie_resumen.R); las comillas del
  # indicador propio van rectas, como pide la redacción de la casa. En los puntos por grupo no hay cifras escritas:
  # la frase dice qué marca cada punto.
  que <- chartr("\u00ab\u00bb", "\"\"", .lam_pie_valores(indicador, "puntos"))
  if (identical(tipo, "puntos_grupo")) que <- sub("^Las cifras son ", "Cada punto es un público y marca ", que)
  partes <- paste0(que, ".")
  if (nrow(vacios)) {
    partes <- c(partes, sprintf("Sin cifra: la pregunta no tiene respuestas en ese %s con los filtros del gráfico.", quien))
  }
  paste(partes, collapse = " ")
}

#' Colores de los públicos, siempre de la paleta de actores de la casa (sin naranja)
#'
#' Si cada público tiene color propio en la paleta (por su nombre: Docentes, Estudiantes...) y ninguno queda casi igual
#' a otro, cada uno conserva el suyo, como en el resto del informe. Si no, van por posición en un orden que separa los
#' tonos: azul, verde azulado, arena, celeste, gris azulado y azul noche. Con más de seis, se interpola.
#' @keywords internal
.sintesis_colores <- function(publicos) {
  k <- length(publicos)
  act <- .std_valor("ppt", "paletas", "actores")
  col <- unname(unlist(act$colores))
  i <- match(.contraste_clave(publicos), .contraste_clave(unlist(act$rotulos)))
  if (k && !anyNA(i) && !.contraste_colores_cercanos(col[i])) return(col[i])
  orden <- col[c(1L, 2L, 3L, 6L, 4L, 5L)]
  if (k <= length(orden)) orden[seq_len(k)] else grDevices::colorRampPalette(orden)(k)
}

#' Tema común: Arial, sin cuadrícula salvo la que se pida, textos de 10 pt o más
#' @keywords internal
.sintesis_tema <- function(font_family) {
  ggplot2::theme_minimal(base_family = font_family, base_size = 10) +
    ggplot2::theme(
      panel.grid = ggplot2::element_blank(),
      axis.title = ggplot2::element_blank(),
      axis.text.y = ggplot2::element_text(colour = .std_color("azul"), size = .SINTESIS_PT_ROTULO, hjust = 1, lineheight = 0.95),
      axis.text.x = ggplot2::element_text(colour = .std_color("texto_suave"), size = 10),
      plot.title = ggplot2::element_text(colour = .std_color("azul"), size = 12, face = "bold"),
      plot.caption = ggplot2::element_text(colour = .std_color("texto_suave"), size = 10, hjust = 0),
      plot.caption.position = "plot",
      plot.title.position = "plot",
      plot.background = ggplot2::element_rect(fill = NA, colour = NA),
      plot.margin = ggplot2::margin(6, 10, 6, 6)
    )
}

#' Espec común de una síntesis
#' @keywords internal
.sintesis_espec <- function(forma, d, items, rotulos, indicador, dec, extra = list()) {
  celdas <- d[d$item %in% items, , drop = FALSE]
  celdas$texto <- .pulso_fmt_pct_half_up(celdas$valor, dec, escala = 1)
  c(list(version = paste0("sintesis_", forma, "/1"), tipo = paste0("sintesis_", forma),
         publicos = levels(d$publico), items = items, rotulos = unname(rotulos[items]),
         celdas = celdas[, c("publico", "item", "valor", "texto", "n")], indicador = indicador, decimales = dec,
         vacios = .sintesis_vacios(d, items)), extra)
}

#' Decimales de lectura, 0 por defecto
#' @keywords internal
.sintesis_dec <- function(x) { dec <- suppressWarnings(as.integer(x)[1]); if (!is.finite(dec) || dec < 0L) 0L else dec }

# --- 1. Premisas ordenadas --------------------------------------------------------------------------------------------

#' Premisas ordenadas: una barra horizontal por pregunta con su indicador
#'
#' Con varios públicos, un panel por público con las preguntas en las mismas filas; el nombre del panel dice el público
#' y no hace falta leyenda.
#'
#' @param data Una fila por (público, pregunta) con `publico`, `item`, `rotulo` y `valor` (0 a 100).
#' @param orden "mayor", "menor" o "declarado".
#' @param orden_por Con varios públicos, qué cifra ordena: "primero" (el primer público) o "promedio".
#' @param ancho_rotulo Caracteres por línea del rótulo de la pregunta.
#' @param ancho,alto Medidas de la ranura en pulgadas (las pone el render): los rótulos se parten y achican hasta 8 pt
#'   para que ninguna fila pise a la vecina; si ni así caben, se avisa.
#' @param opciones,claves Opciones de la comparación (graficos_comparacion_opciones.R) y clave de la base de cada público.
#' @family graficador
#' @export
graficar_sintesis_premisas <- function(data, var_publico = "publico", var_item = "item", var_rotulo = "rotulo",
                                       var_valor = "valor", orden = "mayor", orden_por = "primero",
                                       indicador = "Top Two Box", valores_decimales = 0L, color_barra = NULL,
                                       ancho_rotulo = 42L, titulo = NULL, subtitulo = NULL, nota_pie = NULL,
                                       font_family = "Arial", ancho = NULL, alto = NULL,
                                       opciones = list(), claves = NULL) {
  d <- .sintesis_normalizar(data, var_publico, var_item, var_rotulo, var_valor, "graficar_sintesis_premisas")
  dec <- .sintesis_dec(valores_decimales)
  publicos <- levels(d$publico)
  ref_d <- if (identical(orden_por, "promedio")) d else d[d$publico == publicos[1], , drop = FALSE]
  ref <- tapply(ref_d$valor, ref_d$item, function(v) if (any(is.finite(v))) mean(v[is.finite(v)]) else NA_real_)
  items <- .sintesis_orden_items(d$item, ref, orden)
  rot <- .sintesis_rotulo_de(d)
  espec <- .sintesis_espec("premisas", d, items, rot, indicador, dec, list(orden = orden, orden_por = orden_por, color_barra = color_barra,
                                                                                       opciones = opciones, claves = claves))
  r <- .lam_sint_premisas_resolver(espec)

  dd <- d[is.finite(d$valor), , drop = FALSE]
  dd$texto <- .pulso_fmt_pct_half_up(dd$valor, dec, escala = 1)
  dd$y <- factor(dd$item, levels = rev(items))
  vac <- espec$vacios
  vac$y <- factor(vac$item, levels = rev(items))
  vac$publico <- factor(vac$publico, levels = publicos)
  at <- cbind(match(dd$item, items), match(as.character(dd$publico), publicos)); dd <- dd[!(r$poco[at] & r$ocultar), , drop = FALSE]
  at <- cbind(match(dd$item, items), match(as.character(dd$publico), publicos))
  dd$col <- ifelse(r$poco[at], .std_color("no_sustantivo"), r$colores[at[, 2]])
  # Nombre y casos del panel.
  panel <- ifelse(nzchar(r$casos), paste0(r$nombres, "\n", r$casos), r$nombres); if (anyDuplicated(panel)) panel <- publicos
  levels(dd$publico) <- panel[match(levels(dd$publico), publicos)]; levels(vac$publico) <- panel
  p <- ggplot2::ggplot(dd, ggplot2::aes(x = .data$valor, y = .data$y)) +
    ggplot2::geom_col(ggplot2::aes(fill = .data$col), width = 0.62) + ggplot2::scale_fill_identity() +
    ggplot2::geom_text(ggplot2::aes(label = .data$texto), hjust = -0.15, size = .sintesis_pt(.SINTESIS_PT_CIFRA),
                       colour = .std_color("azul"), family = font_family)
  if (nrow(vac)) {
    p <- p + ggplot2::geom_text(data = vac, ggplot2::aes(x = 0, y = .data$y), label = "Sin cifra", hjust = 0,
                                size = .sintesis_pt(.SINTESIS_PT_CIFRA), colour = .std_color("texto_suave"), family = font_family)
  }
  p <- p +
    ggplot2::scale_x_continuous(limits = c(0, 118), expand = c(0, 0)) +
    ggplot2::scale_y_discrete(limits = rev(items), labels = stringr::str_wrap(unname(rot[rev(items)]), ancho_rotulo),
                              drop = FALSE) +
    ggplot2::labs(title = titulo, subtitle = subtitulo,
                  caption = .sintesis_nota_partida(.cgr_nota(opciones, .sintesis_nota(indicador, vac, nota_pie)), .sintesis_medida(ancho, .SINTESIS_ANCHO_IN))) +
    .sintesis_tema(font_family) +
    ggplot2::theme(axis.text.x = ggplot2::element_blank())
  if (length(publicos) > 1L) {
    p <- p + ggplot2::facet_wrap(ggplot2::vars(.data$publico), nrow = 1L) +
      ggplot2::theme(strip.clip = "off", strip.text = ggplot2::element_text(colour = .std_color("azul"), face = "bold", size = 11, hjust = 0),
                     panel.spacing.x = grid::unit(14, "pt"))
  }
  alto_filas <- if (is.null(alto)) .sintesis_alto_filas(rot[items], ancho_rotulo)
  p <- .sintesis_ajustar_filas(p, rev(items), rot, ancho_rotulo, ancho, alto %||% alto_filas, titulo,
                               fraccion_rotulo = if (length(publicos) > 2L) 0.3 else 0.38, extra_escala = list(drop = FALSE))
  attr(p, "alto_word_sugerido") <- alto_filas
  attr(p, "pulso_espec") <- espec
  p
}

# --- 2. Mapa de calor -------------------------------------------------------------------------------------------------

#' Tono de cada celda en la escala de calor de la casa (claro a azul) y el texto legible sobre él
#' @keywords internal
.sintesis_tonos <- function(valor, tramos = NULL) {
  tramos <- tramos %||% unlist(.std_paleta("calor")$tramos)
  rampa <- grDevices::colorRamp(tramos)
  v <- pmin(pmax(valor, 0), 100) / 100
  rgbm <- rampa(ifelse(is.finite(v), v, 0))
  fill <- grDevices::rgb(rgbm[, 1], rgbm[, 2], rgbm[, 3], maxColorValue = 255)
  # Luminancia relativa: sobre los tonos oscuros, texto blanco.
  lum <- (0.2126 * rgbm[, 1] + 0.7152 * rgbm[, 2] + 0.0722 * rgbm[, 3]) / 255
  list(fill = fill, texto = ifelse(lum < 0.55, "#FFFFFF", .std_color("azul")))
}

#' Mapa de calor: preguntas en filas, públicos en columnas, cada celda con su cifra
#'
#' La paleta, la escala del color, los ejes, el orden y los textos salen de `opciones` (graficos_comparacion_opciones.R); sin
#' opciones, un solo color de claro a oscuro. El dibujo es el de `.cgr_calor_gg()` (lamina_calor_publicos.R).
#'
#' @inheritParams graficar_sintesis_premisas
#' @param orden "mayor" o "menor" por el promedio de los públicos, "diferencia" (la mayor arriba) o "declarado".
#' @param opciones Opciones de la comparación, como las devuelve `.cgr_opciones()`.
#' @param claves Clave de la base de cada público, en el orden de los públicos.
#' @family graficador
#' @export
graficar_sintesis_calor <- function(data, var_publico = "publico", var_item = "item", var_rotulo = "rotulo",
                                    var_valor = "valor", orden = "mayor", indicador = "Top Two Box",
                                    valores_decimales = 0L, ancho_rotulo = 50L,
                                    titulo = NULL, subtitulo = NULL, nota_pie = NULL, font_family = "Arial",
                                    ancho = NULL, alto = NULL, opciones = list(), claves = NULL) {
  d <- .sintesis_normalizar(data, var_publico, var_item, var_rotulo, var_valor, "graficar_sintesis_calor")
  dec <- .sintesis_dec(valores_decimales)
  aparte <- is.finite(d$n) & d$n < .cgr_valor(opciones, "casos_minimos") & !identical(.cgr_valor(opciones, "pocos_casos"), "igual")
  ref <- tapply(ifelse(aparte, NA, d$valor), d$item, function(v) {
    v <- v[is.finite(v)]
    if (!length(v)) NA_real_ else if (identical(orden, "diferencia")) diff(range(.pulso_round_half_up(v, dec))) else mean(v)
  })
  items <- .sintesis_orden_items(d$item, ref, orden)
  rot <- .sintesis_rotulo_de(d)
  espec <- .sintesis_espec("calor", d, items, rot, indicador, dec, list(orden = orden, opciones = opciones, claves = claves))
  p <- .cgr_calor_gg(espec, font_family, ancho_rotulo, titulo, subtitulo,
                     .sintesis_nota_partida(nota_pie %||% .cgr_calor_nota(espec), .sintesis_medida(ancho, .SINTESIS_ANCHO_IN)), alto = alto, ancho = ancho)
  attr(p, "pulso_espec") <- espec
  p
}

# --- 3. Puntos por grupo ----------------------------------------------------------------------------------------------

#' Puntos por grupo: preguntas en filas y un punto por público en el eje de 0 a 100
#'
#' Una línea fina une el menor y el mayor de cada fila; los públicos se distinguen por color (todos círculos) y la
#' leyenda va abajo. Las filas se ordenan por el promedio de los públicos.
#'
#' @inheritParams graficar_sintesis_premisas
#' @param colores_grupos Colores de los públicos, en su orden; por defecto, la paleta de actores de la casa.
#' @family graficador
#' @export
graficar_sintesis_puntos <- function(data, var_publico = "publico", var_item = "item", var_rotulo = "rotulo",
                                     var_valor = "valor", orden = "mayor", indicador = "Top Two Box",
                                     valores_decimales = 0L, colores_grupos = NULL, size_punto = 3.4, ancho_rotulo = 50L,
                                     titulo = NULL, subtitulo = NULL, nota_pie = NULL, font_family = "Arial",
                                     ancho = NULL, alto = NULL) {
  d <- .sintesis_normalizar(data, var_publico, var_item, var_rotulo, var_valor, "graficar_sintesis_puntos")
  dec <- .sintesis_dec(valores_decimales)
  publicos <- levels(d$publico)
  ref <- tapply(d$valor, d$item, function(v) if (any(is.finite(v))) mean(v[is.finite(v)]) else NA_real_)
  items <- .sintesis_orden_items(d$item, ref, orden)
  rot <- .sintesis_rotulo_de(d)
  espec <- .sintesis_espec("puntos", d, items, rot, indicador, dec, list(orden = orden))
  colores <- if (length(colores_grupos) >= length(publicos)) unname(colores_grupos)[seq_along(publicos)] else .sintesis_colores(publicos)
  espec$colores <- colores

  dd <- d[is.finite(d$valor), , drop = FALSE]
  rango <- do.call(rbind, lapply(split(dd$valor, dd$item), function(v) data.frame(lo = min(v), hi = max(v))))
  rango$item <- rownames(rango)
  p <- ggplot2::ggplot(dd, ggplot2::aes(x = .data$valor, y = .data$item)) +
    ggplot2::geom_segment(data = rango, ggplot2::aes(x = .data$lo, xend = .data$hi, y = .data$item, yend = .data$item),
                          colour = .std_color("filete"), linewidth = 1.1, inherit.aes = FALSE) +
    ggplot2::geom_point(ggplot2::aes(colour = .data$publico), size = size_punto, shape = 16) +
    ggplot2::scale_colour_manual(values = stats::setNames(colores, publicos), breaks = publicos, name = NULL) +
    ggplot2::scale_x_continuous(limits = c(0, 100), breaks = seq(0, 100, 20), labels = function(x) paste0(x, "%"),
                                expand = c(0.015, 0)) +
    ggplot2::scale_y_discrete(limits = rev(items), labels = stringr::str_wrap(unname(rot[rev(items)]), ancho_rotulo)) +
    ggplot2::labs(title = titulo, subtitle = subtitulo,
                  caption = .sintesis_nota_partida(.sintesis_nota(indicador, espec$vacios, nota_pie, tipo = "puntos_grupo"),
                                                   .sintesis_medida(ancho, .SINTESIS_ANCHO_IN))) +
    .sintesis_tema(font_family) +
    ggplot2::theme(panel.grid.major.x = ggplot2::element_line(colour = .PULSO_COLOR_GRID, linewidth = 0.3),
                   legend.position = "bottom", legend.justification = "left",
                   legend.text = ggplot2::element_text(colour = .std_color("azul"), size = 10),
                   legend.margin = ggplot2::margin(0, 0, 0, 0)) +
    ggplot2::guides(colour = ggplot2::guide_legend(nrow = if (length(publicos) > 4L) 2L else 1L, override.aes = list(size = 3.4)))
  p <- .sintesis_ajustar_filas(p, rev(items), rot, ancho_rotulo, ancho, alto, titulo)
  attr(p, "pulso_espec") <- espec
  p
}

# --- 4. Pendiente entre mediciones -----------------------------------------------------------------------------------

#' Separa en vertical rótulos que se pisan, moviéndolos lo menos posible
#'
#' Agrupa los rótulos que chocan y centra cada grupo en el promedio de sus posiciones deseadas; repite hasta que
#' ninguno pisa al vecino. Determinista: la misma entrada da la misma lámina.
#' @param y Posiciones deseadas.
#' @param alto Alto de cada rótulo, en las mismas unidades.
#' @return Posiciones separadas, en el orden de `y`.
#' @keywords internal
.sintesis_separar <- function(y, alto) {
  n <- length(y)
  if (n <= 1L) return(y)
  o <- order(y, seq_len(n))
  ys <- y[o]; hs <- alto[o]
  grupos <- lapply(seq_len(n), function(i) i)
  repeat {
    pos <- numeric(n)
    for (g in grupos) {
      tot <- sum(hs[g]); centro <- mean(ys[g])
      inicio <- centro - tot / 2
      acum <- inicio + cumsum(hs[g]) - hs[g] / 2
      pos[g] <- acum
    }
    fusion <- FALSE
    if (length(grupos) > 1L) for (k in seq_len(length(grupos) - 1L)) {
      a <- grupos[[k]]; b <- grupos[[k + 1L]]
      tope_a <- pos[a[length(a)]] + hs[a[length(a)]] / 2
      base_b <- pos[b[1]] - hs[b[1]] / 2
      if (tope_a > base_b + 1e-9) {
        grupos[[k]] <- c(a, b); grupos[[k + 1L]] <- NULL
        fusion <- TRUE
        break
      }
    }
    if (!fusion) break
  }
  out <- numeric(n); out[o] <- pos
  out
}

#' Pendiente entre mediciones: una línea por pregunta entre la medición anterior y la actual
#'
#' Dos columnas (la primera medición a la izquierda), la cifra a cada lado y el rótulo de la pregunta a la derecha.
#' Una pregunta con cifra en una sola medición lleva su punto sin línea.
#'
#' @inheritParams graficar_sintesis_premisas
#' @param data Dos mediciones: los niveles de `publico` son la anterior y la actual, en ese orden.
#' @param orden Orden de las filas por la medición actual.
#' @param alto_in Alto del gráfico en pulgadas, para separar los rótulos sin que se pisen.
#' @family graficador
#' @export
graficar_sintesis_pendiente <- function(data, var_publico = "publico", var_item = "item", var_rotulo = "rotulo",
                                        var_valor = "valor", orden = "mayor", indicador = "Top Two Box",
                                        valores_decimales = 0L, color_linea = NULL, ancho_rotulo = 60L, alto_in = 4.9,
                                        titulo = NULL, subtitulo = NULL, nota_pie = NULL, font_family = "Arial",
                                        ancho = NULL, alto = NULL) {
  d <- .sintesis_normalizar(data, var_publico, var_item, var_rotulo, var_valor, "graficar_sintesis_pendiente")
  alto_in <- .sintesis_medida(alto, .sintesis_medida(alto_in, .SINTESIS_ALTO_IN))
  ancho_in <- .sintesis_medida(ancho, .SINTESIS_ANCHO_IN)
  mediciones <- levels(d$publico)
  if (length(mediciones) != 2L) {
    stop_api(400, "E_SINTESIS_MEDICIONES",
             sprintf("La pendiente compara exactamente dos mediciones; llegaron %d: %s.", length(mediciones),
                     paste(mediciones, collapse = ", ")))
  }
  dec <- .sintesis_dec(valores_decimales)
  act <- d[d$publico == mediciones[2], , drop = FALSE]
  ref <- stats::setNames(act$valor, act$item)
  items <- .sintesis_orden_items(d$item, ref, orden)
  rot <- .sintesis_rotulo_de(d)
  espec <- .sintesis_espec("pendiente", d, items, rot, indicador, dec, list(orden = orden, mediciones = mediciones))

  linea <- color_linea %||% .std_color("azul")
  dd <- d[is.finite(d$valor) & d$item %in% items, , drop = FALSE]
  dd$x <- ifelse(dd$publico == mediciones[1], 1, 2)
  dd$texto <- .pulso_fmt_pct_half_up(dd$valor, dec, escala = 1)

  v2 <- dd$valor[dd$x == 2][match(items, dd$item[dd$x == 2])]
  v1 <- dd$valor[dd$x == 1][match(items, dd$item[dd$x == 1])]
  ambos <- data.frame(item = items, valor.1 = v1, valor.2 = v2, stringsAsFactors = FALSE)
  ambos <- ambos[is.finite(ambos$valor.1) & is.finite(ambos$valor.2), , drop = FALSE]
  # La diferencia, sobre las cifras que se leen (como el dumbbell): actual menos anterior, en puntos.
  espec$diferencias <- stats::setNames(.pulso_round_half_up(ambos$valor.2, dec) - .pulso_round_half_up(ambos$valor.1, dec), ambos$item)

  # Derecha: cifra actual y rótulo (de una o dos líneas); izquierda: cifra anterior. Cada lado se separa para que
  # ningún rótulo pise al vecino. El eje vertical cubre el rango de las cifras (sin eje dibujado: las cifras van
  # escritas), así que la altura de una línea de texto en unidades de dato depende de ese rango: se ajusta hasta que
  # el rango con los rótulos ya separados deja de crecer.
  nota <- .sintesis_nota_partida(.sintesis_nota(indicador, espec$vacios, nota_pie), ancho_in)
  alto_util <- max(alto_in - 1.25 - 0.17 * .sintesis_lineas(nota %||% ""), 1.2)
  # Una línea de 10 pt ocupa 0.2 in con su aire. Si los rótulos de la derecha, apilados, no caben en el alto útil, se
  # parten más ancho (hasta la mitad de la lámina) y se achica su cuerpo hasta 8 pt; si ni así caben, se avisa.
  en <- function(pt) 0.2 * pt / .SINTESIS_PT_CIFRA
  pt_rot <- .SINTESIS_PT_CIFRA
  rotulos <- stringr::str_wrap(unname(rot[items]), ancho_rotulo)
  cabe <- FALSE
  for (pt_k in seq(.SINTESIS_PT_CIFRA, .SINTESIS_PT_MIN, by = -0.5)) {
    tope <- max(ancho_rotulo, floor(ancho_in * 0.5 * 72 / (pt_k * 0.5)))
    for (a in unique(pmin(as.integer(round(ancho_rotulo * c(1, 1.25, 1.5))), tope))) {
      w <- stringr::str_wrap(unname(rot[items]), a)
      pt_rot <- pt_k; rotulos <- w
      if (sum(pmax(.sintesis_lineas(w) * en(pt_k), en(.SINTESIS_PT_CIFRA))) <= alto_util * 0.92) { cabe <- TRUE; break }
    }
    if (cabe) break
  }
  if (!cabe) .pulso_aviso("Las ", length(items), " preguntas de \"", titulo %||% "una pendiente entre mediciones",
                          "\" no caben con sus rótulos completos: conviene declarar nombres cortos o repartirlas en dos láminas.")
  der <- data.frame(item = items, stringsAsFactors = FALSE)
  der$rotulo <- rotulos
  der$lineas <- .sintesis_lineas(der$rotulo)
  der$y0 <- ifelse(is.finite(v2), v2, v1)
  der$cifra <- ifelse(is.finite(v2), .pulso_fmt_pct_half_up(v2, dec, escala = 1), "Sin cifra")
  izq <- data.frame(item = items, y0 = v1, stringsAsFactors = FALSE)
  izq <- izq[is.finite(izq$y0), , drop = FALSE]
  izq$cifra <- .pulso_fmt_pct_half_up(izq$y0, dec, escala = 1)
  # Dos preguntas con la misma cifra anterior comparten el punto: una sola cifra escrita junto a él.
  izq <- izq[!duplicated(paste(izq$y0, izq$cifra)), , drop = FALSE]
  vals <- dd$valor
  span <- max(diff(range(vals)), 20)
  for (k in seq_len(8L)) {
    u_linea <- span * 0.2 / alto_util
    der$alto <- pmax(der$lineas * span * en(pt_rot) / alto_util, u_linea)
    der$y <- .sintesis_separar(der$y0, der$alto)
    izq$y <- .sintesis_separar(izq$y0, rep(u_linea, nrow(izq)))
    lo <- min(vals, der$y - der$alto / 2, izq$y - u_linea / 2)
    hi <- max(vals, der$y + der$alto / 2, izq$y + u_linea / 2)
    nuevo <- max(hi - lo, 20)
    if (nuevo <= span * 1.001) break
    span <- nuevo
  }
  piso <- lo - 0.3 * u_linea
  techo <- hi + 0.8 * u_linea
  cab <- data.frame(x = c(1, 2), y = techo, txt = mediciones)
  pt <- .sintesis_pt(.SINTESIS_PT_CIFRA)
  p <- ggplot2::ggplot() +
    ggplot2::geom_segment(data = data.frame(x = c(1, 2)), ggplot2::aes(x = .data$x, xend = .data$x, y = piso, yend = hi),
                          colour = .std_color("filete"), linewidth = 0.5) +
    ggplot2::geom_segment(data = ambos, ggplot2::aes(x = 1, xend = 2, y = .data$valor.1, yend = .data$valor.2),
                          colour = linea, linewidth = 0.8) +
    ggplot2::geom_point(data = dd, ggplot2::aes(x = .data$x, y = .data$valor), colour = linea, size = 2.4, shape = 16) +
    ggplot2::geom_text(data = izq, ggplot2::aes(x = 0.95, y = .data$y, label = .data$cifra), hjust = 1, size = pt,
                       colour = .std_color("azul"), family = font_family) +
    ggplot2::geom_text(data = der, ggplot2::aes(x = 2.05, y = .data$y, label = .data$cifra), hjust = 0, size = pt,
                       colour = .std_color("azul"), family = font_family, fontface = "bold") +
    ggplot2::geom_text(data = der, ggplot2::aes(x = 2.25, y = .data$y, label = .data$rotulo), hjust = 0, size = .sintesis_pt(pt_rot),
                       colour = .std_color("azul"), family = font_family, lineheight = 0.95) +
    ggplot2::geom_text(data = cab, ggplot2::aes(x = .data$x, y = .data$y, label = .data$txt), size = .sintesis_pt(11),
                       colour = .std_color("azul"), family = font_family, fontface = "bold", vjust = 0) +
    ggplot2::scale_x_continuous(limits = c(0.6, 4.4), expand = c(0, 0)) +
    ggplot2::scale_y_continuous(limits = c(piso, techo + 1.4 * u_linea), expand = c(0, 0)) +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota) +
    .sintesis_tema(font_family) +
    ggplot2::theme(axis.text.x = ggplot2::element_blank(), axis.text.y = ggplot2::element_blank())
  attr(p, "pulso_espec") <- espec
  p
}
