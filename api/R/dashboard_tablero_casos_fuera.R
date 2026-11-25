# Conteos de casos que quedan fuera de una tabla y la regla con que se publican (decisión del dueño del producto
# del 2026-11-25, filas A2, A3 y A5 de docs/qa/checklist-dashboard-reforma-2026-11-20.md; ADR 0151).
#
# Un cruce, un mapa y una cifra con filtro dejan casos fuera de lo que dibujan, y el tablero dice cuántos. Son
# conteos de casos sin ponderar con peso mayor que cero, en la unidad de la base de su resultado y con su corte
# efectivo. Hay dos clases, y cada una tiene su regla en protección estricta. En modo aviso no se oculta ninguno.
#
# 1. Conteos que no dicen la respuesta de nadie. Se publican con su número siempre que se publiquen las bases de
#    las que salen, sea cual sea su tamaño (también de 1 a `suprimir - 1`):
#      - casos de un cruce sin respuesta en la pregunta que lo parte: `sin_respuesta_en_cruce` y `sin_respuesta` del
#        aviso `grupos_sobre_otra_base` (dashboard_tablero_sin_respuesta.R y dashboard_tablero_cruce_otra_base.R);
#        base, la del cruce, que es la condición que fijó la decisión;
#      - casos de un cruce con un valor que no es ningún grupo: aviso `segmento_sin_columna` (más abajo); base, la
#        del cruce;
#      - casos de un mapa sin respuesta en la pregunta territorial: `sin_respuesta` de
#        `territorio.cuentas.casos_fuera_por_motivo` (dashboard_tablero_geo_casos.R); bases, `casos_total` y la de
#        la pregunta territorial;
#      - casos que quita una exclusión de Cruces cuando la cifra no tiene filtro: "la base de Cruces tiene N casos
#        menos" de `grupos_sobre_otra_base` y las dos bases de `total_sobre_otra_base`
#        (dashboard_tablero_diferencias_otra_base.R); bases, la del total y la de Cruces.
#    Razones de la decisión: el número sale restando bases que el resultado publica por diseño (la base del cruce
#    menos las de sus grupos; el total del mapa menos la base de la pregunta territorial; la base del total menos la
#    de Cruces), así que ocultarlo no protege nada; y que alguien no haya respondido no dice la respuesta de nadie.
#    Medido antes de decidir, sobre la base analítica: tenían de 1 a 4 casos sin respuesta 0 de 484 cruces en
#    acnur_acg y 603 de 7,056 (8.5 %) en acrconta_mazo.
#    Lo decide `.tablero_casos_fuera_se_publican`.
#
# 2. Conteos de quienes dieron una respuesta concreta. Siguen la regla de las celdas (de 1 a `suprimir - 1` no se
#    publican, con supresión complementaria) y la decisión no los toca:
#      - casos que quita una exclusión de Cruces dentro de un filtro: son los casos de las categorías excluidas en
#        ese filtro, una celda del cruce del filtro por la variable excluida, y no salen de ninguna resta de bases
#        publicadas (un cruce con filtro no se publica cuando Cruces quita filas,
#        `.tablero_exigir_cruces_mismas_filas`). Aviso `base_de_cruces_distinta` (dashboard_tablero_base_de_cruces.R);
#      - casos de una opción sin área del mapa (`sin_ubigeo`, `sin_poligono`) y casos en el mapa
#        (dashboard_tablero_geo_casos.R);
#      - la base de un grupo con menos casos que `suprimir` (el `denominador` de sus celdas).
#    Los casos que Cruces quita, con y sin filtro, los decide `.tablero_casos_de_cruces_se_publican`.

TABLERO_AVISO_SEGMENTO_SIN_COLUMNA <- "segmento_sin_columna"

#' ¿Se publica un conteo de casos que quedan fuera de una tabla sin decir la respuesta de nadie?
#'
#' @param bases Bases de las que sale el conteo, como las publica su resultado: NA la que no se publica.
#' @param modo `.tablero_modo` de la fuente: en estricto, `minimo$suprimir` es el del documento.
#' @return TRUE en modo aviso; en estricto, TRUE si todas las bases se publican (ninguna es NA ni menor que
#'   `suprimir`). El tamaño del conteo no cuenta.
#' @keywords internal
.tablero_casos_fuera_se_publican <- function(bases, modo) {
  if (!isTRUE(modo$estricta)) return(TRUE)
  bases <- suppressWarnings(as.integer(bases))
  length(bases) > 0L && !anyNA(bases) && all(bases >= as.integer(modo$minimo$suprimir %||% 0L))
}

#' ¿Se escriben las dos bases de una cifra, la analítica y la de Cruces, cuando Cruces quita casos?
#'
#' Su diferencia son los casos de las categorías que Cruces excluye. Sin filtro sale restando dos bases que se
#' publican por diseño y va con la regla de arriba. Con filtro son los casos de esas categorías dentro del filtro:
#' una celda, que con 1 a `suprimir - 1` casos no se publica.
#' @param base_a Base de la cifra en la base analítica. @param base_c La misma base en la que prepara Cruces.
#' @param corte Corte efectivo de la cifra: vacío si no tiene filtro. @param modo `.tablero_modo` de la fuente.
#' @return TRUE o FALSE.
#' @keywords internal
.tablero_casos_de_cruces_se_publican <- function(base_a, base_c, corte, modo) {
  if (!.tablero_casos_fuera_se_publican(c(base_a, base_c), modo)) return(FALSE)
  if (!isTRUE(modo$estricta) || !length(corte)) return(TRUE)
  quitados <- abs(as.integer(base_a) - as.integer(base_c))
  quitados == 0L || quitados >= as.integer(modo$minimo$suprimir %||% 0L)
}

# --- Aviso `segmento_sin_columna` ------------------------------------------------------------------------------
#
# Casos de la base del cruce (sin ponderar, peso mayor que cero, que respondieron la pregunta del resultado) que
# traen en la pregunta que lo parte un valor que no es la clave de ninguna columna: `valores_sin_columna` de
# `.cruces_tabla_archivo` (reporte_cruces_tabla.R). Forma: `{codigo, mensaje, casos}`. Base y nivel: los del cruce,
# con su corte efectivo. El aviso no nombra el valor.

#' Aviso `segmento_sin_columna` de un cruce, o ninguno
#'
#' @param fuente Fuente del resolver. @param segmento Pregunta que parte el cruce.
#' @param casos `valores_sin_columna` de la tabla de Cruces.
#' @return Lista con cero o un aviso.
#' @keywords internal
.tablero_aviso_segmento_sin_columna <- function(fuente, segmento, casos) {
  casos <- suppressWarnings(as.integer(casos))
  if (length(casos) != 1L || is.na(casos) || casos <= 0L) return(list())
  uno <- casos == 1L
  list(list(
    codigo = TABLERO_AVISO_SEGMENTO_SIN_COLUMNA,
    mensaje = sprintf("%s %s en %s un valor que no es ninguna categoría del segmento y %s fuera de las columnas.",
                      .tablero_aviso_casos(casos), if (uno) "tiene" else "tienen",
                      .tablero_pregunta_en_aviso(fuente, segmento), if (uno) "queda" else "quedan"),
    casos = casos))
}

#' Avisos de un cruce sin los conteos de casos cuya base no se publica
#'
#' Se llama con la base ya protegida (`.tablero_calcular_consulta`): un cruce con menos casos que `suprimir`, o
#' cerrado por la protección entre estados, no publica ninguna cifra y tampoco los casos de `segmento_sin_columna`.
#' @param avisos Avisos del cruce. @param base Base que publica el resultado, o NA. @param modo `.tablero_modo`.
#' @keywords internal
.tablero_avisos_de_cruce_publicables <- function(avisos, base, modo) {
  if (.tablero_casos_fuera_se_publican(base, modo)) return(avisos)
  Filter(function(a) !identical(a$codigo, TABLERO_AVISO_SEGMENTO_SIN_COLUMNA), avisos %||% list())
}
