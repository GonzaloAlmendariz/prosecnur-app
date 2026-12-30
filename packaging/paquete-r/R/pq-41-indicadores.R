# Indicadores: nueve tipos, los mismos de la aplicación. `calcular_indicadores()`
# añade a la base el valor de cada caso y `tabla_indicadores()` da la cifra.

.pq_indicador <- function(tipo, etiqueta, ...) {
  if (!is.null(etiqueta)) .pq_texto(etiqueta, "etiqueta")
  structure(list(tipo = tipo, etiqueta = etiqueta, ...), class = "pq_indicador")
}

#' @export
print.pq_indicador <- function(x, ...) {
  cat("Indicador de tipo ", switch(x$tipo, razon = "razón", clasificacion = "clasificación", formula = "fórmula", x$tipo), if (!is.null(x$etiqueta)) paste0(": ", x$etiqueta), "\n", sep = "")
  invisible(x)
}

#' @export
indicador_porcentaje <- function(variables, codigos, cuando = NULL, etiqueta = NULL) {
  .pq_indicador("porcentaje", etiqueta, variables = variables, codigos = codigos,
    cuando = if (!missing(cuando)) .pq_captura(substitute(cuando), parent.frame()))
}
#' @export
indicador_neto <- function(variables, positivos, negativos, etiqueta = NULL) .pq_indicador("neto", etiqueta, variables = variables, positivos = positivos, negativos = negativos)
#' @export
indicador_promedio <- function(variables, etiqueta = NULL) .pq_indicador("promedio", etiqueta, variables = variables)
#' @export
indicador_puntaje <- function(variables, invertir = NULL, minimo = 0, maximo = 100, etiqueta = NULL) .pq_indicador("puntaje", etiqueta, variables = variables, invertir = invertir, minimo = minimo, maximo = maximo)
#' @export
indicador_suma <- function(variables, etiqueta = NULL) .pq_indicador("suma", etiqueta, variables = variables)
#' @export
indicador_razon <- function(numerador, denominador, etiqueta = NULL) .pq_indicador("razon", etiqueta, variables = c(numerador, denominador))
#' @export
indicador_clasificacion <- function(variables, rangos, etiqueta = NULL) .pq_indicador("clasificacion", etiqueta, variables = variables, rangos = rangos)
#' @export
indicador_compuesto <- function(variables, pesos = NULL, etiqueta = NULL) .pq_indicador("compuesto", etiqueta, variables = variables, pesos = pesos)
#' @export
indicador_formula <- function(formula, etiqueta = NULL) {
  if (missing(formula)) .pq_error("Falta `formula`: la cuenta escrita como en R, por ejemplo ingresos / personas.")
  .pq_indicador("formula", etiqueta, formula = .pq_captura(substitute(formula), parent.frame()))
}

#' @export
calcular_indicadores <- function(estudio, indicadores) {
  e <- .pq_estudio(estudio)
  if (missing(indicadores) || inherits(indicadores, "pq_indicador") || !is.list(indicadores) || is.null(names(indicadores)) || any(!nzchar(names(indicadores))) ||
      !all(vapply(indicadores, inherits, NA, "pq_indicador"))) {
    .pq_error("`indicadores` es una lista con el nombre de cada indicador: list(satisfechos = indicador_porcentaje(\"satisfaccion\", c(4, 5))).")
  }
  for (n in names(indicadores)) e <- .pq_calcular(e, n, indicadores[[n]])
  e
}

.pq_calcular <- function(e, nombre, x) {
  if (!grepl("^[A-Za-z_][A-Za-z0-9_]*$", nombre)) .pq_error("\"", nombre, "\" no sirve como nombre de indicador: empieza con una letra y usa letras, números y guion bajo, sin tildes ni espacios.")
  if (nombre %in% names(e$indicadores)) .pq_error("El estudio ya tiene el indicador \"", nombre, "\".")
  etiqueta <- x$etiqueta %||% nombre
  una <- x$tipo %in% c("neto", "clasificacion")
  if (!is.null(x$variables)) .pq_variables(e, x$variables, una = una)
  v <- x$variables
  multiples <- function() names(which(vapply(v, function(z) grepl("^select_multiple", .pq_tipo(e, z)), NA)))
  if (!x$tipo %in% "porcentaje" && length(v) && length(multiples())) .pq_error("\"", multiples()[1], "\" admite varias respuestas: solo indicador_porcentaje() la puede usar.")
  numero <- function(de) {
    mal <- de[vapply(de, function(z) all(is.na(suppressWarnings(as.numeric(as.character(e$datos[[z]]))))), NA)]
    if (length(mal)) .pq_error("\"", mal[1], "\" no tiene números.")
  }
  ind <- list(id = nombre, tipo = x$tipo, nombre = etiqueta)
  caso <- NULL
  if (x$tipo == "porcentaje") {
    k <- lapply(v, function(z) .pq_codigos(e, z, x$codigos))
    if (length(v) == 1L && !length(multiples())) {
      ind$columna <- v
      ind$codigos <- as.list(k[[1]])
    } else {
      caso <- list(regla = "condiciones", modo = "alguna", condiciones = unname(Map(function(z, q) list(variable = z, codigos = as.list(q)), v, k)))
      ind$codigos <- list("1")
    }
  } else if (x$tipo == "neto") {
    ind$columna <- v
    ind$positivos <- as.list(.pq_codigos(e, v, x$positivos, "positivos"))
    ind$negativos <- as.list(.pq_codigos(e, v, x$negativos, "negativos"))
  } else if (x$tipo == "promedio") {
    numero(v)
    ind$columna <- if (length(v) == 1L && !nzchar(.pq_lista_de(e, v))) v
    if (is.null(ind$columna)) caso <- list(regla = "indice", componentes = lapply(v, function(z) list(variable = z, peso = 1)))
  } else if (x$tipo == "puntaje") {
    .pq_con_opciones(e, v)
    if (!is.null(x$invertir)) {
      ajenas <- setdiff(x$invertir, v)
      if (length(ajenas)) .pq_error("`invertir` nombra a \"", ajenas[1], "\", que no está en `variables`.")
    }
    .pq_numero(x$minimo, "minimo"); .pq_numero(x$maximo, "maximo")
    if (x$minimo >= x$maximo) .pq_error("`minimo` va por debajo de `maximo`.")
    caso <- list(regla = "puntaje", rango = list(x$minimo, x$maximo),
      preguntas = lapply(v, function(z) list(variable = z, opciones = as.list(names(.pq_opciones(e, z))), invertir = z %in% x$invertir)))
  } else if (x$tipo == "suma") {
    numero(v)
    caso <- list(regla = "suma", fuentes = lapply(v, function(z) list(variable = z, peso = 1)))
  } else if (x$tipo == "razon") {
    if (length(v) != 2L) .pq_error("`numerador` y `denominador` llevan una variable cada uno.")
    numero(v)
    ind$numerador <- v[1]; ind$denominador <- v[2]; ind$razon <- "total"
  } else if (x$tipo == "clasificacion") {
    numero(v)
    r <- .pq_rangos(x$rangos, "rangos", se_tocan = TRUE)
    r <- r[order(r$desde), ]
    if (nrow(r) < 2L) .pq_error("`rangos` necesita al menos dos rangos.")
    # Los rangos se siguen sin dejar valores sueltos entre uno y otro.
    r$hasta[-nrow(r)] <- r$desde[-1]
    r$desde <- pmax(r$desde, -1e12); r$hasta <- pmin(r$hasta, 1e12)
    caso <- list(regla = "nivel", fuente = v, tramos = lapply(seq_len(nrow(r)), function(i) list(codigo = as.character(i), etiqueta = r$nombre[i], desde = r$desde[i], hasta = r$hasta[i])))
    ind$niveles <- lapply(seq_len(nrow(r)), function(i) list(codigo = as.character(i), etiqueta = r$nombre[i]))
  } else if (x$tipo == "compuesto") {
    numero(v)
    pesos <- x$pesos %||% rep(1, length(v))
    if (!is.numeric(pesos) || length(pesos) != length(v) || anyNA(pesos) || any(pesos <= 0)) .pq_error("`pesos` lleva un número mayor que 0 por cada variable, en el mismo orden.")
    caso <- list(regla = "indice", componentes = unname(Map(function(z, p) list(variable = z, peso = p), v, pesos)))
  } else {
    caso <- list(regla = "formula", expresion = gsub("`", "", .pq_condicion_texto(x$formula)))
  }
  if (!is.null(x$cuando)) .pq_mascara(e, x$cuando)
  cv <- NULL
  if (!is.null(caso)) {
    .pq_nombre_libre(e, nombre)
    caso$nombre <- nombre
    caso$etiqueta <- etiqueta
    tipos <- .pq_tipo(e, names(e$datos))
    con_lista <- names(tipos)[grepl("^select_one", tipos)]
    varias <- names(tipos)[grepl("^select_multiple", tipos)]
    cv <- .pq_motor(if (caso$regla == "formula") base_variables_validar_calculada(caso, names(e$datos), names(e$datos), con_lista, varias) else indicadores_caso_validar(caso, con_lista, varias))
    e <- .pq_incorporar(e, calculadas = list(cv))
    ind$columna <- nombre
    e <- .pq_procede(e, nombre, c(v, all.vars(x$formula)))
  }
  ind <- .pq_motor(.indicadores_norm_indicador(ind, "base"))
  e$indicadores[[nombre]] <- list(ind = ind, caso = cv, cuando = x$cuando, etiqueta = etiqueta)
  e
}

#' @export
tabla_indicadores <- function(estudio, cruces = NULL) {
  e <- .pq_estudio(estudio)
  if (!length(e$indicadores)) .pq_error("El estudio no tiene indicadores. Usa calcular_indicadores().")
  if (!is.null(cruces)) .pq_cruces(e, cruces)
  d <- .pq_revisada(e, uniones = FALSE)$data
  num <- function(x) if (is.null(x) || !length(x)) NA_real_ else as.numeric(x)[1]
  s <- e$cfg$cruces$significancia
  if (!is.null(e$muestra$conglomerado)) s <- utils::modifyList(s, list(metodo = "diseno", conglomerado = e$muestra$conglomerado, estrato = e$muestra$estrato))
  sin_azar <- identical(e$muestra$tipo, "no_probabilistica")
  filas <- lapply(names(e$indicadores), function(n) {
    i <- e$indicadores[[n]]
    grupo <- if (!is.null(i$cuando)) .pq_mascara(e, i$cuando)
    uno <- function(cruce) {
      r <- .pq_motor(indicadores_resumen(i$ind, d, grupo = grupo, cruce = cruce, caso = i$caso, significancia = s, diseno = e$muestra$clase))
      celdas <- if (is.null(cruce)) list(r$total) else r$grupos
      o <- if (is.null(cruce)) NULL else .pq_opciones(e, cruce)
      do.call(rbind, lapply(celdas, function(z) {
        varios <- is.list(z$valor)
        nivel <- if (varios) vapply(z$valor, function(q) as.character(q$codigo), "") else ""
        if (varios) nivel <- vapply(nivel, function(q) Find(function(l) l$codigo == q, i$ind$niveles)$etiqueta %||% q, "")
        .pq_tabla(indicador = n, etiqueta = i$etiqueta, tipo = i$ind$tipo,
          cruce = if (is.null(cruce)) "" else cruce, grupo = if (is.null(cruce)) "Total" else unname(ifelse(z$columna %in% names(o), o[z$columna], z$columna)),
          nivel = unname(nivel), valor = round(if (varios) vapply(z$valor, function(q) num(q$valor), 1) else num(z$valor), 2),
          unidad = r$unidad, base = as.integer(z$n %||% 0L), desviacion = round(num(z$desviacion), 2), margen = if (sin_azar) NA_real_ else round(num(z$margen), 2),
          letra = if (is.null(cruce)) "" else z$letra %||% "", mayor_que = if (sin_azar) "" else .pq_letras(z$letras),
          alfa = if (is.null(cruce)) round(num(r$consistencia$alfa), 2) else NA_real_)
      }))
    }
    do.call(rbind, c(list(uno(NULL)), lapply(cruces, uno)))
  })
  t <- do.call(rbind, filas)
  if (is.null(cruces)) t <- t[, setdiff(names(t), c("cruce", "letra", "mayor_que"))]
  row.names(t) <- NULL
  t
}
