# Modo de las cifras del tablero (decisión P20 del dueño, 2026-11-21; contrato de
# la etapa E4, sección 11).
#
# El documento declara cómo se publican las cifras:
#   proteccion     "aviso" (por defecto, también si falta o es null) o "estricta".
#   mostrar_casos  si cada celda trae su número de casos (`n`); por defecto FALSE.
#                  Solo rige en modo aviso. La base de cada segmento (`denominador`
#                  de una celda con segmento) viaja siempre; la de una celda sin
#                  segmento, solo con `mostrar_casos` (en `base` viaja siempre).
#
# Modo "aviso": no se oculta nada. Toda celda es "publicable" con su valor; no hay
# supresión por mínimo, complementaria, red entre estados ni auditoría de
# despeje. La base siempre viaja. Si la base es mayor que 0 y menor que
# `minimo_casos.insuficiente`, el resultado lleva el aviso `base_pequena` con la
# base y el umbral; con base 0 no hay celdas y va el aviso `sin_casos`.
#
# Modo "estricta": las reglas de protección de las secciones 1 a 9 del contrato
# (mínimo de casos, complementaria, entre estados, auditoría), sin cambios.
#
# Único punto de decisión: `.tablero_modo(fuente, minimo)`. El modo viaja en la
# fuente (`fuente$proteccion`, `fuente$mostrar_casos`), que pone
# `.tablero_fuente_con_documento` desde el documento. Sin documento (una llamada
# directa al motor, sin tablero detrás) el motor no conoce el modo y calcula
# estricto, lo conservador. En modo aviso el cálculo corre con umbrales en cero
# (`TABLERO_MODO_MINIMO_AVISO`): las mismas funciones dejan todo publicable, y
# `.tablero_modo_resultado` pone al final los avisos de base y quita los casos.

TABLERO_PROTECCIONES <- c("aviso", "estricta")
TABLERO_PROTECCION_DEFECTO <- "aviso"

#' Modo con que se calculan las cifras
#'
#' @param fuente Fuente del tablero (con `proteccion` y `mostrar_casos` si viene
#'   de un documento).
#' @param minimo Umbrales del documento o, dentro del cálculo en modo aviso, los
#'   de cálculo (que guardan el umbral del aviso en `umbral_aviso`).
#' @return `list(estricta, mostrar_casos, minimo, umbral)`: `minimo` son los
#'   umbrales con que se calcula y `umbral` el del aviso de base pequeña.
#' @keywords internal
.tablero_modo <- function(fuente, minimo) {
  estricta <- identical(fuente$proteccion %||% "estricta", "estricta")
  if (estricta) return(list(estricta = TRUE, mostrar_casos = TRUE, minimo = minimo, umbral = NA_integer_))
  umbral <- as.integer(minimo$umbral_aviso %||% minimo$insuficiente)
  list(estricta = FALSE, mostrar_casos = isTRUE(fuente$mostrar_casos),
       minimo = list(suprimir = 0L, insuficiente = 0L, umbral_aviso = umbral), umbral = umbral)
}

# Quita los casos de unas celdas (grupos incluidos): `n` de todas y `denominador`
# solo de las que no son de un segmento. La base de cada grupo de una comparación
# se publica siempre (decisión del dueño, 2026-11-23): en una celda con
# `segmento_codigo` (cruce, promedio por segmento, partes con segmento, consulta
# comparada de una escena, mapa de resultado) `denominador` es la base de su
# segmento, la misma con que se calculó su cifra. Sin segmento, la base del
# resultado ya viaja en `base`.
.tablero_modo_sin_casos <- function(celdas) {
  lapply(celdas %||% list(), function(c) {
    c$n <- NA_integer_
    if (!.tablero_modo_celda_de_segmento(c)) c$denominador <- NA_integer_
    c
  })
}

# ¿La celda es de un segmento? Un `segmento_codigo` de texto no vacío.
.tablero_modo_celda_de_segmento <- function(c) {
  s <- c$segmento_codigo
  length(s) == 1L && !is.na(s) && nzchar(as.character(s))
}

# Marca `sin_casos = TRUE` (y valor null) en las celdas cuyo denominador es 0: la
# columna de un cruce, o el promedio de un segmento, sin ningún caso en el estado.
# Las demás celdas no llevan el campo.
.tablero_modo_marcar_sin_casos <- function(celdas) {
  lapply(celdas %||% list(), function(c) {
    d <- suppressWarnings(as.numeric(c$denominador %||% NA_real_))
    if (length(d) == 1L && !is.na(d) && d == 0) { c$sin_casos <- TRUE; c$valor <- NA_real_ }
    c
  })
}

#' Resultado de una cifra en modo aviso: avisos de base y casos por celda
#'
#' En modo estricto devuelve el resultado tal cual.
#' @param out Resultado de `.tablero_calcular_consulta` (una variable, sin partes).
#' @keywords internal
.tablero_modo_resultado <- function(out, modo) {
  if (modo$estricta) return(out)
  # Con umbrales en cero, solo una base sin casos (o NA) deja el resultado sin celdas.
  out$avisos <- Filter(function(a) !identical(a$codigo, "base_suprimida"), out$avisos %||% list())
  base <- out$base
  if (is.na(base) || base <= 0L) {
    out$base <- 0L
    out$celdas <- list()
    if (!is.null(out$grupos)) out$grupos <- list()
    out$avisos[[length(out$avisos) + 1L]] <- list(
      codigo = "sin_casos", mensaje = "Ningún caso cumple el filtro: no hay cifras que mostrar.")
  } else if (!is.na(modo$umbral) && base < modo$umbral) {
    out$avisos[[length(out$avisos) + 1L]] <- list(
      codigo = "base_pequena",
      mensaje = sprintf("Base pequeña (%d %s): leer con cuidado.", base, if (base == 1L) "caso" else "casos"),
      base = as.integer(base), umbral = modo$umbral)
  }
  # Una columna (segmento) sin casos en el estado: su cifra no existe. La celda
  # sigue "publicable" (aditivo, contrato E4 §11) y se declara con `sin_casos`.
  out$celdas <- .tablero_modo_marcar_sin_casos(out$celdas)
  if (!is.null(out$grupos)) out$grupos <- .tablero_modo_marcar_sin_casos(out$grupos)
  # Sin `mostrar_casos` los casos por celda no viajan; la base de cada segmento sí
  # (`.tablero_modo_sin_casos`). En un conteo el valor ya es el número de casos y se queda.
  if (!modo$mostrar_casos) {
    out$celdas <- .tablero_modo_sin_casos(out$celdas)
    if (!is.null(out$grupos)) out$grupos <- .tablero_modo_sin_casos(out$grupos)
  }
  out
}

#' Umbral bajo el cual una categoría de filtro se marca `menos_del_minimo`
#'
#' En modo estricto, `suprimir` (la categoría no se publica); en modo aviso,
#' `insuficiente` (se puede elegir y la cifra lleva el aviso de base pequeña).
#' @keywords internal
.tablero_modo_umbral_categoria <- function(fuente, minimo) {
  if (.tablero_modo(fuente, minimo)$estricta) minimo$suprimir else minimo$insuficiente
}

# Valida `proteccion` y `mostrar_casos` del documento (dashboard_tablero_modelo.R).
.tablero_norm_proteccion <- function(x) {
  if (is.null(x)) return(TABLERO_PROTECCION_DEFECTO)
  if (!(is.character(x) && length(x) == 1L && !is.na(x) && x %in% TABLERO_PROTECCIONES)) {
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("'proteccion' debe ser %s.", paste(sprintf("'%s'", TABLERO_PROTECCIONES), collapse = " o ")),
      campo = "proteccion", admitidas = as.list(TABLERO_PROTECCIONES))
  }
  x
}

.tablero_norm_mostrar_casos <- function(x) {
  if (is.null(x)) return(FALSE)
  if (!(is.logical(x) && length(x) == 1L && !is.na(x))) {
    .tablero_invalido("E_TABLERO_INVALIDO", "'mostrar_casos' debe ser true o false.", campo = "mostrar_casos")
  }
  x
}
