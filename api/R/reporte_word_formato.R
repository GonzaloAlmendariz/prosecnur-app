# =============================================================================
# reporte_word_formato.R — formato del informe Word: "original" (el de los informes de Pulso PUCP) o "moderno"
# =============================================================================
#
# Gonzalo, 2026-11-26 (revisión de coordinación de un informe): el Word sale por defecto con el formato de los informes
# consolidados de Pulso PUCP. El formato del recetario (número de capítulo grande, título con filete, encabezado con el
# título del estudio y el capítulo, "Cómo leer este informe" como capítulo) queda como opción.
#
#   original   Los logos de la PUCP y de Pulso PUCP en el encabezado de todas las páginas, sin texto. Capítulos
#              "1. Introducción" en 12 pt negrita azul, sin número grande ni filete, cada uno en página nueva.
#              Subtítulos "2.1." y "2.1.1." en 11 pt negrita azul. Índices en 11 pt con interlineado 1.2 y el primer
#              nivel en negrita. Las pautas de lectura son el último apartado del capítulo de metodología.
#   moderno    El documento del recetario (ADR 0093), sin cambios.
#
# La opción es `documento_word.formato` (graficos_documento_word.R); la aplica `.word_documento()`.

#' Formatos del informe Word; el primero es el de fábrica
#' @keywords internal
.WORD_FORMATOS <- c("original", "moderno")

#' Título del apartado de pautas de lectura en el formato original
#' @keywords internal
.WORD_PAUTAS_TITULO <- "Pautas para la lectura del informe"

#' Cuerpos del formato original, en puntos
#' @keywords internal
.WORD_ORIGINAL_PT <- list(titulo_1 = 12, titulo_2 = 11, titulo_3 = 11, indice = 11, titulo_indice = 12)

#' Sangría francesa del índice de gráficos y de tablas en el formato original, en pulgadas (284 twips)
#'
#' Corta a propósito. Word llena el índice con "Gráfico N° 10: título", tabulación y página, sin tabulación entre el
#' número y el título, y trata la sangría francesa como una parada de tabulación: con una sangría del ancho de
#' "Gráfico N° 10:" (1928 twips), la página de un título corto ("Gráfico N° 1: Sexo") caería en esa parada y no al margen.
#' @keywords internal
.WORD_ORIGINAL_SANGRIA_INDICE <- 284 / 1440

#' Espacio entre los logos del encabezado y el texto de la página en el formato original, en puntos
#' @keywords internal
.WORD_ORIGINAL_AIRE_LOGOS <- 14

#' Formato pedido, validado: ausente o vacío es el de fábrica
#'
#' Un valor fuera de `.WORD_FORMATOS` es un 400 `E_BAD_DOCUMENTO_WORD`: no se degrada en silencio a otro formato.
#' @keywords internal
.word_formato <- function(x = NULL) {
  v <- as.character(unlist(x) %||% "")[1]
  if (is.na(v) || !nzchar(trimws(v))) return(.WORD_FORMATOS[1])
  v <- tolower(trimws(v))
  if (!v %in% .WORD_FORMATOS) {
    stop_api(400, "E_BAD_DOCUMENTO_WORD", sprintf("El formato del documento debe ser %s; llegó \"%s\".", paste(.WORD_FORMATOS, collapse = " o "), v))
  }
  v
}

#' Estilos del formato original sobre los del recetario
#'
#' Reemplaza los títulos y los índices; el resto (rótulos, bases, lectura, tablas) es el mismo en los dos formatos. El
#' índice de gráficos y de tablas usa el estilo "table of figures", que Word aplica al llenar el campo; su sangría francesa
#' la termina `.docx_revista()` (officer no escribe `w:hanging`).
#' @keywords internal
.word_estilos_original <- function(doc) {
  f <- .std_word("tipografia", "fuente"); pt <- .WORD_ORIGINAL_PT
  navy <- .std_word("colores", "titulos"); txt <- .std_word("colores", "texto"); suave <- .std_word("colores", "suave")
  ancho <- .std_word("pagina", "ancho_util")
  ft <- function(size, color, bold = FALSE) officer::fp_text(font.family = f, font.size = size, color = color, bold = bold)
  par <- function(nombre, fp_p, fp_t) officer::docx_set_paragraph_style(doc, style_id = .word_estilo_id(doc, nombre), style_name = nombre, fp_p = fp_p, fp_t = fp_t)
  tab <- officer::fp_tabs(officer::fp_tab(pos = ancho, style = "right"))
  doc <- par("heading 1", officer::fp_par(padding.top = 0, padding.bottom = 10, keep_with_next = TRUE), ft(pt$titulo_1, navy, TRUE))
  doc <- par("heading 2", officer::fp_par(padding.top = 14, padding.bottom = 6, line_spacing = 1.1, keep_with_next = TRUE), ft(pt$titulo_2, navy, TRUE))
  doc <- par("heading 3", officer::fp_par(padding.top = 10, padding.bottom = 4, line_spacing = 1.1, keep_with_next = TRUE), ft(pt$titulo_3, navy, TRUE))
  doc <- par("toc 1", officer::fp_par(padding.top = 2, padding.bottom = 4, line_spacing = 1.2, tabs = tab), ft(pt$indice, navy, TRUE))
  doc <- par("toc 2", officer::fp_par(padding.left = 12, padding.top = 2, padding.bottom = 4, line_spacing = 1.2, tabs = tab), ft(pt$indice, txt))
  doc <- par("toc 3", officer::fp_par(padding.left = 26, padding.top = 2, padding.bottom = 4, line_spacing = 1.2, tabs = tab), ft(pt$indice, suave))
  sangria <- .WORD_ORIGINAL_SANGRIA_INDICE
  # El margen derecho deja libre la columna del número de página cuando el título ocupa más de una línea.
  par("table of figures", officer::fp_par(padding.left = sangria * 72, padding.right = 567 / 20, padding.top = 1, padding.bottom = 4, line_spacing = 1.15, tabs = tab),
      ft(pt$indice, txt))
}

#' Inicio de capítulo del formato original: "N. Título" en el título 1 y, si hay, la entrada como texto corrido
#' @keywords internal
.word_apertura_original <- function(doc, n, titulo, intro = "") {
  doc <- officer::body_add_par(doc, paste0(n, ". ", titulo), style = "heading 1")
  .word_cuerpo(doc, intro)
}

#' Subtítulo de tercer nivel ("3.1.1. Título"), sólo del formato original
#' @keywords internal
.word_subseccion <- function(doc, titulo, numero = NULL) {
  officer::body_add_par(doc, if (is.null(numero) || !nzchar(numero)) titulo else paste0(numero, ". ", titulo), style = "heading 3")
}

#' Cierra la sección en curso con el encabezado del formato original: un logo, sin texto, y el folio al pie
#'
#' La carátula (primera página de la portada) lleva los dos logos; las demás páginas, solo el de PULSO PUCP (ronda 2 de
#' revisión del informe CCSS 2026, 27-11).
#' @param logos Bloque de `.word_logos()` (los dos logos de la carátula).
#' @param portada Si la sección es la portada: su primera página lleva los dos logos y va sin folio.
#' @param cabecera Bloque del encabezado de las demás páginas (`.word_logo_cabecera()`); sin él, `logos`.
#' @keywords internal
.word_cerrar_seccion_original <- function(doc, logos, portada = FALSE, cabecera = NULL) {
  officer::body_end_block_section(doc, officer::block_section(.word_props_pagina(
    cabecera %||% logos, .word_pie(), header_first = if (isTRUE(portada)) logos, footer_first = if (isTRUE(portada)) .word_vacio())))
}

#' ¿El título es el del capítulo de metodología? ("Metodología", "Diseño metodológico", "Aspectos metodológicos")
#' @keywords internal
.word_es_metodologia <- function(titulo) {
  t <- tolower(chartr("áéíóúÁÉÍÓÚ", "aeiouAEIOU", .word_txt1(titulo)))
  grepl("metodolog", t, fixed = TRUE)
}

#' Posición en `render_meta` del capítulo de metodología del plan (el primero), o `NA` si el plan no lo trae
#' @keywords internal
.word_capitulo_metodologia <- function(render_meta) {
  for (i in seq_along(render_meta)) {
    e <- render_meta[[i]]
    if (identical(e$kind %||% "chart", "section") && .word_nivel_seccion(e$meta) <= 1L && .word_es_metodologia(e$title)) return(i)
  }
  NA_integer_
}

#' Frase que abre el apartado de pautas: la del capítulo "Cómo leer este informe", dicha como apartado
#' @keywords internal
.word_pautas_entrada <- function(texto) {
  sub("^Las páginas que explican al lector cómo leer", "Este apartado explica cómo leer", texto)
}

#' Capítulo que abre una página del formato original, para el mapa del visor (`.word_visor_mapa`)
#'
#' El encabezado son logos, así que la primera línea de texto de la página en que empieza un capítulo es "N. Título". No
#' cuenta la página de "Contenido" (sus entradas terminan en el número de página) ni un número que no avanza respecto del
#' capítulo anterior (una lista numerada que arranca una página).
#' @param lineas Líneas de texto de la página, sin vacías.
#' @param anterior Número del último capítulo encontrado, o `NULL`.
#' @return `list(numero, titulo)` o `NULL`.
#' @keywords internal
.word_visor_capitulo_original <- function(lineas, anterior = NULL) {
  if (!length(lineas) || any(lineas == "Contenido")) return(NULL)
  l <- lineas[1]
  if (!grepl("^[0-9]{1,2}\\.\\s+[^0-9[:space:]]", l) || grepl("\\.{3,}|\\s[0-9]+$", l)) return(NULL)
  numero <- sub("^([0-9]{1,2})\\..*$", "\\1", l)
  previo <- suppressWarnings(as.integer(anterior %||% 0L))
  if (!is.na(previo) && as.integer(numero) <= previo) return(NULL)
  list(numero = numero, titulo = sub("^[0-9]{1,2}\\.\\s+", "", l))
}
