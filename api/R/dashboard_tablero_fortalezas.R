# Fortalezas y alertas en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha "Fortalezas y
# alertas"): variante del ranking de una batería, partida en las preguntas más altas y las más bajas.
#
# Consulta: una batería de una base (como el panorama: `variables` de 2 a 12, medida "frecuencia", sin cruce ni
# ítems ni bases comparadas) con
#   extremos: {n: 5, indicador: "<id de agrupación o código>"}
# `n` (de 1 a 6; 5 si falta) es cuántas van en cada columna. `indicador`, como en el panorama
# (`.tablero_indicador_de_parte`, dashboard_tablero_panorama.R): la cifra de cada pregunta es la celda que ya publica
# su parte, con la definición única del tablero (Q1 y Q2, A).
#
# Regla `extremos` de Gráficos (`.regla_preguntas_aplicar`, graficos_regla_preguntas.R), sobre las preguntas con
# valor publicado:
#   altas   las `n` de mayor valor leído (redondeado a un decimal), de mayor a menor;
#   bajas   de las que quedan, las `n` de menor valor, de menor a mayor;
#   empate  dos valores que se leen igual se desempatan por el valor sin redondear y, si también empatan, por el
#           orden de la consulta (P7).
#   pocas   con menos de 2n preguntas con valor, cada columna lleva la mitad (las altas, la mitad redondeada hacia
#           arriba), como el prototipo aprobado: con la regla literal, 3 preguntas y n = 5 irían las 3 a "Más altas",
#           también la más baja. Con 2n o más, n en cada columna.
# Al filtrar, una pregunta puede cambiar de columna: la columna la publica el motor en cada estado.
#
# Forma: el resultado con partes de siempre más
#   extremos: {indicador: {codigo, etiqueta, tipo}, n, altas: [clave], bajas: [clave], intermedias,
#              puntos: [{clave, etiqueta, valor, estado, base}]}
# `intermedias`: cuántas preguntas con valor no van en ninguna columna.

TABLERO_EXTREMOS_CAMPOS <- c("n", "indicador")
TABLERO_EXTREMOS_N <- c(defecto = 5L, maximo = 6L)

#' Normaliza `extremos` de una consulta
#'
#' @param consulta La consulta ya normalizada, sin `extremos`.
#' @return `list(n, indicador?)` o `NULL` (y la clave no se escribe).
#' @keywords internal
.tablero_norm_extremos <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_CONSULTA", "'extremos' debe ser un objeto con cuántas preguntas van en cada columna.", ctx,
                   campo = "extremos")
  }
  .tablero_exigir_claves(x, TABLERO_EXTREMOS_CAMPOS, "Las fortalezas y alertas de la consulta", ctx, code = "E_TABLERO_CONSULTA")
  .tablero_norm_bateria_indicador(consulta, "extremos", "Fortalezas y alertas", ctx)   # dashboard_tablero_panorama.R
  n <- .tablero_nulo(x$n)
  if (is.null(n)) n <- TABLERO_EXTREMOS_N[["defecto"]]
  if (!(is.numeric(n) && length(n) == 1L && is.finite(n) && n == round(n) && n >= 1 && n <= TABLERO_EXTREMOS_N[["maximo"]])) {
    .tablero_falla("E_TABLERO_CONSULTA",
                   sprintf("'extremos.n' debe ser un número entero de 1 a %d.", TABLERO_EXTREMOS_N[["maximo"]]), ctx,
                   campo = "extremos.n")
  }
  out <- list(n = as.integer(n))
  ind <- .tablero_norm_indicador(x$indicador, "extremos", ctx)
  if (!is.null(ind)) out$indicador <- ind
  out
}

#' Elige las altas y las bajas (regla `extremos` de Gráficos)
#'
#' @param valores Valores leídos (redondeados), uno por pregunta en el orden de la consulta; NA sin valor.
#' @param finos Los mismos sin redondear, para el desempate.
#' @return `list(altas, bajas)`: índices.
#' @keywords internal
.tablero_extremos_elegir <- function(valores, finos, n) {
  ix <- which(is.finite(valores))
  desc <- function(i) i[order(-valores[i], -ifelse(is.finite(finos[i]), finos[i], -Inf), i)]
  asc <- function(i) i[order(valores[i], ifelse(is.finite(finos[i]), finos[i], Inf), i)]
  n_altas <- min(n, ceiling(length(ix) / 2))
  altas <- utils::head(desc(ix), n_altas)
  bajas <- utils::head(asc(setdiff(ix, altas)), n)
  list(altas = altas, bajas = bajas)
}

#' Agrega las fortalezas y alertas a un resultado resuelto, si la consulta las pide
#' @keywords internal
.tablero_extremos_agregar <- function(fuente, consulta, res, minimo = TABLERO_MINIMO_DEFECTO) {
  if (is.null(consulta$extremos) || is.null(res$partes)) return(res)
  n <- as.integer(consulta$extremos$n %||% TABLERO_EXTREMOS_N[["defecto"]])
  # Indicador y base pequeña como en el panorama: un punto sin valor no entra en ninguna columna.
  x <- .tablero_indicador_puntos(fuente, res, consulta$extremos$indicador, minimo)   # dashboard_tablero_panorama.R
  valores <- vapply(x$puntos, function(p) as.numeric(p$valor), numeric(1))
  e <- .tablero_extremos_elegir(valores, x$finos, n)
  claves <- vapply(x$puntos, `[[`, "", "clave")
  res$extremos <- list(
    indicador = x$indicador, n = n,
    altas = as.list(claves[e$altas]), bajas = as.list(claves[e$bajas]),
    intermedias = as.integer(sum(is.finite(valores)) - length(e$altas) - length(e$bajas)),
    puntos = x$puntos)
  res$avisos <- c(res$avisos, x$avisos)
  res
}
