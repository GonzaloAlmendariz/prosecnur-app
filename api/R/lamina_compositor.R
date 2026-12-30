# =============================================================================
# lamina_compositor.R — la lámina entera del recetario (ADR 0093, N1)
# =============================================================================
#
# El compositor posee la lámina: antetítulo con su barra navy, título, el bloque
# de la ranura, base y folio (`titulo()` y `pie()` de
# `docs/qa/motor-ppt-2026-10-06/herramientas/recetario.R:112-140`, estilo
# moderno), y la partición en «(cont.)» cuando el bloque no cabe.

#' Título de la lámina: barra navy al borde, antetítulo en versalitas y título coral
#' @keywords internal
.lam_titulo <- function(doc, titulo, ante = NULL, sub = NULL, avisar = TRUE, leyenda = NULL) {
  g <- .std_geom; ml0 <- g("margen_izq_borde"); ml <- g("margen_izq"); yt <- g("titulo_y")
  titulo <- .texto_espacio_duro(titulo); sub <- .texto_espacio_duro(sub)   # C6: «38 %» no se parte (texto_espacio_duro.R)
  if (isTRUE(avisar)) .lam_aviso_titulo(titulo, .lam_titulo_ancho())  # K12b: un título de más de dos líneas se avisa (lamina_avisos_lineas.R)
  lz <- .lam_lienzo()
  # La barra acompaña a un rótulo: una lámina sin título, antetítulo ni subtítulo no la dibuja sola (cierre con hallazgos
  # recién insertado, ADR 0135). El cuadro del título queda vacío y sin relleno: no se ve y la vista previa sigue
  # ubicando su ranura.
  hay_rotulo <- any(vapply(list(titulo, ante, sub), function(x) any(nzchar(trimws(as.character(x %||% "")))), logical(1)))
  color_ante <- if (!is.null(ante) && .lam_ante_es_subcapitulo(ante)) .std_color("coral") else .std_color("texto_suave")   # G8: subcapítulo sin lámina
  if (length(leyenda)) {   # G4: el antetítulo hace de leyenda (lamina_antetitulo_leyenda.R)
    .lam_txt_ante_leyenda(lz, ante, leyenda, ml, yt - 0.17, .lam_titulo_ancho(), 0.26, .std_pt("antetitulo"), color_ante)
  } else if (!is.null(ante) && nzchar(ante)) {
    .lam_txt(lz, toupper(ante), ml, yt - 0.17, 9, 0.26, .std_pt("antetitulo"), color_ante, bold = TRUE,
             nombre = "Antetitulo lamina")
  }
  tpt <- .lam_titulo_pt(titulo)   # más de cuatro líneas: achica hasta 16 pt (lamina_titulo_largo.R)
  n_lin <- max(1L, .lam_lineas_tinta(trimws(as.character(titulo %||% "")[1]), .lam_titulo_ancho(), tpt, TRUE))
  # Ítem 16 de la ronda 2 de CCSS (decisión de Gonzalo, 2026-12-03): un título de dos líneas sube unos 10 pt
  # (`titulo_sube_dos_lineas`, la revisora lo subió entre 3 y 14 pt). Con antetítulo no sube: lo pisaría.
  sin_ante <- !length(leyenda) && !(!is.null(ante) && nzchar(ante))
  sube <- if (n_lin == 2L && sin_ante) .std_valor("ppt", "geometria", "titulo_sube_dos_lineas") %||% 0 else 0
  aire_sub <- .lam_subtitulo_aire(titulo, sub)   # lamina_titulo_alto.R
  if (hay_rotulo) {   # con tres líneas o más, la barra llega al fin del título
    alto_barra <- max(if (is.null(sub)) 0.72 else 0.98 + aire_sub, if (n_lin >= 3L) 0.23 + n_lin * tpt * 1.2 / 72 else 0)
    .lam_caja(lz, ml0, yt - 0.12, 0.05, alto_barra, .std_color("azul"), nombre = "titulo:barra")
  }
  .lam_txt(lz, titulo, ml, yt + 0.06 - sube, .lam_titulo_ancho(), 0.5, tpt, .lam_titulo_color(), bold = TRUE, nombre = "Titulo lamina")   # lamina_titulo_color.R
  # P8: un título de dos o más líneas empuja el subtítulo lo que miden las líneas de más (lamina_titulo_alto.R).
  baja <- (n_lin - 1L) * tpt * 1.2 / 72
  if (!is.null(sub) && nzchar(sub)) .lam_txt(lz, sub, ml, yt + 0.55 + baja + aire_sub, .lam_titulo_ancho(), 0.4, .std_pt("subtitulo"), .std_color("azul"), nombre = "Subtitulo lamina")   # 18 pt azul, como Conta
  .lam_agrupar(doc, lz, nombre = "prosecnur:titulo")
}

#' Pie de la lámina: base en peso normal y folio a la derecha
#' @keywords internal
.lam_pie <- function(doc, base, folio) {
  g <- .std_geom; lz <- .lam_lienzo(); fin_base <- .std_comp("pie", "base_x")
  # La vista previa arma un mini-plan de una lámina y la corre a su lugar en el plan (K2, graficos_preview_lamina.R).
  desplazo <- getOption("prosecnur.lam_folio_desplazo", 0L)
  if (!is.null(folio) && desplazo != 0L) folio <- folio + desplazo
  der <- getOption("prosecnur.lam_base_derecha")
  if (!is.null(base)) base <- gsub("[«»]", "\"", base)   # comillas rectas en el pie, como en todo texto de la lámina (prueba DCI v5)
  if (!is.null(base) && nzchar(base) && is.numeric(der) && der > 0) {
    .lam_base_derecha_dibujar(lz, base, der)
  } else if (!is.null(base) && nzchar(base)) {
    negrita <- isTRUE(.std_comp("pie", "base_negrita")); x_b <- .std_comp("pie", "base_x"); w_b <- .std_comp("pie", "base_ancho")
    cj <- .lam_pie_caja(base, bold = negrita, w = w_b)   # más de dos líneas: sube sin salirse (lamina_pie_largo.R)
    .lam_txt(lz, base, x_b, cj$y, w_b, cj$h, cj$size, .lam_secundario()$color, bold = negrita, nombre = "Base lamina")   # texto secundario (lamina_inicio.R)
    fin_base <- x_b + min(w_b, .lam_ancho_tinta(base, cj$size, negrita) + 0.1)
  }
  if (!is.null(folio)) {   # en la línea de «Base:»; folio crudo: un panel a la derecha (tarjetas) no lo corre
    s <- .lam_secundario(); x_fin <- .std_valor("ppt", "geometria", "ancho") - .std_valor("ppt", "geometria", "margen_der")
    .lam_txt(lz, as.character(folio), x_fin - 0.6, .std_comp("pie", "base_y"), 0.6, 0.3, s$pt, s$color, align = "right", nombre = "Folio lamina")
    .lam_capitulo_dibujar(lz, x_fin - 0.1 - .lam_ancho_tinta(as.character(folio), s$pt), fin_base)   # opcional (lamina_pie_capitulo.R)
  }
  .lam_agrupar(doc, lz, nombre = "prosecnur:pie")
}

#' Láminas de un gráfico de escala, con su partición
#'
#' @param doc Documento `officer`.
#' @param espec Resultado de `preparar_escala()`.
#' @param folio Folio de la primera lámina (o `NULL` sin folio).
#' @return Lista con `doc` y `partes` (número de láminas agregadas).
#' @keywords internal
.lam_laminas_escala <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  # El documento officer se modifica en sitio: un folio perezoso (`length(doc) + 1L`) se evaluaría después del
  # primer add_slide y saldría corrido. Se fuerza antes de tocar el documento (verificador de N1).
  force(folio)
  .op_piso <- c(.grosor_piso_slot(espec$grosor_piso_cm), .lam_escala_ensanche_previa()); on.exit(options(.op_piso), add = TRUE)   # N1: piso del slot; ensanche justo
  .op_bajar <- options(prosecnur.lam_leyenda_bajar_in = espec$leyenda_bajar_in); on.exit(options(.op_bajar), add = TRUE)   # G8: "Mover leyenda" del slot
  # Un título de más de tres líneas baja la zona de datos antes de planear las partes (lamina_titulo_alto.R).
  .lam_con_titulo(c(titulo, .particion_titulo_cont(titulo)), sub = sub, {
  premisas <- .lam_escala_premisas(espec, negrita = !nzchar(sub %||% "")); en_filas <- .lam_escala_modo_filas(espec); encabezar <- length(premisas) == 1L
  .op_muchos <- .lam_escala_muchos_publicos(premisas); on.exit(options(.op_muchos), add = TRUE)   # ocho y nueve públicos en una premisa
  if (!en_filas) .lam_escala_ensanche_fijar(list(.lam_escala_bloque(espec, premisas)), encabezar)   # lamina_escala_ensanche_justo.R
  # Con fila Total o Bottom Two Box el recetario compone filas bajo cada pregunta (lámina 77); se parte por
  # bloques y, si hace falta, por filas repitiendo la Total (verificador de N2).
  partes <- .lam_escala_planear(espec, premisas, en_filas)   # lamina_cuantas.R
  .lam_aviso_partes(titulo, list(premisas), length(partes))
  arriba_ok <- !en_filas && .lam_escala_arriba_partes(espec, partes)   # v7.23, ítem 7: todas las partes con tarjetas, o ninguna
  for (k in seq_along(partes)) {
    doc <- officer::add_slide(doc, layout = layout, master = master)
    # El subtítulo sólo en la primera parte, bajo el título (recetario.R:122); el aviso del título, una vez por lámina.
    doc <- .lam_titulo(doc, if (k > 1) .particion_titulo_cont(titulo) else titulo, ante = ante, sub = if (k == 1L) sub else NULL, avisar = k == 1L)   # «(cont.)» una sola vez
    lz <- .lam_lienzo(); parte <- partes[[k]]
    tp <- if (en_filas) NULL else .lam_escala_tarjetas_parte(parte, espec)   # v7.23, ítems 7 y 12 (lamina_escala_premisa_arriba.R)
    op_tp <- if (!is.null(tp)) options(prosecnur.lam_reserva_derecha = tp$reserva, prosecnur.lam_leyenda_ancho_completo = FALSE) else list()
    tryCatch(
      if (en_filas) .lam_bloque_filas(lz, espec, parte) else if (isTRUE(tp$arriba) && arriba_ok) .lam_bloque_escala_arriba(lz, espec, parte) else
        .lam_escala_dibujar(lz, list(.lam_escala_bloque(espec, parte)), encabezar = encabezar, solo = length(partes) == 1L, titulo_lamina = c(titulo, sub)),
      finally = options(op_tp))
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:escala")
    doc <- .lam_pie(doc, if (en_filas) base else .lam_base_de_parte_escala(base, espec, partes, k), if (is.null(folio)) NULL else folio + k - 1L)
    doc <- por_lamina(doc)
  }
  list(doc = doc, partes = length(partes))
  })
}

#' Antetítulo de cada lámina del plan: la sección vigente, o el que declare la lámina
#'
#' En el recetario el antetítulo es el capítulo en que cae la lámina («CUERPO
#' ACADÉMICO»). Se toma del último separador de sección del plan; una lámina lo
#' puede fijar con `meta$antetitulo`.
#' @return Vector de caracteres del largo del plan (`NA` donde no hay).
#' @keywords internal
.lam_antetitulos <- function(plan) {
  vigente <- NA_character_; anuncio <- NULL
  secciones <- .lam_secciones_numeradas(plan)
  vapply(seq_along(plan), function(k) {
    slide <- plan[[k]]
    if (identical(slide$.slide_type, "section")) {
      t <- slide$slots$title %||% slide$title %||% NA_character_
      vigente <<- as.character(t)[1]
      # Subcapítulo sin lámina (G8, recetario 58): su primera lámina lo anuncia con «n.m  Título».
      info <- secciones[[k]]
      anuncio <<- if (identical(info$variante, "sin_lamina") && .lam_antetitulo_seccion_activo()) paste0(info$numero, "  ", vigente) else NULL
      return(as.character((slide$meta %||% list())$antetitulo %||% vigente)[1])
    }
    propio <- (slide$meta %||% list())$antetitulo
    if (is.null(propio) && !is.null(anuncio)) { a <- anuncio; anuncio <<- NULL; return(a) }
    as.character(propio %||% if (.lam_antetitulo_seccion_activo()) vigente else NA_character_)[1]   # lamina_antetitulo_seccion.R
  }, character(1))
}

#' ¿La lámina de un gráfico se compone con piezas nativas?
#'
#' Sí cuando el gráfico trae una especificación de escala con filas y la lámina
#' no pidió la ruta anterior (`meta$motor_nativo = FALSE`).
#' @keywords internal
.lam_compositor_aplica <- function(p, slide = NULL) {
  # Multilista: varios bloques de escala apilados (lamina_multilista.R), si cada bloque es nativo y cabe.
  ml <- attr(p, "pulso_multilista")
  if (!is.null(ml)) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_multilista_cabe(ml)))
  espec <- if (inherits(p, "ggplot")) attr(p, "pulso_espec") else NULL
  if (is.null(espec) && !is.null(.lam_bs_de(p))) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && .lam_barras_series_cabe(.lam_bs_de(p), p))   # varias series (lamina_barras_series.R)
  if (!is.null(.lam_cifra_sola_de(p))) return(!identical((slide$meta %||% list())$motor_nativo, FALSE))   # una sola cifra (lamina_cifra_sola.R)
  if (is.null(espec)) return(FALSE)
  if (identical(espec$tipo, "total_y_cruce")) return(.lam_total_y_cruce_aplica(espec, slide))   # total arriba y cruce abajo (lamina_total_y_cruce.R)
  if (.lam_dif_es(p)) return(!identical((slide$meta %||% list())$motor_nativo, FALSE))   # resumen de diferencias y hallazgos (lamina_resumen_diferencias.R)
  # N4: los gráficos de números son nativos cuando traen su especificación con grupos que dibujar.
  # N4: los gráficos de números son nativos cuando caben (rótulos, cifras, series que no se encimen); lo que no
  # cabe sigue por la ruta anterior (verificador de N4).
  if (espec$tipo %in% c("histograma", "numerico", "boxplot", "media_rango", "pesas", "serie2")) {
    return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && !is.null(.lam_numericos_laminas(espec)))   # filas u otra lámina si son muchos grupos (lamina_numericos_muchos.R)
  }
  # N5: el mapa de calor por cruce, si cabe (lamina_heatmap_cruce.R).
  if (identical(espec$tipo, "heatmap_dim")) {
    return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_heatmap_cabe(espec)))
  }
  # N6: los gráficos que siguen en ggplot van en la lámina del recetario.
  if (espec$tipo %in% .LAM_TIPOS_DESDE_MARCO) return(!identical((slide$meta %||% list())$motor_nativo, FALSE))   # serie, histograma por grupos y nube (lamina_desde_marco.R)
  if (identical(espec$tipo, "ggplot_marco")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && inherits(p, "ggplot"))
  # N6: mapas de cobertura (láminas 103, 105 y 106), si caben.
  if (identical(espec$tipo, "mapa")) {   # con el título y el subtítulo de la lámina: miden el alto que queda (catálogo, ronda 4)
    sl <- slide$slots %||% list(); txt <- function(x) { x <- if (inherits(x, "ppt_element_text")) x$text else x; if (is.character(x) && length(x)) x[1] }
    cabe <- isTRUE(.lam_mapa_cabe(espec, titulo = txt(sl$title %||% slide$title), sub = txt(sl$subtitle)))
    .lam_mapa_resultado_aviso_titulo(espec, cabe)   # el aviso sabe que fue el título (lamina_mapa_resultado.R)
    return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && cabe)
  }
  # N6: radar con tabla (lámina 90), si cabe.
  if (identical(espec$tipo, "radar")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_radar_cabe(espec, .lam_texto_plano((slide$slots %||% list())$title %||% slide$title), .lam_texto_plano((slide$slots %||% list())$subtitle))))
  # G16: la matriz de cuadrantes (lámina 91), si cabe.
  if (identical(espec$tipo, "cuadrantes")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_cuadrantes_cabe(espec)))
  # G11: la tabla sin radar (`p_tabla`, láminas 197/225), si cabe.
  if (identical(espec$tipo, "tabla")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_tabla_cabe(espec)))
  # Recetario p192–p194: pregunta filtro y subpregunta con su llave, si cabe.
  # La dependencia entre dos gráficos: con un lado sin pieza nativa va con su gráfico (respaldo), así que siempre se compone.
  if (identical(espec$tipo, "filtro_sub")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) &&
                                                    (isTRUE(.lam_filtro_sub_cabe(espec)) || (!is.null(espec$plot_filtro) && !is.null(espec$plot_sub))))
  # N6: torta y dona (láminas 69 y 70), si caben.
  if (identical(espec$tipo, "pie")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_circular_cabe(espec)))
  # N3: barras divergentes (lámina 71) y ranking con puntos (lámina 72), si caben.
  if (identical(espec$tipo, "divergentes")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && !is.null(.lam_divergentes_laminas(espec)))
  # ADR 0134: el contraste de públicos y el panorama del resumen ejecutivo, si caben.
  if (identical(espec$tipo, "contraste")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && .lam_contraste_cabe_avisa(espec))   # si no cabe, lo dice
  if (identical(espec$tipo, "panorama")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_panorama_cabe(espec)))
  # ADR 0135: fortalezas y alertas, y cobertura y participación, si caben.
  if (identical(espec$tipo, "fortalezas")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_fortalezas_cabe(espec)))
  if (.gn_es(espec)) return(!identical((slide$meta %||% list())$motor_nativo, FALSE))   # lamina_nuevos_piezas.R: siempre cabe, en una o más láminas
  if (grepl("^sintesis_", espec$tipo)) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && .lam_sintesis_cabe(espec))   # D3 (lamina_sintesis.R)
  if (identical(espec$tipo, "cobertura")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_cobertura_cabe(espec)))
  if (identical(espec$tipo, "cierre_hallazgos")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_cierre_hallazgos_cabe(espec)))
  if (identical(espec$tipo, "categorica") && identical(espec$forma, "lollipop")) {
    return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_lollipop_cabe(espec)))
  }
  # Pregunta de ordenamiento (lamina_ranking.R), si cabe.
  if (identical(espec$tipo, "ranking")) return(!identical((slide$meta %||% list())$motor_nativo, FALSE) && isTRUE(.lam_ranking_cabe(espec)))
  if (identical(espec$tipo, "categorica")) {
    # N3: la categórica de una serie (columnas, lámina 68) es nativa cuando tiene categorías que dibujar.
    # Va nativa si cabe en columnas o en barras; si no cabe en ninguna, sigue la ruta anterior (verificador de N3).
    if (identical((slide$meta %||% list())$motor_nativo, FALSE)) return(FALSE)
    # Se decide con la cabecera que tendrá al dibujarse (título de dos líneas con subtítulo), como `.lam_slide_1_nativa`.
    op_cab <- options(prosecnur.lam_desplazo_cabecera = .lam_cabecera_desplazo(.lam_texto_plano((slide$slots %||% list())$title %||% slide$title), .lam_texto_plano((slide$slots %||% list())$subtitle))); on.exit(options(op_cab), add = TRUE)
    return(.lam_dicotomia_cabe(espec, .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der")) ||
             !is.na(.lam_categorica_forma(espec)) || length(.lam_lista_partes(espec)) > 1L)
  }
  if (!identical(espec$tipo, "escala") || NROW(espec$filas) < 1L) return(FALSE)
  if (identical((slide$meta %||% list())$motor_nativo, FALSE)) return(FALSE)
  # Actores (lámina 217), fila Total y Bottom Two Box (lámina 77) ya son nativos (N2).
  TRUE
}

#' Compone una lámina de un gráfico de escala (p_slide_1_grafico) con el recetario
#'
#' La base de la lámina absorbe el pie: en el recetario la nota va en la misma
#' línea de la base, que es lo único que hay a la izquierda del folio.
#' @return Lista con `doc` y `partes`.
#' @keywords internal
.lam_compositor_slide_1 <- function(doc, p, titulo, subtitulo = NULL, base = NULL, pie = NULL,
                                    antetitulo = NULL, layout = "Graficos2", master = "Office Theme",
                                    por_lamina = function(doc) doc) {
  espec <- attr(p, "pulso_espec")
  texto <- function(x) if (is.null(x) || (is.character(x) && !nzchar(trimws(x[1])))) NULL else trimws(as.character(x)[1])
  base_txt <- paste(c(texto(base), texto(pie)), collapse = ". ")
  ante <- texto(antetitulo); if (!is.null(ante) && is.na(ante)) ante <- NULL
  # El folio se fija ANTES de agregar láminas: el documento officer se modifica en sitio y un argumento
  # perezoso `length(doc) + 1L` se evaluaba después del primer add_slide (folio corrido +1, verificador de N1).
  folio <- length(doc) + 1L
  .lam_laminas_escala(doc, espec, titulo = texto(titulo) %||% "", ante = ante, base = base_txt,
                      folio = folio, sub = texto(subtitulo), layout = layout, master = master,
                      por_lamina = por_lamina)
}

#' La rama `slide_1` del motor, en nativo (enganche de `reporte_ppt_plan`)
#'
#' Resuelve la base y la nota como la rama anterior (`reporte_plan_ppt.R`, rama
#' SLIDE_1: base manual o automática, nota del pie o del gráfico) y compone. Las
#' closures del motor llegan como argumentos.
#' @keywords internal
.lam_slide_1_nativa <- function(doc, p, slide, titulo, subtitulo, el_plot, presets, layout, master, antetitulo,
                                base_auto, nota_de, sin_base = FALSE, sin_pie = FALSE, por_lamina = function(doc) doc,
                                titulo_de_var = NULL) {
  # G4: una lámina apaga la leyenda en el antetítulo con `meta$leyenda_antetitulo = FALSE` (lamina_antetitulo_leyenda.R).
  if (identical((slide$meta %||% list())$leyenda_antetitulo, FALSE)) { op <- options(prosecnur.lam_leyenda_antetitulo = FALSE); on.exit(options(op), add = TRUE) }
  if (.lam_dif_es(p)) return(.lam_dif_slide_1(doc, p, slide, titulo, antetitulo, layout, master, por_lamina, sin_base))   # lamina_resumen_diferencias.R
  # Un título de dos líneas con subtítulo deja sin aire las cabeceras que suben sobre la zona (lamina_titulo_alto.R).
  op_cab <- options(prosecnur.lam_desplazo_cabecera = .lam_cabecera_desplazo(.lam_texto_plano(titulo), .lam_texto_plano(subtitulo))); on.exit(options(op_cab), add = TRUE)
  slots <- slide$slots %||% list()
  como_texto <- function(x) if (inherits(x, "ppt_element_text")) x$text else if (is.character(x)) x else NULL
  base <- if (isTRUE(sin_base)) NULL else como_texto(slots$base)
  if (!isTRUE(sin_base) && is.null(base)) {
    base <- base_auto(el = el_plot, sufijo_auto = presets$base$args$sufijo_auto %||% NULL,
                      formato = presets$base$args$formato %||% "Base: %s")
  }
  pie <- if (isTRUE(sin_pie)) NULL else como_texto(slots$footer)
  if (!isTRUE(sin_pie) && (is.null(pie) || !nzchar(trimws(as.character(pie)[1])))) {
    pie <- nota_de(p, el_plot$overrides$nota_pie %||% el_plot$nota_pie %||% NULL)
  }
  if (!is.null(attr(p, "pulso_multilista"))) {
    .multiapiladas_aviso_tope(sum(vapply(attr(p, "pulso_multilista")$bloques %||% list(), function(b) NROW(b$espec$filas), 0)))   # M1
    return(.lam_multilista_slide_1(doc, p, titulo, subtitulo, base, pie, antetitulo, layout = layout, master = master,
                                   por_lamina = por_lamina)$doc)
  }
  if (is.null(attr(p, "pulso_espec")) && !is.null(.lam_bs_de(p))) return(.lam_barras_series_slide_1(doc, p, titulo, antetitulo, base, pie, subtitulo, layout, master, por_lamina))   # lamina_barras_series.R
  espec <- .lam_con_estilo_dicotomia(attr(p, "pulso_espec"), el_plot)   # el slot pide el estilo de la dicotómica
  espec <- .lam_espec_menor_uno(espec)   # U5: «0%» con casos se escribe «<1%» (lamina_cifra_menor_uno.R)
  espec <- .lam_espec_con_tamanos(espec, el_plot)   # los tamaños que declara el gráfico (lamina_tamanos_declarados.R)
  base_var <- .lam_base_visible(el_plot)   # "default" y la tabla repetida no se nombran (graficos_base_tabla_repetida.R)
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  # La base de una categórica viaja en la nota del gráfico (su caption en la ruta anterior).
  if (!isTRUE(sin_base) && is.null(texto(base)) && is.null(texto(pie))) base <- texto(espec$nota)
  # El pie automático nombra al público de la variable («estudiantes$p19» → «Base: 242 estudiantes»), no «242 respuestas» junto a una
  # etiqueta que ya dice «242 estudiantes» (Renzo, informe Arte v3, PPT 40, 42 y 48). Solo cambia el nombre, no el número; una base
  # escrita en la lámina se respeta tal cual.
  if (!isTRUE(sin_base) && is.null(como_texto(slots$base)) && any(grepl("$", el_plot$var %||% "", fixed = TRUE)) && nzchar(base_var) && !is.null(texto(base))) {
    base <- .lam_base_con_publico(texto(base), base_var)   # CCSS-15: también el pie sin sufijo (graficos_base_pie_forma.R)
  }
  op_der <- .lam_base_derecha_fijar(slide, .lam_unir_base(texto(base), texto(pie)), p); on.exit(options(op_der), add = TRUE)   # base a la derecha (formato)
  if (!is.null(.lam_cifra_sola_de(p))) {   # una sola cifra (lamina_cifra_sola.R)
    return(.lam_laminas_cifra_sola(doc, .lam_cifra_sola_de(p), texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie)),
                                   folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "heatmap_dim")) {   # el mapa de calor por cruce (lamina_heatmap_cruce.R)
    comunes <- list(doc = doc, espec = espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                    base = paste(c(texto(base), texto(pie)), collapse = ". "), folio = length(doc) + 1L, sub = texto(subtitulo),
                    layout = layout, master = master, por_lamina = por_lamina)
    o <- do.call(.lam_laminas_heatmap_dim, comunes)
    return(o$doc)
  }
  if (espec$tipo %in% c("histograma", "numerico", "boxplot", "media_rango", "pesas", "serie2")) {
    # Los gráficos de números (láminas 79-87): el público de la base nombra los casos («22 estudiantes»).
    unidad <- if (any(grepl("$", el_plot$var %||% "", fixed = TRUE)) && nzchar(base_var)) base_var else "respuestas"
    # El pie automático dice el mismo público que las filas: «Base: 178 egresados», no «178 respuestas» sobre filas de
    # «91 egresados» (Gonzalo, 2026-10-15). Una base escrita en la lámina se respeta tal cual.
    if (!isTRUE(sin_base) && is.null(como_texto(slots$base)) && !identical(unidad, "respuestas") && !is.null(texto(base))) {
      base <- .lam_base_con_publico(texto(base), unidad)
    }
    # La unidad del valor («años») sale de la etiqueta de la variable, no de una constante.
    etiqueta_var <- if (is.function(titulo_de_var) && !is.null(el_plot$var)) tryCatch(.plan_titulo_corto(titulo_de_var, el_plot), error = function(e) NULL)
    unidad_valor <- .unidad_de_etiqueta(etiqueta_var %||% "")
    # Una sola fuente para la unidad (la etiqueta del instrumento): el histograma reescribe su mediana con ella, y
    # sobre la edad la caja y media y rango llevan el encabezado del eje del recetario («Edad, en años»).
    if (identical(espec$tipo, "histograma") && nzchar(unidad_valor) && is.finite(espec$mediana %||% NA_real_)) {
      espec$texto_mediana <- sprintf("Mediana: %s %s", .cifra_mediana(espec$mediana, espec$enteros %||% FALSE), unidad_valor)
    }
    # Sin unidad de edad, el eje dice lo que mide con la etiqueta corta de la pregunta («Meses hasta conseguir el primer
    # empleo»): un eje de números sin nombre no se lee (Gonzalo, 2026-10-15, media y rango «muy simplón»).
    encabezado_eje <- if (identical(unidad_valor, "años")) "Edad, en años" else if (nzchar(etiqueta_var %||% "")) etiqueta_var else NULL
    laminas <- .lam_numericos_laminas(espec) %||% list(espec)
    for (z in seq_along(laminas)) {
      espec <- laminas[[z]]
      comunes <- list(doc = doc, espec = espec, titulo = (if (z == 1L) texto(titulo) else .particion_titulo_cont(texto(titulo))) %||% "", ante = texto(antetitulo),
                      base = paste(c(texto(base), texto(pie)), collapse = ". "), folio = length(doc) + 1L, sub = texto(subtitulo),
                      layout = layout, master = master, por_lamina = por_lamina)
      o <- switch(espec$tipo,
        histograma = do.call(.lam_laminas_histograma, comunes),
        numerico = do.call(.lam_laminas_numerico, c(comunes, list(unidad_n = unidad, encabezado = espec$etiqueta))),
        boxplot = do.call(.lam_laminas_boxplot, c(comunes, list(unidad = unidad_valor, encabezado = encabezado_eje))),
        media_rango = do.call(.lam_laminas_media_rango, c(comunes, list(unidad_n = unidad, encabezado = encabezado_eje))),
        pesas = do.call(.lam_laminas_pesas, c(comunes, list(unidad_n = unidad))),
        serie2 = do.call(.lam_laminas_serie2, comunes))
      doc <- o$doc
    }
    return(doc)
  }
  if (identical(espec$tipo, "total_y_cruce")) {   # total arriba y cruce abajo (lamina_total_y_cruce.R)
    return(.lam_laminas_total_y_cruce(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie)),
                                      folio = length(doc) + 1L, layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (espec$tipo %in% .LAM_TIPOS_DESDE_MARCO) return(.lam_laminas_desde_marco(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie), espec$lectura), folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  if (identical(espec$tipo, "ggplot_marco")) {
    return(.lam_laminas_ggplot(doc, p, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                               base = .lam_unir_base(texto(base), texto(pie), espec$lectura), folio = length(doc) + 1L, sub = texto(subtitulo),
                               layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "mapa")) {
    return(.lam_laminas_mapa(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                             base = .lam_unir_base(texto(base), texto(pie)), folio = length(doc) + 1L, sub = texto(subtitulo),
                             layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "cuadrantes")) {
    return(.lam_laminas_cuadrantes(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                   base = .lam_unir_base(texto(base), texto(pie)), folio = length(doc) + 1L, sub = texto(subtitulo),
                                   layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "tabla")) {
    return(.lam_laminas_tabla(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                              base = .lam_unir_base(texto(base), texto(pie)), folio = length(doc) + 1L, sub = texto(subtitulo),
                              layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "radar")) {
    return(.lam_laminas_radar(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                              base = .lam_unir_base(texto(base), texto(pie)), folio = length(doc) + 1L, sub = texto(subtitulo),
                              layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "filtro_sub")) {
    unidad <- if (any(grepl("$", el_plot$var %||% "", fixed = TRUE)) && nzchar(base_var)) base_var else "respuestas"
    return(.lam_laminas_filtro_sub(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                   base = paste(c(texto(base), texto(pie)), collapse = ". "), folio = length(doc) + 1L,
                                   sub = texto(subtitulo), unidad_n = unidad, layout = layout, master = master,
                                   por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "pie")) {
    unidad <- if (any(grepl("$", el_plot$var %||% "", fixed = TRUE)) && nzchar(base_var)) base_var else "respuestas"
    f <- if (identical(espec$forma, "pie")) .lam_laminas_dona_grande else .lam_laminas_dona
    return(f(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = paste(c(texto(base), texto(pie)), collapse = ". "),
             folio = length(doc) + 1L, sub = texto(subtitulo), unidad_n = unidad, layout = layout, master = master, por_lamina = por_lamina,
             rotulo_centro = espec$frase_centro)$doc)
  }
  # La base por grupo del contraste y de las fortalezas, y el denominador y la regla de la escala del resumen, viajan en
  # `note_outside` para el respaldo; la lámina nativa los escribe desde su espec, así que como nota del pie no se repiten
  # (queda la nota que declare la lámina).
  if ((espec$tipo %in% c("contraste", "fortalezas") || (identical(espec$tipo, "divergentes") && identical(espec$estilo, "resumen"))) &&
      !is.null(texto(attr(p, "note_outside", exact = TRUE))) &&
      startsWith(texto(pie) %||% "", texto(attr(p, "note_outside", exact = TRUE)))) pie <- texto(el_plot$overrides$nota_pie %||% el_plot$nota_pie)
  if (espec$tipo %in% c("contraste", "panorama")) {   # ADR 0134 (lamina_contraste.R)
    # La base del contraste es la de cada grupo, en el pie (abajo a la izquierda): la automática de la encuesta entera
    # («Base: 300») no describe a ningún grupo y se descarta; una base escrita en la lámina se respeta.
    if (identical(espec$tipo, "contraste") && !is.null(espec$nota_base) && is.null(como_texto(slots$base))) base <- NULL
    f <- if (identical(espec$tipo, "contraste")) .lam_laminas_contraste else .lam_laminas_panorama
    return(f(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie)),
             folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "cierre_hallazgos")) {   # ADR 0135: las cifras vienen de otras láminas; la base, sólo si se escribe
    return(.lam_laminas_cierre_hallazgos(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                         base = .lam_unir_base(texto(como_texto(slots$base)), texto(pie)), folio = length(doc) + 1L,
                                         sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (.gn_es(espec)) {   # gráficos por público y por opción (lamina_nuevos_piezas.R)
    return(.lam_laminas_gn(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie)),
                           folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (grepl("^sintesis_", espec$tipo)) {   # D3 (lamina_sintesis.R)
    return(.lam_laminas_sintesis(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie)),
                                 folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (espec$tipo %in% c("fortalezas", "cobertura")) {   # ADR 0135 (lamina_fortalezas.R, lamina_cobertura.R)
    # La base es la del público (fortalezas) o la de cada público (cobertura): la automática de la encuesta entera se
    # descarta y una base escrita en la lámina se respeta.
    if (is.null(como_texto(slots$base))) base <- NULL
    f <- if (identical(espec$tipo, "fortalezas")) .lam_laminas_fortalezas else .lam_laminas_cobertura
    return(f(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_unir_base(texto(base), texto(pie)),
             folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "divergentes")) {
    return(.lam_laminas_divergentes(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                    base = paste(c(texto(base), texto(pie)), collapse = ". "), folio = length(doc) + 1L, sub = texto(subtitulo),
                                    layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "ranking")) {   # pregunta de ordenamiento (lamina_ranking.R); el recorte va en el pie
    return(.lam_laminas_ranking(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                base = paste(c(texto(base), texto(pie), texto(espec$nota)), collapse = ". "), folio = length(doc) + 1L,
                                sub = texto(subtitulo), layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (identical(espec$tipo, "categorica") && identical(espec$forma, "lollipop")) {
    # Ranking con puntos (lámina 72). El encabezado sobre los puntos lo escribe el analista; el motor no pone uno de
    # fábrica (Gonzalo, 2026-10-29: «% de encuestados que marcó cada opción» deja de salir por defecto).
    # La nota del recorte («Se muestran 5 de 12 categorías.») va siempre en el pie, junto a la base.
    return(.lam_laminas_lollipop(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                 base = paste(c(texto(base), texto(pie), texto(espec$nota_recorte)), collapse = ". "), folio = length(doc) + 1L, sub = texto(subtitulo),
                                 encabezado = .lam_lista_encabezado(espec, el_plot),
                                 layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  if (.lam_dicotomia_cabe(espec, .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der"))) {
    # Dos categorías que reparten el 100 % de un público: la dicotomía partida a todo el ancho (lámina 74). La
    # pregunta encabeza el panel cuando la lámina tiene su propio título; si no, el título ya es la pregunta.
    pregunta <- if (!is.null(slide$title)) .lam_pregunta_dicotomia(el_plot, titulo_de_var, espec)   # lamina_pregunta_dicotomia.R
    # B6 (CCSS 2026, láminas 73 y 78): la pregunta que ya es el título de la lámina no se repite encima de la barra.
    if (.lam_mismo_texto(pregunta, texto(titulo))) pregunta <- NULL
    n_pub <- .espec_n_base(espec)
    publico <- .lam_dicotomia_publico(n_pub, base_var, el_plot$var, el_plot$overrides, espec)
    return(.lam_laminas_dicotomia(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), pregunta = pregunta,
                                  publico = publico, base = paste(c(texto(base), texto(pie)), collapse = ". "),
                                  folio = length(doc) + 1L, sub = texto(subtitulo), layout = layout, master = master,
                                  por_lamina = por_lamina,
                                  vertical = identical((el_plot$overrides %||% list())$orientacion_dicotomica, "vertical"),
                                  actor = .crc_mayuscula_inicial(base_var))$doc)   # rótulo de fila de la Sí/No como escala
  }
  if (identical(espec$tipo, "categorica") && isTRUE(espec$lista)) {   # lista en barras (lamina_lollipop.R); el recorte va en el pie
    partes <- .lam_lista_partes(espec); folio <- length(doc)
    for (z in seq_along(partes)) doc <- .lam_laminas_categorica(doc, partes[[z]], if (z == 1L) texto(titulo) %||% "" else .particion_titulo_cont(texto(titulo) %||% ""),
      ante = texto(antetitulo), base = paste(c(texto(base), texto(pie), texto(espec$nota_recorte)), collapse = ". "), folio = folio + z, sub = texto(subtitulo),
      forma = "barras", encabezado = .plan_tt_encabezado(el_plot) %||% .lam_lista_encabezado(espec, el_plot), layout = layout, master = master, por_lamina = por_lamina)$doc
    return(doc)
  }
  if (identical(espec$tipo, "categorica")) {
    # La pregunta categórica va en columnas (lámina 68); «N estudiantes» nombra al público de la base.
    unidad <- if (any(grepl("$", el_plot$var %||% "", fixed = TRUE)) && nzchar(base_var)) base_var else "respuestas"
    # La agrupada de una serie va en barras horizontales (lámina 73); en selección múltiple (los porcentajes
    # suman más de 100) lleva el encabezado del recetario.
    forma <- .lam_categorica_forma(espec, if (identical(el_plot$.element_type, "barras_agrupadas")) "barras" else "columnas") |> .lam_categorica_forma_o_barras()
    multiple <- sum(espec$valores) > 1.02
    return(.lam_laminas_categorica(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo),
                                   base = paste(c(texto(base), texto(pie)), collapse = ". "), folio = length(doc) + 1L,
                                   sub = texto(subtitulo), forma = forma, unidad_n = unidad,
                                   encabezado = .plan_tt_encabezado(el_plot),   # TXT-20; sin encabezado de fábrica en opción múltiple (Gonzalo, 2026-10-29)
                                   layout = layout, master = master, por_lamina = por_lamina)$doc)
  }
  # Una batería de afirmaciones se ordena por Top Two Box (lámina 221); los niveles de un cruce no.
  if (identical(el_plot$.element_type, "barras_multiapiladas") && identical(el_plot$modo %||% "var", "var")) {
    espec <- .espec_ordenar_filas(espec, el_plot)
  }
  if (identical(el_plot$.element_type, "barras_multiapiladas")) {   # M1; una sola premisa por públicos admite nueve
    gid <- espec$filas$grupo_id[!(espec$filas$es_total %in% TRUE)]
    .multiapiladas_aviso_tope(length(gid), if (length(gid) && !anyNA(gid)) length(unique(gid)) else NA_integer_)
  }
  # Con fila Total o Bottom Two Box la pregunta encabeza el bloque (lámina 77) cuando la lámina tiene su
  # propio título; si no lo tiene, su título ya es la pregunta y no se repite.
  if (.lam_escala_modo_filas(espec) && !is.null(slide$title) && is.function(titulo_de_var) && !is.null(el_plot$var)) {
    espec$pregunta <- tryCatch(as.character(.plan_titulo_corto(titulo_de_var, el_plot))[1], error = function(e) NULL)
    # La apilada sola en filas (Bottom Two Box con la premisa corta, decisión «2c»): si la pregunta es su único
    # rótulo, no se escribe dos veces.
    if (NROW(espec$filas) == 1L && identical(trimws(espec$pregunta %||% ""), trimws(as.character(espec$filas$rotulo[1])))) espec$pregunta <- NULL
  }
  # Una afirmación de un solo público: el recetario la encabeza con la pregunta y nombra al público junto a
  # la barra («Estudiantes · 172 respuestas», lámina 216). El público es la base de la variable
  # («estudiantes$p16_6»).
  # En filas (Bottom Two Box con la premisa corta, decisión «2c») el criterio es el mismo: la premisa encabeza como
  # pregunta y la fila lleva el público con sus respuestas a la izquierda de la barra. La forma se decide antes de
  # cambiar el rótulo, con la premisa.
  # R8-11 (ola 2): con cruce, la fila única es un GRUPO del cruce (lo que dejó `excluir_grupos`), no la afirmación de un
  # público: se rotula con su grupo («Tiempo parcial por asignaturas (TPA)»), no con el público («Docentes»).
  con_cruce <- any(nzchar(trimws(as.character(unlist(el_plot$cruces %||% (el_plot$overrides %||% list())$cruces %||% character(0))))))
  un_publico <- NROW(espec$filas) == 1L && all(is.na(espec$filas$grupo_id)) && any(grepl("$", el_plot$var %||% "", fixed = TRUE)) && nzchar(.lam_publico_de_elemento(el_plot)) && !con_cruce
  publico <- .lam_publico_de_elemento(el_plot)   # el servicio que declara el plan del repeat (graficos_repeat_servicio_rotulos.R)
  publico <- paste0(toupper(substr(publico, 1, 1)), substr(publico, 2, nchar(publico)))
  if (un_publico && .lam_escala_modo_filas(espec)) {
    espec$pregunta <- as.character(espec$filas$rotulo[1])
    espec$filas$rotulo <- publico
    espec$filas_respuestas <- TRUE
  } else if (un_publico) {
    espec$filas$grupo_id <- if (nzchar(base_var)) base_var else publico
    espec$filas$grupo_titulo <- espec$filas$rotulo
    espec$filas$rotulo <- publico
  }
  attr(p, "pulso_espec") <- espec
  # Las letras de significancia llevan su nota sobre «Base:» (lamina_nota_significancia.R).
  .lam_con_nota_sig(.lam_nota_sig_de(p), por_lamina, function(por_lamina) {
    .lam_compositor_slide_1(doc, p, titulo, subtitulo, base, pie, antetitulo, layout = layout, master = master,
                            por_lamina = por_lamina)$doc
  })
}

#' ¿La lámina de varios gráficos se compone con piezas nativas?
#'
#' Sí cuando cada gráfico trae una especificación de escala, ninguno pide filas con Total o Bottom Two Box
#' (piezas de la lámina de un gráfico), todos comparten la escala (una sola leyenda) y cada panel cabe sobre
#' la leyenda con la barra mínima.
#' @keywords internal
.lam_compositor_aplica_paneles <- function(ps, slide = NULL, tipo = "p_slide_2_graficos") {
  if (identical((slide$meta %||% list())$motor_nativo, FALSE)) return(FALSE)
  especs <- lapply(ps, function(p) if (inherits(p, "ggplot")) attr(p, "pulso_espec") else NULL)
  if (any(vapply(especs, is.null, TRUE))) return(FALSE)
  if (!all(vapply(especs, function(e) identical(e$tipo, "escala") && NROW(e$filas) >= 1L && !.lam_escala_en_filas(e), TRUE))) return(FALSE)
  if (!.lam_paneles_misma_escala(especs)) return(FALSE)
  if (any(vapply(especs, .lam_panel_con_bloques, TRUE))) return(FALSE)   # varias afirmaciones por público: la mixta las escribe (lamina_panel_grupos.R)
  # La apilada mide con su propia geometría: los bloques van uno bajo otro (verificador de N2).
  if (identical(tipo, "p_slide_2_graficos_vertical")) return(isTRUE(.lam_vertical_geo(especs)$cabe))
  disp <- (.std_geom("leyenda_y") - 0.1) - (.std_geom("zona_datos_y0") + 0.8)
  # Cada fila pide el piso de panel (0,66 cm, como Contabilidad) más el aire de una cifra chica: con 6 públicos, el tope
  # de un estudio, cabe (0,645 in por fila); con más, la lámina va por la ruta anterior.
  piso_fila <- .std_piso_panel_in() + .std_geom("aire_cifra_chica")
  all(vapply(especs, function(e) disp / NROW(e$filas) >= piso_fila, TRUE))
}

#' La rama `slide_2` del motor, en nativo (enganche de `reporte_ppt_plan`)
#' @keywords internal
.lam_slide_paneles_nativa <- function(doc, ps, els, slide, titulo, presets, layout, master, antetitulo, base_auto, nota_de,
                                      por_lamina = function(doc) doc, titulo_de_var = NULL, tipo = "p_slide_2_graficos") {
  slots <- slide$slots %||% list()
  como_texto <- function(x) if (inherits(x, "ppt_element_text")) x$text else if (is.character(x)) x else NULL
  base <- como_texto(slots$base)
  migrada <- .base_por_grafico_migrada(slide)
  mostrados <- lapply(ps, function(p) as.character(attr(p, "pulso_espec")$filas$rotulo))
  els_base <- .base_exclusiones_de_lamina(els, mostrados)$els   # la exclusión de un panel que el otro muestra no es de la lámina
  # Población migrada: el panel nativo no lleva la base de su gráfico, así que el pie nombra la de cada uno (la nota
  # al pie que le puso `.base_por_grafico_si`), sin repetir la misma.
  if (is.null(base) && migrada) base <- paste(.lam_bases_sin_repetir(unlist(lapply(els, function(el) el$overrides$nota_pie))), collapse = ". ")
  if (is.null(base)) base <- base_auto(els = els_base, sufijo_auto = presets$base$args$sufijo_auto %||% NULL,
                                        formato = presets$base$args$formato %||% "Base: %s")
  nota <- como_texto(slots$right_text)
  if ((is.null(nota) || !nzchar(trimws(nota[1]))) && !migrada) {
    nota <- nota_de(ps[[1]], els[[1]]$overrides$nota_pie %||% els[[1]]$nota_pie %||%
                      nota_de(ps[[2]], els[[2]]$overrides$nota_pie %||% els[[2]]$nota_pie %||% NULL))
    nota <- .base_exclusiones_de_lamina(els, mostrados, nota)$nota
  }
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  if (grepl("(sin ", texto(base) %||% "", fixed = TRUE)) nota <- sub("Excluye (el|los) grupos? [^.]*\\.?", "", texto(nota) %||% "")   # ya va pegada a su lado (.base_rotulo_de_elemento)
  base_txt <- paste(c(texto(base), texto(nota)), collapse = ". ")
  preguntas <- lapply(els, function(el) {
    texto(el$overrides$titulo) %||% texto(el$title_slide) %||%
      (if (is.function(titulo_de_var) && !is.null((el <- .gn_con_pregunta(el))$var)) texto(tryCatch(.plan_titulo_corto(titulo_de_var, el), error = function(e) NULL))) %||% ""
  })
  especs <- lapply(seq_along(ps), function(k) {
    e <- .lam_con_estilo_dicotomia(attr(ps[[k]], "pulso_espec"), els[[k]])
    if (identical(els[[k]]$.element_type, "barras_multiapiladas") && identical(els[[k]]$modo %||% "var", "var")) e <- .espec_ordenar_filas(e, els[[k]])
    e
  })
  ante <- texto(antetitulo)
  .lam_laminas_paneles(doc, especs, preguntas, tipo = tipo, titulo = texto(titulo) %||% "", ante = ante, sub = texto(como_texto(slots$subtitle)), base = base_txt,
                       folio = length(doc) + 1L, layout = layout, master = master, por_lamina = por_lamina)
}

#' La lámina lleva su antetítulo para los renderers que viven fuera de `reporte_ppt_plan`
#' @keywords internal
.lam_con_antetitulo <- function(slide, antetitulo) {
  if (!is.null(antetitulo) && length(antetitulo) && !is.na(antetitulo[1]) && is.null((slide$meta %||% list())$antetitulo)) {
    slide$meta <- utils::modifyList(slide$meta %||% list(), list(antetitulo = as.character(antetitulo)[1]))
  }
  slide
}

#' Láminas de composición del recetario compuestas en nativo (`.composicion_render`)
#'
#' Hoy `graficos_2_vertical` (lámina 142). Devuelve el documento o `NULL` si el tipo aún no es nativo.
#' @keywords internal
.lam_composicion_nativa <- function(doc, stype, rendered, els, slide, titulo_de_var = NULL) {
  if (!identical(stype, "graficos_2_vertical")) return(NULL)
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  slots <- slide$slots %||% list()
  base <- if (is.character(slots$base)) texto(slots$base) else if (inherits(slots$base, "ppt_element_text")) texto(slots$base$text) else NULL
  if (is.null(base)) {
    # `.base_por_grafico` deja la base de cada gráfico en su nota al pie (reporte_plan_base_por_grafico.R).
    bases <- unique(unlist(lapply(els, function(el) texto(el$overrides$nota_pie %||% NULL))))
    base <- if (length(bases)) .lam_bases_unir(bases) else NULL   # Q5: «Base: 115 docentes y 279 estudiantes»
  }
  preguntas <- lapply(els, function(el) {
    texto(el$overrides$titulo) %||% texto(el$title_slide) %||%
      (if (is.function(titulo_de_var) && !is.null((el <- .gn_con_pregunta(el))$var)) texto(tryCatch(.plan_titulo_corto(titulo_de_var, el), error = function(e) NULL))) %||% ""
  })
  especs <- lapply(seq_along(rendered), function(k) {
    e <- attr(rendered[[k]], "pulso_espec")
    if (identical(els[[k]]$.element_type, "barras_multiapiladas") && identical(els[[k]]$modo %||% "var", "var")) e <- .espec_ordenar_filas(e, els[[k]])
    e
  })
  .lam_laminas_vertical(doc, especs, preguntas, titulo = texto(slots$title %||% slide$title) %||% "",
                        ante = texto((slide$meta %||% list())$antetitulo), base = base, folio = length(doc) + 1L)
}


#' El texto de una lámina narrativa: la etiqueta y el texto en un bloque, como la ruta anterior
#' @keywords internal
.lam_narrativo_texto <- function(slots) {
  limpio <- function(x) if (is.null(x) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  partes <- c(limpio(slots$tag), limpio(slots$text))
  if (length(partes)) paste(partes, collapse = "\n") else NULL
}

#' Geometría de la narrativa sobre un gráfico (lámina 124): franja a todo el ancho desde la zona de datos − 0.2, a 15 pt,
#' y la zona de datos baja su alto + 0.1
#' @keywords internal
.lam_narrativa_geo <- function(texto, sobre = -0.2, aire = 0.35) {
  # 0.35 de aire y no 0.1: lo que las láminas cuelgan sobre su zona de datos —el encabezado «% de encuestados que
  # marcó cada opción», el rótulo del indicador— va en zona − 0.25 y caía dentro de la franja (verificador de N7).
  g_ <- .std_geom; ml <- g_("margen_izq"); w <- g_("ancho") - ml - g_("margen_der")
  yt <- .std_valor("ppt", "geometria", "zona_datos_y0"); y <- yt + sobre; h <- .lam_narrativa_alto(texto, w)
  list(x = ml, y = y, w = w, h = h, lineas = .lam_narrativa_lineas(texto, w), desplazo = y + h + aire - yt)
}

#' Geometría de la narrativa sobre dos gráficos (lámina 136): franja desde la zona de datos − 0.05 y los paneles a 0.3
#' @keywords internal
.lam_narrativa2_geo <- function(texto) .lam_narrativa_geo(texto, sobre = -0.05, aire = 0.3)

#' ¿La lámina de dos gráficos con narrativa va en nativo? Los dos paneles van lado a lado (diseño `graficos_2` de las
#' mixtas) en el alto que deja la narrativa.
#' @keywords internal
.lam_narrativo2_aplica <- function(pL, pR, elL, elR, slide, titulo_de_var = NULL) {
  if (identical((slide$meta %||% list())$motor_nativo, FALSE)) return(FALSE)
  texto <- .lam_narrativo_texto(slide$slots %||% list())
  dy <- if (is.null(texto)) 0 else .lam_narrativa2_geo(texto)$desplazo
  if (!is.null(texto) && .lam_narrativa2_geo(texto)$lineas > 3) return(FALSE)   # a lo más tres líneas
  isTRUE(.lam_con_desplazo(dy, .lam_compositor_aplica_mixta(list(pL, pR), slide, "graficos_2", list(elL, elR), titulo_de_var)))
}

#' La rama `slide_2_narrativo` del motor, en nativo: la narrativa arriba y los dos paneles debajo
#' @keywords internal
.lam_slide_narrativo2_nativa <- function(doc, pL, pR, elL, elR, slide, titulo, antetitulo, base, titulo_de_var = NULL) {
  texto <- .lam_narrativo_texto(slide$slots %||% list())
  s2 <- .lam_con_antetitulo(slide, antetitulo); s2$slots$title <- titulo %||% s2$slots$title
  if (is.null(texto)) return(.lam_composicion_mixta(doc, "graficos_2", list(pL, pR), list(elL, elR), s2, titulo_de_var, base = base))
  G <- .lam_narrativa2_geo(texto)
  doc <- .lam_con_desplazo(G$desplazo, .lam_composicion_mixta(doc, "graficos_2", list(pL, pR), list(elL, elR), s2, titulo_de_var, base = base))
  lz <- .lam_lienzo(); .lam_narrativa(lz, texto, G$x, G$y, G$w, G$h)
  .lam_agrupar(doc, lz, nombre = "prosecnur:narrativa")
}

#' Evalúa `expr` con la zona de datos bajada `dy` pulgadas (ver `.std_geom`)
#' @keywords internal
.lam_con_desplazo <- function(dy, expr) {
  viejo <- options(prosecnur.lam_desplazo = dy); on.exit(options(viejo), add = TRUE)
  force(expr)
}

#' ¿La lámina narrativa va en nativo? Los mapas llevan su narrativa en el panel (103, 105); cualquier otro gráfico
#' nativo la lleva arriba, con filete coral (124), si su lámina cabe en el alto que queda.
#' @keywords internal
.lam_narrativo_aplica <- function(p, slide) {
  espec <- attr(p, "pulso_espec")
  if (is.null(espec) || identical((slide$meta %||% list())$motor_nativo, FALSE)) return(FALSE)
  texto <- .lam_narrativo_texto(slide$slots %||% list())
  if (identical(espec$tipo, "mapa")) {
    # La narrativa va en el panel (103, 105); si ahí no cabe —la vista general con su lista larga—, en franja arriba.
    if (isTRUE(.lam_mapa_cabe(espec, texto))) return(TRUE)
    if (is.null(texto)) return(FALSE)
    G <- .lam_narrativa_geo(texto)
    return(G$lineas <= 3 && isTRUE(.lam_con_desplazo(G$desplazo, .lam_mapa_cabe(espec, NULL))))
  }
  if (is.null(texto)) return(isTRUE(.lam_compositor_aplica(p, slide)))
  # La narrativa no puede comerse la lámina: a lo más tres líneas (contadas por párrafo).
  G <- .lam_narrativa_geo(texto)
  G$lineas <= 3 && isTRUE(.lam_con_desplazo(G$desplazo, .lam_compositor_aplica(p, slide)))
}

#' La rama `slide_1_narrativo` del motor, en nativo (enganche de `reporte_ppt_plan`)
#'
#' Base y nota como la rama anterior: la base manual o la automática (salvo `suppress_base_placeholder`) y la nota
#' del pie o la del gráfico.
#' @keywords internal
.lam_slide_narrativo_nativa <- function(doc, p, slide, titulo, el_plot, presets, layout, master, antetitulo, base_auto, nota_de,
                                        por_lamina = function(doc) doc, titulo_de_var = NULL) {
  slots <- slide$slots %||% list()
  como_texto <- function(x) if (inherits(x, "ppt_element_text")) x$text else if (is.character(x)) x else NULL
  sin_base <- isTRUE((slide$meta %||% list())$suppress_base_placeholder)
  base <- if (sin_base) NULL else como_texto(slots$base) %||%
    base_auto(el = el_plot, sufijo_auto = presets$base$args$sufijo_auto %||% NULL, formato = presets$base$args$formato %||% "Base: %s")
  pie <- como_texto(slots$footer)
  if (is.null(pie) || !nzchar(trimws(as.character(pie)[1]))) pie <- nota_de(p, el_plot$overrides$nota_pie %||% el_plot$nota_pie %||% NULL)
  texto1 <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  espec <- attr(p, "pulso_espec"); texto <- .lam_narrativo_texto(slots)
  if (!identical(espec$tipo, "mapa")) {
    # La lámina del gráfico, con la zona de datos bajada; la narrativa se dibuja en cada parte, a su altura de siempre.
    # La base y la nota las resuelve la rama de un gráfico igual que aquí.
    slide_g <- slide
    if (is.null(texto)) {
      return(.lam_slide_1_nativa(doc, p, slide_g, titulo, NULL, el_plot, presets, layout, master, antetitulo, base_auto, nota_de,
                                 sin_base = sin_base, por_lamina = por_lamina, titulo_de_var = titulo_de_var))
    }
    G <- .lam_narrativa_geo(texto)
    con_narrativa <- function(d) {
      lz <- .lam_lienzo(); .lam_narrativa(lz, texto, G$x, G$y, G$w, G$h)
      por_lamina(.lam_agrupar(d, lz, nombre = "prosecnur:narrativa"))
    }
    return(.lam_con_desplazo(G$desplazo, .lam_slide_1_nativa(doc, p, slide_g, titulo, NULL, el_plot, presets, layout, master, antetitulo,
                                                            base_auto, nota_de, sin_base = sin_base, por_lamina = con_narrativa,
                                                            titulo_de_var = titulo_de_var)))
  }
  if (!is.null(texto) && !isTRUE(.lam_mapa_cabe(espec, texto))) {
    G <- .lam_narrativa_geo(texto)
    con_narrativa <- function(d) {
      lz <- .lam_lienzo(); .lam_narrativa(lz, texto, G$x, G$y, G$w, G$h)
      por_lamina(.lam_agrupar(d, lz, nombre = "prosecnur:narrativa"))
    }
    return(.lam_con_desplazo(G$desplazo, .lam_laminas_mapa(doc, espec, titulo = texto1(titulo) %||% "", ante = texto1(antetitulo),
                                                           base = .lam_unir_base(texto1(base), texto1(pie)), folio = length(doc) + 1L,
                                                           layout = layout, master = master, por_lamina = con_narrativa)$doc))
  }
  .lam_laminas_mapa(doc, espec, titulo = texto1(titulo) %||% "", ante = texto1(antetitulo),
                    base = .lam_unir_base(texto1(base), texto1(pie)), folio = length(doc) + 1L, texto = texto,
                    layout = layout, master = master, por_lamina = por_lamina)$doc
}

# ---- La base a la derecha, sobre la línea del pie (formato del informe, E4a) -----------------------------------------
#
# El formato puede pedir la base "a la derecha, sobre el pie" (`presets$base$base_lugar = "pie_derecha"`,
# graficos_formato_base.R), que llega a la lámina como `meta$base_lugar`. La lámina nativa la escribe alineada a la
# derecha justo encima de la línea del pie, donde sigue el folio, y reserva su alto como la nota de significancia
# (`prosecnur.lam_reserva_pie`): la zona de datos y la leyenda suben lo que mide la base. Con nota de significancia la
# base queda en su lugar de siempre: las dos cajas ocuparían la misma franja.

#' Tamaño y negrita de la base de lámina
#' @keywords internal
.lam_base_derecha_estilo <- function() list(pt = .std_pt("base"), bold = isTRUE(.std_comp("pie", "base_negrita")))

#' Alto (pulgadas) de la caja de la base a la derecha: sus líneas a ancho de contenido más los márgenes de la caja
#' @keywords internal
.lam_base_derecha_alto <- function(texto) {
  e <- .lam_base_derecha_estilo()
  n <- max(1L, as.integer(.lam_lineas_tinta(texto, .std_valor("ppt", "geometria", "ancho_contenido"), e$pt, e$bold)[1]))
  n * e$pt * 1.2 / 72 + 0.1
}

#' Fija, para la lámina en curso, la base a la derecha y la reserva de su alto; devuelve las opciones previas
#' @keywords internal
.lam_base_derecha_fijar <- function(slide, texto, p = NULL) {
  pide <- identical(as.character((slide$meta %||% list())$base_lugar %||% "")[1], "pie_derecha")
  if (!pide || is.null(texto) || !nzchar(trimws(texto)) || !is.null(.lam_nota_sig_de(p))) return(list())
  alto <- .lam_base_derecha_alto(texto)
  options(prosecnur.lam_base_derecha = alto,
          prosecnur.lam_reserva_pie = getOption("prosecnur.lam_reserva_pie", 0) + alto)
}

#' Escribe la base alineada a la derecha, sobre la línea del pie (el folio queda debajo, en su línea)
#' @keywords internal
.lam_base_derecha_dibujar <- function(lz, base, alto) {
  e <- .lam_base_derecha_estilo()
  .lam_txt(lz, base, .std_geom("margen_izq"), .std_comp("pie", "base_y") - alto, .std_valor("ppt", "geometria", "ancho_contenido"),
           alto, e$pt, .lam_secundario()$color, bold = e$bold, align = "right", nombre = "Base lamina")
}
