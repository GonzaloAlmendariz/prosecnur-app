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
#   - Una tabla cuyas opciones ya son números (rótulos 0 a 10 con códigos 1 a 11): la lámina promedia los rótulos; el
#     tablero, los códigos.
#   - Un valor fuera de la lista: el tablero rechaza la medida; la lámina lo promedia si es numérico.
#   - El tablero solo promedia preguntas de una opción con escala confirmada; la lámina no lo comprueba.
#
# Cálculo: suma de código por n entre suma de n de las opciones que entran. `n` es el de la tabla de frecuencias, así
# que con peso el resultado es el promedio ponderado de los casos con respuesta sustantiva.
#
# Sin cifra (`NULL`): menos de dos opciones sustantivas, alguna sustantiva sin código numérico, o ningún caso.

#' Promedio de una escala sobre sus opciones sustantivas
#'
#' @param categorias Opciones de la tabla, por rótulo o por código.
#' @param n Casos (ponderados si la base tiene peso) de cada opción.
#' @param list_name,choices Lista de opciones de la pregunta en el instrumento (opcional): resuelve rótulo y código.
#' @return Un número, o `NULL` si no hay promedio que publicar.
#' @keywords internal
.graficos_promedio_escala <- function(categorias, n, list_name = NA_character_, choices = NULL) {
  categorias <- trimws(as.character(categorias))
  n <- suppressWarnings(as.numeric(n))
  if (!length(categorias) || length(n) != length(categorias)) return(NULL)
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
  if (sum(entra) < 2L) return(NULL)
  # Una tabla que ya llega con números como opciones (0 a 10) se promedia con esos números; si no, con los códigos.
  valor <- suppressWarnings(as.numeric(categorias[entra]))
  if (!all(is.finite(valor))) valor <- suppressWarnings(as.numeric(codigo[entra]))
  peso <- n[entra]
  if (!all(is.finite(valor)) || !all(is.finite(peso)) || sum(peso) <= 0) return(NULL)
  stats::weighted.mean(valor, peso)
}
