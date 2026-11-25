# Panorama de públicos en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha "Panorama de
# públicos"; decisiones del dueño del 2026-11-25: Q1 y Q2, opción A). Este archivo trae además el indicador por
# pregunta, que comparte con Fortalezas y alertas (dashboard_tablero_fortalezas.R).
#
# Consulta: una batería de una base (`variables`, de 2 a 12 preguntas, medida "frecuencia", sin cruce, sin ítems,
# sin bases comparadas) con
#   panorama: {indicador: "<id de agrupación o código>", referencia: 60}
# `referencia` es el porcentaje de la línea de referencia (60 si falta; de 0 a 100). `indicador` es opcional.
# Esta etapa cubre un público (la base del bloque). Varios públicos necesitan que comparar bases admita una batería
# por base (dashboard_tablero_comparar_bases.R y sus tres despachos): queda pendiente.
#
# Indicador de cada pregunta (`.tablero_indicador_de_parte`): no se calcula aquí. Es la celda que ya publica la parte
# de esa pregunta (`.tablero_resolver_partes`, la frecuencia de Analítica con la regla de códigos del estudio):
#   - la agrupación por código del documento con id `indicador` o, si no es una agrupación, la opción con ese código;
#   - sin `indicador`, la primera agrupación declarada de la pregunta que no es "Otros".
# Es la definición única del tablero (Q1, A): la misma cifra que una barra de esa pregunta, no `.radar_mb_pct`.
#   valor   porcentaje de 0 a 100 redondeado a un decimal (`.pulso_round_half_up`), el que se lee.
#   estado  el de la celda; "sin_indicador" si la pregunta no tiene la agrupación o la opción. Solo un punto
#           publicable lleva valor (en modo estricto la protección de la parte ya decidió).
#   base    la de la parte (casos que respondieron la pregunta).
#
# Lo que publica el motor y no el dibujo (como `.espec_panorama` de graficador_panorama.R, sobre las cifras que se
# leen):
#   mediana    la mediana de los valores publicados, redondeada a un decimal.
#   bajo       cuántas preguntas quedan por debajo de la referencia (valor < referencia).
#   preguntas  cuántas preguntas tienen valor: el denominador de "bajo" ("3 de 12").
#
# Forma: el resultado con partes de siempre más
#   panorama: {indicador: {codigo, etiqueta, tipo}, referencia, mediana, bajo, preguntas,
#              puntos: [{clave, etiqueta, valor, estado, base}]}

TABLERO_PANORAMA_CAMPOS <- c("indicador", "referencia")
TABLERO_PANORAMA_REFERENCIA <- 60
TABLERO_INDICADOR_DECIMALES <- 1L

# Reglas comunes de una consulta que lee un indicador por pregunta (panorama y extremos).
.tablero_norm_bateria_indicador <- function(consulta, campo, nombre, ctx) {
  vars <- unlist(consulta$variables)
  if (!identical(consulta$medida, "frecuencia")) {
    .tablero_falla("E_TABLERO_MEDIDA", sprintf("%s se calcula con frecuencia; la medida '%s' no.", nombre, consulta$medida),
                   ctx, medida = consulta$medida)
  }
  if (length(vars) < 2L) {
    .tablero_falla("E_TABLERO_CONSULTA", sprintf("%s necesita al menos 2 preguntas y trae %d.", nombre, length(vars)),
                   ctx, campo = "variables", recibidos = length(vars))
  }
  ajenos <- c(cruce = !is.null(consulta$cruce), items = length(consulta$items %||% list()) > 0L,
              comparar_bases = length(consulta$comparar_bases %||% list()) > 0L,
              comparar_total = isTRUE(consulta$comparar_total), brecha = isTRUE(consulta$brecha),
              salto = !is.null(consulta$salto), panorama = !is.null(consulta$panorama))
  ajenos <- ajenos[names(ajenos) != campo]
  if (any(ajenos)) {
    .tablero_falla("E_TABLERO_CONSULTA", sprintf("%s no lleva '%s'.", nombre, names(ajenos)[ajenos][[1]]), ctx,
                   campo = names(ajenos)[ajenos][[1]])
  }
  invisible(TRUE)
}

# `indicador` de un objeto de consulta: texto no vacío o NULL.
.tablero_norm_indicador <- function(x, campo, ctx) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  if (!.tablero_es_texto1(x) || !nzchar(trimws(x))) {
    .tablero_falla("E_TABLERO_CONSULTA", sprintf("'%s.indicador' debe ser el id de una agrupación o el código de una opción.", campo),
                   ctx, campo = paste0(campo, ".indicador"))
  }
  trimws(x)
}

#' Normaliza `panorama` de una consulta
#'
#' @param consulta La consulta ya normalizada, sin `panorama`.
#' @return `list(referencia, indicador?)` o `NULL` (y la clave no se escribe).
#' @keywords internal
.tablero_norm_panorama <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_CONSULTA", "'panorama' debe ser un objeto con el indicador y la referencia.", ctx, campo = "panorama")
  }
  .tablero_exigir_claves(x, TABLERO_PANORAMA_CAMPOS, "El panorama de la consulta", ctx, code = "E_TABLERO_CONSULTA")
  .tablero_norm_bateria_indicador(consulta, "panorama", "El panorama de públicos", ctx)
  ref <- .tablero_nulo(x$referencia)
  if (is.null(ref)) ref <- TABLERO_PANORAMA_REFERENCIA
  if (!(is.numeric(ref) && length(ref) == 1L && is.finite(ref) && ref >= 0 && ref <= 100)) {
    .tablero_falla("E_TABLERO_CONSULTA", "'panorama.referencia' debe ser un porcentaje de 0 a 100.", ctx, campo = "panorama.referencia")
  }
  out <- list(referencia = as.numeric(ref))
  ind <- .tablero_norm_indicador(x$indicador, "panorama", ctx)
  if (!is.null(ind)) out$indicador <- ind
  out
}

#' Indicador de una parte: la celda que ya publica, por id de agrupación o por código (ver la cabecera)
#' @return `list(codigo, etiqueta, tipo, valor, estado, fino)` o NULL si la pregunta no lo tiene.
#' @keywords internal
.tablero_indicador_de_parte <- function(r, indicador = NULL) {
  grupos <- r$grupos %||% list()
  celdas <- r$celdas %||% list()
  cod <- function(c) as.character(c$codigo %||% NA_character_)
  c <- NULL; tipo <- "agrupacion"
  if (is.null(indicador)) {
    c <- Find(function(g) !identical(cod(g), TABLERO_AGRUPACION_OTROS), grupos)
  } else {
    c <- Find(function(g) identical(cod(g), indicador), grupos)
    if (is.null(c)) { c <- Find(function(x) identical(cod(x), indicador), celdas); tipo <- "opcion" }
  }
  if (is.null(c)) return(NULL)
  publica <- identical(c$estado, "publicable") && !is.null(c$valor) && !is.na(c$valor) && !isTRUE(c$sin_casos)
  fino <- if (publica) 100 * as.numeric(c$valor) else NA_real_
  list(codigo = cod(c), etiqueta = as.character(c$etiqueta %||% cod(c)), tipo = tipo,
       valor = if (publica) .pulso_round_half_up(fino, TABLERO_INDICADOR_DECIMALES) else NA_real_,
       estado = as.character(c$estado), fino = fino)
}

#' Puntos del indicador: uno por parte, en el orden de la consulta
#' @return `list(indicador, puntos, finos, avisos)`.
#' @keywords internal
.tablero_indicador_puntos <- function(fuente, res, indicador = NULL) {
  ind <- NULL
  finos <- numeric(0)
  sin <- character(0)
  puntos <- lapply(res$partes %||% list(), function(p) {
    x <- .tablero_indicador_de_parte(p$resultado, indicador)
    if (is.null(x)) sin <<- c(sin, as.character(p$clave))
    if (is.null(ind) && !is.null(x)) ind <<- x[c("codigo", "etiqueta", "tipo")]
    finos <<- c(finos, if (is.null(x)) NA_real_ else x$fino)
    list(clave = as.character(p$clave), etiqueta = as.character(p$etiqueta %||% p$clave),
         valor = if (is.null(x)) NA_real_ else x$valor, estado = if (is.null(x)) "sin_indicador" else x$estado,
         base = as.integer(p$resultado$base %||% NA_integer_))
  })
  avisos <- list()
  que <- if (is.null(indicador)) "una agrupación de opciones declarada" else sprintf("la agrupación o la opción \"%s\"", indicador)
  if (length(sin)) {
    avisos[[1]] <- list(
      codigo = "sin_indicador",
      mensaje = if (length(sin) == 1L) {
        sprintf("La pregunta %s no tiene %s: no lleva punto.", .tablero_pregunta_en_aviso(fuente, sin[[1]]), que)
      } else sprintf("%d preguntas no tienen %s: no llevan punto.", length(sin), que),
      variables = as.list(sin))
  }
  list(indicador = ind, puntos = puntos, finos = finos, avisos = avisos)
}

#' Agrega el panorama a un resultado resuelto, si la consulta lo pide
#' @keywords internal
.tablero_panorama_agregar <- function(fuente, consulta, res) {
  if (is.null(consulta$panorama) || is.null(res$partes)) return(res)
  ref <- as.numeric(consulta$panorama$referencia %||% TABLERO_PANORAMA_REFERENCIA)
  x <- .tablero_indicador_puntos(fuente, res, consulta$panorama$indicador)
  v <- vapply(x$puntos, function(p) as.numeric(p$valor), numeric(1))
  v <- v[is.finite(v)]
  res$panorama <- list(
    indicador = x$indicador, referencia = ref,
    mediana = if (length(v)) .pulso_round_half_up(stats::median(v), TABLERO_INDICADOR_DECIMALES) else NA_real_,
    bajo = if (length(v)) as.integer(sum(v < ref)) else NA_integer_,
    preguntas = length(v),
    puntos = x$puntos)
  res$avisos <- c(res$avisos, x$avisos)
  res
}

#' Indicadores por pregunta: panorama y extremos (gancho del resolver)
#' @keywords internal
.tablero_indicadores_agregar <- function(fuente, consulta, res) {
  res <- .tablero_panorama_agregar(fuente, consulta, res)
  .tablero_extremos_agregar(fuente, consulta, res)   # dashboard_tablero_fortalezas.R
}
