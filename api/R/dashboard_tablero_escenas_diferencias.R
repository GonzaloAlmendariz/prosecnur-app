# Tarjeta de diferencias guardada en una escena (ADR 0151, enmienda del 2026-11-23;
# contrato E3, 21.1 y 21.2).
#
#   estado.diferencias: null o {bloque, lado, variable, codigo, por, otra}
#
#   bloque     id de una entrada del encuadre: el bloque (o gráfico propio) donde se pulsó
#              la opción. Da la base, el filtro fijo de su página y el de su consulta.
#   lado       "a" o "b" en la composición `comparacion`; null fuera de ella.
#   variable   pregunta de la opción (nombre de variable, la regla de `comparar`).
#   codigo     código de la opción (la regla de `.tablero_escena_codigo`).
#   por        una pregunta o "total".
#   otra       otro código de la misma `variable` o null; solo con `por` distinto de "total".
#
# Al guardar se comprueba solo lo que depende de la escena (forma, entrada del encuadre,
# lado y que no conviva con "comparar por"). Lo que depende del contenido del bloque o de
# la base es aviso de la revisión (`.tablero_escena_avisos_diferencias`), porque el bloque
# se edita en Diseño y un PUT de un recorrido que nadie tocó no debe fallar por eso.
# La consulta que la calcula es la de dashboard_tablero_diferencias.R; el paquete la lleva
# en dashboard_tablero_paquete_diferencias.R. Todo se cruza por id y por código.

# --- Al guardar --------------------------------------------------------------------------

# Falla con el campo de la tarjeta: "'diferencias.<campo>' debe ser <que>.".
.tablero_dif_escena_falla <- function(campo, que, contexto) {
  .tablero_falla("E_TABLERO_INVALIDO", sprintf("'diferencias.%s' debe ser %s.", campo, que), contexto,
                 campo = paste0("estado.diferencias.", campo))
}

#' Normaliza la tarjeta de diferencias de una escena (solo su forma)
#'
#' @return NULL o `list(bloque, lado, variable, codigo, por, otra)` con `lado` y `otra`
#'   NULL cuando no van.
#' @keywords internal
.tablero_norm_diferencias <- function(x, contexto) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "La tarjeta de diferencias de la escena debe ser un objeto.", contexto,
                   campo = "estado.diferencias")
  }
  .tablero_exigir_claves(x, .TABLERO_CLAVES_DIFERENCIAS, "La tarjeta de diferencias", contexto)   # dashboard_tablero_escenas.R
  x <- .tablero_nulos_en(x, c("lado", "otra"))
  if (!(.tablero_es_texto1(x$bloque) && grepl(.TABLERO_ID_REGEX, x$bloque))) {
    .tablero_dif_escena_falla("bloque", "el id de un bloque del encuadre", contexto)
  }
  lado <- x$lado
  if (!is.null(lado) && !(.tablero_es_texto1(lado) && lado %in% c("a", "b"))) {
    .tablero_dif_escena_falla("lado", "\"a\", \"b\" o null", contexto)
  }
  if (!.tablero_es_nombre_variable(x$variable)) .tablero_dif_escena_falla("variable", "el nombre de una variable", contexto)
  if (!.tablero_es_codigo_opcion(x$codigo)) .tablero_dif_escena_falla("codigo", "el código de una opción", contexto)
  if (!.tablero_es_nombre_variable(x$por)) {
    .tablero_dif_escena_falla("por", "el nombre de una variable o \"total\"", contexto)
  }
  otra <- x$otra
  if (!is.null(otra) && !.tablero_es_codigo_opcion(otra)) .tablero_dif_escena_falla("otra", "el código de una opción", contexto)
  out <- list(bloque = x$bloque, lado = lado, variable = trimws(x$variable), codigo = trimws(as.character(x$codigo)),
              por = trimws(x$por), otra = if (is.null(otra)) NULL else trimws(as.character(otra)))
  if (identical(out$por, out$variable)) {
    .tablero_falla("E_TABLERO_INVALIDO", "La pregunta no se compara por sí misma: elige otro grupo.", contexto,
                   campo = "estado.diferencias.por")
  }
  if (!is.null(out$otra) && identical(out$por, TABLERO_DIFERENCIAS_TOTAL)) {   # dashboard_tablero_diferencias.R
    .tablero_falla("E_TABLERO_INVALIDO",
                   "'Con otra respuesta' se compara por un grupo: 'otra' no va con 'por' igual a 'total'.", contexto,
                   campo = "estado.diferencias.otra")
  }
  if (!is.null(out$otra) && identical(out$otra, out$codigo)) {
    .tablero_falla("E_TABLERO_INVALIDO", "'otra' tiene que ser otra respuesta de la pregunta, no la misma.", contexto,
                   campo = "estado.diferencias.otra")
  }
  out
}

#' Reglas de la tarjeta frente al resto de la escena (al guardar)
#'
#' No convive con "comparar por" (decisión D1, opción a); en una comparación dice de qué
#' lado sale y fuera de ella no lleva lado; su bloque es una entrada del encuadre (D2, a).
#' @keywords internal
.tablero_exigir_diferencias <- function(estado, encuadre, composicion, contexto) {
  d <- estado$diferencias
  if (is.null(d)) return(invisible(TRUE))
  if (!is.null(estado$comparar)) {
    .tablero_falla("E_TABLERO_INVALIDO", "La escena compara por una pregunta o muestra una tarjeta de diferencias, no las dos.",
                   contexto, campo = "estado.diferencias")
  }
  comparacion <- identical(composicion, "comparacion")
  if (comparacion && is.null(d$lado)) {
    .tablero_falla("E_TABLERO_INVALIDO", "En una comparación la tarjeta dice de qué lado sale.", contexto,
                   campo = "estado.diferencias.lado")
  }
  if (!comparacion && !is.null(d$lado)) {
    .tablero_falla("E_TABLERO_INVALIDO", "Solo una comparación tiene lados.", contexto, campo = "estado.diferencias.lado")
  }
  hay <- Filter(function(e) identical(e$bloque, d$bloque) && (!comparacion || identical(e$lado, d$lado)), encuadre$bloques)
  if (!length(hay)) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("La tarjeta de diferencias sale del bloque '%s', que no está en el encuadre de la escena.", d$bloque),
      contexto, campo = "estado.diferencias.bloque", bloque = d$bloque, lado = d$lado %||% NA_character_)
  }
  invisible(TRUE)
}

#' La entrada del encuadre de la que sale la tarjeta (bloque y, en una comparación, lado)
#' @keywords internal
.tablero_dif_entrada_de_escena <- function(escena) {
  d <- escena$estado$diferencias
  if (is.null(d)) return(NULL)
  Find(function(e) identical(e$bloque, d$bloque) && identical(e$lado, d$lado), escena$encuadre$bloques)
}

# --- En la revisión contra la base ---------------------------------------------------------

# Códigos que la base conoce para una pregunta: los del instrumento y los observados.
.tablero_dif_codigos_de <- function(info) {
  unique(c(vapply(info$opciones %||% list(), function(o) as.character(o$codigo), ""),
           vapply(info$categorias %||% list(), function(o) as.character(o$codigo), "")))
}

# Motivo por el que la tarjeta no se puede calcular en su bloque, o NULL. `campo` dice qué
# clave de la tarjeta lo causa.
.tablero_dif_motivo <- function(d, l, por_var, excluidas, declaradas, varias, activa) {
  b <- l$bloque
  q <- b$consulta
  # Un bloque que compara bases muestra sus preguntas en `comparar_bases`, no en `variables`:
  # se dice que compara bases antes de decir que no muestra la pregunta.
  if (length(q$comparar_bases %||% list())) return(list(motivo = "compara_bases", campo = "bloque", valor = d$bloque))
  sin_cifras <- is.null(q) || b$tipo %in% .tablero_tipos_sin_datos()   # dashboard_tablero_escenas.R
  if (sin_cifras || !d$variable %in% .tablero_dif_variables_de_bloque(b)) {   # dashboard_tablero_diferencias.R
    return(list(motivo = "bloque_sin_pregunta", campo = "variable", valor = d$variable))
  }
  total <- identical(d$por, TABLERO_DIFERENCIAS_TOTAL)
  for (v in c(d$variable, if (!total) d$por)) {
    if (v %in% excluidas) return(list(motivo = "excluida", campo = if (identical(v, d$variable)) "variable" else "por", valor = v))
  }
  info <- por_var[[d$variable]]
  if (is.null(info)) return(list(motivo = "no_esta", campo = "variable", valor = d$variable))
  codigos <- .tablero_dif_codigos_de(info)
  for (k in c("codigo", "otra")) {
    v <- d[[k]]
    if (!is.null(v) && !v %in% codigos) return(list(motivo = "codigo_no_esta", campo = k, valor = v))
  }
  if (!total) {
    g <- por_var[[d$por]]
    if (is.null(g)) return(list(motivo = "grupo_no_esta", campo = "por", valor = d$por))
    if (!isTRUE(g$sirve_como_corte)) return(list(motivo = "grupo_no_es_unica", campo = "por", valor = d$por))
  }
  if (total && !length(declaradas)) return(list(motivo = "sin_filtros", campo = "por", valor = d$por))
  if (varias && !l$base %in% activa) return(list(motivo = "cruce_fuera_de_la_activa", campo = "bloque", valor = d$bloque))
  NULL
}

.tablero_dif_causa <- function(m, d) {
  b <- d$bloque
  switch(m$motivo,
    bloque_sin_pregunta = sprintf("el bloque '%s' no muestra '%s' o no tiene cifras", b, d$variable),
    compara_bases = sprintf("el bloque '%s' compara bases y la tarjeta es de una sola base", b),
    excluida = sprintf("'%s' está entre las preguntas excluidas de la base del bloque '%s'", m$valor, b),
    no_esta = sprintf("'%s' no es una pregunta de la base del bloque '%s'", d$variable, b),
    codigo_no_esta = sprintf("'%s' no es una respuesta de '%s'", m$valor, d$variable),
    grupo_no_esta = sprintf("'%s' no es una pregunta de la base del bloque '%s'", d$por, b),
    grupo_no_es_unica = sprintf("'%s' no es una pregunta de respuesta única", d$por),
    sin_filtros = "el tablero no declara filtros con los que comparar el total",
    cruce_fuera_de_la_activa = sprintf("el bloque '%s' es de una base de repeats que no es la activa, y ahí los cruces no se calculan", b))
}

#' Avisos de la tarjeta de diferencias de una escena
#'
#' `diferencias_no_aplica` (con su `motivo`) cuando la tarjeta ya no se puede calcular en
#' su bloque, y `diferencias_fuera_del_tope` cuando los filtros fijos del bloque y de su
#' página, los de la escena y de su lado (sin los que caen sobre `variable` o `por`) más
#' el grupo suman más de dos preguntas. Con `por = "total"` el tope no se mira aquí: cada
#' parte que no cabe sale en `omitidos` con el motivo `tope` (contrato E3, 20.5).
#'
#' @param l Entrada del índice de bloques de la revisión (`.tablero_recorridos_revisar`).
#' @keywords internal
.tablero_escena_avisos_diferencias <- function(escena, l, por_var, documento, varias = FALSE, activa = NULL) {
  d <- escena$estado$diferencias
  if (is.null(d) || is.null(l)) return(list())
  doc <- l$documento %||% documento
  declaradas <- as.character(unlist(doc$cortes$variables %||% documento$cortes$variables))
  m <- .tablero_dif_motivo(d, l, l$por_var %||% por_var, .tablero_excluidas_de(doc), declaradas, varias, activa)
  if (!is.null(m)) {
    return(list(.tablero_recorridos_aviso("diferencias_no_aplica",   # dashboard_tablero_recorridos.R
      sprintf("La tarjeta de diferencias de la escena compara '%s', pero %s.", d$variable, .tablero_dif_causa(m, d)),
      campo = paste0("estado.diferencias.", m$campo), bloque = d$bloque, lado = d$lado, valor = m$valor, motivo = m$motivo)))
  }
  if (identical(d$por, TABLERO_DIFERENCIAS_TOTAL)) return(list())
  entrada <- .tablero_dif_entrada_de_escena(escena)
  lector <- .tablero_filtros_del_lado(escena$estado$filtro, entrada$filtro %||% list())   # dashboard_tablero_escenas.R
  # El filtro fijo de la página proyectada sobre la base del bloque, como lo aplica la consulta.
  pg <- Find(function(p) identical(p$id, l$pagina$id), doc$paginas %||% list())
  fijo_pagina <- if (is.null(pg)) l$pagina$filtro else pg$filtro
  vars <- unique(c(fijo_pagina$variable, l$bloque$consulta$filtro$variable,
                   setdiff(vapply(lector, `[[`, "", "variable"), c(d$variable, d$por))))
  if (length(vars) + 1L > TABLERO_TOPE_VARIABLES) {
    return(list(.tablero_recorridos_aviso("diferencias_fuera_del_tope",
      sprintf("La tarjeta de diferencias del bloque '%s' suma %d %s entre sus filtros y los de la escena: no admite además comparar por '%s'.",
              d$bloque, length(vars), if (length(vars) == 1L) "pregunta" else "preguntas", d$por),
      campo = "estado.diferencias", bloque = d$bloque, lado = d$lado, valor = d$por, variables = as.list(c(vars, d$por)))))
  }
  list()
}
