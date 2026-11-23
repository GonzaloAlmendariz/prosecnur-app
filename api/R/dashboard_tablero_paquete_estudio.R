# Datos del estudio en el paquete del tablero (contrato E3, sección 16; ADR 0151 §10).
#
# Dos piezas que el visor necesita aunque ninguna página las muestre:
#
#   ficha.json               la ficha técnica del estudio, cuando algún recorrido tiene
#                            una escena de clase cierre o metodología
#                            (`TABLERO_CLASES_CON_FICHA`, dashboard_tablero_escenas.R). Es el
#                            resultado de `.tablero_ficha_resultado` sobre la base
#                            predeterminada (la misma función del bloque Ficha técnica)
#                            y, si el tablero usa más de una base, `ficha.bases` con una
#                            ficha por base (`.tablero_ficha_bases`, la de
#                            `aspecto.todas_las_bases`). Las bases viajan como código.
#   indice.resumen.casos     casos del estudio de la base predeterminada, sin filtro, con
#                            la misma definición del bloque de conteo del tablero: la
#                            consulta `{medida: "conteo", variables: []}` resuelta por
#                            `.tablero_resolver_consulta` con el modo del documento. Con
#                            más de una base, además `resumen.casos_por_base`
#                            `[{base_datos, casos}]`, una entrada por base usada.
#
# Ninguna de las dos calcula nada propio: llaman a las funciones que ya publican
# esas cifras en un bloque.

# Láminas de un recorrido que muestran la ficha técnica del estudio. Es la regla de
# `piezasDeLamina` (frontend/src/features/dashboard/tablero/modelo/maquetas.ts,
# `ficha: true`); test-dashboard-tablero-paquete-estudio.R la compara con ese archivo.
TABLERO_MAQUETAS_CON_FICHA <- c("cierre", "metodologia")

TABLERO_PAQUETE_FICHA_ARCHIVO <- "ficha.json"

#' ¿Algún recorrido del documento tiene una escena que muestra la ficha técnica?
#'
#' Lee la clase de cada escena: una lámina guardada antes ya llega migrada a escena
#' (`.tablero_normalizar`), así que mirar `maqueta` devolvería siempre falso.
#' @keywords internal
.tablero_paquete_ficha_pedida <- function(documento) .tablero_escenas_piden_ficha(documento)

#' Ficha técnica del estudio para el paquete, o NULL si ningún recorrido la pide
#'
#' Resultado del bloque Ficha técnica (`.tablero_ficha_resultado`) en la base
#' predeterminada, sin filtro. Con más de una base usada, `ficha.bases` trae una
#' ficha por base, en el orden de `.tablero_bases_usadas`. Las bases van como código.
#' @param codigos Códigos de las bases (`.tablero_paquete_codigos_base`).
#' @keywords internal
.tablero_paquete_ficha_estudio <- function(ctx, codigos) {
  documento <- ctx$documento
  if (!.tablero_paquete_ficha_pedida(documento)) return(NULL)
  minimo <- documento$minimo_casos
  r <- .tablero_ficha_resultado(.tablero_ctx_fuente(ctx), minimo)   # dashboard_tablero_ficha.R
  if (length(codigos) > 1L) r$ficha$bases <- .tablero_ficha_bases(ctx, minimo)
  r <- .tablero_paquete_sanear_resultado(r)
  .tablero_paquete_resultado_codificado(r, codigos)   # dashboard_tablero_paquete_bases.R
}

#' Casos del estudio en una base, con la definición del bloque de conteo
#'
#' La consulta `{medida: "conteo", variables: []}` sin filtro, resuelta como la
#' resuelve un bloque Cifra de casos (modo y umbrales del documento, que lleva la
#' fuente). Es el valor de su celda si se publica; si no (modo estricto con menos de
#' `suprimir` casos, o una base sin casos), NA.
#' @keywords internal
.tablero_paquete_casos_de_base <- function(fuente, minimo) {
  r <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list()), list(), minimo)
  celda <- if (length(r$celdas)) r$celdas[[1]] else NULL
  if (is.null(celda) || !identical(celda$estado, "publicable") || is.na(celda$valor %||% NA_real_)) return(NA_integer_)
  as.integer(celda$valor)
}

#' Casos del estudio para `indice.resumen`
#'
#' @return `list(casos, casos_por_base)`: `casos` es el de la base predeterminada;
#'   `casos_por_base` es NULL con una sola base y, con varias,
#'   `[{base_datos (código), casos}]` en el orden de los códigos.
#' @keywords internal
.tablero_paquete_casos_estudio <- function(ctx, codigos) {
  minimo <- ctx$documento$minimo_casos
  por_base <- lapply(names(codigos), function(b) {
    list(base_datos = unname(codigos[[b]]), casos = .tablero_paquete_casos_de_base(.tablero_ctx_fuente(ctx, b), minimo))
  })
  list(casos = por_base[[1]]$casos, casos_por_base = if (length(por_base) > 1L) por_base else NULL)
}
