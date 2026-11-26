# La misma pregunta en varias bases dentro de un bloque (decisión D1, "como
# multiapiladas"; contrato E3, sección 15).
#
# Consulta: `comparar_bases: [{base_datos, variable}]`, de dos a doce bases sin
# repetir, con `variables: []`, sin ítems, sin segmento, sin filtro fijo de
# bloque y sin `base_datos` propia (las partes dicen su base). Medidas:
# frecuencia, múltiple, promedio y media.
#
# Resultado: la forma de un resultado con partes (dashboard_tablero_resolver_partes.R)
# con una parte por base, `clave` = base_datos. Cada parte es la cifra suelta de
# su pregunta en su base, con la configuración de Analítica de esa base: su base
# de casos, su peso, su aviso de base pequeña y su rótulo (`rotulo_base`). Aquí
# no se calcula ninguna cifra.
#
# Reglas:
#   - D4: las preguntas tienen la misma lista de opciones (los mismos códigos) en
#     todas las bases. Si no, E_TABLERO_COMPARAR_BASES con los códigos de cada
#     base. Se compara por código, nunca por rótulo.
#   - D3: la base cuenta como eje para el tope de dos preguntas por cifra: un
#     bloque que compara bases admite un solo filtro (fijo de página o del lector).
#   - Un filtro se aplica a cada parte según su base (`.tablero_corte_de_base`); la
#     parte que no lo tiene lo avisa con `filtro_no_aplica`.
#
# Panorama de públicos (dashboard_tablero_panorama.R): con `panorama`, cada base lleva su batería en `variables` (de 2
# a 12 preguntas) y `variable` es la primera de ellas. Cada público se resuelve solo, con su batería, su mediana y su
# conteo bajo la referencia: no se empareja ninguna pregunta entre bases (ni por posición ni por rótulo), así que la
# regla D4 no se aplica. El resultado lleva arriba `panorama.publicos`, uno por base en el orden de la consulta
# (`.tablero_comparar_panorama`).
#
# La matriz de equivalencias del proyecto sugiere las preguntas equivalentes
# (`.tablero_equivalencias_sugeridas`, solo lectura); el documento guarda las
# referencias explícitas (ADR 0103, "la matriz sugiere, el gráfico decide").

TABLERO_COMPARAR_MEDIDAS <- c("frecuencia", "multiple", "promedio", "media")

.tablero_comparar_error <- function(mensaje, ...) {
  stop_api(400, "E_TABLERO_COMPARAR_BASES", mensaje, details = list(...))
}

#' Normaliza `comparar_bases` de una consulta
#'
#' @param consulta La consulta ya normalizada sin `comparar_bases`.
#' @return Lista de `{base_datos, variable}`; vacía si no compara.
#' @keywords internal
.tablero_norm_comparar_bases <- function(x, consulta, bloque = NA_character_) {
  ctx <- list(bloque = bloque)
  partes <- .tablero_arreglo(.tablero_nulo(x), "comparar_bases", ctx)
  if (!length(partes)) return(list())
  out <- lapply(partes, function(p) {
    if (!.tablero_es_objeto(p) || !length(p)) {
      .tablero_falla("E_TABLERO_CONSULTA", "Cada base comparada debe ser un objeto con su base y su pregunta.", ctx)
    }
    .tablero_exigir_claves(p, c("base_datos", "variable", "variables"), "Una base comparada", ctx, code = "E_TABLERO_CONSULTA")
    var <- if (.tablero_es_texto1(p$variable)) trimws(p$variable) else ""
    if (!nzchar(var)) {
      .tablero_falla("E_TABLERO_CONSULTA", "Cada base comparada necesita su pregunta.", ctx, campo = "comparar_bases")
    }
    out <- list(base_datos = .tablero_base_nombre(p$base_datos, "comparar_bases.base_datos", ctx, nulo = FALSE),
                variable = var)
    bateria <- .tablero_nulo(p$variables)
    if (!is.null(bateria)) {
      vars <- .tablero_nombres_variable(bateria, "comparar_bases.variables", ctx)
      if (length(vars) < 2L || length(vars) > TABLERO_MAX_PARTES) {
        .tablero_falla("E_TABLERO_CONSULTA",
          sprintf("La batería de una base comparada lleva de 2 a %d preguntas y trae %d.", TABLERO_MAX_PARTES, length(vars)),
          ctx, campo = "comparar_bases.variables", recibidos = length(vars))
      }
      if (!identical(vars[[1]], var)) {
        .tablero_falla("E_TABLERO_CONSULTA", "La pregunta de una base comparada con batería es la primera de su batería.",
                       ctx, campo = "comparar_bases.variable")
      }
      out$variables <- vars
    }
    out
  })
  bases <- vapply(out, `[[`, "", "base_datos")
  if (anyDuplicated(bases)) {
    .tablero_falla("E_TABLERO_CONSULTA", "Una base aparece dos veces entre las comparadas.", ctx,
                   bases = as.list(unique(bases[duplicated(bases)])))
  }
  if (length(out) < 2L || length(out) > TABLERO_MAX_PARTES) {
    .tablero_falla("E_TABLERO_CONSULTA",
      sprintf("Un bloque compara de 2 a %d bases y este trae %d.", TABLERO_MAX_PARTES, length(out)), ctx,
      campo = "comparar_bases", recibidos = length(out))
  }
  if (!consulta$medida %in% TABLERO_COMPARAR_MEDIDAS) {
    .tablero_falla("E_TABLERO_MEDIDA",
      sprintf("Comparar bases se calcula con %s; la medida '%s' no.", paste(TABLERO_COMPARAR_MEDIDAS, collapse = ", "),
              consulta$medida), ctx, medida = consulta$medida, admitidas = as.list(TABLERO_COMPARAR_MEDIDAS))
  }
  ajenos <- c(variables = length(consulta$variables) > 0L, items = length(consulta$items) > 0L,
              cruce = !is.null(consulta$cruce), filtro = !is.null(consulta$filtro),
              base_datos = !is.null(consulta$base_datos))
  if (any(ajenos)) {
    .tablero_falla("E_TABLERO_CONSULTA",
      sprintf("Un bloque que compara bases toma la base y la pregunta de cada parte: la consulta no lleva '%s'.",
              names(ajenos)[ajenos][[1]]), ctx, campo = names(ajenos)[ajenos][[1]])
  }
  out
}

#' Una batería por base solo va con el panorama, y el panorama que compara bases la exige en todas
#' @keywords internal
.tablero_comparar_exigir_baterias <- function(consulta, bloque = NA_character_) {
  partes <- consulta$comparar_bases %||% list()
  if (!length(partes)) return(invisible(TRUE))
  con <- vapply(partes, function(p) length(p$variables %||% list()) > 0L, logical(1))
  if (is.null(consulta$panorama) && any(con)) {
    .tablero_falla("E_TABLERO_CONSULTA", "Una batería por base solo va en un panorama de públicos.", list(bloque = bloque),
                   campo = "comparar_bases.variables")
  }
  if (!is.null(consulta$panorama) && !all(con)) {
    .tablero_falla("E_TABLERO_CONSULTA", "El panorama de públicos lleva la batería de cada base.", list(bloque = bloque),
                   campo = "comparar_bases.variables")
  }
  invisible(TRUE)
}

#' Panorama de varios públicos: el de cada parte, arriba y en el orden de la consulta
#'
#' Las cifras son las de cada público (`.tablero_panorama_agregar` dentro de su base); aquí solo se juntan. Los avisos
#' de cada base suben con el nombre de su público.
#' @keywords internal
.tablero_comparar_panorama <- function(consulta, resultados) {
  primero <- Find(function(x) !is.null(x$resultado$panorama$indicador), resultados)
  avisos <- list()
  publicos <- lapply(resultados, function(x) {
    p <- x$resultado$panorama %||% list()
    for (a in Filter(function(a) identical(a$codigo, "sin_indicador"), x$resultado$avisos %||% list())) {
      a$mensaje <- sprintf("%s: %s%s", x$rotulo_base, tolower(substr(a$mensaje, 1L, 1L)), substring(a$mensaje, 2L))
      a$base_datos <- x$base_datos
      avisos[[length(avisos) + 1L]] <<- a
    }
    list(base_datos = x$base_datos, rotulo_base = x$rotulo_base, mediana = p$mediana %||% NA_real_,
         bajo = p$bajo %||% NA_integer_, preguntas = p$preguntas %||% 0L, puntos = p$puntos %||% list())
  })
  list(panorama = list(indicador = primero$resultado$panorama$indicador,
                       referencia = as.numeric(consulta$panorama$referencia %||% TABLERO_PANORAMA_REFERENCIA),
                       publicos = publicos),
       avisos = avisos)
}

#' Códigos de la lista de opciones de una pregunta en una fuente (NULL si no tiene lista)
#' @keywords internal
.tablero_comparar_codigos <- function(fuente, var) {
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  if (is.null(entrada)) NULL else as.character(entrada$names)
}

#' Exige que las preguntas comparadas tengan la misma lista de opciones (D4)
#'
#' Mismos códigos en todas las bases (el orden no cuenta). Una media compara
#' preguntas numéricas, que no tienen lista. Falla con
#' E_TABLERO_COMPARAR_BASES y los códigos de cada base.
#' @keywords internal
.tablero_comparar_exigir_listas <- function(partes, fuentes, medida, bloque = NA_character_) {
  if (identical(medida, "media")) return(invisible(TRUE))
  codigos <- lapply(seq_along(partes), function(i) .tablero_comparar_codigos(fuentes[[i]], partes[[i]]$variable))
  sin_lista <- vapply(codigos, is.null, logical(1))
  if (any(sin_lista)) {
    p <- partes[[which(sin_lista)[[1]]]]
    .tablero_comparar_error(
      sprintf("'%s' no tiene lista de opciones en la base %s: no se compara con las demás.", p$variable,
              fuentes[[which(sin_lista)[[1]]]]$rotulo_base),
      bloque = bloque, base_datos = p$base_datos, variable = p$variable, motivo = "sin_lista")
  }
  ref <- sort(codigos[[1]])
  distintas <- which(!vapply(codigos, function(cs) identical(sort(cs), ref), logical(1)))
  if (length(distintas)) {
    i <- distintas[[1]]
    .tablero_comparar_error(
      sprintf("'%s' (%s) y '%s' (%s) no tienen la misma lista de opciones: solo se comparan preguntas con los mismos códigos.",
              partes[[1]]$variable, fuentes[[1]]$rotulo_base, partes[[i]]$variable, fuentes[[i]]$rotulo_base),
      bloque = bloque, motivo = "listas_distintas",
      partes = lapply(seq_along(partes), function(k) list(base_datos = partes[[k]]$base_datos,
                                                           variable = partes[[k]]$variable,
                                                           codigos = as.list(codigos[[k]]))),
      solo_en = lapply(seq_along(partes), function(k) as.list(setdiff(codigos[[k]], codigos[[1]]))),
      faltan = lapply(seq_along(partes), function(k) as.list(setdiff(codigos[[1]], codigos[[k]]))))
  }
  invisible(TRUE)
}

#' Resuelve un bloque que compara bases
#'
#' @param ctx Contexto del pedido (`.tablero_ctx`).
#' @param consulta Consulta normalizada con `comparar_bases`.
#' @param corte Corte del lector ya validado contra los filtros declarados.
#' @param pagina Página del bloque (su filtro fijo y su base), o NULL.
#' @return Resultado con `partes`, una por base.
#' @keywords internal
.tablero_resolver_comparar_bases <- function(ctx, consulta, corte = list(), minimo = NULL, pagina = NULL,
                                             bloque = NA_character_) {
  documento <- ctx$documento
  partes <- consulta$comparar_bases
  for (p in partes) .tablero_exigir_base(ctx, p$base_datos, bloque = bloque)
  minimo <- .tablero_minimo_normalizar(minimo %||% documento$minimo_casos)
  # D3: la base es un eje. Con ella, a lo más un filtro entre el fijo de la página y los del lector.
  fijos <- Filter(Negate(is.null), list(pagina$filtro))
  vars <- unique(c(vapply(fijos, `[[`, "", "variable"), vapply(corte %||% list(), `[[`, "", "variable")))
  if (length(vars) + 1L > TABLERO_TOPE_VARIABLES) {
    .tablero_corte_error(
      sprintf("La cifra compara bases y suma %d filtros; comparando bases el tope es un filtro.", length(vars)),
      bloque = bloque, variables = as.list(c(vars, "base_datos")), tope = TABLERO_TOPE_VARIABLES)
  }
  fuentes <- lapply(partes, function(p) .tablero_ctx_fuente(ctx, p$base_datos))
  # Con el panorama cada público va solo: no se empareja ninguna pregunta entre bases (cabecera).
  if (is.null(consulta$panorama)) .tablero_comparar_exigir_listas(partes, fuentes, consulta$medida, bloque)
  activa <- .tablero_ctx_activa(ctx)
  resultados <- lapply(seq_along(partes), function(i) {
    p <- partes[[i]]
    f <- fuentes[[i]]
    proy <- .tablero_ctx_documento(ctx, p$base_datos)
    cb <- .tablero_corte_de_base(corte, documento, p$base_datos, ctx$info, f, ctx$s, activa)
    pb <- if (!is.null(pagina)) .tablero_base_de_pagina(documento, pagina, activa) else NULL
    fp <- if (!is.null(pagina$filtro) && .tablero_filtro_aplica(pb, p$base_datos, ctx$info)) pagina$filtro else NULL
    q <- consulta
    q$comparar_bases <- NULL
    q$variables <- p$variables %||% list(p$variable)
    res <- .tablero_resolver_consulta(f, q, cb$aplica, minimo, filtros = proy$cortes,
                                      agrupaciones = proy$agrupaciones, filtro_pagina = fp, bloque = bloque)
    res$avisos <- c(res$avisos, cb$avisos,
                    .tablero_avisos_filtro_pagina(documento, pagina, p$base_datos, ctx$info, ctx$s, activa))
    list(clave = p$base_datos, base_datos = p$base_datos, rotulo_base = f$rotulo_base, variable = p$variable,
         resultado = res)
  })
  pano <- if (!is.null(consulta$panorama)) .tablero_comparar_panorama(consulta, resultados) else NULL
  if (!is.null(pano)) {
    resultados <- lapply(resultados, function(x) { x$resultado$panorama <- NULL; x })
  }
  out <- list(
    medida = consulta$medida,
    variables = list(),
    comparar_bases = partes,
    cruce = NA_character_,
    corte = corte %||% list(),
    ponderado = any(vapply(fuentes, function(f) isTRUE(f$ponderado), logical(1))),
    escala = switch(consulta$medida, media = "media", promedio = "media", "proporcion"),
    orden_filas = "consulta",
    proporciones_suman_uno = NA,
    base = NA_integer_,
    avisos = list(),
    celdas = list(),
    partes = resultados
  )
  if (!is.null(pano)) {
    out$panorama <- pano$panorama
    out$avisos <- pano$avisos
  }
  out
}

#' Preguntas equivalentes de otras bases que propone la matriz del proyecto
#'
#' Lee las filas confirmadas de `s$equivalencias_publicos` (sin `sugerida`) que
#' declaran `variable` en `base_datos` y, por cada otra base de esas filas que
#' existe en el estudio, su pregunta y si tiene la misma lista de opciones (la
#' regla D4 de `.tablero_comparar_exigir_listas`). Solo lectura: el documento
#' guarda lo que el analista elige. Una fila de la matriz no se interpreta por
#' su rótulo: se cruza por base y nombre de variable.
#' @return `list(base_datos, variable, sugerencias = [{fila, etiqueta, bases = [{base_datos,
#'   variable, rotulo_base, mismas_opciones, motivo}]}])`.
#' @keywords internal
.tablero_equivalencias_sugeridas <- function(ctx, base_datos, variable) {
  .tablero_exigir_base(ctx, base_datos)
  equiv <- ctx$s$equivalencias_publicos
  propia <- .tablero_ctx_fuente(ctx, base_datos)
  if (!.has_var_or_dummies(propia$data, variable)) {
    stop_api(400, "E_TABLERO_VARIABLE", sprintf("La variable '%s' no está en la base %s.", variable, propia$rotulo_base),
             details = list(variable = variable, base_datos = base_datos))
  }
  codigos_propios <- .tablero_comparar_codigos(propia, variable)
  sugerencias <- list()
  filas <- (equiv %||% list())$filas %||% list()
  for (i in seq_along(filas)) {
    f <- filas[[i]]
    if (!is.list(f) || isTRUE(f$sugerida) || !identical(.dumbbell_equiv_var(f, base_datos), variable)) next
    otras <- setdiff(names(f$variables %||% list()), base_datos)
    bases <- list()
    for (b in otras) {
      v <- .dumbbell_equiv_var(f, b)
      if (!nzchar(v) || (length(ctx$info$nombres) && !b %in% ctx$info$nombres)) next
      fb <- tryCatch(.tablero_ctx_fuente(ctx, b), api_error = function(e) e)
      if (inherits(fb, "api_error")) {
        bases[[length(bases) + 1L]] <- list(base_datos = b, variable = v,
          rotulo_base = .tablero_rotulo_base(ctx$s, ctx$documento, b)$rotulo,
          mismas_opciones = NA, motivo = "base_no_preparada")
        next
      }
      cod <- .tablero_comparar_codigos(fb, v)
      motivo <- if (!.has_var_or_dummies(fb$data, v)) "variable_no_esta"
                else if (is.null(cod) || is.null(codigos_propios)) "sin_lista"
                else if (!identical(sort(cod), sort(codigos_propios))) "listas_distintas"
                else NA_character_
      bases[[length(bases) + 1L]] <- list(base_datos = b, variable = v, rotulo_base = fb$rotulo_base,
                                          mismas_opciones = is.na(motivo), motivo = motivo)
    }
    if (!length(bases)) next
    etiqueta <- trimws(as.character(f$etiqueta_estandar %||% "")[1])
    sugerencias[[length(sugerencias) + 1L]] <- list(fila = i, etiqueta = if (is.na(etiqueta) || !nzchar(etiqueta)) NA_character_ else etiqueta,
                                                    bases = bases)
  }
  list(base_datos = base_datos, variable = variable, rotulo_base = propia$rotulo_base, sugerencias = sugerencias)
}
