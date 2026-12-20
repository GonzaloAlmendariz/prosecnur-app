# graficos_promedio_escala.R: el promedio al pie de las barras categóricas (`mostrar_promedio`)
#
# Revisión de paridad del 2026-11-22. El promedio se calculaba sobre todas las opciones de la lámina, también las de no
# respuesta: `E7_foreigners` de `acnur_acg` (1 a 4 más 98 "No sabe / No opina") daba 17.62 y `p16_5` de `acrconta` (1 a 4
# más 5 "SIN INF") daba 3.53.
#
# Qué entra. Las opciones con casos en la tabla que el detector único de no respuesta no marca
# (`.graficos_no_sustantivos_escala`: la marca `especial` de `choices`, los códigos 90 a 99 y los rótulos de no
# respuesta). El detector se corre sobre la lista completa de la pregunta, no sobre las opciones que tuvieron casos:
# varias de sus reglas dependen de las opciones hermanas. Es el mismo detector que el tablero usa como guarda del
# promedio de una escala (`dashboard_tablero_promedio.R`).
#
# Diferencias que quedan con el tablero (la lámina no conoce la configuración de Analítica):
#   - Una no respuesta sin configurar como código especial: el tablero rechaza la medida; la lámina la deja fuera del
#     promedio y la sigue mostrando como barra.
#   - Un código especial configurado en Analítica que el detector no marca: el tablero lo excluye; la lámina lo promedia.
#   - Un valor fuera de la lista: el tablero rechaza la medida; la lámina lo promedia si es numérico.
#
# Desde D7 (2026-12-19) las dos usan la misma función (`promedio_escala_comun.R`): se promedian los códigos, también
# cuando los rótulos son números distintos (rótulos 0 a 10 con códigos 1 a 11), y la lámina solo publica el promedio de
# una lista que Analítica tiene por escala, como el tablero.
#
# Cálculo: suma de código por n entre suma de n de las opciones que entran. `n` es el de la tabla de frecuencias, así
# que con peso el resultado es el promedio ponderado de los casos con respuesta sustantiva.
#
# Sin cifra (`NULL`): menos de dos opciones sustantivas, alguna sustantiva sin código numérico, o ningún caso.
#
# Base del promedio: los casos sin ponderar de las opciones que entran. Solo se informa cuando alguna opción con casos
# quedó fuera, que es cuando no coincide con la base de la lámina; el pie la escribe junto al promedio.

#' Promedio de una escala sobre sus opciones sustantivas
#'
#' @param categorias Opciones de la tabla, por rótulo o por código.
#' @param n Casos (ponderados si la base tiene peso) de cada opción.
#' @param list_name,choices Lista de opciones de la pregunta en el instrumento (opcional): resuelve rótulo y código.
#' @return Un número, o `NULL` si no hay promedio que publicar.
#' @keywords internal
.graficos_promedio_escala <- function(categorias, n, list_name = NA_character_, choices = NULL) {
  .graficos_promedio_escala_detalle(categorias, n, list_name, choices)$valor
}

#' El promedio de una escala y su base
#'
#' @param n_casos Casos sin ponderar de cada opción (opcional).
#' @param escala `FALSE` si la lista no es una escala confirmada (`.promedio_escala_confirmada`): sin promedio.
#' @return `list(valor, base)`: `valor` es `NULL` sin promedio; `base` es `NULL` si coincide con la de la tabla o
#'   si no hay `n_casos`.
#' @keywords internal
.graficos_promedio_escala_detalle <- function(categorias, n, list_name = NA_character_, choices = NULL, n_casos = NULL,
                                              escala = NA) {
  if (identical(escala, FALSE)) return(list(valor = NULL, base = NULL))
  categorias <- trimws(as.character(categorias))
  n <- suppressWarnings(as.numeric(n))
  if (!length(categorias) || length(n) != length(categorias)) return(list(valor = NULL, base = NULL))
  niveles <- .reporte_plan_choice_levels_for_list(list_name, choices)
  i <- match(categorias, niveles$label)
  i[is.na(i)] <- match(categorias[is.na(i)], niveles$code)
  codigo <- ifelse(is.na(i), categorias, niveles$code[i])
  rotulo <- ifelse(is.na(i), categorias, niveles$label[i])
  especiales <- .graficos_no_sustantivos_especiales_meta(list_name, choices)
  sustantivos <- .graficos_no_sustantivos_especiales_meta(list_name, choices, .NO_SUSTANTIVOS_META_NO)
  # Con lista, la decisión se toma sobre todas sus opciones y se lleva a las filas de la tabla.
  fuera <- .graficos_no_sustantivos_escala(codigo, rotulo, especiales = especiales, sustantivos = sustantivos)
  if (nrow(niveles) && any(!is.na(i))) {
    de_lista <- .graficos_no_sustantivos_escala(niveles$code, niveles$label, especiales = especiales, sustantivos = sustantivos)
    fuera[!is.na(i)] <- de_lista[i[!is.na(i)]]
  }
  entra <- !as.logical(fuera)
  if (sum(entra) < 2L) return(list(valor = NULL, base = NULL))
  valor <- .promedio_escala_comun(codigo[entra], n[entra])   # D7: los códigos, como el tablero
  if (!is.finite(valor)) return(list(valor = NULL, base = NULL))
  casos <- suppressWarnings(as.numeric(n_casos))
  base <- if (length(casos) == length(entra) && all(is.finite(casos)) && any(casos[!entra] > 0)) sum(casos[entra]) else NULL
  list(valor = valor, base = base)
}
