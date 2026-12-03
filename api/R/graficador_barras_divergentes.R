# Barras divergentes (Likert centrado en el neutro)
# =================================================
#
# PROBLEMA. Las apiladas al 100% dicen la composicion pero esconden el saldo.
# Con "35% de acuerdo" a la izquierda de la barra y "30% en desacuerdo" a la
# derecha, el lector tiene que restar de memoria para saber si el balance es
# positivo. El top-two-box resuelve el saldo pero pierde la forma: no distingue
# un publico polarizado —mucho muy de acuerdo y mucho muy en desacuerdo— de uno
# tibio, y son cosas distintas para un estudio.
#
# DISEÑO. El eje cruza en cero: lo negativo crece hacia la izquierda y lo
# positivo hacia la derecha. La forma queda a la vista y el saldo se lee de un
# golpe, porque es cuanto sobresale la barra de un lado.
#
# ES UN GRAFICADOR PROPIO Y NO UN MODO DE APILADAS, a diferencia de lo que
# proponia el roadmap. Dos razones. Para el analista NO es el mismo grafico: el
# eje ya no va de 0 a 100 sino de -100 a +100, y hay que declarar que categorias
# caen de cada lado, que es una decision que las apiladas no tienen. Y
# `graficador_barras_apiladas.R` son 3.275 lineas con 122 formals; meterle un
# modo lo haria crecer justo donde la casa esta tratando de contener.
#
# La ENTRADA si es la misma que la de apiladas —data ancha, una columna de
# porcentaje por categoria— para que cambiar de una a otra no obligue a
# redeclarar nada.
#
# EL NEUTRO SE PARTE, NO SE ESCONDE. Ocultarlo infla visualmente los dos lados y
# hace parecer que todos opinaron. Se dibuja mitad a cada lado del cero, que es
# la convencion que no miente sobre la base.

# Reparto de las categorias a cada lado del cero.
#
# `n_negativas` cuenta desde el PRIMER nivel: en una escala Likert declarada de
# peor a mejor, las dos primeras son el desacuerdo. Se cuenta y no se nombra
# para que la misma configuracion sirva a una bateria entera de preguntas que
# comparten escala, que es el caso de uso real.
.divergentes_reparto <- function(cols, n_negativas, incluir_neutro = TRUE,
                                 reparto = NULL) {
  cols <- as.character(cols)

  # El plan puede declarar la semantica sobre la escala ORIGINAL y luego
  # entregar aqui solo los IDs que sobrevivieron a las exclusiones. Esta via
  # es aditiva: si se omite, el reparto posicional historico queda intacto.
  if (!is.null(reparto)) {
    claves <- c("negativas", "neutro", "positivas")
    if (!is.list(reparto) || is.null(names(reparto)) ||
        anyDuplicated(names(reparto)) || !setequal(names(reparto), claves)) {
      stop(
        "`reparto` debe ser una lista con `negativas`, `neutro` y `positivas`.",
        call. = FALSE
      )
    }

    out <- lapply(claves, function(clave) {
      ids <- as.character(unlist(reparto[[clave]], use.names = FALSE))
      if (anyNA(ids) || any(!nzchar(ids))) {
        stop("Los IDs de `reparto` deben ser nombres de columna no vacios.", call. = FALSE)
      }
      ids
    })
    names(out) <- claves

    asignadas <- unlist(out, use.names = FALSE)
    if (anyDuplicated(asignadas)) {
      stop("Cada columna debe pertenecer a un solo lado de `reparto`.", call. = FALSE)
    }
    desconocidas <- setdiff(asignadas, cols)
    faltantes <- setdiff(cols, asignadas)
    if (length(desconocidas) || length(faltantes)) {
      stop(
        "`reparto` debe cubrir exactamente una vez todas las columnas de porcentaje.",
        call. = FALSE
      )
    }
    return(out)
  }

  n <- length(cols)
  k <- suppressWarnings(as.integer(n_negativas)[1])
  if (!is.finite(k) || k < 0) k <- 0L
  k <- min(k, n)

  neg <- if (k > 0) cols[seq_len(k)] else character(0)
  resto <- setdiff(cols, neg)

  # Con un numero impar de niveles y neutro incluido, el nivel del medio es el
  # neutro; con numero par no hay neutro y el resto es todo positivo.
  neu <- character(0)
  pos <- resto
  if (isTRUE(incluir_neutro) && length(resto) > 1L && (n %% 2L) == 1L && k == (n - 1L) %/% 2L) {
    neu <- resto[1]
    pos <- resto[-1]
  }
  list(negativas = neg, neutro = neu, positivas = pos)
}

#' Barras divergentes para escalas Likert
#'
#' @param data Data frame ancho: una fila por item, una columna de porcentaje
#'   por categoria de respuesta. Mismo formato que `graficar_barras_apiladas()`.
#' @param var_categoria Columna con el nombre del item (una barra por fila).
#' @param cols_porcentaje Columnas de porcentaje, EN EL ORDEN DE LA ESCALA (de
#'   peor a mejor). El orden es la declaracion: de el sale que cae a cada lado.
#' @param etiquetas_grupos Etiquetas visibles de cada categoria.
#' @param ancho Ancho del lienzo en pulgadas (lo pone la lámina): mide si cada cifra cabe en su segmento (E1b, ola 2).
#' @param umbral_etiqueta_pct Se conserva por compatibilidad; desde la ola 2 (E1b) la imagen escribe toda cifra
#'   (la que no cabe va fuera con guía), como la lámina nativa. Antes: segmentos por debajo de este PORCENTAJE no llevaban
#'   cifra. El sufijo `_pct` no es decorativo: el patch de UI acota todo arg
#'   `umbral_*` a la escala 0-1 de las apiladas, y este va en puntos
#'   porcentuales.
#' @param n_negativas Cuantos niveles, contando desde el primero, van a la
#'   izquierda del cero.
#' @param incluir_neutro Si `TRUE` y la escala tiene un nivel central, se dibuja
#'   partido a ambos lados en vez de ocultarse.
#' @param reparto Lista opcional con `negativas`, `neutro` y `positivas`,
#'   expresadas como IDs de `cols_porcentaje`. Permite conservar la semantica
#'   declarada sobre la escala original cuando algunas categorias se excluyen.
#' @param escala_valor `proporcion_1` (0-1) o `proporcion_100` (0-100).
#' @param estilo `recetario` (lámina 71) o `resumen`: la escala del resumen ejecutivo (ADR 0134), con la leyenda
#'   alineada con cada lado, cifras en texto oscuro, la cifra que no cabe en un extremo fuera de la barra y
#'   «Sin información» en una columna aparte.
#' @param orden `top_two_box` (de mayor a menor acuerdo), `sin_informacion` (de mayor a menor «Sin información») o
#'   `declarado`.
#'
#' @family graficador
#' @export
graficar_barras_divergentes <- function(
    data,
    var_categoria,
    cols_porcentaje,
    etiquetas_grupos = NULL,
    var_n = NULL,
    n_negativas = 2L,
    incluir_neutro = TRUE,
    escala_valor = c("proporcion_100", "proporcion_1"),

    titulo = NULL,
    subtitulo = NULL,
    nota_pie = NULL,
    pos_nota_pie = "derecha",   # lugar de la base del formato: "derecha", "izquierda" o "centro" (graficos_formato_base.R)

    mostrar_valores = TRUE,
    valores_decimales = 0L,
    umbral_etiqueta_pct = 3,
    mostrar_saldo = TRUE,
    etiqueta_saldo = "Saldo",

    colores_grupos = NULL,
    mostrar_leyenda = TRUE,
    leyenda_posicion = c("abajo", "arriba", "derecha", "izquierda", "ninguna"),

    grosor_barras = 0.68,
    color_ejes = .std_color("azul"),
    size_ejes = .std_pt("rotulo_categoria"),   # O3 (ola 3): el rótulo y la leyenda al cuerpo del estándar, como la apilada vecina
    size_valores = 3.0,
    color_texto_barras = "#FFFFFF",
    limite_x = NULL,

    color_titulo = .PULSO_COLOR_TEXTO,
    size_titulo = 11,
    color_subtitulo = .PULSO_COLOR_TEXTO,
    size_subtitulo = 9,
    color_nota_pie = .PULSO_COLOR_TEXTO,
    size_nota_pie = .std_pt("base"),   # G-b (ola 3): «Base:» al cuerpo del estándar, como la apilada vecina
    textos_negrita = NULL,
    font_family = "Arial",
    reparto = NULL,
    codigos_grupos = NULL,
    estilo = c("recetario", "resumen"),
    orden = c("top_two_box", "sin_informacion", "declarado"),
    ancho = NULL,
    alto = NULL
) {
  escala_valor <- match.arg(escala_valor)
  estilo <- match.arg(estilo)
  orden <- match.arg(orden)
  leyenda_posicion <- match.arg(leyenda_posicion)
  grosor_barras_pedido <- max(grosor_barras, 0.92)   # A4 (ola 4): techo al igualar la barra de la lámina
  face <- .graficos_face_de(textos_negrita)
  # G-b (ola 3): sin elección del analista, las cifras van en negrita, como en la apilada y la lámina nativa.
  if (is.null(textos_negrita)) { face0 <- face; face <- function(rol) if (identical(rol, "valores")) "bold" else face0(rol) }

  if (!is.data.frame(data) || !nrow(data)) {
    stop("`data` debe ser un data frame con al menos una fila.", call. = FALSE)
  }
  cols_porcentaje <- as.character(cols_porcentaje)
  faltan <- setdiff(c(var_categoria, cols_porcentaje), names(data))
  if (length(faltan)) {
    stop("Faltan columnas en `data`: ", paste(faltan, collapse = ", "), call. = FALSE)
  }
  if (length(cols_porcentaje) < 2L) {
    stop("Una escala divergente necesita al menos dos categorias.", call. = FALSE)
  }

  etiquetas <- etiquetas_grupos %||% stats::setNames(cols_porcentaje, cols_porcentaje)
  if (is.null(names(etiquetas))) names(etiquetas) <- cols_porcentaje

  particion <- .divergentes_reparto(
    cols_porcentaje,
    n_negativas,
    incluir_neutro,
    reparto = reparto
  )
  if (!length(particion$negativas) || !length(particion$positivas)) {
    stop(
      paste0(
        "El reparto deja un lado vacio: revisa `n_negativas`",
        if (!is.null(reparto)) " y las exclusiones." else "."
      ),
      call. = FALSE
    )
  }

  espec_div <- tryCatch(.espec_divergentes(data, var_categoria, cols_porcentaje, etiquetas, particion, escala_valor,
                                           valores_decimales, colores_grupos, incluir_neutro = incluir_neutro,
                                           reparto_explicito = !is.null(reparto), codigos = codigos_grupos, orden = orden,
                                           estilo = estilo), error = function(e) NULL)
  items <- as.character(data[[var_categoria]])
  # ADR 0135 §3: lo que la especificación reconoce como no sustantivo («Sin información», el 9 de una 1-5) no entra al
  # saldo; en la imagen va al final del lado derecho, en el gris de lo no sustantivo.
  sin_inf <- if (!is.null(espec_div)) espec_div$categorias$col[espec_div$categorias$lado == "sin_inf"] else character(0)
  filas <- list()
  for (i in seq_along(items)) {
    for (col in cols_porcentaje) {
      v <- suppressWarnings(as.numeric(data[[col]][i]))
      if (!is.finite(v)) v <- 0
      if (identical(escala_valor, "proporcion_1")) v <- v * 100

      lado <- if (col %in% sin_inf) "sin_inf" else if (col %in% particion$negativas) "neg" else if (col %in% particion$neutro) "neu" else "pos"
      # El neutro se parte por la mitad a cada lado. Ocultarlo inflaria los dos
      # extremos y haria parecer que todos opinaron.
      if (identical(lado, "neu")) {
        filas[[length(filas) + 1L]] <- data.frame(
          .item = items[i], .cat = col, .valor = v, .signo = -v / 2, .lado = "neu",
          stringsAsFactors = FALSE
        )
        filas[[length(filas) + 1L]] <- data.frame(
          .item = items[i], .cat = col, .valor = v, .signo = v / 2, .lado = "neu2",
          stringsAsFactors = FALSE
        )
      } else {
        filas[[length(filas) + 1L]] <- data.frame(
          .item = items[i], .cat = col, .valor = v,
          .signo = if (identical(lado, "neg")) -v else v,
          .lado = lado, stringsAsFactors = FALSE
        )
      }
    }
  }
  df <- do.call(rbind, filas)

  # Estilo resumen: las filas en el orden de la especificación (por Top Two Box o «Sin información»), como la nativa.
  resumen <- identical(estilo, "resumen") && !is.null(espec_div)
  orden_items <- if (resumen && setequal(as.character(espec_div$filas), items)) as.character(espec_div$filas) else items
  df$.item <- factor(df$.item, levels = rev(unique(orden_items)))
  # La escala tiene que leerse del cero hacia afuera en los dos sentidos: lo mas
  # extremo, mas lejos del eje. `geom_col` apila cada lado en sentido contrario
  # al otro, asi que el orden se resuelve por LADO y no con un unico factor:
  # dentro de cada lado se ordena por distancia al cero.
  #
  # El primer intento uso un solo orden para los dos lados y dejo "Muy
  # insatisfecho" en el medio del lado negativo y "Muy satisfecho" pegado al
  # cero — es decir, la escala al reves justo donde importa.
  df$.cat <- factor(df$.cat, levels = cols_porcentaje)
  df$.orden <- match(as.character(df$.cat), cols_porcentaje)
  # Negativas: el nivel mas bajo (el peor) va mas lejos del cero.
  # Positivas: el nivel mas alto (el mejor) va mas lejos del cero.
  # E1a (ola 2): por distancia al centro de la escala, no por posición: con la escala declarada de positivo a negativo el
  # orden por posición apilaba los extremos pegados al cero (graficos_divergentes_direccion.R).
  df$.orden_apilado <- .divergentes_orden_apilado(df$.cat, df$.lado, df$.signo, cols_porcentaje)
  df <- df[order(df$.item, df$.orden_apilado), , drop = FALSE]
  df$.cat_stack <- factor(
    as.character(df$.cat),
    levels = unique(as.character(df$.cat[order(df$.orden_apilado)]))
  )

  df_si <- df[df$.lado == "sin_inf", , drop = FALSE]   # U5: «Sin información» va en su columna, no apilada al acuerdo
  df <- df[df$.lado != "sin_inf", , drop = FALSE]
  colores <- .graficos_mk_palette(cols_porcentaje, pal_user = colores_grupos)
  names(colores) <- cols_porcentaje
  if (length(sin_inf) && is.null(colores_grupos)) colores[sin_inf] <- .graficos_no_sustantivo_color()
  # O3 (ola 3): sin paleta del usuario, la de la escala del estándar (la de la especificación, la misma que la apilada y la
  # lámina nativa), no la categórica en azules.
  if (is.null(colores_grupos) && !is.null(espec_div) && !resumen) {
    colores <- stats::setNames(as.character(espec_div$categorias$color), espec_div$categorias$col)[cols_porcentaje]
    # Sobre los tonos claros de la escala la cifra blanca no se lee: va en el azul de texto, como en la apilada.
    if (identical(toupper(color_texto_barras), "#FFFFFF")) color_texto_barras <- .std_color("azul")
  }
  # Estilo resumen (ADR 0134 §4): la paleta Likert y los rótulos de la especificación, sin saldo, como la lámina nativa.
  if (resumen) {
    colores <- stats::setNames(as.character(espec_div$categorias$color), espec_div$categorias$col)[cols_porcentaje]
    etiquetas <- stats::setNames(as.character(espec_div$categorias$rotulo), espec_div$categorias$col)[cols_porcentaje]
    mostrar_saldo <- FALSE
    df_si <- .divergentes_sin_inf_agrupar(df_si, sin_inf)   # varias no sustantivas: una columna «Sin información»
    if (identical(toupper(color_texto_barras), "#FFFFFF")) color_texto_barras <- .std_color("azul")   # cifras en texto oscuro
  }

  tope <- suppressWarnings(as.numeric(limite_x)[1])
  if (!is.finite(tope)) {
    por_lado <- stats::aggregate(
      abs(df$.signo),
      by = list(item = df$.item, lado = ifelse(df$.signo < 0, "izq", "der")),
      FUN = sum
    )
    tope <- max(por_lado$x, na.rm = TRUE) * 1.08
  }
  if (!is.finite(tope) || tope <= 0) tope <- 100
  tope_ejes <- tope   # las marcas del eje no siguen a la columna de «Sin información»
  # G-c (ola 3): el lado izquierdo mide lo que llega el desacuerdo más largo, no lo mismo que el derecho: con el eje simétrico
  # las barras empezaban a la mitad del lienzo y quedaba vacío el lado negativo. Un tope declarado (`limite_x`) se respeta.
  izq <- if (is.finite(suppressWarnings(as.numeric(limite_x)[1]))) tope else .divergentes_tope_izquierdo(df, tope)
  col_si <- .divergentes_sin_inf_columna(df_si, df, tope); df_si <- col_si$df; tope <- col_si$tope   # graficador_divergentes_sin_inf.R

  # O5 (ola 3): en una lámina baja la cifra que sale encima de su barra quedaba pegada a la barra de la fila de arriba; con el
  # alto del lienzo la barra cede lo justo para dejar 0.03 in de aire (graficador_barras_divergentes_cifras.R).
  if (isTRUE(mostrar_valores)) {
    n_ley <- if (identical(leyenda_posicion, "ninguna") || !isTRUE(mostrar_leyenda)) 0L else
      .divergentes_leyenda_filas(etiquetas[cols_porcentaje], size_ejes, ancho)
    grosor_barras <- .divergentes_grosor_con_aire(df, df_si, grosor_barras, valores_decimales, size_valores * 72 / 25.4, size_ejes,
                                                  tope, mostrar_saldo, ancho, alto, n_ley, izq = izq)
  }
  p <- ggplot2::ggplot(
    df,
    ggplot2::aes(x = .data$.signo, y = .data$.item, fill = .data$.cat,
                 group = .data$.orden_apilado)
  ) +
    ggplot2::geom_col(width = grosor_barras, orientation = "y") +
    ggplot2::geom_vline(xintercept = 0, colour = color_ejes, linewidth = 0.5)
  if (nrow(df_si)) {
    p <- p + ggplot2::geom_tile(data = df_si, ggplot2::aes(x = .data$.x, y = .data$.item, width = .data$.w, fill = .data$.cat),
                                height = grosor_barras, inherit.aes = FALSE)
  }

  if (isTRUE(mostrar_valores)) {
    dec <- suppressWarnings(as.integer(valores_decimales)[1])
    if (!is.finite(dec) || dec < 0) dec <- 0L
    lab <- df
    # El neutro partido se etiquetaria dos veces con la mitad del valor cada
    # una, que es un numero que no existe en los datos: se rotula una sola vez.
    lab <- lab[lab$.lado != "neu2", , drop = FALSE]
    # Regla de la casa: el 0,5 sube. `round()` redondea al par y dejaba 12,5 %
    # en 12 % mientras 87,5 % subía a 88 % en el mismo gráfico.
    lab$.lab <- .pulso_fmt_pct_half_up(lab$.valor, dec, escala = 1)
    # E1b (ola 2): ninguna cifra se oculta; la que no cabe va fuera con su guía (graficador_barras_divergentes_cifras.R).
    lab$.lab[!is.finite(lab$.valor) | lab$.valor <= 0] <- ""
    # E1b (ola 2): posiciones explícitas, medidas en pulgadas con el ancho del lienzo; dentro si caben, si no encima de
    # su barra con guía.
    size_pt <- size_valores * 72 / 25.4
    rango_x <- (izq + tope * (if (isTRUE(mostrar_saldo)) 1.18 else 1)) * 1.1
    in_u <- .divergentes_in_por_unidad(ancho, levels(df$.item), size_ejes, rango_x)
    if (nrow(df_si)) {
      lab_si <- df_si; lab_si$.lab <- .pulso_fmt_pct_half_up(lab_si$.valor, dec, escala = 1)
      lab_si$.lab[!is.finite(lab_si$.valor) | lab_si$.valor <= 0] <- ""
      # O3 (ola 3): la cifra de «Sin información» que no cabe en su columna sale encima con su guía (antes, blanca y cortada).
      p <- .divergentes_sin_inf_cifras(p, lab_si, size_pt, in_u, grosor_barras, size_valores, color_texto_barras, color_ejes,
                                       font_family, face("valores"))
    }
    lab <- .divergentes_cifras_posiciones(lab, df, size_pt, in_u, grosor_barras)
    dentro <- lab[lab$.dentro, , drop = FALSE]; fuera <- lab[!lab$.dentro & nzchar(lab$.lab), , drop = FALSE]
    # La cifra de fuera del lado izquierdo que se corrió hacia afuera no queda fuera del eje (se borraría).
    if (nrow(fuera) && any(fuera$.x < 0)) {
      w_u <- (.ancho_texto_in(fuera$.lab, size_pt) + 0.06) / in_u
      izq <- max(izq, max(-(fuera$.x - w_u / 2)[fuera$.x < 0]) * 1.03)
    }
    p <- p + ggplot2::geom_text(
      data = dentro, ggplot2::aes(x = .data$.x, y = .data$.y, label = .data$.lab), inherit.aes = FALSE,
      size = size_valores, colour = color_texto_barras,
      family = font_family, fontface = face("valores"), na.rm = TRUE
    )
    if (nrow(fuera)) {
      p <- p +
        ggplot2::geom_segment(data = fuera, ggplot2::aes(x = .data$.gx, xend = .data$.x, y = .data$.gy0, yend = .data$.gy1),
                              inherit.aes = FALSE, colour = .std_color("texto_tenue"), linewidth = 0.3) +
        ggplot2::geom_text(data = fuera, ggplot2::aes(x = .data$.x, y = .data$.y, label = .data$.lab), inherit.aes = FALSE,
                           vjust = 0, size = size_valores, colour = color_ejes, family = font_family, fontface = face("valores"))
    }
  }

  if (isTRUE(mostrar_saldo)) {
    # El saldo es lo que la lamina viene a decir: positivas menos negativas. Se
    # escribe al margen porque dentro de la barra competiria con los segmentos.
    saldo <- stats::aggregate(
      df$.signo[df$.lado %in% c("neg", "pos")],
      by = list(item = df$.item[df$.lado %in% c("neg", "pos")]),
      FUN = sum
    )
    names(saldo) <- c(".item", ".saldo")
    saldo$.saldo <- .divergentes_saldo_rotulado(saldo$.item, saldo$.saldo, espec_div)   # ADR 0135: sobre lo rotulado
    saldo$.lab <- paste0(
      ifelse(saldo$.saldo > 0, "+", ""),
      # E3 (ola 2): el saldo con los mismos decimales que los rótulos (decisión del lead): 84.4 - 10.3 = «+74.1 pp».
      .pulso_fmt_half_up(saldo$.saldo, .divergentes_saldo_decimales(valores_decimales)), " pp"
    )
    saldo$.x <- tope * 1.02
    p <- p + ggplot2::geom_text(
      data = saldo,
      ggplot2::aes(x = .data$.x, y = .data$.item, label = .data$.lab),
      inherit.aes = FALSE, hjust = 0, size = size_valores,
      colour = color_ejes, family = font_family, fontface = "bold"
    )
    tope <- tope * 1.18
  }

  out <- p +
    ggplot2::scale_fill_manual(
      values = colores, breaks = if (resumen) setdiff(cols_porcentaje, sin_inf[-1]) else cols_porcentaje,
      labels = function(x) unname(etiquetas[x])
    ) +
    ggplot2::scale_x_continuous(
      limits = c(-izq, tope),
      breaks = function(l) { b <- pretty(c(-tope_ejes, tope_ejes)); b[b <= tope_ejes & b >= -izq] },
      labels = function(x) paste0(.pulso_fmt_half_up(abs(x), 0), "%")
    ) +
    ggplot2::labs(
      title = titulo, subtitle = subtitulo, caption = nota_pie,
      x = NULL, y = NULL, fill = NULL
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
      panel.grid.minor = ggplot2::element_blank(),
      panel.grid.major.y = ggplot2::element_blank(),
      panel.grid.major.x = ggplot2::element_line(colour = "#E3E8EF", linewidth = 0.3),
      # O3 (ola 3): sin fondo propio, el de la lámina (theme_minimal de ggplot2 4 pinta el lienzo de blanco).
      plot.background = ggplot2::element_blank(),
      # La leyenda se centra en el lienzo, no en el panel: centrada en el panel (corrido a la derecha por los rótulos) su
      # última clave caía fuera del lienzo.
      legend.location = "plot",
      legend.background = ggplot2::element_blank(),
      plot.margin = ggplot2::margin(10, 16, 8, 12)
    )
  # O3 (ola 3): con el cuerpo del estándar la leyenda de cinco niveles puede pasar del ancho del lienzo; la clave que cae fuera
  # sale en el PPTX con geometría inválida (off 2147483647) y tapa la lámina. Se parte en las filas que hagan falta.
  filas_ley <- .divergentes_leyenda_filas(etiquetas[if (resumen) setdiff(cols_porcentaje, sin_inf[-1]) else cols_porcentaje], size_ejes, ancho)
  if (filas_ley > 1L) out <- out + ggplot2::guides(fill = ggplot2::guide_legend(nrow = filas_ley, byrow = TRUE))
  # Estilo resumen: los rótulos (enunciados enteros con varios públicos) van partidos en 4 in y hasta tres líneas con
  # «…»; enteros, el eje se quedaba con todo el ancho y el panel salía vacío (Arte, 2026-11-07).
  if (identical(estilo, "resumen")) {
    max_lin <- .gg_rotulos_max_lineas(length(items))
    out <- out + ggplot2::scale_y_discrete(labels = function(x) .gg_rotulos_resumen(x, 4, size_ejes, max_lin)) +
      ggplot2::theme(axis.text.y = ggplot2::element_text(hjust = 1, lineheight = 0.95))
  }
  attr(out, "pulso_espec") <- espec_div
  # A4 (ola 4): en una composición, la barra mide lo de la apilada vecina (reporte_slides_composicion_grosor.R); nunca más
  # gruesa que lo que deja su aire.
  objetivo <- getOption(.COMPOSICION_GROSOR_OPCION)
  if (!is.null(objetivo) && !is.null(alto)) {
    frac <- .divergentes_grosor_para_objetivo(out, alto, length(unique(as.character(df$.item))), objetivo)
    if (is.finite(frac) && abs(frac - grosor_barras) > 0.01) {
      viejo <- options(stats::setNames(list(NULL), .COMPOSICION_GROSOR_OPCION)); on.exit(options(viejo), add = TRUE)
      mc <- match.call(); mc$grosor_barras <- max(0.2, min(grosor_barras_pedido, frac))
      return(eval(mc, parent.frame()))
    }
  }
  out
}
