# =============================================================================
# Regla propia "Ítems de sentido opuesto" (tipo `items_opuestos`)
# =============================================================================
# Dos afirmaciones de sentido opuesto ("Puedo hablar de cualquier tema con mi
# familia" frente a "No puedo hablar con mi mamá de temas difíciles") no
# deberían quedar en el mismo extremo de su escala. La regla toma una pregunta
# de referencia (`variables[1]`) y una o varias opuestas (`variables[-1]`) y
# marca el caso cuando la referencia y alguna opuesta están las dos en el
# extremo alto o las dos en el extremo bajo de su propia escala.
#
# Parámetros:
#   tramo       cuántos valores de cada punta cuentan como extremo (1 = solo el
#               valor de la punta; 2 = los dos últimos). Por defecto 1.
#   no_cuentan  códigos que no cuentan como respuesta (88 "No aplica").
#   escalas     { <variable>: { min, max } } para cada pregunta de `variables`;
#               las escalas pueden diferir (1 a 4 contra 1 a 7).
#
# Marca de una fila, por opuesta j: la referencia y la opuesta j tienen
# respuesta numérica dentro de su escala, ninguna está en `no_cuentan` y las dos
# están en el extremo alto (valor >= max - tramo + 1) o las dos en el bajo
# (valor <= min + tramo - 1). La fila se marca si choca con alguna opuesta. Un
# vacío nunca marca. Un valor fuera de la escala (88 en una escala de 1 a 7,
# aunque no se haya declarado en `no_cuentan`) no es extremo de nada.
#
# Grano: fila de la tabla donde corre la regla (el caso en la principal). La
# cifra de la regla es la del motor: casos marcados sobre las filas que evalúa
# la auditoría (o las que cumplen el "Solo revisar cuando"); este archivo no
# cuenta casos, solo decide la marca de cada fila.
#
# Una sola función mide cada fila (`.regla_opuestos_medir()`): el texto R que
# va al plan, a la auditoría y al script de limpieza es esa misma función
# escrita en línea (deparse), y lo que leen el conteo previo y Hallazgos sale
# de llamarla directamente. La función no lleva ningún "=" suelto ni
# argumentos con nombre: `evaluar_consistencia()` normaliza el texto del plan y
# convierte "=" en "==".

.REGLA_OPUESTOS_TIPO <- "items_opuestos"

.regla_opuestos_es <- function(r) {
  identical(as.character((r %||% list())$tipo %||% "")[1], .REGLA_OPUESTOS_TIPO)
}

#' Mide cada fila de una regla de ítems de sentido opuesto
#'
#' @param cols lista de columnas: la referencia primero y luego las opuestas.
#' @param mins,maxs mínimo y máximo de la escala de cada columna, en el mismo
#'   orden.
#' @param tramo entero: valores de cada punta que cuentan como extremo.
#' @param no_cuentan códigos que no cuentan como respuesta.
#' @return lista con `marca` (por fila), `extremo` ("alto", "bajo" o NA: dónde
#'   está la referencia cuando choca), `choca` (matriz fila por opuesta), `alto`
#'   y `bajo` (matrices fila por pregunta, la referencia en la columna 1).
#' @keywords internal
.regla_opuestos_medir <- function(cols, mins, maxs, tramo, no_cuentan) {
  norm <- function(x) {
    x <- if (is.factor(x)) as.character(x) else as.character(unclass(x))
    x <- trimws(x)
    x[x %in% c("", "NA")] <- NA
    sub("^(-?[0-9]+)[.]0+$", "\\1", x)
  }
  k <- length(cols)
  n <- if (k) length(cols[[1L]]) else 0L
  no_cuentan <- norm(no_cuentan)
  alto <- matrix(FALSE, n, k)
  bajo <- matrix(FALSE, n, k)
  for (j in seq_len(k)) {
    v <- norm(cols[[j]])
    v[v %in% no_cuentan] <- NA
    num <- suppressWarnings(as.numeric(v))
    en_escala <- !is.na(num) & num >= mins[j] & num <= maxs[j]
    alto[, j] <- en_escala & num >= maxs[j] - tramo + 1
    bajo[, j] <- en_escala & num <= mins[j] + tramo - 1
  }
  m <- max(k - 1L, 0L)
  choca_alto <- matrix(alto[, -1L], n, m) & alto[, 1L]
  choca_bajo <- matrix(bajo[, -1L], n, m) & bajo[, 1L]
  choca <- choca_alto | choca_bajo
  marca <- rowSums(choca) > 0L
  extremo <- ifelse(marca & alto[, 1L], "alto", ifelse(marca & bajo[, 1L], "bajo", NA_character_))
  stats::setNames(list(marca, extremo, choca, alto, bajo), c("marca", "extremo", "choca", "alto", "bajo"))
}

# Los parámetros normalizados, sin validar. `escalas` queda alineada con
# `vars`: un mínimo o máximo que falta o no es número queda NA (y su crudo en
# `min_crudo`/`max_crudo`) para que el esquema lo rechace con causa.
.regla_opuestos_params <- function(params, vars) {
  params <- params %||% list()
  tramo_crudo <- unlist(params$tramo, use.names = FALSE)
  tramo_dado <- length(tramo_crudo) > 0L && !is.na(tramo_crudo[1]) && nzchar(trimws(as.character(tramo_crudo[1])))
  escalas <- params$escalas
  if (!is.list(escalas)) escalas <- list()
  lado <- function(v, cual) {
    e <- escalas[[v]]
    crudo <- if (is.list(e)) unlist(e[[cual]], use.names = FALSE) else NULL
    if (!length(crudo) || is.na(crudo[1]) || !nzchar(trimws(as.character(crudo[1])))) return(NA)
    crudo[1]
  }
  min_crudo <- vapply(vars, function(v) as.character(lado(v, "min")), character(1))
  max_crudo <- vapply(vars, function(v) as.character(lado(v, "max")), character(1))
  list(
    tramo = if (tramo_dado) suppressWarnings(as.numeric(tramo_crudo[1])) else 1,
    tramo_crudo = if (tramo_dado) tramo_crudo[1] else NA,
    no_cuentan = .regla_chr_values(params$no_cuentan),
    vars = vars,
    con_escala = vapply(vars, function(v) is.list(escalas[[v]]), logical(1)),
    min = suppressWarnings(as.numeric(min_crudo)),
    max = suppressWarnings(as.numeric(max_crudo)),
    min_crudo = min_crudo, max_crudo = max_crudo
  )
}

.regla_opuestos_vars <- function(r) {
  vars <- as.character(unlist(r$variables %||% list(), use.names = FALSE))
  trimws(vars[!is.na(vars)])
}

.regla_opuestos_num <- function(x) format(x, trim = TRUE, scientific = FALSE, drop0trailing = TRUE)

# Esquema: se llama desde `.validar_regla_custom()` con la regla entera, antes
# del control genérico de variables, para que una regla con una sola pregunta
# diga eso y no "faltan variables".
.regla_opuestos_validar <- function(r) {
  vars <- .regla_opuestos_vars(r)
  vars <- vars[nzchar(vars)]
  if (length(vars) < 2L) {
    stop_api(400, "E_REGLA_OPUESTOS_PREGUNTAS",
             "Elige la pregunta de referencia y al menos una pregunta de sentido opuesto.",
             details = list(n_preguntas = length(vars)))
  }
  repetidas <- unique(vars[duplicated(vars)])
  if (length(repetidas)) {
    stop_api(400, "E_REGLA_OPUESTOS_REPETIDAS",
             sprintf("La pregunta %s está más de una vez en la regla.", repetidas[1]),
             details = list(repetidas = as.list(repetidas)))
  }
  p <- .regla_opuestos_params(r$params, vars)
  for (j in seq_along(vars)) .regla_opuestos_validar_escala(p, j)
  .regla_opuestos_validar_tramo(p)
  invisible(TRUE)
}

.regla_opuestos_validar_escala <- function(p, j) {
  v <- p$vars[j]
  if (!p$con_escala[j]) {
    stop_api(400, "E_REGLA_OPUESTOS_ESCALA",
             sprintf("Falta la escala de la pregunta %s: no se puede saber cuáles son sus extremos.", v),
             details = list(variable = v))
  }
  for (lado in c("min", "max")) {
    crudo <- p[[paste0(lado, "_crudo")]][j]
    if (is.na(crudo) || is.na(p[[lado]][j])) {
      stop_api(400, "E_REGLA_OPUESTOS_ESCALA",
               sprintf("El %s de la escala de %s debe ser un número%s.",
                       if (lado == "min") "mínimo" else "máximo", v,
                       if (is.na(crudo)) "" else sprintf("; llegó \"%s\"", crudo)),
               details = list(variable = v, lado = lado, valor = if (is.na(crudo)) NA else crudo))
    }
  }
  if (p$min[j] >= p$max[j]) {
    stop_api(400, "E_REGLA_OPUESTOS_ESCALA",
             sprintf("En la escala de %s, el mínimo (%s) debe ser menor que el máximo (%s).",
                     v, .regla_opuestos_num(p$min[j]), .regla_opuestos_num(p$max[j])),
             details = list(variable = v, min = p$min[j], max = p$max[j]))
  }
  invisible(TRUE)
}

# El tramo más largo que admite la escala más corta: con más, el extremo alto
# y el bajo se tocarían y un mismo valor sería las dos cosas.
.regla_opuestos_tramo_maximo <- function(p) {
  as.integer(floor(min(p$max - p$min + 1) / 2))
}

.regla_opuestos_validar_tramo <- function(p) {
  tope <- .regla_opuestos_tramo_maximo(p)
  t <- p$tramo
  if (is.na(t) || t != round(t) || t < 1 || t > tope) {
    stop_api(400, "E_REGLA_OPUESTOS_TRAMO",
             if (tope < 1L) {
               "La escala más corta de la regla no tiene dos extremos distintos."
             } else {
               sprintf("Los valores de cada punta que cuentan como extremo deben ser un número entero entre 1 y %d (la mitad de la escala más corta).", tope)
             },
             details = list(tramo = if (is.na(p$tramo_crudo)) NA else p$tramo_crudo, maximo = tope))
  }
  invisible(TRUE)
}

# El texto R de la marca: la función de medida en línea, aplicada a las
# columnas por nombre (con comillas invertidas: un nombre de columna no siempre
# es sintáctico).
.regla_expr_opuestos <- function(vars, params) {
  vars <- as.character(vars)
  p <- .regla_opuestos_params(params, vars)
  fn <- paste(deparse(.regla_opuestos_medir, width.cutoff = 500L), collapse = "\n")
  cols <- sprintf("list(%s)", paste(sprintf("`%s`", gsub("`", "\\\\`", vars)), collapse = ", "))
  args <- c(cols, deparse1(unname(p$min)), deparse1(unname(p$max)),
            sprintf("%dL", as.integer(p$tramo)), deparse1(p$no_cuentan))
  sprintf("(%s)(%s)$marca", fn, paste(args, collapse = ", "))
}

# La regla del motor (puente de reglas propias). La referencia es la revisada
# y las opuestas van de comparadas: el motor exige todas en la base y dice cuál
# falta.
.regla_opuestos_rule <- function(vars, params, gate, nombre, objetivo, severidad) {
  out <- .rule_custom_raw_expr(
    vars = vars, expr = .regla_expr_opuestos(vars, params),
    gate = gate, tipo_regla = "coherence",
    nombre = nombre, objetivo = objetivo, severidad = severidad
  )
  out$presentation <- utils::modifyList(out$presentation %||% list(),
                                        list(subtipo_semantico = .REGLA_OPUESTOS_TIPO))
  out
}

# Mide filas sueltas de una tabla (los ejemplos del conteo previo, un caso de
# Hallazgos) con la misma función que marca.
.regla_opuestos_medir_filas <- function(df, filas, vars, params) {
  p <- .regla_opuestos_params(params, vars)
  cols <- lapply(vars, function(v) if (v %in% names(df)) df[[v]][filas] else rep(NA, length(filas)))
  .regla_opuestos_medir(cols, unname(p$min), unname(p$max), as.integer(p$tramo), p$no_cuentan)
}

# Fila `i` medida: el extremo de la referencia y las opuestas con las que choca.
.regla_opuestos_resumen <- function(med, i, vars) {
  choca <- vars[-1L][med$choca[i, ]]
  list(extremo = med$extremo[i], choca_con = as.list(choca))
}

# Un ejemplo del conteo previo: resaltan la referencia y las opuestas que
# chocan, y el ejemplo lleva `opuestos` (extremo y choca_con, siempre arreglo).
.regla_opuestos_ejemplo <- function(ejemplo, df, i, regla) {
  vars <- .regla_opuestos_vars(regla)
  med <- .regla_opuestos_medir_filas(df, i, vars, regla$params)
  r <- .regla_opuestos_resumen(med, 1L, vars)
  falla <- c(vars[1L], unlist(r$choca_con))
  ejemplo$valores <- lapply(ejemplo$valores, function(v) {
    if (v$variable %in% vars) v$falla <- v$variable %in% falla
    v
  })
  ejemplo$opuestos <- r
  ejemplo
}

# Lo que el conteo previo devuelve de la regla: el tramo y la escala de cada
# pregunta, tal como se midieron.
.regla_opuestos_lectura <- function(regla) {
  vars <- .regla_opuestos_vars(regla)
  p <- .regla_opuestos_params(regla$params, vars)
  escalas <- stats::setNames(lapply(seq_along(vars), function(j) list(min = p$min[j], max = p$max[j])), vars)
  list(tramo = as.integer(p$tramo), escalas = escalas)
}

# --- Frase del catálogo -------------------------------------------------------

#' Frase de una regla de ítems de sentido opuesto
#'
#' "Se marca cuando P8_4 y alguna de P13_1 o P16_7 están en el mismo extremo de
#' su escala. Cuenta como extremo el valor de cada punta de la escala. 88 no
#' cuenta como respuesta."
#' @param info lo que arma el catálogo (`propia` es la regla guardada).
#' @param ctx contexto de redacción.
#' @return fichas de la frase (sin el filtro).
#' @keywords internal
.vrf_frase_opuestos <- function(info, ctx) {
  propia <- info$propia %||% list()
  vars <- .regla_opuestos_vars(propia)
  vars <- vars[nzchar(vars)]
  if (length(vars) < 2L) {
    .vrf_marcar_incompleta(ctx)
    return(.vrf_t(.VRF_TEXTO_ILEGIBLE))
  }
  p <- .regla_opuestos_params(propia$params, vars)
  opuestas <- vars[-1L]
  out <- c(.vrf_t("Se marca cuando "), .vrf_q(vars[1L], ctx),
           .vrf_t(if (length(opuestas) == 1L) " y " else " y alguna de "),
           .vrf_lista_preguntas(opuestas, ctx, conector = " o "),
           .vrf_t(" están en el mismo extremo de su escala: las dos en el alto o las dos en el bajo."))
  # La misma frase que la del editor (fraseDeOpuestos, customRuleNarrative.ts).
  t <- as.integer(p$tramo)
  if (!is.na(t)) {
    out <- c(out, .vrf_t(if (t == 1L) " Cuenta como extremo solo el valor de la punta."
                         else if (t == 2L) " Cuentan como extremo los dos valores de cada punta."
                         else sprintf(" Cuentan como extremo los %d valores de cada punta.", t)))
  }
  if (length(p$no_cuentan)) {
    out <- c(out, .vrf_t(" "), .vrf_lista_valores(p$no_cuentan, vars[1L], ctx, conector = " y "),
             .vrf_t(if (length(p$no_cuentan) == 1L) " no cuenta como respuesta." else " no cuentan como respuesta."))
  }
  out
}

# --- Enunciado del hallazgo ---------------------------------------------------

# Contexto para el enunciado de un caso, o NULL si la regla no es de este tipo.
.regla_opuestos_contexto <- function(propia) {
  if (is.null(propia) || !.regla_opuestos_es(propia)) return(NULL)
  list(vars = .regla_opuestos_vars(propia), params = propia$params %||% list())
}

#' Enunciado del caso marcado por una regla de ítems de sentido opuesto
#'
#' @param opuestos contexto (`.regla_opuestos_contexto()`).
#' @param valores valores del caso por pregunta.
#' @param regla contexto de redacción (para los rótulos de las preguntas).
#' @param etiquetas_valor mapa código a rótulo por pregunta.
#' @return lista con `hecho`, `choque` y `resumen`.
#' @keywords internal
.regla_opuestos_enunciado <- function(opuestos, valores, regla = list(), etiquetas_valor = list()) {
  vars <- as.character(opuestos$vars)
  df <- as.data.frame(stats::setNames(lapply(vars, function(v) {
    x <- valores[[v]]
    if (is.null(x) || !length(x)) NA_character_ else as.character(x)[1]
  }), vars), stringsAsFactors = FALSE, check.names = FALSE)
  med <- .regla_opuestos_medir_filas(df, 1L, vars, opuestos$params)
  r <- .regla_opuestos_resumen(med, 1L, vars)
  if (is.na(r$extremo)) return(list(hecho = "", choque = "", resumen = r))
  en <- c(vars[1L], unlist(r$choca_con))
  partes <- vapply(en, function(v) {
    sprintf("%s en %s", .enun_valor(df[[v]][1], etiquetas_valor[[v]]), .enun_rotulo(v, regla))
  }, character(1))
  lista <- if (length(partes) == 2L) paste(partes, collapse = " y ") else
    paste(paste(partes[-length(partes)], collapse = ", "), "y", partes[length(partes)])
  list(hecho = paste("respondió", lista),
       choque = sprintf("que son de sentido opuesto y están en el extremo %s de su escala", r$extremo),
       resumen = r)
}
