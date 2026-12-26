# =============================================================================
# graficar_pie_canvas() — API ESTANDARIZADA + PANEL FULL (sin márgenes)
# -----------------------------------------------------------------------------
# - Pie / donut (proporciones 0–1; si viene 0–100, normaliza)
# - Etiquetas % (argumentos estandarizados)
# - DONUT: etiquetas % DENTRO del aro (en el segmento), NO en el hueco
# - Panel: usa el 100% del placeholder (sin márgenes / sin “anillo blanco” extra)
# - Leyenda: control REAL del espaciado vertical SIN deformar el key
#   * tamano_key_cm         -> key cuadrado (ancho = alto)
#   * espaciado_vertical_cm -> separación vertical (legend.key.spacing.y)
# =============================================================================

#' Graficar pie/donut con canvas y exportación
#'
#' Construye gráficos circulares tipo `pie` o `donut` a partir de una tabla con
#' categorías y proporciones. Si los valores vienen en escala 0-100, se
#' normalizan automáticamente a 0-1.
#'
#' El flujo incluye:
#' \itemize{
#'   \item ordenamiento y recorte opcional por `top_k` (con categoría `"Otros"`),
#'   \item etiquetas de porcentaje internas con umbral de visibilidad,
#'   \item leyenda configurable y composición opcional por canvas (`cowplot`),
#'   \item exportación directa a `png`, `ppt` o `word`.
#' }
#'
#' @param data `data.frame` o `tibble` con columnas de categoría y porcentaje.
#' @param var_categoria Nombre de columna con categorías.
#' @param var_pct Nombre de columna con proporciones/porcentajes.
#' @param var_n Nombre opcional de columna con frecuencias absolutas.
#'
#' @param tipo_pie Tipo de gráfico: `"donut"` o `"pie"`.
#' @param donut_hole Tamaño del hueco del donut (0-1, clamp interno).
#' @param donut_radio_etiqueta_out,donut_label_nudge_out Parámetros legacy de
#'   compatibilidad para etiquetas externas en donut (se conservan por API).
#'
#' @param mostrar_etiquetas_pct Si `TRUE`, muestra etiquetas de porcentaje.
#' @param mostrar_n_en_etiquetas Si `TRUE` y `var_n` está disponible, muestra
#'   la frecuencia junto al porcentaje: `53% (97)`.
#' @param casos_leyenda Si `TRUE`, la lámina nativa escribe bajo cada respuesta de la leyenda sus casos ("150 de 178
#'   egresados"). Apagado de fábrica (Gonzalo, 2026-12-24).
#' @param size_etiquetas_pct,color_etiquetas_pct Estilo de etiquetas de porcentaje.
#' @param etiquetas_negrita Si `TRUE`, aplica negrita a etiquetas de porcentaje.
#' @param decimales_pct Decimales para el texto porcentual.
#' @param umbral_etiqueta_pct Umbral mínimo (0-1) para mostrar etiqueta.
#' @param pie_radio_etiqueta Posición radial relativa de etiquetas internas.
#' @param nudge_radial_etiqueta Ajuste radial adicional (positivo hacia afuera).
#'
#' @param ordenar_categorias Orden del gráfico: `"desc"`, `"asc"` o `"ninguno"`.
#' @param top_k Número de categorías top a conservar antes de agrupar.
#' @param etiqueta_otros Etiqueta usada para agregación de categorías restantes.
#'
#' @param colores_categorias Vector de colores opcional por categoría.
#'
#' @param titulo,subtitulo,nota_pie Textos del gráfico.
#' @param pos_titulo,pos_subtitulo,pos_nota_pie Alineación horizontal de textos.
#' @param y_titulo,y_subtitulo Posición vertical relativa dentro del bloque de título.
#' @param textos_negrita Tokens para forzar negrita por componente.
#' @param color_titulo,size_titulo,color_subtitulo,size_subtitulo
#'   Estilos de título/subtítulo.
#' @param color_nota_pie,size_nota_pie Estilos de pie.
#'
#' @param color_leyenda,size_leyenda Estilos de texto de leyenda.
#' @param tamano_key_cm Tamaño de key de leyenda (cm).
#' @param espaciado_vertical_cm Espaciado vertical entre ítems de leyenda (cm).
#' @param mostrar_leyenda Si `TRUE`, muestra leyenda.
#' @param leyenda_posicion Posición de leyenda: `"derecha"` o `"abajo"`.
#' @param invertir_leyenda Si `TRUE`, invierte orden de la leyenda.
#' @param ncol_leyenda_bajo Número de columnas cuando leyenda está abajo.
#'
#' @param usar_canvas Si `TRUE`, compone título/panel/leyenda/pie con `cowplot`.
#' @param canvas_h_title,canvas_h_caption Alturas relativas de título y pie.
#' @param canvas_w_legend_right Ancho relativo de leyenda cuando está a la derecha.
#' @param canvas_h_legend_bottom Altura relativa de leyenda cuando está abajo.
#' @param canvas_pad_top Padding superior del canvas.
#'
#' @param debug_ph_bordes Si `TRUE`, dibuja bordes de depuración.
#' @param debug_ph_col,debug_ph_lwd Color y grosor de bordes de depuración.
#'
#' @param exportar Tipo de salida: `"rplot"`, `"png"`, `"ppt"` o `"word"`.
#' @param path_salida Ruta de salida cuando `exportar != "rplot"`.
#' @param ancho,alto,dpi Dimensiones y resolución de exportación.
#' @param color_fondo Color de fondo.
#'
#' @return Si `exportar = "rplot"`, devuelve un objeto gráfico (`ggplot` o
#'   canvas `cowplot`). En otros modos, exporta a archivo y retorna
#'   invisiblemente.
#'
#' @examples
#' \dontrun{
#' graficar_pie(
#'   data = df_pie,
#'   var_categoria = "opcion",
#'   var_pct = "pct",
#'   tipo_pie = "donut",
#'   titulo = "Distribución",
#'   mostrar_etiquetas_pct = TRUE
#' )
#' }
#'
#' @family graficador
#' @export
graficar_pie <- function(
    data,
    var_categoria,
    var_pct,
    var_n = NULL,

    # Pie / donut
    tipo_pie                 = c("donut", "pie"),
    donut_hole               = 0.55,

    # (compatibilidad; NO se usan cuando etiquetas van dentro)
    donut_radio_etiqueta_out = 1.12,
    donut_label_nudge_out    = 0.03,

    # ==========================
    # ETIQUETAS (%)
    # ==========================
    mostrar_etiquetas_pct = TRUE,
    mostrar_n_en_etiquetas = NA,   # NA: lo decide «Casos junto al porcentaje» del informe
    size_etiquetas_pct    = 3.2,
    color_etiquetas_pct   = "#FFFFFF",
    etiquetas_negrita     = FALSE,
    decimales_pct         = 0,
    # `estandar` (cada cifra se redondea sola, el 0,5 sube) o `reparto` (resto
    # mayor, las cifras suman exactamente 100 %). Ver `.pulso_pct_metodo()`.
    metodo_redondeo       = "estandar",
    # Sin umbral por defecto: el porcentaje se muestra siempre. El 0.06 escondía
    # toda porción por debajo del 6 % sin que nadie lo pidiera —el mismo criterio
    # que se retiró en las barras—. Quien quiera esconder las pequeñas, lo sube.
    umbral_etiqueta_pct   = 0,

    # Radio relativo del texto dentro del grosor disponible (0–1):
    # - PIE: entre centro y borde
    # - DONUT: entre r_in y r_out (dentro del aro)
    pie_radio_etiqueta    = 0.55,

    # (opcional) “empuje” adicional para acercar el texto al borde
    # (positivo: hacia afuera, negativo: hacia adentro)
    nudge_radial_etiqueta = 0,

    # Orden / top-k
    ordenar_categorias = c("ninguno", "desc", "asc", "natural", "manual"),
    # Orden exacto declarado por el analista, por etiqueta. Gana sobre
    # `ordenar_categorias`: los modos automáticos dependen de los datos, así que
    # la leyenda cambia de orden entre láminas sin que nadie lo decida.
    orden_categorias_manual = NULL,
    # D8: con `desc`/`asc`, los residuales al final (lo pide `.plan_orden_categorias` en «frecuencia»).
    residuales_al_final = FALSE,
    # Recetario p70 (dona): qué respuesta va al centro y con qué frase («conoce la misión»). Sólo la lámina nativa.
    al_centro          = NULL,
    frase_centro       = NULL,
    # Los casos en gris bajo cada respuesta de la leyenda. Sólo la lámina nativa de un gráfico.
    casos_leyenda      = FALSE,
    top_k              = NULL,
    etiqueta_otros     = "Otros",

    # Colores
    colores_categorias = NULL,

    # Textos
    titulo    = NULL,
    subtitulo = NULL,
    nota_pie  = NULL,
    nota_redondeo_pie = NULL,   # nota de redondeo: ver `.calculos_nota_resolver()`

    # Posición H
    pos_titulo    = c("izquierda", "centro", "derecha"),
    pos_subtitulo = c("izquierda", "centro", "derecha"),
    pos_nota_pie  = c("izquierda", "centro", "derecha"),

    # Posición Y dentro del placeholder de título
    y_titulo    = 0.62,
    y_subtitulo = 0.30,

    textos_negrita = NULL,

    # Estilo texto
    color_titulo    = .std_color("azul"),
    size_titulo     = 11,
    color_subtitulo = .std_color("azul"),
    size_subtitulo  = 9,
    color_nota_pie  = .std_color("azul"),
    size_nota_pie   = 8,

    # ==========================
    # LEYENDA (PARCHE MINIMAL)
    # ==========================
    color_leyenda         = .std_color("azul"),
    size_leyenda          = 8,
    tamano_key_cm         = 0.40,
    espaciado_vertical_cm = 0.16,

    # Leyenda
    mostrar_leyenda    = TRUE,
    leyenda_posicion   = c("derecha", "abajo"),
    invertir_leyenda   = FALSE,
    ncol_leyenda_bajo  = 2,

    # ==========================
    # CANVAS
    # ==========================
    usar_canvas            = TRUE,
    canvas_h_title         = 0.16,
    canvas_h_caption       = 0.06,
    canvas_w_legend_right  = 0.30,
    canvas_h_legend_bottom = 0.14,
    canvas_pad_top         = 0.01,

    # Debug
    debug_ph_bordes = FALSE,
    # Antes: morado #8A2BE2 y 2.8 de grosor, propios de este graficador. Dos
    # paneles de la MISMA lamina salian con guias distintas —el pie en morado
    # grueso sin una sola cota, las barras con el plano turquesa fino— y lo que
    # las diferenciaba no era el diseño sino quien las dibujaba.
    debug_ph_col     = .GUIA_COL,
    debug_ph_lwd     = .GUIA_LWD,
    font_family = "Arial",

    # Exportación
    exportar    = c("rplot", "png", "ppt", "word"),
    path_salida = NULL,
    ancho       = 10,
    alto        = 6,
    dpi         = 300,
    color_fondo = NA,
    # Contrato base-sin-ponderar F6: casos sin ponderar por porción. El porcentaje sigue con `var_pct` (ponderado);
    # lo que se cuenta («31% (56)», «56 de 176 respuestas», «De 176 respuestas, 120…») va en casos. Sin ella, `var_n`.
    var_n_casos = NULL
) {

  `%||%` <- function(x, y) if (!is.null(x)) x else y

  # El saneo/relleno del override de colores vive en el helper compartido
  # `.graficos_mk_palette` (api/R/graficador_paleta.R). Alias local para no
  # tocar los call-sites de este graficador.
  .mk_palette <- .graficos_mk_palette

  tipo_pie           <- match.arg(tipo_pie)
  ordenar_categorias <- match.arg(ordenar_categorias)
  # "natural" es el valor que ofrece la UI para el orden del instrumento;
  # antes match.arg lo rechazaba y la lamina moria (B-H27).
  if (identical(ordenar_categorias, "natural")) ordenar_categorias <- "ninguno"
  pos_titulo         <- match.arg(pos_titulo)
  pos_subtitulo      <- match.arg(pos_subtitulo)
  pos_nota_pie       <- match.arg(pos_nota_pie)
  # Planes viejos guardaron «ninguna» (la opción «Ocultar» que el catálogo ofrecía y el motor nunca aceptó): apaga la leyenda.
  if (identical(as.character(leyenda_posicion)[1], "ninguna")) { mostrar_leyenda <- FALSE; leyenda_posicion <- "derecha" }
  leyenda_posicion   <- match.arg(leyenda_posicion)
  exportar           <- match.arg(exportar)
  # En paneles compartidos (el motor inyecta el ancho fisico del cajon, P14)
  # las etiquetas a tamano de lamina completa se clipeaban en los bordes
  # (B-H31): se escalan al ancho real, con piso legible.
  ancho_chk <- suppressWarnings(as.numeric(ancho)[1])
  if (is.finite(ancho_chk) && ancho_chk > 0 && ancho_chk < 9) {
    # El piso sube de 2.6 a 2.81 unidades ggplot: 2.6 son 7.39 pt —que es lo que
    # salia en los cuadrantes de perfil, «31% (56)» en blanco sobre el
    # segmento— y el entregable aprobado no baja de 8 pt en ninguna lamina.
    # 2.81 x 2.845 = 8.0 pt exactos.
    size_etiquetas_pct <- max(2.81, size_etiquetas_pct * ancho_chk / 12.5)
    # En cajones minimos (poblacion 5/6) la leyenda derecha roba ancho al
    # panel y el donut clipeaba su etiqueta izquierda (B-H33).
    if (ancho_chk < 5 && identical(leyenda_posicion, "derecha")) {
      leyenda_posicion <- "abajo"
    }
  }
  font_family <- as.character(font_family %||% "Arial")[1]
  if (is.na(font_family) || !nzchar(trimws(font_family))) font_family <- "Arial"

  textos_negrita <- textos_negrita %||% character(0)
  # Aliases para mantener compat con planes/QMDs que usen tokens
  # legacy. La UI (tipo_input = "multiflag") expone el token nuevo —
  # acá lo traducimos al que espera el código a lo largo de la función.
  #   nota_pie → caption (este graficador usa "caption" internamente)
  if ("nota_pie" %in% textos_negrita && !("caption" %in% textos_negrita)) {
    textos_negrita <- c(textos_negrita, "caption")
  }

  if (!requireNamespace("ggplot2", quietly = TRUE) ||
      !requireNamespace("dplyr", quietly = TRUE)) {
    stop("Se requieren 'ggplot2' y 'dplyr'.", call. = FALSE)
  }
  if (isTRUE(usar_canvas)) {
    if (!requireNamespace("cowplot", quietly = TRUE)) stop("Para `usar_canvas=TRUE` se requiere 'cowplot'.", call. = FALSE)
    if (!requireNamespace("grid", quietly = TRUE))   stop("Para debug se requiere 'grid'.", call. = FALSE)
  }

  # ---------------------------------------------------------------------------
  # 0) Preparar df
  # ---------------------------------------------------------------------------
  if (!is.data.frame(data)) stop("`data` debe ser un data.frame/tibble.", call. = FALSE)
  if (!var_categoria %in% names(data)) stop("`var_categoria` no existe en `data`.", call. = FALSE)
  if (!var_pct %in% names(data))       stop("`var_pct` no existe en `data`.", call. = FALSE)

  var_n <- as.character(var_n %||% "")[1]
  if (is.na(var_n)) var_n <- ""
  has_n <- nzchar(var_n)
  if (has_n && !(var_n %in% names(data))) {
    stop("`var_n` no existe en `data`.", call. = FALSE)
  }

  df <- data |>
    dplyr::transmute(
      categoria = as.character(.data[[var_categoria]]),
      pct       = suppressWarnings(as.numeric(.data[[var_pct]])),
      n         = if (has_n) suppressWarnings(as.numeric(.data[[var_n]])) else NA_real_,
      n_casos   = if (!is.null(var_n_casos) && var_n_casos %in% names(data)) suppressWarnings(as.numeric(.data[[var_n_casos]]))
                  else if (has_n) suppressWarnings(as.numeric(.data[[var_n]])) else NA_real_
    ) |>
    dplyr::filter(!is.na(.data$categoria), .data$categoria != "") |>
    dplyr::mutate(
      pct = dplyr::if_else(is.finite(.data$pct), .data$pct, 0),
      n   = dplyr::if_else(is.finite(.data$n), .data$n, NA_real_),
      n_casos = dplyr::if_else(is.finite(.data$n_casos), .data$n_casos, NA_real_)
    )

  if (!nrow(df)) stop("No hay filas válidas para graficar.", call. = FALSE)

  # Normaliza 0–100 a 0–1 si aplica
  if (max(df$pct, na.rm = TRUE) > 1 + 1e-8) df$pct <- df$pct / 100
  df$pct[df$pct < 0] <- 0

  total <- sum(df$pct, na.rm = TRUE)
  if (!is.finite(total) || total <= 0) stop("La suma de `var_pct` no es positiva.", call. = FALSE)
  df$pct <- df$pct / sum(df$pct, na.rm = TRUE)

  # Top-k
  if (!is.null(top_k) && is.finite(top_k) && top_k > 0) {
    top_k <- as.integer(top_k)

    df <- df |>
      dplyr::arrange(dplyr::desc(.data$pct)) |>
      dplyr::mutate(.rank = dplyr::row_number())

    df_top <- df |> dplyr::filter(.data$.rank <= top_k) |> dplyr::select(-.rank)
    df_oth <- df |> dplyr::filter(.data$.rank >  top_k)

    if (nrow(df_oth) > 0) {
      df_top <- dplyr::bind_rows(
        df_top,
        dplyr::tibble(
          categoria = etiqueta_otros,
          pct       = sum(df_oth$pct, na.rm = TRUE),
          n         = if (has_n) sum(df_oth$n, na.rm = TRUE) else NA_real_,
          n_casos   = if (has_n) sum(df_oth$n_casos, na.rm = TRUE) else NA_real_
        )
      )
    }
    df <- df_top
  }

  # Orden. La regla vive en `.pie_orden_categorias()` para poder verificarla sin
  # renderizar: el manual manda, y los automáticos dependen del dato.
  df <- df[.pie_orden_categorias(df$categoria, orden_categorias_manual,
                                 ordenar_categorias, df$pct, residuales_al_final = residuales_al_final), , drop = FALSE]

  df$categoria <- factor(df$categoria, levels = df$categoria)
  # ADR 0093 (N6): lo que afirma la torta o la dona para la lámina nativa (láminas 69 y 70): las porciones en su
  # orden, la cifra con el redondeo del gráfico y la frecuencia de cada una.
  # La nota de redondeo se decide con las porciones tal como se rotulan.
  nota_pie_previa <- nota_pie
  nota_pie <- .calculos_nota_resolver(nota_pie, nota_redondeo_pie,
                                      isTRUE(mostrar_etiquetas_pct) &&
                                        .calculos_no_cierra(df$pct, decimales_pct, metodo_redondeo))
  espec_pie <- tryCatch({
    u <- .pulso_pct_unidades(df$pct, decimales_pct, metodo_redondeo)
    list(version = "pie/1", tipo = "pie", forma = tipo_pie[1], rotulos = as.character(df$categoria), valores = df$pct,
         cifras = .pulso_fmt_pct_unidades(u, decimales_pct), unidades = u, n = df$n,
         total_n = if (all(is.finite(df$n))) sum(df$n) else NA_real_,
         n_casos = df$n_casos, total_n_casos = if (all(is.finite(df$n_casos))) sum(df$n_casos) else NA_real_,
         casos_leyenda = isTRUE(as.logical(casos_leyenda)[1]),
         nota = nota_pie)   # la base viaja en el caption del gráfico (ruta anterior): la lámina nativa la necesita
  }, error = function(e) NULL)
  espec_pie <- .pie_espec_centro(espec_pie, al_centro, frase_centro)

  # Una torta ES una distribución que cierra a 100 %, así que aquí el método
  # tiene algo que decidir y se aplica al vector entero de porciones, no
  # porción a porción. Ver `.pulso_pct_metodo()` (helpers_calc_comunes.R).
  .fmt_pct <- function(x) {
    x <- suppressWarnings(as.numeric(x))
    if (!identical(.pulso_pct_metodo(metodo_redondeo), "reparto")) {
      return(.pulso_fmt_pct_half_up(x, decimales_pct))
    }
    # Una torta normalmente cierra a 100 %, pero puede llegar recortada —un
    # subconjunto de categorías, o una dicotómica con parte del total fuera— y
    # entonces no hay resto que repartir. El mismo criterio que en categóricas.
    finitos <- is.finite(x)
    suma <- sum(x[finitos])
    if (!any(finitos) || !is.finite(suma) || abs(suma - 1) > 0.01) {
      return(.pulso_fmt_pct_half_up(x, decimales_pct))
    }
    .pulso_fmt_pct_unidades(
      .pulso_pct_unidades(x, decimales_pct, "reparto"), decimales_pct
    )
  }
  .fmt_n <- function(x) {
    x <- suppressWarnings(as.numeric(x))
    out <- rep("", length(x))
    ok <- is.finite(x) & !is.na(x)
    out[ok] <- format(round(x[ok]), big.mark = ",", scientific = FALSE, trim = TRUE)
    out
  }

  df <- df |>
    dplyr::mutate(
      ymax    = cumsum(.data$pct),
      ymin    = dplyr::lag(.data$ymax, default = 0),
      pct_txt = .fmt_pct(.data$pct),
      mostrar = .data$pct >= umbral_etiqueta_pct,
      y_mid   = (.data$ymin + .data$ymax) / 2
    )

  # Sin decisión del gráfico (NULL/NA) lo decide «Casos junto al porcentaje» del informe (graficos_casos_junto.R).
  n_en_etiqueta <- .casos_junto_decidir(mostrar_n_en_etiquetas, sum(df$n_casos, na.rm = TRUE))
  if (n_en_etiqueta && any(is.finite(df$n_casos))) {
    n_txt <- .fmt_n(df$n_casos)
    has_n_txt <- nzchar(n_txt)
    df$pct_txt[has_n_txt] <- paste0(df$pct_txt[has_n_txt], " (", n_txt[has_n_txt], ")")
  }

  # ---------------------------------------------------------------------------
  # 1) Radios (FULL panel)
  # ---------------------------------------------------------------------------
  r_out <- 1.0

  pie_radio_etiqueta <- suppressWarnings(as.numeric(pie_radio_etiqueta))
  if (!is.finite(pie_radio_etiqueta)) pie_radio_etiqueta <- 0.55
  pie_radio_etiqueta <- max(0.10, min(0.95, pie_radio_etiqueta))

  nudge_radial_etiqueta <- suppressWarnings(as.numeric(nudge_radial_etiqueta))
  if (!is.finite(nudge_radial_etiqueta)) nudge_radial_etiqueta <- 0

  if (tipo_pie == "pie") {
    r_in  <- 0.0
    # ✅ NO reservar radio extra: panel usa 100%
    r_lab <- r_out

    # texto dentro del pie
    r_text <- r_in + (r_out - r_in) * pie_radio_etiqueta

  } else {
    donut_hole <- max(0.05, min(0.90, donut_hole))
    r_in  <- donut_hole * r_out

    # ✅ CLAVE: etiquetas dentro => NO reservar radio extra
    r_lab <- r_out

    # ✅ CLAVE: etiquetas dentro del aro (entre r_in y r_out)
    r_text <- r_in + (r_out - r_in) * pie_radio_etiqueta

    # compatibilidad (no se usa en modo “dentro”, pero se conserva el arg)
    donut_label_nudge_out <- max(0, donut_label_nudge_out)
  }

  # pequeño “clamp” para que el texto nunca se salga del aro visualmente
  r_text <- max(r_in + 0.01, min(r_out - 0.03, r_text + nudge_radial_etiqueta))

  # Frente C: la cifra que no cabe en su porción sale fuera con su línea guía (graficador_pie_guia.R). El disco se mide
  # en pulgadas con el alto y el ancho que le deja el canvas.
  .d_in <- .pie_guias_d_in(ancho, alto, usar_canvas, mostrar_leyenda, leyenda_posicion, canvas_h_title, canvas_h_caption,
                           canvas_pad_top, canvas_w_legend_right, canvas_h_legend_bottom, nlevels(df$categoria), ncol_leyenda_bajo)
  if (!is.finite(.d_in) || .d_in <= 0) .d_in <- 4
  .pt_cifra <- size_etiquetas_pct * ggplot2::.pt
  guias_pie <- .pie_guias(df, r_text, r_lab, .d_in, .pt_cifra, r_in = if (tipo_pie == "donut") r_in)
  if (isTRUE(mostrar_etiquetas_pct) && any(guias_pie$fuera)) {
    r_lab <- .pie_guias_r_lab(TRUE, r_out, .d_in, attr(guias_pie, "extension_in"))
    guias_pie <- .pie_guias(df, r_text, r_lab, .d_in, .pt_cifra, r_in = if (tipo_pie == "donut") r_in)
  }

  # ---------------------------------------------------------------------------
  # 2) Panel base (sin márgenes; FULL)
  # ---------------------------------------------------------------------------
  p_panel <- ggplot2::ggplot(df) +
    ggplot2::geom_rect(
      ggplot2::aes(
        xmin = r_in,
        xmax = r_out,
        ymin = ymin,
        ymax = ymax,
        fill = categoria
      ),
      color = NA
    ) +
    ggplot2::coord_polar(theta = "y", clip = "off") +
    ggplot2::scale_x_continuous(
      limits = c(0, r_lab),
      expand = ggplot2::expansion(mult = c(0, 0))
    ) +
    ggplot2::theme_void(base_family = font_family) +
    ggplot2::theme(
      plot.background  = ggplot2::element_rect(fill = color_fondo, color = NA),
      panel.background = ggplot2::element_rect(fill = color_fondo, color = NA),

      # ✅ FULL: cero aire alrededor
      plot.margin      = ggplot2::margin(0, 0, 0, 0)
    )

  if (!is.null(colores_categorias)) {
    # El override puede llegar corto, parcial o sin nombres; `.mk_palette` lo
    # rellena/recicla al nº de niveles del pie antes de pasarlo a la escala,
    # evitando el crash "Insufficient values in manual scale".
    pal_pie <- .mk_palette(levels(df$categoria), pal_user = colores_categorias)
    p_panel <- p_panel + ggplot2::scale_fill_manual(values = pal_pie, drop = FALSE)
  } else {
    # Sin override ni paleta de proyecto: paleta de la casa, no el hue crudo
    # de ggplot (morado/cyan/lima/salmon) — paridad con radar (B4) y barras.
    pal_pie <- .mk_palette(levels(df$categoria))
    if (length(pal_pie)) {
      p_panel <- p_panel + ggplot2::scale_fill_manual(values = pal_pie, drop = FALSE)
    }
  }

  # Etiquetas %
  if (isTRUE(mostrar_etiquetas_pct)) {
    df_lab <- df |> dplyr::filter(.data$mostrar)

    if (nrow(df_lab) > 0) {
      ff <- if (isTRUE(etiquetas_negrita) || ("etiquetas" %in% textos_negrita)) "bold" else "plain"

      p_panel <- .pie_guias_capas(p_panel, df_lab, guias_pie, r_text, color_etiquetas_pct, color_leyenda,
                                  size_etiquetas_pct, font_family, ff)
    }
  }

  # ---------------------------------------------------------------------------
  # 3) CANVAS
  # ---------------------------------------------------------------------------
  p_final <- p_panel
  title_lines <- if (!is.null(titulo) && nzchar(trimws(as.character(titulo)[1]))) 1L else 0L
  canvas_title_height_eff <- canvas_h_title

  if (isTRUE(usar_canvas)) {

    title_text <- as.character(titulo %||% "")[1]
    if (nzchar(trimws(title_text)) && requireNamespace("stringr", quietly = TRUE)) {
      chart_width <- suppressWarnings(as.numeric(ancho)[1])
      if (!is.finite(chart_width) || chart_width <= 0) chart_width <- 10
      wrap_width <- max(24L, as.integer(floor(chart_width * 7.2)))
      title_text <- stringr::str_wrap(title_text, width = wrap_width)
      titulo <- title_text
      title_lines <- length(strsplit(title_text, "\n", fixed = TRUE)[[1]])
    }
    if (title_lines > 1L) {
      subtitle_extra <- if (!is.null(subtitulo) && nzchar(trimws(as.character(subtitulo)[1]))) 0.05 else 0
      canvas_title_height_eff <- max(
        canvas_h_title,
        min(0.36, 0.08 * title_lines + 0.02 + subtitle_extra)
      )
      canvas_h_title <- canvas_title_height_eff
    }

    # La guia del pie es la MISMA que la de barras: un plano con la cota de cada
    # caja (`.guia_envolver_bloque()` en `graficador_guia_arquitectonica.R`), no
    # un rectangulo suelto. `frac_w`/`frac_h` son la porcion del canvas que le
    # toca a este bloque, que es lo que convierte su npc en pulgadas.
    .canvas_w_in <- suppressWarnings(as.numeric(ancho)[1])
    .canvas_h_in <- suppressWarnings(as.numeric(alto)[1])
    .wrap_debug <- function(g, etiqueta = NULL, nota = NULL,
                            frac_w = 1, frac_h = 1, rotulo_derecha = FALSE) {
      if (!isTRUE(debug_ph_bordes)) return(g)
      .guia_envolver_bloque(
        g,
        ancho_in = .canvas_w_in * frac_w,
        alto_in  = .canvas_h_in * frac_h,
        etiqueta = etiqueta, nota = nota,
        col = debug_ph_col %||% .GUIA_COL,
        lwd = debug_ph_lwd %||% .GUIA_LWD,
        # Las bandas a todo el ancho repetirian la misma cota horizontal una vez
        # por banda; lo que varia entre ellas es el alto.
        cota_ancho = frac_w < 0.999,
        rotulo_derecha = rotulo_derecha
      )
    }

    .x_hjust <- function(pos) {
      list(
        x = switch(pos, "izquierda" = 0.02, "centro" = 0.5, "derecha" = 0.98, 0.5),
        h = switch(pos, "izquierda" = 0,    "centro" = 0.5, "derecha" = 1,    0.5)
      )
    }

    th1 <- .x_hjust(pos_titulo)
    th2 <- .x_hjust(pos_subtitulo)
    ch  <- .x_hjust(pos_nota_pie)

    y_tit <- max(0, min(1, y_titulo))
    y_sub <- max(0, min(1, y_subtitulo))

    title_block <- cowplot::ggdraw() +
      cowplot::theme_nothing() +
      cowplot::draw_label(
        label    = titulo %||% "",
        x        = th1$x, y = y_tit,
        hjust    = th1$h, vjust = 0.5,
        fontface = if ("titulo" %in% textos_negrita) "bold" else "plain",
        fontfamily = font_family,
        size     = size_titulo,
        colour   = color_titulo
      ) +
      cowplot::draw_label(
        label    = subtitulo %||% "",
        x        = th2$x, y = y_sub,
        hjust    = th2$h, vjust = 0.5,
        fontface = if ("subtitulo" %in% textos_negrita) "bold" else "plain",
        fontfamily = font_family,
        size     = size_subtitulo,
        colour   = color_subtitulo
      )

    caption_block <- cowplot::ggdraw() +
      cowplot::theme_nothing() +
      cowplot::draw_label(
        label    = nota_pie %||% "",
        x        = ch$x, y = 0.5,
        hjust    = ch$h, vjust = 0.5,
        fontface = if ("caption" %in% textos_negrita) "bold" else "plain",
        fontfamily = font_family,
        size     = size_nota_pie,
        colour   = color_nota_pie
      )

    # ------------------------------------------------------------
    # LEYENDA — espaciado vertical real SIN deformar key
    # ------------------------------------------------------------
    leg <- NULL
    if (isTRUE(mostrar_leyenda)) {

      tamano_key_cm <- suppressWarnings(as.numeric(tamano_key_cm))
      if (!is.finite(tamano_key_cm) || tamano_key_cm <= 0) tamano_key_cm <- 0.40

      espaciado_vertical_cm <- suppressWarnings(as.numeric(espaciado_vertical_cm))
      if (!is.finite(espaciado_vertical_cm) || espaciado_vertical_cm < 0) espaciado_vertical_cm <- 0.16

      p_for_leg <- p_panel +
        ggplot2::theme(
          legend.title = ggplot2::element_blank(),
          legend.text  = ggplot2::element_text(
            color = color_leyenda,
            size  = size_leyenda,
            family = font_family,
            face  = if ("leyenda" %in% textos_negrita) "bold" else "plain"
          ),

          legend.key.width  = grid::unit(tamano_key_cm, "cm"),
          legend.key.height = grid::unit(tamano_key_cm, "cm"),
          legend.key.spacing.y = grid::unit(espaciado_vertical_cm, "cm"),

          plot.margin = ggplot2::margin(0, 0, 0, 0)
        )

      if (leyenda_posicion == "abajo") {
        p_for_leg <- p_for_leg +
          ggplot2::theme(legend.position = "bottom") +
          ggplot2::guides(
            fill = ggplot2::guide_legend(
              ncol      = ncol_leyenda_bajo,
              byrow     = TRUE,
              reverse   = invertir_leyenda,
              keywidth  = grid::unit(tamano_key_cm, "cm"),
              keyheight = grid::unit(tamano_key_cm, "cm")
            )
          )
      } else {
        p_for_leg <- p_for_leg +
          ggplot2::theme(legend.position = "right") +
          ggplot2::guides(
            fill = ggplot2::guide_legend(
              reverse   = invertir_leyenda,
              keywidth  = grid::unit(tamano_key_cm, "cm"),
              keyheight = grid::unit(tamano_key_cm, "cm")
            )
          )
      }

      leg <- .pulso_leyenda_grob(p_for_leg)
    }

    panel_no_leg <- p_panel + ggplot2::theme(legend.position = "none")
    legend_block <- if (!is.null(leg)) cowplot::ggdraw(leg) else (cowplot::ggdraw() + cowplot::theme_nothing())

    if (leyenda_posicion == "derecha") {

      h_mid_r <- max(0.01, 1 - (canvas_h_title + canvas_h_caption) - canvas_pad_top)
      w_panel <- 1 - canvas_w_legend_right
      row_mid <- cowplot::plot_grid(
        .wrap_debug(panel_no_leg, "panel",
                    .guia_nota_pie(.canvas_w_in * w_panel, .canvas_h_in * h_mid_r,
                                   if (identical(tipo_pie, "donut")) donut_hole else 0),
                    frac_w = w_panel, frac_h = h_mid_r),
        .wrap_debug(legend_block, "leyenda", .guia_nota(size_leyenda),
                    frac_w = canvas_w_legend_right, frac_h = h_mid_r),
        nrow = 1,
        rel_widths = c(w_panel, canvas_w_legend_right)
      )

      p_final <- cowplot::plot_grid(
        .wrap_debug(title_block, "cabecera", .guia_nota(size_titulo),
                    frac_h = canvas_h_title, rotulo_derecha = TRUE),
        row_mid,
        .wrap_debug(caption_block, "pie", .guia_nota(size_nota_pie),
                    frac_h = canvas_h_caption, rotulo_derecha = TRUE),
        ncol = 1,
        rel_heights = c(canvas_h_title, h_mid_r, canvas_h_caption)
      )

    } else {

      h_leg <- if (isTRUE(mostrar_leyenda) && !is.null(leg)) {
        # La banda declarada asume 2 filas; con muchas categorias las filas
        # reales desbordaban e invadian el caption (B-H28). La banda crece
        # con las filas necesarias, con techo para no comerse el pie.
        filas_leg <- ceiling(nlevels(df$categoria) / max(1L, ncol_leyenda_bajo))
        min(0.34, max(canvas_h_legend_bottom, filas_leg * 0.055))
      } else {
        0.01
      }
      h_mid <- max(0.01, 1 - (canvas_h_title + h_leg + canvas_h_caption) - canvas_pad_top)

      p_final <- cowplot::plot_grid(
        .wrap_debug(title_block, "cabecera", .guia_nota(size_titulo),
                    frac_h = canvas_h_title, rotulo_derecha = TRUE),
        .wrap_debug(panel_no_leg, "panel",
                    .guia_nota_pie(.canvas_w_in, .canvas_h_in * h_mid,
                                   if (identical(tipo_pie, "donut")) donut_hole else 0),
                    frac_h = h_mid),
        .wrap_debug(legend_block, "leyenda", .guia_nota(size_leyenda),
                    frac_h = h_leg),
        .wrap_debug(caption_block, "pie", .guia_nota(size_nota_pie),
                    frac_h = canvas_h_caption, rotulo_derecha = TRUE),
        ncol = 1,
        rel_heights = c(canvas_h_title, h_mid, h_leg, canvas_h_caption)
      )
    }
  }

  # ---------------------------------------------------------------------------
  # 4) Exportación
  # ---------------------------------------------------------------------------
  attr(p_final, "pulso_title_lines") <- as.integer(title_lines)
  attr(p_final, "pulso_canvas_title_height") <- as.numeric(canvas_title_height_eff)
  attr(p_final, "pulso_espec") <- espec_pie
  attr(p_final, "pulso_pie_guias") <- if (isTRUE(mostrar_etiquetas_pct)) guias_pie
  p_final <- .calculos_nota_al_grafico(p_final, nota_pie_previa, nota_pie)
  if (exportar == "rplot") return(p_final)

  if (is.null(path_salida) || !nzchar(path_salida)) {
    stop("Debe especificar `path_salida` cuando `exportar` no es 'rplot'.", call. = FALSE)
  }

  if (exportar == "png") {
    ggplot2::ggsave(
      filename = path_salida,
      plot     = p_final,
      width    = ancho,
      height   = alto,
      dpi      = dpi,
      bg       = if (is.na(color_fondo)) "transparent" else color_fondo
    )
    return(invisible(p_final))
  }

  if (exportar == "word") {
    if (!requireNamespace("officer", quietly = TRUE)) stop("Para Word se requiere 'officer'.", call. = FALSE)
    if (!requireNamespace("rvg", quietly = TRUE))     stop("Para Word se requiere 'rvg'.", call. = FALSE)
    doc <- officer::read_docx()
    doc <- officer::body_add_par(doc, value = "", style = "Normal")
    doc <- officer::body_add_dml(doc, value = rvg::dml(ggobj = p_final), width = ancho, height = alto)
    print(doc, target = path_salida)
    return(invisible(p_final))
  }

  if (exportar == "ppt") {
    if (!requireNamespace("officer", quietly = TRUE) || !requireNamespace("rvg", quietly = TRUE)) {
      stop("Para PPT se requieren 'officer' y 'rvg'.", call. = FALSE)
    }
    doc <- officer::read_pptx()
    doc <- officer::add_slide(doc, layout = "Blank", master = "Office Theme")
    doc <- officer::ph_with(
      doc,
      value    = rvg::dml(ggobj = p_final, bg = "transparent"),
      location = officer::ph_location_fullsize()
    )
    print(doc, target = path_salida)
    return(invisible(p_final))
  }

  p_final
}


#' La respuesta del centro de la dona va primero en la espec, que es la que la lámina pone al centro y en la lectura
#' (recetario p70); la frase reemplaza su rótulo en el centro. Sin elegir, la espec queda como estaba.
#' @keywords internal
.pie_espec_centro <- function(espec, al_centro = NULL, frase_centro = NULL) {
  if (is.null(espec)) return(espec)
  elegido <- trimws(as.character(al_centro %||% "")[1])
  i <- if (nzchar(elegido %||% "")) match(elegido, espec$rotulos) else NA_integer_
  # Que el analista eligió qué resaltar: el panel sólo pone una cifra al centro de la dona si se la pidieron (revisión del
  # PPT v7 de CCSS: «no hay valor a resaltar»).
  if (!is.na(i)) espec$centro_elegido <- TRUE
  if (!is.na(i) && i > 1L) {
    orden <- c(i, setdiff(seq_along(espec$rotulos), i))
    for (k in c("rotulos", "valores", "cifras", "unidades", "n", "n_casos")) {
      if (length(espec[[k]]) == length(orden)) espec[[k]] <- espec[[k]][orden]
    }
  }
  frase <- trimws(as.character(frase_centro %||% "")[1])
  if (nzchar(frase %||% "")) { espec$frase_centro <- frase; espec$centro_elegido <- TRUE }
  espec
}
