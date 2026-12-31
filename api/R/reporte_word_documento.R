# =============================================================================
# reporte_word_documento.R — el Word del recetario armado desde render_meta (N8.15)
# =============================================================================
#
# La fachada del documento completo (ADR 0093; Gonzalo, R9: «El documento completo»): portada con los logos, índices,
# «Cómo leer este informe» cuando hay escalas, un capítulo por sección de nivel 1 con su apertura, encabezado y folio,
# las figuras con su rótulo SEQ, base y renderer del recetario (`.word_grafico`), las tablas técnicas y la contraportada.
# Recorre la misma `render_meta` que el Word clásico (`reporte_word_plan`), que lo llama con
# `estilo_documento = "recetario"`.

# Un texto de una entrada: NULL, NA o vacío dan "" (as.character(NULL)[1] es NA).
.word_txt1 <- function(x) { x <- as.character(x %||% ""); if (!length(x) || is.na(x[1])) "" else trimws(x[1]) }

# Siglas que se conservan al pasar un título en mayúsculas a tipo oración. Lo que lleva «+» o va entre paréntesis
# («(I+D+i)») también se conserva. Los nombres propios (Lima, Contabilidad) no se pueden distinguir desde las mayúsculas:
# bajan a minúscula, y el plan puede escribirlos ya en tipo oración.
.WORD_SIGLAS <- c("PUCP", "PULSO", "ACNUR", "UNSA", "SPSS", "ONG", "IA", "TI", "PDM", "CBI", "KOICA", "MEF", "INEI", "SUNEDU", "SINEACE", "ACRD",
                  "OCDE", "BID", "MINEDU", "MINSA", "ONU", "OEA", "UNESCO", "UNICEF", "CONCYTEC", "OIT", "OMS", "TIC", "PBI", "ODS")

#' Un título escrito en mayúsculas (convención del PPT fiel) pasa a tipo oración como en el recetario Word, conservando
#' siglas; la primera letra va en mayúscula aunque el título empiece con «¿», «¡», comillas o un número. Un título que ya
#' trae minúsculas (más de un décimo de sus letras) queda como está.
#' @keywords internal
.word_oracion <- function(x) {
  x <- .word_txt1(x)
  letras <- gsub("[^[:alpha:]]", "", x)
  if (nchar(letras) < 4L) return(x)
  minus <- nchar(gsub("[^[:lower:]]", "", letras))
  if (minus > nchar(letras) / 10) return(x)                      # ya está en tipo oración o mixto: no se toca
  orig <- strsplit(x, " ", fixed = TRUE)[[1]]
  p <- tolower(orig)
  conservar <- gsub("[^[:alpha:]]", "", orig) %in% .WORD_SIGLAS | grepl("+", orig, fixed = TRUE) | grepl("^\\(.*\\)[[:punct:]]*$", orig)
  p[conservar] <- orig[conservar]
  out <- paste(p, collapse = " ")
  k <- regexpr("[[:alpha:]]", out)                               # la primera LETRA, no el «¿» ni el «1.»
  if (k > 0) substr(out, k, k) <- toupper(substr(out, k, k))
  out
}

#' Nivel de un separador en el Word: 1 = capítulo con apertura, 2 = sección N.M dentro del capítulo
#'
#' Un `meta$word_heading_level` explícito manda; si no hay, un subcapítulo de la app (`meta$nivel = "subcapitulo"`) es
#' una sección N.M y todo lo demás es capítulo. Antes se leía sólo el nivel explícito (1 por defecto), y un subcapítulo
#' salía como capítulo propio con su apertura y una página casi vacía (decisión de Gonzalo, 2026-10-15: N.M).
#' @keywords internal
.word_nivel_seccion <- function(meta) {
  meta <- meta %||% list()
  n <- suppressWarnings(as.integer(unlist(meta$word_heading_level)[1]))
  if (length(n) && is.finite(n) && !is.na(n) && n >= 1L) return(n)
  if (identical(as.character(unlist(meta$nivel)[1] %||% ""), "subcapitulo")) 2L else 1L
}

#' Título corto del encabezado: el que se dé o el título del informe cortado en la última palabra antes de 60 caracteres
#' @keywords internal
.word_titulo_corto <- function(titulo, dado = NULL, max = 60L) {
  if (nzchar(.word_txt1(dado))) return(.word_txt1(dado))
  t <- .word_oracion(titulo)
  if (nchar(t) <= max) return(t)
  corte <- substr(t, 1, max); corte <- sub("\\s+\\S*$", "", corte)
  paste0(sub("[,;:]$", "", corte), "…")
}

#' Opciones del documento Word del recetario cuando el editor no decide nada
#'
#' La autoridad del default (ADR 0094): `config.documento_word` guarda sólo lo que difiere de aquí
#' (`.graficos_documento_word_solo_decisiones`). `redondeo` es el suelo de esta función, pero `reporte_word_plan` lo
#' deduce siempre del informe antes de llamarla (`.word_redondeo_documento`), así que en el proyecto no tiene default
#' fijo: un «estandar» elegido es una decisión.
#' @keywords internal
.DOCUMENTO_WORD_DEFAULTS <- list(formato = "original", portada = "A", apertura = "B", como_leer = NULL, redondeo = "estandar",
                                 contacto = list(), meta_portada = list(), resumen_ejecutivo = FALSE,
                                 subtitulos = FALSE, tablas_frecuencias = "no")   # W1 y W5 (reporte_word_piezas_documento.R)

#' ¿La entrada es el resumen ejecutivo de `p_slide_hallazgos` (modos «resumen» y «titulares»)?
#' @keywords internal
.word_es_resumen_ejecutivo <- function(e) {
  esp <- attr(e$plot_word, "pulso_espec")
  is.list(esp) && isTRUE(as.character(esp$modo %||% "")[1] %in% .HALLAZGOS_MODOS_RESUMEN)
}

#' Arma el Word del recetario desde `render_meta`
#'
#' @param render_meta Lista de entradas de `reporte_ppt_plan(solo_lista = TRUE, build_render_meta = TRUE)`.
#' @param path_docx Archivo de salida.
#' @param fuente Fuente que cierra cada base («Fuente: PULSO PUCP 2026.»).
#' @param opciones Lista: `formato` ("original", el de fábrica: logos en todas las páginas, capítulos "1. Título" sin número
#'   grande y las pautas de lectura como último apartado de la metodología; o "moderno", el documento del recetario;
#'   reporte_word_formato.R), `portada` ("A", "B", "C"), `apertura` ("B", "A"), `como_leer` (`NULL`/"auto" = por conteo: cada recurso en >= 2 láminas del plan, `.word_como_leer_auto`; `TRUE`/`FALSE`; o un vector de claves de `.WORD_COMO_LEER_SECCIONES` para llevar sólo esas secciones),
#'   `indices` (`list(contenido = TRUE, graficos = "inicio"|"anexo"|FALSE, tablas = igual)`; default los tres al inicio),
#'   `redondeo` («estandar», «resto_mayor»), `contacto` (para la contraportada), `meta_portada` (ante, para, version...),
#'   `logos` (rutas de los logos propios del cliente por lugar: `portada_izquierda`, `portada_derecha`, `contraportada`;
#'   sólo las pone el worker desde `estilo_cliente`, nunca el body), `resumen_ejecutivo` (`FALSE` por defecto: el resumen
#'   ejecutivo de `p_slide_hallazgos` va sólo en el PPT; Gonzalo, 2026-11-09: «de cara a Word no ponemos un resumen
#'   ejecutivo, solo en PPT, es una opción"), `subtitulos` (`FALSE` por defecto; W1: el subtítulo de la lámina va gris y
#'   centrado entre el rótulo y el gráfico) y `tablas_frecuencias` ("no", "junto" o "en_lugar"; W5: la tabla nativa de
#'   casos y porcentaje de cada pregunta de opciones, junto al gráfico o en su lugar).
#' @return Invisible: `list(path, figuras, tablas, avisos)`.
#' @keywords internal
.word_documento <- function(render_meta, path_docx, fuente = NULL, opciones = list(), mensajes = FALSE) {
  op <- utils::modifyList(.DOCUMENTO_WORD_DEFAULTS, opciones)
  avisos <- character(0); avisar <- function(...) { m <- paste0(...); avisos <<- c(avisos, m); message("[PULSO-AVISO] ", m) }
  tit <- Filter(function(e) identical(e$kind, "title_doc"), render_meta)
  titulo_informe <- if (length(tit) && nzchar(.word_txt1(tit[[1]]$title))) .word_oracion(tit[[1]]$title) else "Informe"
  titulo_corto <- .word_titulo_corto(titulo_informe, op$titulo_corto)
  hay_escalas <- any(vapply(render_meta, function(e) identical(e$kind %||% "chart", "chart") &&
                              identical(as.character((attr(e$plot_word, "pulso_espec") %||% list())$tipo %||% "")[1], "escala"), TRUE))
  hay_bottom <- any(vapply(render_meta, function(e) {
    esp <- attr(e$plot_word, "pulso_espec"); is.list(esp) && !is.null(esp$box2)
  }, TRUE))
  # W4 y W5: las cifras destacadas y las piezas tabla también son tablas numeradas, y cuentan para el índice de tablas.
  con_tablas <- any(vapply(render_meta, function(e) isTRUE(e$kind %in% c("technical_table", "otros_tabla")) ||
                             (identical(e$kind %||% "chart", "chart") && (!is.null(attr(e$plot_word, "pulso_cifra")) || .word_pieza_es_tabla(e) ||
                               (!identical(op$tablas_frecuencias %||% "no", "no") && !is.null(.word_frecuencias_df(attr(e$plot_word, "pulso_espec")))))), TRUE))

  # B55: los PNG de cada figura (y la copia que officer hace al insertarlos) viven en tempdir() hasta que print(doc)
  # empaqueta el docx; se borran al salir, también si algo falla antes.
  pngs_antes <- list.files(tempdir(), pattern = "\\.png$", full.names = TRUE)
  on.exit(options(prosecnur.word_figura_en_curso = NULL), add = TRUE)
  on.exit(unlink(setdiff(list.files(tempdir(), pattern = "\\.png$", full.names = TRUE), pngs_antes)), add = TRUE)
  original <- identical(.word_formato(op$formato), "original")   # reporte_word_formato.R
  doc <- .word_documento_nuevo(if (original) "original" else "moderno")
  logos_cab <- .word_logos(logos = op$logos %||% list(), aire = if (original) .WORD_ORIGINAL_AIRE_LOGOS else 0)
  # Cierre de sección: en el original, los dos logos en la carátula y el de PULSO PUCP en las demás, sin texto; en el moderno, el título y el capítulo.
  cerrar_seccion <- function(doc, capitulo, portada = FALSE) {
    if (original) .word_cerrar_seccion_original(doc, logos_cab, portada = portada, cabecera = .word_logo_cabecera(logos = op$logos %||% list(), aire = .WORD_ORIGINAL_AIRE_LOGOS))
    else .word_cerrar_capitulo(doc, capitulo, titulo_corto, primera = if (portada) logos_cab)
  }
  abrir_capitulo <- function(doc, n, titulo, intro = "") {
    if (original) .word_apertura_original(doc, n, titulo, intro) else .word_apertura(doc, n, titulo, intro = intro, variante = op$apertura)
  }
  # Portada sola en su página, con los logos en el encabezado de la primera página.
  t1 <- if (length(tit)) tit[[1]] else list()
  meta <- utils::modifyList(list(titulo = titulo_informe, sub = .word_txt1(t1$subtitle), fecha = .word_txt1(t1$date)), op$meta_portada)
  doc <- .word_portada(doc, meta, op$portada)
  doc <- cerrar_seccion(doc, "", portada = TRUE)
  ind <- .word_indices_opciones(op$indices)
  if (isTRUE(ind$contenido) || identical(ind$graficos, "inicio") || (con_tablas && identical(ind$tablas, "inicio"))) {
    doc <- .word_indices(doc, con_tablas = con_tablas, indices = ind, donde = "inicio", original = original)
    doc <- cerrar_seccion(doc, "Contenido")
  }

  figura <- 1L; tabla <- 1L; cap <- 0L; sec <- 0L; cap_titulo <- NULL
  cerrar <- function(doc) if (is.null(cap_titulo)) doc else cerrar_seccion(doc, cap_titulo)
  # Lo que el plan pone antes de su primera sección (objetivo, presentación) va en un capítulo «Introducción»; «Cómo leer
  # este informe» va justo antes de la primera sección de resultados, como en el recetario (diseño metodológico).
  # `como_leer`: NULL (si hay escalas), TRUE/FALSE, o un vector de secciones (`.WORD_COMO_LEER_SECCIONES`) que lo enciende
  # sólo con esas.
  cl <- op$como_leer
  # Ausente o «auto»: por conteo en el plan (`.word_como_leer_auto`: recurso en >= 2 láminas); explícito, manda.
  if (identical(cl, "auto")) cl <- NULL
  if (is.null(cl) && hay_escalas) cl <- .word_como_leer_auto(render_meta)
  secciones_como_leer <- if (is.character(cl)) cl else NULL
  usa_como_leer <- if (is.character(cl)) length(cl) > 0L else isTRUE(cl)
  falta_como_leer <- usa_como_leer
  abrir_intro <- function(doc) {
    if (!is.null(cap_titulo)) return(doc)
    cap <<- cap + 1L; sec <<- 0L; cap_titulo <<- "Introducción"; cap_previo <<- TRUE
    abrir_capitulo(doc, cap, "Introducción")
  }
  # Formato original: las pautas son el último apartado del capítulo de metodología del plan, así que esperan a que ese
  # capítulo cierre; si el plan no lo trae, se abre un capítulo "Metodología" donde iría "Cómo leer" y las pautas son su
  # apartado. `cap_previo`: el capítulo en curso lo abrió el motor antes de los resultados (Introducción, Metodología).
  i_metodologia <- if (original) .word_capitulo_metodologia(render_meta) else NA_integer_
  en_metodologia <- FALSE; cap_previo <- FALSE
  poner_como_leer <- function(doc) {
    if (!falta_como_leer) return(doc)
    if (original) {
      if (!is.na(i_metodologia) && !en_metodologia) return(doc)
      falta_como_leer <<- FALSE
      if (is.na(i_metodologia)) {
        doc <- cerrar(doc); cap <<- cap + 1L; sec <<- 0L; cap_titulo <<- "Metodología"; cap_previo <<- TRUE
        doc <- abrir_capitulo(doc, cap, "Metodología")
      }
      sec <<- sec + 1L; en_metodologia <<- FALSE
      doc <- .word_como_leer(doc, numero = cap, redondeo = op$redondeo, con_bottom = hay_bottom, figura = figura, tabla = tabla,
                             ponderada = isTRUE(op$ponderacion$ponderada), secciones = secciones_como_leer, apartado = paste0(cap, ".", sec))
      sig <- attr(doc, "siguientes"); figura <<- sig[["figura"]]; tabla <<- sig[["tabla"]]
      return(doc)
    }
    falta_como_leer <<- FALSE
    doc <- cerrar(doc); cap <<- cap + 1L; cap_previo <<- TRUE
    doc <- .word_como_leer(doc, numero = cap, redondeo = op$redondeo, con_bottom = hay_bottom, figura = figura, tabla = tabla, variante_apertura = op$apertura, ponderada = isTRUE(op$ponderacion$ponderada), secciones = secciones_como_leer)
    sig <- attr(doc, "siguientes"); figura <<- sig[["figura"]]; tabla <<- sig[["tabla"]]
    cap_titulo <<- "Cómo leer este informe"
    doc
  }
  # Las figuras de barras de rótulo corto arrancan en el mismo punto de la página, por capítulo (reporte_word_eje_comun.R).
  comun_de <- .word_rotulo_comun_por_capitulo(render_meta)
  op_eje <- options(prosecnur.word_rotulo_comun = NULL)
  on.exit(options(op_eje), add = TRUE)
  saltar <- integer(0); sin_titulo <- integer(0)
  for (i in seq_along(render_meta)) {
    if (i %in% saltar) next
    e <- render_meta[[i]]; kind <- e$kind %||% "chart"
    if (isTRUE(mensajes)) message(sprintf("  Word %03d/%03d — %s", i, length(render_meta), kind))
    if (identical(kind, "title_doc")) next
    if (!isTRUE(op$resumen_ejecutivo) && .word_es_resumen_ejecutivo(e)) {
      avisar(sprintf("«%s»: el resumen ejecutivo va sólo en el PPT; el Word no lo lleva (opción «resumen_ejecutivo»).",
                     .word_txt1(e$title) %||% "Resumen ejecutivo"))
      next
    }
    if (identical(kind, "section")) {
      # W4: un separador que sólo agrupa portadas, índices o cierres del PPT no tiene contenido en el Word y no se imprime.
      if (!.word_seccion_con_contenido(render_meta, i)) {
        avisar(sprintf("El separador \"%s\" no se imprime en el Word: debajo no queda nada que el Word lleve (las portadas, los índices y los cierres del PPT los arma el documento).",
                       .word_txt1(e$title)))
        next
      }
      nivel <- .word_nivel_seccion(e$meta)
      titulo <- .word_oracion(sub("^\\s*\\d+(?:\\.\\d+)*\\.?\\s+", "", .word_txt1(e$title), perl = TRUE))
      if (nivel <= 1L) {
        doc <- poner_como_leer(doc)
        doc <- cerrar(doc); cap <- cap + 1L; sec <- 0L; cap_titulo <- titulo
        cap_previo <- titulo %in% c("Introducción", "Cómo leer este informe")   # como siempre: sus gráficos abren "Resultados"
        en_metodologia <- identical(i, i_metodologia)
        doc <- abrir_capitulo(doc, cap, titulo, intro = .word_txt1(e$word_intro %||% e$subtitle))
      } else {
        sec <- sec + 1L
        doc <- .word_seccion(doc, titulo, if (cap > 0L) paste0(cap, ".", sec) else NULL)
        doc <- .word_entrada(doc, .word_txt1(e$subtitle))
      }
      next
    }
    if (identical(kind, "text")) {
      doc <- abrir_intro(doc); sec <- sec + 1L
      doc <- .word_seccion(doc, .word_oracion(e$title), paste0(cap, ".", sec))
      doc <- .word_cuerpo(doc, paste(e$text, collapse = " "))
      next
    }
    if (identical(kind, "technical_table")) {
      doc <- abrir_intro(doc)
      if (is.data.frame(e$table) && nrow(e$table)) { doc <- .word_tabla_tecnica(doc, tabla, e); tabla <- tabla + 1L }
      else avisar("La tabla técnica «", e$title %||% "", "» no trae filas y no entra al Word.")
      next
    }
    if (identical(kind, "otros_tabla")) { doc <- .word_otros_tabla(doc, tabla, e); tabla <- tabla + 1L; next }   # decisión 21: reporte_word_otros.R
    if (!identical(kind, "chart")) next
    # W4: las frases de cierre y el resumen sin diferencias no entran al Word; se avisa antes de abrir
    # un capítulo de resultados, así una pieza omitida no deja estructura vacía (reporte_word_piezas_documento.R).
    motivo <- .word_pieza_omitida(e)
    if (!is.null(motivo)) { avisar(motivo); next }
    # Un gráfico es un resultado: si todavía no hay capítulo de resultados (plan sin secciones, o gráficos antes de la
    # primera), primero va «Cómo leer» y después un capítulo «Resultados» (verificador de N8.15).
    if (is.null(cap_titulo) || cap_previo) {
      doc <- poner_como_leer(doc); doc <- cerrar(doc)
      cap <- cap + 1L; sec <- 0L; cap_titulo <- "Resultados"; cap_previo <- FALSE
      doc <- abrir_capitulo(doc, cap, "Resultados")
    }
    p <- e$plot_word
    titulo_fig <- .word_oracion(e$title)
    sub_fig <- if (isTRUE(op$subtitulos)) .word_oracion(.word_subtitulo_de(e$title)) else NULL   # W1: opcional
    nota_fig <- e$note %||% attr(p, "note_outside", exact = TRUE)
    if (identical(.word_txt1(nota_fig), .word_txt1(e$base))) nota_fig <- NULL
    # W4: las cifras destacadas seguidas de una lámina van juntas en una tabla chica con su resultado y sus casos.
    if (!is.null(attr(p, "pulso_cifra"))) {
      j <- i
      while (j < length(render_meta) && identical(render_meta[[j + 1L]]$kind %||% "chart", "chart") &&
             !is.null(attr(render_meta[[j + 1L]]$plot_word, "pulso_cifra")) &&
             !is.null(e$slide_i) && identical(render_meta[[j + 1L]]$slide_i, e$slide_i)) j <- j + 1L   # una tabla por lámina
      items <- lapply(render_meta[i:j], function(x) attr(x$plot_word, "pulso_cifra"))
      bases <- unique(vapply(render_meta[i:j], function(x) .word_txt1(x$base %||% x$note), ""))
      doc <- .word_cifras_tabla(doc, tabla, items, base = .word_pie_una_linea(if (length(bases) == 1L) bases, fuente))
      tabla <- tabla + 1L
      saltar <- c(saltar, seq.int(i, j)); next
    }
    # W5: una pieza que es una tabla sale como tabla nativa de Word, numerada como tabla.
    if (.word_pieza_es_tabla(e)) {
      doc <- .word_tabla_pieza(doc, tabla, titulo_fig, e, base = .word_pie_una_linea(e$base, nota_fig, if (!isTRUE(e$base_multi_source)) fuente))
      tabla <- tabla + 1L; next
    }
    # Un dibujo sin título ni espec (la lámina de objetivo con íconos del PPT) no es una figura del informe Word.
    if (identical(e$etype, "ggplot_raw") && !nzchar(.word_txt1(e$title)) && is.null(attr(p, "pulso_espec"))) {
      avisar("Un dibujo sin título de la lámina ", i, " (íconos de identidad del PPT) no entra al Word como figura."); next }
    if (!inherits(p, "ggplot")) { avisar("El gráfico «", e$title %||% i, "» no tiene dibujo para el Word y se omite."); next }
    # Una cobertura de un solo público sin padrón es una cifra: va como texto (reporte_word_figura_nombre.R).
    cifra_suelta <- .word_cobertura_en_texto(p)
    if (!is.null(cifra_suelta)) { doc <- .word_cuerpo(doc, trimws(paste(cifra_suelta, nota_fig %||% ""))); next }
    if (!nzchar(.word_rotulo_titulo(titulo_fig))) sin_titulo <- c(sin_titulo, figura)
    pie_fuente <- if (!isTRUE(e$base_multi_source)) fuente
    # W5: la tabla de frecuencias de una pregunta de opciones, junto al gráfico o en su lugar.
    frec <- if (!identical(op$tablas_frecuencias %||% "no", "no")) .word_frecuencias_df(attr(p, "pulso_espec")) else NULL
    if (!is.null(frec) && identical(op$tablas_frecuencias, "en_lugar")) {
      doc <- .word_frecuencias_tabla(doc, tabla, titulo_fig, frec, base = .word_pie_una_linea(e$base, nota_fig, pie_fuente))
      tabla <- tabla + 1L; next
    }
    options(prosecnur.word_rotulo_comun = comun_de[[i]], prosecnur.word_figura_en_curso = sprintf("Gráfico %d «%s»", figura, .word_txt1(e$title)))   # avisos del dibujo (R3)
    g <- tryCatch(.word_grafico(p), error = function(err) { avisar("El gráfico «", e$title %||% i, "» no se pudo dibujar: ", conditionMessage(err)); NULL })
    if (is.null(g)) next
    # W2: una escala de varias filas que no cabe en la página se parte por su alto (reporte_word_partir_pagina.R).
    lineas_tit <- max(1L, ceiling(nchar(titulo_fig) / 80)) + (if (.word_tiene(sub_fig)) 1L else 0L)
    partes <- .word_figura_partir(p, g, .word_figura_alto_max(lineas_tit))
    if (length(partes) > 1L) avisar(sprintf("\"%s\" no cabe en una página del Word: va en %d figuras con el mismo título.", substr(titulo_fig, 1L, 70L), length(partes)))
    for (k in seq_along(partes)) {
      gk <- partes[[k]]
      ancho <- attr(gk, "ancho") %||% .std_word("pagina", "ancho_util")
      png <- .word_png(gk, attr(gk, "alto"), ancho = ancho)
      ultima <- k == length(partes)
      doc <- .word_figura(doc, figura, titulo_fig, png, alto = attr(gk, "alto"), ancho = ancho, base = e$base, subtitulo = sub_fig,
                          nota = nota_fig, fuente = pie_fuente,
                          tabla = if (k == 1L) attr(p, "pulso_word_tabla"),   # radar entre públicos con `word_tabla`: tabla nativa encima de la figura
                          nota_sig = if (ultima) .lam_nota_sig_de(p), tarjetas = if (ultima) .tarjetas_de_figura(p))   # ADR 0128 y 0129: bajo la última parte
      figura <- figura + 1L
    }
    if (!is.null(frec)) {   # W5 "junto": la tabla nativa justo después de su figura
      doc <- .word_frecuencias_tabla(doc, tabla, titulo_fig, frec, base = .word_pie_una_linea(e$base, pie_fuente))
      tabla <- tabla + 1L
    }
  }
  aviso_titulos <- .word_aviso_sin_titulo(sin_titulo)
  if (!is.null(aviso_titulos)) avisar(aviso_titulos)
  doc <- poner_como_leer(doc)      # un plan sin secciones igual lleva «Cómo leer» si tiene escalas
  for (m in .word_avisos_ponderacion(op$ponderacion, render_meta, como_leer = usa_como_leer)) avisar(m)   # D-b/D-c
  doc <- cerrar(doc)
  if (identical(ind$graficos, "anexo") || (con_tablas && identical(ind$tablas, "anexo"))) {   # índices en anexo: no suman capítulo
    doc <- .word_indices(doc, con_tablas = con_tablas, indices = ind, donde = "anexo", original = original)
    doc <- cerrar_seccion(doc, "Índices")
  }
  doc <- .word_contraportada(doc, op$contacto, logo = (op$logos %||% list())$contraportada)
  print(doc, target = path_docx)
  .docx_conformar(path_docx, revista = TRUE)
  .docx_interlineado_auto(path_docx)   # LibreOffice recortaba la imagen a una línea (reporte_word_interlineado.R)
  invisible(list(path = path_docx, figuras = figura - 1L, tablas = tabla - 1L, avisos = avisos))
}
