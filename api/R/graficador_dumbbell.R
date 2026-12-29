# Dumbbell: la brecha entre dos bases
# ===================================
#
# PROBLEMA. Comparar dos publicos —o dos olas— tema por tema se hacia con
# barras agrupadas: dos barras por tema, y la brecha quedaba implicita en la
# diferencia de dos longitudes que arrancan del mismo cero. El ojo compara mal
# longitudes separadas, y con ocho temas la lamina es un bosque de barras donde
# lo que el estudio viene a decir —donde esta la brecha grande— no salta.
#
# DISEÑO. Un punto por base y un segmento que los une. La brecha ES el segmento:
# se ve larga o corta sin restar nada. Ordenando por brecha, la lamina se lee de
# arriba hacia abajo como un ranking de diferencias, que suele ser la pregunta.
#
# Consume el MISMO df tidy `(eje, grupo, valor, n)` del motor multibase que ya
# alimentan el radar comparativo y la serie temporal. Tercera lectura de los
# mismos numeros: forma (radar), evolucion (serie) y brecha (dumbbell), sin
# declarar nada nuevo.
#
# EL RECETARIO COMPARA DOS GRUPOS. Con tres, el "segmento" ya no es una brecha sino
# un rango, y esa es otra afirmacion: con tres o cuatro grupos se dibuja como el
# contraste (todos en una linea por tema, lamina_diferencias.R); con siete o mas el
# motor lo dice en vez de dibujar algo ambiguo.
#
# RECETARIO (ADR 0092, F2.7a; recetario_m3c.R:29-41). El eje se acerca al rango
# de los datos (antes 0 a 120 %, con los puntos aplastados contra la derecha),
# los puntos miden ~0.26 in y la cifra de cada uno va a su costado exterior en
# el color de su base. La diferencia vive en su propia columna, con encabezado
# «Diferencia», en puntos y en azul neutro: «+12» (D6: la unidad sólo si el analista la escribe; el pie dice «en
# puntos»).

#' Gráfico de brecha (dumbbell) entre dos bases
#'
#' @param data Data frame tidy con una fila por (tema, base).
#' @param var_eje Columna con el tema (una fila del gráfico).
#' @param var_grupo Columna con el grupo: de dos a seis valores (con tres o más, el estilo resumen).
#' @param var_valor Columna con el valor.
#' @param umbral_brecha_pct Solo se rotulan las brechas de al menos este tamano,
#'   en puntos porcentuales. El sufijo `_pct` evita que el patch de UI lo acote
#'   a la escala 0-1 de las apiladas.
#' @param estilo `recetario` (láminas 85 y 86) o `resumen`: el contraste del resumen ejecutivo (ADR 0134), con dos o
#'   más grupos, una forma por grupo y la tabla de «Diferencia» y «Base» fuera del gráfico.
#' @param universos Padrón de cada grupo (`list(Docentes = 123)` o «Docentes: 123; Estudiantes: 327») para escribir la
#'   base como `n (cobertura %)`. Sin padrón de un grupo, su base va sólo con `n`. Sólo con `estilo = "resumen"`.
#' @param base_en Dónde va la base de cada grupo: `auto` (en la leyenda si no cambia de fila a fila; si cambia, en la
#'   tabla), `tabla`, `leyenda` o `nota` (al pie). Sólo con `estilo = "resumen"`.
#' @param leyenda_con_n "N en la leyenda" (`TRUE`/`FALSE`); `NULL`: con tres o cuatro grupos va y con dos, en el
#'   recetario, sólo si la base del grupo no cambia de fila a fila (graficos_dumbbell_tres_grupos.R).
#' @param separar_tras Filas (en el orden declarado) tras las que va un separador; fija el orden declarado.
#' @param orden `brecha` ordena por tamaño de la diferencia —la lectura de
#'   ranking—; `valor` por el valor del primer grupo; `declarado` respeta el
#'   orden de entrada. `brecha_absoluta` ordena por la diferencia sin signo, la mayor arriba: la usa el contraste del
#'   resumen cuando su regla elige las preguntas de mayor diferencia (ADR 0135).
#'
#' @param opciones,claves Opciones de la comparación (`.cgr_opciones()`) y clave de la base, o código del grupo, de cada nivel de
#'   `var_grupo`.
#'
#' @family graficador
#' @export
graficar_dumbbell <- function(
    data,
    var_eje = "eje",
    var_grupo = "grupo",
    var_valor = "valor",
    escala_valor = c("proporcion_100", "proporcion_1"),
    orden = c("brecha", "valor", "declarado", "brecha_absoluta"),

    titulo = NULL,
    subtitulo = NULL,
    nota_pie = NULL,
    pos_nota_pie = "derecha",   # lugar de la base del formato: "derecha", "izquierda" o "centro" (graficos_formato_base.R)

    mostrar_valores = TRUE,
    valores_decimales = 0L,
    mostrar_brecha = TRUE,
    etiqueta_brecha = "",
    encabezado_brecha = "Diferencia",
    umbral_brecha_pct = 0,
    var_n = "n",
    var_n_casos = "n_casos",
    titulo_eje = NULL,

    colores_grupos = NULL,
    color_segmento = "#C7D2E0",
    size_segmento = 1.4,
    size_punto = 6.2,
    mostrar_leyenda = TRUE,
    leyenda_posicion = c("abajo", "arriba", "derecha", "izquierda", "ninguna"),

    color_ejes = .PULSO_COLOR_EJES,
    size_ejes = .std_pt("leyenda"),
    size_valores = .std_pt("cifra_fuera") / ggplot2::.pt,
    limite_x = NULL,

    color_titulo = .PULSO_COLOR_TEXTO,
    size_titulo = 11,
    color_subtitulo = .PULSO_COLOR_TEXTO,
    size_subtitulo = 9,
    color_nota_pie = .PULSO_COLOR_TEXTO,
    size_nota_pie = 8,
    textos_negrita = NULL,
    font_family = "Arial",
    estilo = c("recetario", "resumen"),
    universos = NULL,
    separar_tras = NULL,
    base_en = c("auto", "tabla", "leyenda", "nota"),
    leyenda_con_n = NULL,
    opciones = list(),
    claves = NULL
) {
  escala_valor <- match.arg(escala_valor)
  orden <- match.arg(orden)
  estilo <- match.arg(estilo)
  pedido <- estilo
  estilo <- .dumbbell_estilo_por_grupos(list(data = data, var_grupo = var_grupo, estilo = estilo, opciones = opciones))$estilo   # tres grupos o más
  # ADR 0134: el contraste del resumen ejecutivo (dos o más grupos, formas por grupo y tabla de base) tiene su propia
  # especificación (graficos_espec_contraste.R); el recetario (láminas 85 y 86) sigue abajo sin cambios.
  if (identical(estilo, "resumen")) {
    d <- data
    if (identical(escala_valor, "proporcion_1")) d[[var_valor]] <- suppressWarnings(as.numeric(d[[var_valor]])) * 100
    col_casos <- .dumbbell_col_casos(d, var_n, var_n_casos)
    d[[var_grupo]] <- .dif_renombrar(d[[var_grupo]], opciones, claves)
    om <- .comparacion_omitir_pocos_casos(d, var_eje, var_grupo, col_casos); d <- om$data   # piso de 5 casos (graficos_dumbbell_grupo_chico.R)
    espec <- .espec_contraste(d, var_eje, var_grupo, var_valor, var_n_casos = col_casos, universos = universos,
                              separar_tras = separar_tras, orden = orden, decimales = valores_decimales,
                              colores = colores_grupos, encabezado_diferencia = encabezado_brecha, limite_x = limite_x,
                              titulo_eje = titulo_eje, base_en = match.arg(base_en), leyenda_con_n = leyenda_con_n,
                              publico = attr(data, "dumbbell_publico", exact = TRUE))   # aperturas: «24 docentes de TC y 91 de TPA»
    espec <- .dif_en_espec(espec, opciones, data[[var_grupo]], claves, colores_grupos %||% attr(data, "dumbbell_colores", exact = TRUE),
                           mostrar_brecha, etiqueta_brecha, formas = identical(pedido, "resumen") && length(espec$grupos) == 2L, orden = orden)
    espec$indicador <- subtitulo                      # el nombre del indicador (corte_etiqueta) para el pie de las cifras
    espec$nota_omitidas <- om$nota
    return(.graficar_contraste_gg(espec, titulo = titulo, subtitulo = subtitulo, nota_pie = nota_pie, font_family = font_family))
  }
  leyenda_posicion <- match.arg(leyenda_posicion)
  face <- .graficos_face_de(textos_negrita)

  if (!is.data.frame(data) || !nrow(data)) {
    stop("`data` debe ser un data frame con al menos una fila.", call. = FALSE)
  }
  for (col in c(var_eje, var_grupo, var_valor)) {
    if (!col %in% names(data)) {
      stop("La columna `", col, "` no existe en `data`.", call. = FALSE)
    }
  }

  df <- data.frame(
    .eje = as.character(data[[var_eje]]),
    .grupo = as.character(data[[var_grupo]]),
    .valor = suppressWarnings(as.numeric(data[[var_valor]])),
    stringsAsFactors = FALSE
  )
  df <- df[!is.na(df$.eje) & nzchar(trimws(df$.eje)), , drop = FALSE]
  if (identical(escala_valor, "proporcion_1")) df$.valor <- df$.valor * 100

  niveles_grupo <- if (is.factor(data[[var_grupo]])) {
    intersect(levels(data[[var_grupo]]), unique(df$.grupo))
  } else {
    unique(df$.grupo)
  }
  # Con tres a seis grupos ya se fue al estilo resumen (arriba); aquí sólo llegan uno o siete o más.
  if (length(niveles_grupo) != 2L) {
    stop(
      "El dumbbell compara de dos a ", .DUMBBELL_GRUPOS_MAX, " grupos y llegaron ", length(niveles_grupo),
      ". Con más, usa el mapa de calor.",
      call. = FALSE
    )
  }

  a <- niveles_grupo[[1]]; b <- niveles_grupo[[2]]
  va <- stats::setNames(df$.valor[df$.grupo == a], df$.eje[df$.grupo == a])
  vb <- stats::setNames(df$.valor[df$.grupo == b], df$.eje[df$.grupo == b])
  ejes <- intersect(names(va), names(vb))
  if (!length(ejes)) {
    stop("Ningún tema tiene valor en las dos bases: no hay brecha que dibujar.", call. = FALSE)
  }

  res <- data.frame(
    .eje = ejes,
    .a = unname(va[ejes]),
    .b = unname(vb[ejes]),
    stringsAsFactors = FALSE
  )
  # Primera base menos segunda, como el recetario (recetario_word_graficos.R:149, «%+d pts» con a − b; página 29:
  # 98 − 92 = +6) y como las pesas nativas de abajo: la primera es el grupo principal y, en antes/después, la
  # medición MÁS RECIENTE («2026» antes que «2021»). Se resta entre las cifras que se leen (20.4 y 18.5 se leen 20 y
  # 19 y dan +1), para que el Word y el PPT digan lo mismo. Gonzalo, 2026-10-09: «Todo eso guiate dle recetario».
  dec_b <- suppressWarnings(as.integer(valores_decimales)[1]); if (!is.finite(dec_b) || dec_b < 0) dec_b <- 0L
  res$.brecha <- .pulso_round_half_up(res$.a, dec_b) - .pulso_round_half_up(res$.b, dec_b)

  # Separadores (P2): cuentan filas en el orden declarado y lo fijan, como en el contraste (graficos_espec_contraste.R).
  sep <- suppressWarnings(as.integer(unlist(separar_tras)))
  sep <- sort(unique(sep[is.finite(sep) & sep >= 1L & sep < length(ejes)]))
  if (length(sep)) orden <- "declarado"
  # ggplot pinta el primer nivel abajo: orden ascendente deja arriba la brecha mayor con su signo (como las pesas).
  orden_ejes <- switch(
    orden,
    # En un empate, la fila declarada antes va arriba, como `order(-dif)` estable en las pesas.
    brecha = res$.eje[order(res$.brecha, -seq_along(res$.eje))],
    brecha_absoluta = res$.eje[order(abs(res$.brecha), -seq_along(res$.eje))],
    valor  = res$.eje[order(res$.a, -seq_along(res$.eje))],
    res$.eje
  )
  if (identical(orden, "declarado")) orden_ejes <- rev(ejes)
  res$.eje <- factor(res$.eje, levels = orden_ejes)

  largo <- data.frame(
    .eje = rep(res$.eje, 2),
    .grupo = factor(rep(c(a, b), each = nrow(res)), levels = niveles_grupo),
    .valor = c(res$.a, res$.b),
    stringsAsFactors = FALSE
  )

  # L10-3: dos grupos de una misma base (`.dumbbell_grupos_datos`) van en la pareja de marca (azul y azul claro de
  # `dicotomica`), que esa función declara en `attr(data, "dumbbell_colores")`; entre bases sigue `actores` (Arte, 35).
  colores <- .graficos_mk_palette(niveles_grupo, pal_user = colores_grupos %||% attr(data, "dumbbell_colores", exact = TRUE) %||%
                                    unname(.std_paleta("actores"))[1:2])
  # La cifra de un grupo pintado en un color claro se escribe en un tono legible de su misma familia.
  colores_cifra <- .dumbbell_colores_cifra(unname(colores[niveles_grupo]))
  sentido <- .dumbbell_sentido(a, b)

  # Eje acercado al rango de los datos, de cuatro a cinco marcas, sin pasar de 0 ni 100 (D5, graficos_dumbbell_eje.R).
  eje_d <- .dumbbell_eje(largo$.valor, limite_x, holgura = 3)
  lo <- eje_d[["lo"]]; hi <- eje_d[["hi"]]; paso <- eje_d[["paso"]]
  # La columna «Diferencia» va a la derecha del eje, fuera de sus marcas.
  x_dif <- hi + (hi - lo) * 0.16
  tope <- hi + (hi - lo) * 0.24

  p <- ggplot2::ggplot() +
    ggplot2::geom_segment(
      data = res,
      ggplot2::aes(x = .data$.a, xend = .data$.b, y = .data$.eje, yend = .data$.eje),
      colour = color_segmento, linewidth = size_segmento, lineend = "round"
    ) +
    ggplot2::geom_point(
      data = largo,
      ggplot2::aes(x = .data$.valor, y = .data$.eje, colour = .data$.grupo),
      size = size_punto
    ) +
    # D7: la marca lleva borde blanco, como la del contraste nativo (lamina_contraste.R): un punto no se funde con el
    # otro cuando se tocan. Encima del punto de la leyenda, la forma 21 con el relleno del grupo y el trazo blanco.
    ggplot2::geom_point(
      data = largo,
      ggplot2::aes(x = .data$.valor, y = .data$.eje, fill = .data$.grupo),
      size = size_punto * 0.86, shape = 21, colour = "#FFFFFF", stroke = 0.9, show.legend = FALSE
    )

  # La línea punteada en el tono tenue entre dos bloques de preguntas, como el separador del contraste nativo
  # (lamina_contraste.R). Con orden declarado la fila `s` (desde arriba) está en `n - s + 1`.
  if (length(sep)) {
    p <- p + ggplot2::annotate("segment", x = -Inf, xend = Inf, y = length(ejes) - sep + 0.5, yend = length(ejes) - sep + 0.5,
                               colour = .std_color("texto_tenue"), linewidth = 0.42, linetype = "dashed")
  }

  if (isTRUE(mostrar_valores)) {
    dec <- suppressWarnings(as.integer(valores_decimales)[1])
    if (!is.finite(dec) || dec < 0) dec <- 0L
    lab <- largo
    # Regla de la casa: el 0,5 sube. `round()` redondea al par.
    lab$.lab <- .pulso_fmt_pct_half_up(lab$.valor, dec, escala = 1)
    # La cifra se aparta hacia el lado por el que ese punto es extremo, para que
    # no caiga sobre el segmento ni sobre el otro punto.
    ancla <- merge(lab, res[, c(".eje", ".a", ".b")], by = ".eje", all.x = TRUE)
    ancla$.izq <- ancla$.valor <= pmin(ancla$.a, ancla$.b)
    ancla$.col <- unname(stats::setNames(colores_cifra, niveles_grupo)[as.character(ancla$.grupo)])
    p <- p + ggplot2::geom_text(
      data = ancla,
      ggplot2::aes(x = .data$.valor, y = .data$.eje, label = .data$.lab,
                   hjust = ifelse(.data$.izq, 1.45, -0.45)),
      colour = ancla$.col, size = size_valores,
      family = font_family, fontface = face("valores"), show.legend = FALSE
    )
  }

  if (isTRUE(mostrar_brecha)) {
    br <- res[!is.na(res$.brecha) & abs(res$.brecha) >= umbral_brecha_pct, , drop = FALSE]
    if (nrow(br)) {
      br$.lab <- paste0(
        ifelse(.pulso_round_half_up(br$.brecha, dec_b) > 0, "+", ""),   # una diferencia de cero va sin signo
        .pulso_fmt_half_up(br$.brecha, dec_b), .dumbbell_unidad_brecha(etiqueta_brecha)
      )
      p <- p + ggplot2::geom_text(
        data = br,
        ggplot2::aes(x = x_dif, y = .data$.eje, label = .data$.lab),
        hjust = 0.5, size = 13 / ggplot2::.pt, colour = .std_color("azul"),
        family = font_family, fontface = "bold", show.legend = FALSE
      )
    }
    if (!is.null(encabezado_brecha) && nzchar(encabezado_brecha)) {
      p <- p + ggplot2::annotate(
        "text", x = x_dif, y = nrow(res) + 0.75, label = encabezado_brecha, hjust = 0.5,
        size = 10 / ggplot2::.pt, colour = .std_color("texto_suave"), fontface = "bold", family = font_family
      )
    }
  }

  # Leyenda con la base de cada grupo, «Docentes (52)», si viene la columna.
  n_g <- rep(NA_real_, length(niveles_grupo))
  # Sólo si la base del grupo es la misma en todas las filas (dos públicos comparados tema por tema, lámina 86);
  # si cambia de fila en fila, las filas son públicos y su base va en cada fila (lámina 85), no en la leyenda.
  # L10-2: la leyenda escribe casos sin ponderar (`var_n_casos`); un `n` fraccionario es suma de pesos y no se escribe.
  col_casos <- .dumbbell_col_casos(data, var_n, var_n_casos)
  etiquetas_leyenda <- niveles_grupo
  if (!is.null(col_casos)) {
    n_g <- vapply(niveles_grupo, function(g) {
      v <- suppressWarnings(as.numeric(data[[col_casos]][as.character(data[[var_grupo]]) == g]))
      v <- unique(v[is.finite(v)])
      if (length(v) == 1L) v else NA_real_
    }, numeric(1))
    etiquetas_leyenda <- ifelse(is.finite(n_g), sprintf("%s (%s)", niveles_grupo, .dumbbell_fmt_casos(n_g)), niveles_grupo)
    # Entre grupos de una base, si los casos cambian de pregunta a pregunta va su rango: "Mujer (68 a 279)".
    if (!is.null(attr(data, "dumbbell_publico", exact = TRUE)) && !all(is.finite(n_g))) etiquetas_leyenda <- vapply(niveles_grupo, function(g) {
      b <- .base_n(suppressWarnings(as.numeric(data[[col_casos]][as.character(data[[var_grupo]]) == g]))); if (is.na(b)) g else sprintf("%s (%s)", g, b)
    }, "")
  }
  # "N en la leyenda" declarado por el analista manda sobre lo de arriba (graficos_dumbbell_tres_grupos.R).
  etiquetas_leyenda <- .dumbbell_leyenda_recetario(etiquetas_leyenda, niveles_grupo, data, var_grupo, col_casos, leyenda_con_n)
  etiquetas_leyenda <- unname(vapply(as.character(etiquetas_leyenda), .crc_mayuscula_inicial, ""))   # "Docentes (52)", como en las demás leyendas

  # ADR 0093 (N4): lo que afirman las pesas para la lámina nativa (láminas 85 y 86, recetario_m3c.R). Como el
  # recetario, la diferencia es el primer grupo menos el segundo («+5 pts» si el primero está más arriba) y, con
  # orden por brecha, las filas van de la diferencia mayor a la menor con su signo.
  espec_pesas <- tryCatch({
    dec_p <- suppressWarnings(as.integer(valores_decimales)[1]); if (!is.finite(dec_p) || dec_p < 0) dec_p <- 0L
    # La diferencia se resta entre las cifras que se leen (20 % y 18 % dan +2, no +3), como la serie de dos.
    r2 <- res; r2$.eje <- as.character(r2$.eje)
    r2$.dif <- .pulso_round_half_up(r2$.a, dec_p) - .pulso_round_half_up(r2$.b, dec_p)
    r2 <- switch(orden, brecha = r2[order(-r2$.dif), , drop = FALSE], brecha_absoluta = r2[order(-abs(r2$.dif)), , drop = FALSE], valor = r2[order(-r2$.a), , drop = FALSE],
                 r2[match(ejes, r2$.eje), , drop = FALSE])
    # Los casos van en la fila cuando son los mismos para los dos grupos de esa fila (la fila es un público) y no
    # están ya en la leyenda.
    n_fila <- if (!is.null(col_casos) && !any(is.finite(n_g))) vapply(r2$.eje, function(e) {
      v <- suppressWarnings(as.numeric(data[[col_casos]][as.character(data[[var_eje]]) == e])); v <- unique(v[is.finite(v)])
      if (length(v) == 1L) v else NA_real_
    }, numeric(1)) else rep(NA_real_, nrow(r2))
    list(version = "pesas/1", tipo = "pesas", rotulos = r2$.eje, a = r2$.a, b = r2$.b,
         cifras_a = .pulso_fmt_pct_half_up(r2$.a, dec_p, escala = 1), cifras_b = .pulso_fmt_pct_half_up(r2$.b, dec_p, escala = 1),
         diferencia = r2$.dif, textos_diferencia = paste0(ifelse(r2$.dif > 0, "+", ""), .pulso_fmt_half_up(r2$.dif, dec_p), .dumbbell_unidad_brecha(etiqueta_brecha)),
         mostrar_diferencia = isTRUE(mostrar_brecha), encabezado_diferencia = encabezado_brecha, sentido_diferencia = sentido,
         # Con su nombre: el Word casa el color por público (`.word_colores_de_espec`); sin él caía al azul/celeste y el
         # mismo público salía de otro color que en el PPT (Arte, competencias, 2026-10-28).
         grupos = niveles_grupo, colores = stats::setNames(unname(colores[niveles_grupo]), niveles_grupo), colores_cifra = colores_cifra,
         leyenda = unname(etiquetas_leyenda),
         n_fila = unname(n_fila), eje = c(lo = lo, hi = hi, paso = paso), titulo_eje = titulo_eje, separadores = sep)
  }, error = function(e) NULL)

  p <- p +
    ggplot2::scale_colour_manual(values = colores, breaks = niveles_grupo, labels = etiquetas_leyenda) +
    ggplot2::scale_fill_manual(values = colores, breaks = niveles_grupo, labels = etiquetas_leyenda, guide = "none") +
    ggplot2::scale_x_continuous(
      limits = c(lo, tope), breaks = seq(lo, hi, by = paso), expand = c(0, 0),
      labels = function(x) paste0(.pulso_fmt_half_up(x, 0), "%")
    ) +
    ggplot2::scale_y_discrete(expand = ggplot2::expansion(add = c(0.6, 1.0))) +
    ggplot2::coord_cartesian(clip = "off") +
    ggplot2::labs(
      title = titulo, caption = nota_pie, x = titulo_eje,
      # D6: quién menos quién va en el pie («Diferencia: A menos B, en puntos», `note_outside`), como el contraste.
      subtitle = subtitulo, y = NULL, colour = NULL
    ) +
    ggplot2::theme_minimal(base_family = font_family) +
    ggplot2::theme(
      legend.position = if (identical(leyenda_posicion, "ninguna") || !isTRUE(mostrar_leyenda)) {
        "none"
      } else if (identical(leyenda_posicion, "abajo")) "bottom"
      else if (identical(leyenda_posicion, "arriba")) "top"
      else leyenda_posicion,
      legend.title = ggplot2::element_blank(),
      legend.text = ggplot2::element_text(colour = color_ejes, size = size_ejes,
                                          family = font_family, face = face("leyenda")),
      plot.title = ggplot2::element_text(colour = color_titulo, size = size_titulo,
                                         family = font_family, face = face("titulo"), hjust = 0.5),
      plot.subtitle = ggplot2::element_text(colour = color_subtitulo, size = size_subtitulo,
                                            family = font_family, face = face("subtitulo"), hjust = 0.5),
      plot.caption = ggplot2::element_text(colour = color_nota_pie, size = size_nota_pie,
                                           family = font_family, face = face("nota_pie"), hjust = .graficos_hjust_nota(pos_nota_pie)),
      axis.text = ggplot2::element_text(colour = color_ejes, size = size_ejes,
                                        family = font_family, face = face("ejes")),
      axis.text.x = ggplot2::element_text(colour = .std_color("texto_tenue"), size = 10, family = font_family),
      axis.title.x = ggplot2::element_text(colour = .std_color("texto_suave"), size = 10, face = "bold",
                                           family = font_family, margin = ggplot2::margin(t = 6)),
      panel.grid.minor = ggplot2::element_blank(),
      panel.grid.major.y = ggplot2::element_blank(),
      panel.grid.major.x = ggplot2::element_line(colour = .PULSO_COLOR_GRID, linewidth = 0.3),
      plot.margin = ggplot2::margin(10, 16, 8, 12),
      # L10-1: en la ruta de respaldo el gráfico no lleva caja blanca sobre el fondo de la lámina.
      plot.background = ggplot2::element_rect(fill = NA, colour = NA),
      panel.background = ggplot2::element_rect(fill = NA, colour = NA)
    )
  attr(p, "pulso_espec") <- espec_pesas
  # D6: en el pie. P5: el pie del clásico cierra con punto («…, en puntos.»), como toda nota de la lámina.
  if (isTRUE(mostrar_brecha)) attr(p, "note_outside") <- paste0("Diferencia: ", sentido, ", en puntos.")
  p
}
