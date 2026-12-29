# =============================================================================
# lamina_inicio.R: dónde empieza el gráfico, dónde va la cifra de una barra y qué letra lleva el texto secundario
# =============================================================================
#
# Tres reglas de todas las láminas (Gonzalo, 2026-12-29). Las usa toda lámina con rótulos a la izquierda y barras, puntos o
# celdas a la derecha; un tipo nuevo las toma de aquí y no fija su propia columna.
#
# 1. Inicio único. Al pasar de una lámina a otra el gráfico empieza en el mismo lugar: el inicio de la barra de escala
#    (`geometria.likert.x_barra`) o el que elija el informe (`formato_informe.inicio_grafico`, en cm desde el borde). El gráfico
#    toma todo el ancho que queda a su derecha. Un rótulo que no entra pasa al escalón siguiente (`composicion.inicio.pasos`), que
#    es el mismo para todas las láminas en ese caso.
#    Con rótulos cortos ("Agua", "Rural") ese lugar quedaba vacío: si todos entran en una línea, el gráfico empieza en
#    `composicion.inicio.corto`, también el mismo para todos ellos (Gonzalo, 2026-12-29, sobre la lámina 17 del ejemplo). Si el
#    informe elige su inicio, manda ese y no hay otro más a la izquierda.
# 2. La cifra va dentro de su barra y sale solo si no entra. El informe puede pedirla afuera (`formato_informe.cifra_barra`).
# 3. Casos, ejes, base y número de lámina llevan un solo tamaño y un solo gris (`.lam_secundario()`).

#' Ancho del título y del subtítulo (in): hasta donde empieza el logo
#' @keywords internal
.lam_titulo_ancho <- function() .std_valor("ppt", "geometria", "ancho_titulo")

#' Dónde empieza el gráfico de la lámina en curso (x, en pulgadas)
#' @keywords internal
.lam_inicio_x <- function() .std_geom("likert")$x_barra

#' El inicio de los gráficos con rótulos cortos (x, en pulgadas), o `NULL` si el informe eligió uno para todos
#' @keywords internal
.lam_inicio_corto <- function() if (is.null(getOption("prosecnur.inicio_grafico_in")) && !isTRUE(getOption("prosecnur.inicio_sin_corto"))) .std_comp("inicio", "corto")

#' En una lámina de varios gráficos, el inicio corto va solo si los rótulos de todos son cortos: uno sobre otro, empiezan igual
#' @param especs Los gráficos de la lámina.
#' @return Las opciones anteriores, para `on.exit(options(...))`.
#' @keywords internal
.lam_inicio_corto_comun <- function(especs) {
  cortos <- vapply(especs, function(e) is.list(e) && identical(e$tipo, "categorica") && .lam_inicio_es_corto(e$rotulos, .std_pt("rotulo_categoria"), .std_negrita_forzada("categorias")), NA)
  options(prosecnur.inicio_sin_corto = !all(cortos))
}

#' ¿Entran todos los rótulos, en una línea, a la izquierda del inicio corto?
#' @param rotulos Los del gráfico entero: repartido en varias láminas, todas empiezan igual. @param pt,bold Su letra.
#' @param x_rotulo Donde empieza la columna de rótulos (in). @param aire Márgenes del cuadro y separación del gráfico (in).
#' @keywords internal
.lam_inicio_es_corto <- function(rotulos, pt, bold = FALSE, x_rotulo = .std_geom("margen_izq"), aire = 0.35) {
  x <- .lam_inicio_corto(); r <- as.character(unlist(rotulos)); r <- r[!is.na(r) & nzchar(r)]
  !is.null(x) && length(r) > 0L && !any(grepl("\n", r, fixed = TRUE)) && max(.lam_ancho_tinta(r, max(pt), bold)) <= x - x_rotulo - aire
}

#' Los inicios posibles, en orden (x, en pulgadas): el corto si los rótulos entran en él, el común y sus dos escalones
#' @param rotulos,pt,bold,x_rotulo Los de `.lam_inicio_es_corto()`; sin rótulos, desde el común.
#' @keywords internal
.lam_inicio_pasos <- function(rotulos = NULL, pt = 14, bold = FALSE, x_rotulo = .std_geom("margen_izq")) {
  c(if (.lam_inicio_es_corto(rotulos, pt, bold, x_rotulo)) .lam_inicio_corto(), .lam_inicio_x() + unlist(.std_comp("inicio", "pasos")))
}

#' La columna de rótulos que deja el gráfico en su inicio común
#'
#' @param necesita Ancho (in) que piden los rótulos ya partidos en las líneas que admite su fila, con el margen de su cuadro.
#' @param x_rotulo Donde empieza la columna de rótulos (in). @param aire Entre la columna y el gráfico (in).
#' @param x_max Hasta dónde puede correrse el inicio (in): lo que deja el ancho mínimo del gráfico.
#' @param rotulos,pt,bold Los rótulos y su letra: si son cortos, el inicio corto (`.lam_inicio_es_corto()`).
#' @return `list(x, w, comun, cabe)`: inicio del gráfico, ancho de la columna, si es el primero de los posibles y si los rótulos entran.
#'   Con `cabe = FALSE` la columna es la mayor posible: quien llama baja la letra, parte el texto o reparte la lámina.
#' @keywords internal
.lam_inicio_columna <- function(necesita = 0, x_rotulo = .std_geom("margen_izq"), aire = .std_comp("inicio", "aire"), x_max = Inf,
                                rotulos = NULL, pt = 14, bold = FALSE) {
  pasos <- .lam_inicio_pasos(rotulos, pt, bold, x_rotulo); ok <- pasos <= x_max + 1e-6
  pasos <- if (any(ok)) pasos[ok] else x_max
  anchos <- pasos - aire - x_rotulo
  i <- which(anchos >= max(necesita) - 0.005)[1]; cabe <- !is.na(i)
  if (!cabe) i <- length(pasos)
  list(x = pasos[i], w = anchos[i], comun = i == 1L && any(ok), cabe = cabe)
}

#' El inicio de un gráfico con eje (cajas, rangos, puntos, divergentes), llevado al inicio común o a su escalón
#'
#' @param x Donde empezaría por el ancho de sus rótulos (in). @param x_fin Donde termina (in). @param ancho_min Ancho que
#'   necesita: con menos, el gráfico se queda donde lo dejan sus rótulos. @param rotulos,pt,bold Los de `.lam_inicio_es_corto()`.
#' @keywords internal
.lam_inicio_eje <- function(x, x_fin, ancho_min = 4.5, rotulos = NULL, pt = 14, bold = FALSE) {
  if (.lam_inicio_es_corto(rotulos, pt, bold)) return(.lam_inicio_corto())
  pasos <- .lam_inicio_pasos(); ok <- pasos >= x - 0.02 & x_fin - pasos >= ancho_min
  if (any(ok)) min(pasos[ok]) else x
}

#' La geometría de la escala con otro inicio: las columnas de enunciado y de público ceden o ganan, y la barra lo contrario
#' @param v `geometria.likert`. @param x Inicio de la barra (in).
#' @keywords internal
.lam_inicio_likert <- function(v, x) {
  dx <- x - v$x_barra; if (abs(dx) < 1e-6) return(v)
  publico <- min(v$ancho_actor, max(1.2, v$ancho_actor + dx / 3))   # el nombre del público cede menos que el enunciado
  hueco <- v$x_barra - v$x_actor - v$ancho_actor
  v$x_barra <- x; v$ancho_barra <- v$ancho_barra - dx
  v$x_actor <- x - hueco - publico; v$ancho_actor <- publico
  v$ancho_premisa <- v$x_actor - v$x_premisa + 0.045
  v
}

#' Fija el inicio de los gráficos del informe; sin elección no toca nada
#' @return Las opciones anteriores, para `on.exit(options(...))`.
#' @keywords internal
.lam_inicio_fijar <- function(presets) {
  cm <- .graficos_formato_base_clave(presets, "inicio_grafico")
  v <- suppressWarnings(as.numeric(cm)[1]) / 2.54
  if (!length(v) || !is.finite(v)) return(options(prosecnur.inicio_grafico_in = NULL))
  options(prosecnur.inicio_grafico_in = min(.std_comp("inicio", "maximo"), max(.std_comp("inicio", "minimo"), v)))
}

#' ¿La cifra va dentro de la barra? Sí, salvo que el informe la pida afuera
#' @keywords internal
.lam_cifra_va_dentro <- function() !identical(getOption("prosecnur.cifra_barra"), "fuera")

#' Fija dónde va la cifra de las barras del informe (`dentro` o `fuera`)
#' @keywords internal
.lam_cifra_barra_fijar <- function(presets) {
  v <- tolower(as.character(.graficos_formato_base_clave(presets, "cifra_barra") %||% "")[1])
  options(prosecnur.cifra_barra = if (v %in% c("dentro", "fuera")) v)
}

#' ¿Una cifra entra en su barra? Con aire a los dos lados
#' @param largo Largo de la barra (in). @param cifra Texto. @param size Cuerpo (pt). @param alto Grosor de la barra (in), si importa.
#' @keywords internal
.lam_cifra_entra <- function(largo, cifra, size, bold = TRUE, alto = Inf) {
  largo >= .lam_ancho_tinta(cifra, size, bold) + 0.14 & alto >= size * .std_comp("barras_paneles", "alto_numero") / 72 + 0.03
}

#' La letra de una cifra que va dentro de una barra delgada: la suya o la mayor que entra en el grosor
#' @param size Cuerpo (pt). @param g Grosor de la barra (in). @param minimo Piso (pt); por debajo de él la cifra sale de la barra.
#' @keywords internal
.lam_cifra_en_grosor <- function(size, g, minimo = 10) max(min(size, minimo), min(size, floor(min(g) * 72 / 1.15 * 2) / 2))

#' Letra del texto secundario: casos, ejes, base y número de lámina
#' @return `list(pt, color)`.
#' @keywords internal
.lam_secundario <- function() list(pt = .std_pt("n"), color = .std_color("texto_suave"))

#' ¿Una caja ocupa todo el ancho de la lámina? Solo entonces el gráfico va en el inicio común
#' @param x,w Inicio y ancho de la caja (in).
#' @keywords internal
.lam_inicio_rige <- function(x, w) x <= .std_geom("margen_izq") + 0.15 && x + w >= .std_geom("ancho") - .std_geom("margen_der") - 0.15
