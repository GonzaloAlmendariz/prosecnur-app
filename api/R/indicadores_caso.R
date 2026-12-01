# =============================================================================
# Valor por caso de los indicadores (ADR 0153 §2 y §3), etapa F1.2
# =============================================================================
#
# Reglas de variable calculada que se suman a `alguna`, `recodificar` y
# `formula` (base_variables_calculadas.R). Se declaran igual, en
# `estudio$bases[[b]]$variables_calculadas`, y se materializan al leer la base
# con `base_variables_materializar`, en orden de dependencias.
#
#   - `puntaje`: cada pregunta se lleva al rango elegido (0 a 100 por defecto)
#     según el orden de sus opciones sustantivas, con inversión por pregunta.
#     Cada pregunta puede traer su propia lista ("cada pregunta con su escala").
#     El valor del caso es el promedio de las preguntas respondidas.
#   - `suma`: suma de fuentes numéricas con pesos (`modo = "suma"`), prorrateada
#     al total de pesos cuando faltan respuestas, o conteo de condiciones
#     cumplidas (`modo = "conteo"`, sin prorrateo).
#   - `nivel`: clasificación por tramos de una fuente numérica (una pregunta o
#     el valor por caso de otro indicador). Entra al instrumento con sus niveles.
#   - `indice`: compuesto por caso, promedio ponderado de sus componentes; un
#     componente puede ser otro indicador (índices de índices).
#   - `condiciones`: 1 / 0 según `alguna`, `todas` o `ninguna` de sus
#     condiciones; si el resultado depende de una condición sin respuesta, el
#     caso queda sin dato, en los tres modos. Una condición puede pedir un
#     rango (`min`, `max`) sobre otro indicador.
#   - `razon`: numerador sobre denominador en cada caso; sin dato si falta uno o
#     el denominador es cero.
#
# Sin respuesta: celda vacía, valor no numérico donde se espera número, y todo
# código especial 80–99 de una variable con lista (`.equiv_bloques_es_especial`,
# la misma regla de `alguna` y de la fórmula). Una respuesta que no está en la
# lista declarada de un puntaje queda sin valor y se dice en stderr.
#
# Cobertura mínima por caso (ADR 0153 §2): en `puntaje`, `suma` e `indice` el
# caso tiene valor si respondió al menos `cobertura` de sus preguntas,
# fuentes, condiciones o componentes (la mitad por defecto). El borde cuenta:
# 2 de 4 con 0.5 tiene valor.

INDICADORES_CASO_REGLAS <- c("puntaje", "suma", "nivel", "indice", "condiciones", "razon")

INDICADORES_CASO_MODOS_CONDICIONES <- c("alguna", "todas", "ninguna")

# ¿El caso alcanza la cobertura? Con tolerancia para que 2/4 >= 0.5 no dependa
# de la coma flotante.
.indicadores_caso_cubre <- function(respondidas, total, cobertura) {
  total > 0 & respondidas >= cobertura * total - 1e-9
}

.indicadores_caso_numero <- function(df, variable, especiales_na) {
  .bv_formula_numero(df[[variable]], variable %in% especiales_na)
}

# Puntaje de una pregunta: posición de la respuesta entre las opciones
# sustantivas, llevada al rango. Devuelve list(valor, fuera = n fuera de lista).
# Opciones sustantivas de una pregunta, en orden, y si un código es "sin
# respuesta". Sin `sin_respuesta` declarado, las 80-99 no cuentan como posición
# y son sin respuesta; con él (también vacío), cuentan todas las opciones menos
# las declaradas. La migración de Dimensiones lo declara para reproducir el
# mapeo anterior (indicadores_migracion.R).
.indicadores_caso_sustantivas <- function(pregunta) {
  ops <- .codif_agrupar_codigo_chr(unlist(pregunta$opciones))
  if (is.null(pregunta$sin_respuesta)) {
    return(list(sust = ops[!.equiv_bloques_es_especial(ops)], es_sin = .equiv_bloques_es_especial))
  }
  sin <- .codif_agrupar_codigo_chr(unlist(pregunta$sin_respuesta))
  list(sust = ops[!ops %in% sin], es_sin = function(cod) cod %in% sin)
}

.indicadores_caso_puntaje_pregunta <- function(x, pregunta, rango) {
  op <- .indicadores_caso_sustantivas(pregunta)
  sust <- op$sust
  k <- length(sust)
  cod <- .codif_agrupar_codigo_chr(x)
  pos <- match(cod, sust)
  if (isTRUE(pregunta$invertir)) pos <- k + 1L - pos
  # Con una sola opción sustantiva vale el máximo del rango, como en el cálculo anterior.
  valor <- if (k == 1L) ifelse(is.na(pos), NA_real_, rango[[2]]) else
    rango[[1]] + (pos - 1) / (k - 1) * (rango[[2]] - rango[[1]])
  fuera <- !is.na(cod) & is.na(pos) & !op$es_sin(cod)
  list(valor = as.numeric(valor), fuera = sum(fuera))
}

.indicadores_caso_puntaje <- function(df, cv) {
  rango <- as.numeric(unlist(cv$rango %||% list(0, 100)))
  partes <- lapply(cv$preguntas, function(p) .indicadores_caso_puntaje_pregunta(df[[p$variable]], p, rango))
  fuera <- sum(vapply(partes, `[[`, numeric(1), "fuera"))
  if (fuera > 0) {
    message(sprintf("[indicadores_caso] \"%s\": %d respuestas fuera de la lista declarada quedan sin valor.",
                    .origen_externo_chr(cv$nombre), as.integer(fuera)))
  }
  m <- do.call(cbind, lapply(partes, `[[`, "valor"))
  .indicadores_caso_promedio(m, rep(1, ncol(m)), cv$cobertura)
}

# Promedio ponderado por fila de una matriz con NA, con cobertura por conteo.
.indicadores_caso_promedio <- function(m, pesos, cobertura) {
  presente <- !is.na(m)
  w <- matrix(pesos, nrow(m), ncol(m), byrow = TRUE) * presente
  num <- rowSums(ifelse(presente, m, 0) * w)
  den <- rowSums(w)
  out <- num / den
  out[!.indicadores_caso_cubre(rowSums(presente), ncol(m), cobertura %||% INDICADORES_COBERTURA_DEFECTO)] <- NA_real_
  out[!is.finite(out)] <- NA_real_
  round(out, 10)
}

# Una condición por caso: TRUE, FALSE o NA (sin respuesta). Por códigos, un
# código declarado cuenta aunque sea especial; uno especial no declarado, en una
# variable con lista, es sin respuesta. En una opción múltiple ("1 3") basta un token declarado. Por rango,
# sobre el número del caso.
.indicadores_caso_condicion <- function(df, cond, especiales_na) {
  if (length(cond$codigos)) {
    codigos <- .codif_agrupar_codigo_chr(unlist(cond$codigos))
    # Un 80-99 es especial solo en una variable con lista; en una numérica es un valor.
    con_lista <- cond$variable %in% especiales_na
    chr <- .codif_agrupar_codigo_chr(df[[cond$variable]])
    vapply(strsplit(ifelse(is.na(chr), "", chr), "\\s+"), function(tk) {
      tk <- tk[nzchar(tk)]
      if (any(tk %in% codigos)) return(TRUE)
      if (!length(tk)) return(NA)
      if (con_lista && all(.equiv_bloques_es_especial(tk))) return(NA)
      FALSE
    }, logical(1))
  } else {
    x <- .indicadores_caso_numero(df, cond$variable, especiales_na)
    lo <- if (is.null(cond$min)) -Inf else as.numeric(cond$min)
    hi <- if (is.null(cond$max)) Inf else as.numeric(cond$max)
    ifelse(is.na(x), NA, x >= lo & x <= hi)
  }
}

.indicadores_caso_matriz_condiciones <- function(df, cv) {
  esp <- unlist(cv$especiales_na) %||% character(0)
  do.call(cbind, lapply(cv$condiciones, .indicadores_caso_condicion, df = df, especiales_na = esp))
}

# Lógica de tres valores: el caso queda sin dato solo si el resultado depende
# de una condición sin respuesta.
.indicadores_caso_condiciones <- function(df, cv) {
  m <- .indicadores_caso_matriz_condiciones(df, cv)
  si <- rowSums(matrix(m %in% TRUE, nrow(m))) > 0
  no_todas <- rowSums(matrix(m %in% FALSE, nrow(m))) == ncol(m)
  alguna_no <- rowSums(matrix(m %in% FALSE, nrow(m))) > 0
  todas_si <- rowSums(matrix(m %in% TRUE, nrow(m))) == ncol(m)
  out <- rep(NA_character_, nrow(m))
  switch(cv$modo,
    alguna = { out[no_todas] <- "0"; out[si] <- "1" },
    todas = { out[alguna_no] <- "0"; out[todas_si] <- "1" },
    ninguna = { out[si] <- "0"; out[no_todas] <- "1" })
  out
}

.indicadores_caso_suma <- function(df, cv) {
  if (identical(cv$modo, "conteo")) {
    m <- .indicadores_caso_matriz_condiciones(df, cv)
    resp <- rowSums(!is.na(m))
    out <- rowSums(matrix(m %in% TRUE, nrow(m)))
    total <- ncol(m)
  } else {
    esp <- unlist(cv$especiales_na) %||% character(0)
    m <- do.call(cbind, lapply(cv$fuentes, function(f) .indicadores_caso_numero(df, f$variable, esp)))
    pesos <- vapply(cv$fuentes, function(f) as.numeric(f$peso %||% 1), numeric(1))
    w <- matrix(pesos, nrow(m), ncol(m), byrow = TRUE)
    resp <- rowSums(!is.na(m))
    # Prorrateo (Gonzalo, 2026-12-01): con preguntas sin responder que alcanzan
    # la cobertura, la suma de las respondidas se lleva al total de pesos:
    # sum(v * w) * (sum(w) de todas / sum(w) de las respondidas). El conteo no
    # se prorratea.
    out <- rowSums(ifelse(is.na(m), 0, m) * w) * (sum(pesos) / rowSums(w * !is.na(m)))
    out[!is.finite(out)] <- NA_real_
    total <- ncol(m)
  }
  out <- as.numeric(out)
  out[!.indicadores_caso_cubre(resp, total, cv$cobertura %||% INDICADORES_COBERTURA_DEFECTO)] <- NA_real_
  round(out, 10)
}

.indicadores_caso_indice <- function(df, cv) {
  esp <- unlist(cv$especiales_na) %||% character(0)
  m <- do.call(cbind, lapply(cv$componentes, function(k) .indicadores_caso_numero(df, k$variable, esp)))
  pesos <- vapply(cv$componentes, function(k) as.numeric(k$peso %||% 1), numeric(1))
  .indicadores_caso_promedio(m, pesos, cv$cobertura)
}

.indicadores_caso_nivel <- function(df, cv) {
  x <- .indicadores_caso_numero(df, cv$fuente, unlist(cv$especiales_na) %||% character(0))
  out <- rep(NA_character_, length(x))
  n_tramos <- length(cv$tramos)
  for (i in seq_len(n_tramos)) {
    t <- cv$tramos[[i]]
    dentro <- !is.na(x) & x >= as.numeric(t$desde) &
      (if (i == n_tramos) x <= as.numeric(t$hasta) else x < as.numeric(t$hasta))
    out[dentro & is.na(out)] <- .origen_externo_chr(t$codigo)
  }
  fuera <- sum(!is.na(x) & is.na(out))
  if (fuera > 0) {
    message(sprintf("[indicadores_caso] \"%s\": %d casos con valor quedan fuera de todos los tramos.",
                    .origen_externo_chr(cv$nombre), as.integer(fuera)))
  }
  out
}

.indicadores_caso_razon <- function(df, cv) {
  esp <- unlist(cv$especiales_na) %||% character(0)
  num <- .indicadores_caso_numero(df, cv$numerador, esp)
  den <- .indicadores_caso_numero(df, cv$denominador, esp)
  out <- num / den
  # Denominador cero da Inf o NaN; un término sin dato, NA: los tres sin dato.
  out[!is.finite(out)] <- NA_real_
  round(out, 10)
}

#' Valor por caso de una calculada de las reglas de indicadores
#'
#' La llama `base_variables_calcular` cuando la regla está en
#' `INDICADORES_CASO_REGLAS`; recibe la calculada ya normalizada por
#' `indicadores_caso_validar` y la data con sus fuentes ya materializadas.
#' @keywords internal
indicadores_caso_valor <- function(df, cv) {
  switch(.origen_externo_chr(cv[["regla"]]),
    puntaje = .indicadores_caso_puntaje(df, cv),
    suma = .indicadores_caso_suma(df, cv),
    nivel = .indicadores_caso_nivel(df, cv),
    indice = .indicadores_caso_indice(df, cv),
    condiciones = .indicadores_caso_condiciones(df, cv),
    razon = .indicadores_caso_razon(df, cv),
    rep(NA_character_, nrow(df)))
}

# --- Orden de materialización -------------------------------------------------

#' Orden de cálculo de las calculadas de una base, por dependencias
#'
#' Una calculada va después de las calculadas que usa (`variables`), no en el
#' orden en que se declararon; entre independientes se conserva la declaración.
#' @return list(orden = índices en `calcs`, bloqueadas = nombres que no
#'   pueden calcularse porque se citan en círculo o dependen de un círculo).
#' @keywords internal
indicadores_caso_orden <- function(calcs) {
  nombres <- vapply(calcs, function(cv) .origen_externo_chr(cv[["nombre"]]), character(1))
  deps <- lapply(calcs, function(cv) {
    v <- intersect(.base_variables_lista(cv[["variables"]]), nombres)
    setdiff(v, .origen_externo_chr(cv[["nombre"]]))
  })
  auto <- vapply(seq_along(calcs), function(i) nombres[[i]] %in% .base_variables_lista(calcs[[i]][["variables"]]),
                 logical(1))
  orden <- integer(0)
  hecho <- rep(FALSE, length(calcs))
  repeat {
    listos <- which(!hecho & !auto & vapply(deps, function(d) all(d %in% nombres[hecho]), logical(1)))
    if (!length(listos)) break
    i <- listos[[1]]
    orden <- c(orden, i)
    hecho[[i]] <- TRUE
  }
  list(orden = orden, bloqueadas = nombres[!hecho])
}
