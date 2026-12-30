# Lollipop: ranking de muchas categorias
# ======================================
#
# PROBLEMA. Una pregunta de respuesta multiple con quince opciones se graficaba
# con barras horizontales: quince rectangulos gruesos que llenan la lamina de
# tinta y donde el ojo termina comparando areas en vez de longitudes. Las barras
# categoricas ademas declaran un maximo de diez, asi que el caso quedaba fuera
# de su limite y caia en agrupadas, que no es lo que la lamina quiere decir.
#
# DISEÑO. Un tallo fino y un punto en la punta. La misma informacion —la
# posicion del punto ES el valor— con una fraccion de la tinta, asi que quince o
# veinte categorias siguen siendo legibles. Es la forma canonica del ranking.
#
# ORDENADO POR VALOR DE FABRICA. Un lollipop existe para responder "cual es el
# mas mencionado": dejarlo en el orden del instrumento obliga a recorrerlo entero
# para contestar eso. Se puede volver al orden declarado cuando la escala tiene
# un sentido propio.
#
# BARRAS DE FÁBRICA (Gonzalo, 2026-12-29): una lista ordenada se lee mejor en barras; las líneas con puntos quedan para el
# gráfico de diferencias. `dibujo = "puntos"` conserva el tallo y el punto para quien los elija.

#' Ranking tipo lollipop
#'
#' @param data Data frame con una fila por categoría.
#' @param var_categoria Columna con la etiqueta de la categoría.
#' @param var_valor Columna con el valor.
#' @param top_n Conserva sólo las primeras N tras ordenar. `NULL` = todas.
#' @param orden `mayor_menor`, `menor_mayor` o `declarado`.
#' @param resaltar Categorías que se dibujan con el color de énfasis. Sirve para
#'   señalar la que la lámina viene a comentar sin cambiar el resto.
#'
#' @param dibujo `barras` (de fábrica) o `puntos`: el tallo fino con un punto.
#'
#' @family graficador
#' @export
graficar_lollipop <- function(
    data,
    var_categoria,
    var_valor,
    var_n = NULL,
    escala_valor = c("proporcion_100", "proporcion_1"),
    orden = c("mayor_menor", "menor_mayor", "declarado"),
    top_n = NULL,
    dibujo = c("barras", "puntos"),
    rotulo_niveles = "auto",   # la explicación entre paréntesis debajo del nombre (lamina_rotulo_niveles.R)

    titulo = NULL,
    subtitulo = NULL,
    nota_pie = NULL,
    pos_nota_pie = "derecha",   # lugar de la base del formato: "derecha", "izquierda" o "centro" (graficos_formato_base.R)

    mostrar_valores = TRUE,
    valores_decimales = 0L,
    resaltar = NULL,
    residuales_gris = FALSE,   # residuales en gris (Word y lámina); apagado por defecto

    color_punto = .std_color("azul"),     # como la lámina nativa (lamina_lollipop.R): punto y tallo azules, resaltado en coral
    color_resalte = .std_color("coral"),
    color_tallo = .std_color("azul"),
    size_punto = 3.6,
    size_tallo = 0.9,

    color_ejes = .PULSO_COLOR_EJES,
    size_ejes = 9,
    size_valores = 3.0,
    limite_x = NULL,

    color_titulo = .PULSO_COLOR_TEXTO,
    size_titulo = 11,
    color_subtitulo = .PULSO_COLOR_TEXTO,
    size_subtitulo = 9,
    color_nota_pie = .PULSO_COLOR_TEXTO,
    size_nota_pie = 8,
    textos_negrita = NULL,
    font_family = "Arial"
) {
  escala_valor <- match.arg(escala_valor)
  orden <- match.arg(orden); dibujo <- match.arg(dibujo)
  face <- .graficos_face_de(textos_negrita)

  if (!is.data.frame(data) || !nrow(data)) {
    stop("`data` debe ser un data frame con al menos una fila.", call. = FALSE)
  }
  for (col in c(var_categoria, var_valor)) {
    if (!col %in% names(data)) {
      stop("La columna `", col, "` no existe en `data`.", call. = FALSE)
    }
  }

  df <- data.frame(
    .cat = as.character(data[[var_categoria]]),
    .valor = suppressWarnings(as.numeric(data[[var_valor]])),
    stringsAsFactors = FALSE
  )
  df <- df[!is.na(df$.cat) & nzchar(trimws(df$.cat)), , drop = FALSE]
  df <- df[is.finite(df$.valor), , drop = FALSE]
  if (!nrow(df)) stop("No quedan categorías con valor utilizable.", call. = FALSE)
  if (identical(escala_valor, "proporcion_1")) df$.valor <- df$.valor * 100

  df <- switch(
    orden,
    mayor_menor = df[order(-df$.valor), , drop = FALSE],
    menor_mayor = df[order(df$.valor), , drop = FALSE],
    df
  )

  total_categorias <- nrow(df)
  k <- suppressWarnings(as.integer(top_n)[1])
  # El recorte se anota para que el pie pueda decirlo: una lamina que muestra 10
  # de 22 opciones sin avisar deja creer que esas son todas.
  recortadas <- 0L
  if (is.finite(k) && k > 0 && k < nrow(df)) {
    recortadas <- nrow(df) - k
    df <- df[seq_len(k), , drop = FALSE]
  }
  if (recortadas > 0L) {
    nota_recorte <- sprintf(
      "Se muestran %s de %s categorías.",
      nrow(df),
      total_categorias
    )
    nota_existente <- as.character(nota_pie %||% "")[1]
    nota_pie <- if (!is.na(nota_existente) && nzchar(trimws(nota_existente))) {
      paste(nota_existente, nota_recorte, sep = "\n")
    } else {
      nota_recorte
    }
  }

  # El eje Y se dibuja de abajo hacia arriba, asi que el orden se invierte para
  # que el mayor quede arriba.
  # ADR 0093 (N3): lo que afirma el ranking para la lámina nativa (lámina 72): las categorías en su orden con las
  # residuales al final y sin las que rotulan 0 % (preparar_categorica), la cifra con el redondeo de la casa.
  dec_l <- suppressWarnings(as.integer(valores_decimales)[1]); if (!is.finite(dec_l) || dec_l < 0) dec_l <- 0L
  espec_lollipop <- tryCatch({
    e <- preparar_categorica(df$.cat, df$.valor / 100, .pulso_fmt_pct_half_up(df$.valor, dec_l, escala = 1),
                             if (!is.null(var_n) && var_n %in% names(data)) data[[var_n]][match(df$.cat, as.character(data[[var_categoria]]))] else NULL,
                             residuales_gris = isTRUE(residuales_gris))
    e$nota <- nota_pie
    e$nota_recorte <- if (recortadas > 0L) sprintf("Se muestran %s de %s categorías.", nrow(df), total_categorias) else NULL
    e$rotulo_niveles <- rotulo_niveles
    e$resaltar <- as.character(resaltar %||% character(0))
    e
  }, error = function(e) NULL)
  # L10-5b: como la lámina nativa (preparar_categorica), las residuales («Ninguna», «Otros», «No sabe») van al final
  # y, con `residuales_gris`, en el color de no sustantivo; el resaltado del analista manda sobre el gris.
  resid <- grepl(.CATEGORIAS_RESIDUALES, trimws(df$.cat), ignore.case = TRUE)
  if (any(resid) && !all(resid)) df <- df[c(which(!resid), which(resid)), , drop = FALSE]
  df$.cat <- factor(df$.cat, levels = rev(df$.cat))
  df$.destacada <- df$.cat %in% as.character(resaltar %||% character(0))
  df$.tono <- ifelse(df$.destacada, "TRUE",
                     ifelse(isTRUE(residuales_gris) & grepl(.CATEGORIAS_RESIDUALES, trimws(as.character(df$.cat)), ignore.case = TRUE),
                            "residual", "FALSE"))

  tope <- suppressWarnings(as.numeric(limite_x)[1])
  if (!is.finite(tope)) tope <- max(df$.valor, na.rm = TRUE) * 1.15
  if (!is.finite(tope) || tope <= 0) tope <- 100

  p <- if (identical(dibujo, "barras")) {
    ggplot2::ggplot(df, ggplot2::aes(x = .data$.valor, y = .data$.cat)) +
      ggplot2::geom_col(ggplot2::aes(fill = .data$.tono), width = 0.62, show.legend = FALSE) +
      ggplot2::scale_fill_manual(values = c("FALSE" = color_punto, "TRUE" = color_resalte, "residual" = .graficos_no_sustantivo_color()))
  } else ggplot2::ggplot(df, ggplot2::aes(x = .data$.valor, y = .data$.cat)) +
    ggplot2::geom_segment(
      ggplot2::aes(x = 0, xend = .data$.valor, y = .data$.cat, yend = .data$.cat),
      colour = color_tallo, linewidth = size_tallo, lineend = "round"
    ) +
    ggplot2::geom_point(
      ggplot2::aes(colour = .data$.tono), size = size_punto, show.legend = FALSE
    ) +
    ggplot2::scale_colour_manual(
      values = c("FALSE" = color_punto, "TRUE" = color_resalte, "residual" = .graficos_no_sustantivo_color()),
      breaks = c("FALSE", "TRUE", "residual")
    )

  if (isTRUE(mostrar_valores)) {
    dec <- suppressWarnings(as.integer(valores_decimales)[1])
    if (!is.finite(dec) || dec < 0) dec <- 0L
    # Regla de la casa: el 0,5 sube. `round()` redondea al par.
    df$.lab <- .pulso_fmt_pct_half_up(df$.valor, dec, escala = 1)
    p <- p + ggplot2::geom_text(
      data = df, ggplot2::aes(label = .data$.lab),
      hjust = -0.35, size = size_valores, colour = color_ejes,
      family = font_family, fontface = face("valores")
    )
  }

  out <- p +
    ggplot2::scale_x_continuous(
      limits = c(0, tope),
      labels = function(x) paste0(.pulso_fmt_half_up(x, 0), "%")
    ) +
    ggplot2::labs(title = titulo, subtitle = subtitulo, caption = nota_pie, x = NULL, y = NULL) +
    ggplot2::theme_minimal(base_family = font_family) +
    ggplot2::theme(
      plot.title = ggplot2::element_text(colour = color_titulo, size = size_titulo,
                                         family = font_family, face = face("titulo"), hjust = 0.5),
      plot.subtitle = ggplot2::element_text(colour = color_subtitulo, size = size_subtitulo,
                                            family = font_family, face = face("subtitulo"), hjust = 0.5),
      plot.caption = ggplot2::element_text(colour = color_nota_pie, size = size_nota_pie,
                                           family = font_family, face = face("nota_pie"), hjust = .graficos_hjust_nota(pos_nota_pie)),
      axis.text = ggplot2::element_text(colour = color_ejes, size = size_ejes,
                                        family = font_family, face = face("ejes")),
      panel.grid.minor = ggplot2::element_blank(),
      panel.grid.major.y = ggplot2::element_blank(),
      panel.grid.major.x = ggplot2::element_line(colour = .PULSO_COLOR_GRID, linewidth = 0.3),
      plot.margin = ggplot2::margin(10, 16, 8, 12),
      # L10-5: en la ruta de respaldo, sin caja blanca sobre el fondo de la lámina.
      plot.background = ggplot2::element_rect(fill = NA, colour = NA),
      panel.background = ggplot2::element_rect(fill = NA, colour = NA)
    )

  attr(out, "pulso_lollipop_recortadas") <- recortadas
  # `forma` la comparten el ranking y los puntos comparativos (los dos van a la lámina 72); `graficador` dice que éste es
  # el ranking, y es lo que lee el despacho del Word para dibujarlo como lollipop (O6, Gonzalo, 2026-10-15: «O6 activar
  # lollipop»). Los puntos comparativos no lo llevan y en el Word siguen saliendo como barras.
  if (!is.null(espec_lollipop)) { espec_lollipop$graficador <- "lollipop"; espec_lollipop <- .espec_lista_dibujo(espec_lollipop, dibujo) }
  attr(out, "pulso_espec") <- espec_lollipop
  out
}
