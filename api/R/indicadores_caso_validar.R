# =============================================================================
# Validación de las reglas de valor por caso (ADR 0153 §2), etapa F1.2
# =============================================================================
#
# `indicadores_caso_validar` normaliza una calculada de las reglas de
# `INDICADORES_CASO_REGLAS` (indicadores_caso.R) y `indicadores_caso_validar_conjunto`
# valida las calculadas de una base juntas: que cada fuente exista (en la data
# o como otra calculada) y que ninguna dependa de sí misma. Todo error responde
# 422 con su causa; nada se descarta.
#
# La calculada normalizada lleva `variables` (todas sus fuentes, en orden):
# lo usan la ubicación en el instrumento, el aviso de fuentes faltantes de
# `base_variables_calcular` y el orden de dependencias.

.indicadores_caso_invalido <- function(nombre, mensaje, ...) {
  stop_api(422, "E_INDICADOR_CASO_INVALIDO", sprintf("\"%s\": %s", nombre, mensaje),
           details = list(nombre = nombre, ...))
}

.indicadores_caso_var <- function(x, nombre, que) {
  v <- .origen_externo_chr(x)
  if (!nzchar(v)) .indicadores_caso_invalido(nombre, sprintf("falta la variable de %s.", que))
  v
}

.indicadores_caso_num1 <- function(x, nombre, campo, nulo = FALSE) {
  if (is.null(x) || (is.list(x) && !length(x))) {
    if (nulo) return(NULL)
    .indicadores_caso_invalido(nombre, sprintf("falta '%s'.", campo), campo = campo)
  }
  v <- if (is.numeric(x) && length(x) == 1L && is.finite(x)) as.numeric(x) else NA_real_
  if (is.na(v)) .indicadores_caso_invalido(nombre, sprintf("'%s' debe ser un número.", campo), campo = campo)
  v
}

.indicadores_caso_lista <- function(x, nombre, campo, minimo = 1L) {
  if (!is.list(x) || !is.null(names(x)) || length(x) < minimo) {
    .indicadores_caso_invalido(nombre, sprintf("'%s' debe ser una lista con al menos %d %s.", campo, minimo,
                                               if (minimo == 1L) "elemento" else "elementos"), campo = campo)
  }
  x
}

.indicadores_caso_peso <- function(x, nombre, positivo) {
  p <- .indicadores_caso_num1(x, nombre, "peso", nulo = TRUE) %||% 1
  if (positivo && p <= 0) .indicadores_caso_invalido(nombre, "cada peso debe ser mayor que 0.", campo = "peso")
  p
}

.indicadores_caso_norm_condicion <- function(c, nombre) {
  variable <- .indicadores_caso_var(c$variable %||% c$indicador, nombre, "una condición")
  codigos <- .base_variables_lista(c$codigos)
  mn <- .indicadores_caso_num1(c$min, nombre, "min", nulo = TRUE)
  mx <- .indicadores_caso_num1(c$max, nombre, "max", nulo = TRUE)
  if (length(codigos) && (!is.null(mn) || !is.null(mx))) {
    .indicadores_caso_invalido(nombre, sprintf("la condición sobre \"%s\" pide códigos o un rango, no ambos.", variable))
  }
  if (!length(codigos) && is.null(mn) && is.null(mx)) {
    .indicadores_caso_invalido(nombre, sprintf("la condición sobre \"%s\" no dice qué códigos o qué rango cuentan.", variable))
  }
  if (!is.null(mn) && !is.null(mx) && mn > mx) {
    .indicadores_caso_invalido(nombre, sprintf("en la condición sobre \"%s\" el mínimo pasa al máximo.", variable))
  }
  out <- list(variable = variable)
  if (length(codigos)) out$codigos <- as.list(codigos)
  if (!is.null(mn)) out$min <- mn
  if (!is.null(mx)) out$max <- mx
  out
}

.indicadores_caso_norm_puntaje <- function(cv, nombre) {
  comun <- .base_variables_lista(cv$opciones)
  preguntas <- lapply(.indicadores_caso_lista(cv$preguntas, nombre, "preguntas"), function(p) {
    if (is.character(p)) p <- list(variable = p)
    variable <- .indicadores_caso_var(p$variable, nombre, "una pregunta")
    ops <- .base_variables_lista(p$opciones)
    if (!length(ops)) ops <- comun
    out <- list(variable = variable, opciones = as.list(ops), invertir = isTRUE(p$invertir))
    # Con "sin respuesta" declarado basta una opción sustantiva (la migración de Dimensiones).
    if (!is.null(p$sin_respuesta)) out$sin_respuesta <- as.list(.base_variables_lista(p$sin_respuesta))
    minimo <- if (is.null(out$sin_respuesta)) 2L else 1L
    if (length(.indicadores_caso_sustantivas(out)$sust) < minimo) {
      .indicadores_caso_invalido(nombre, sprintf(
        "\"%s\" necesita al menos %s en orden para llevarse a un puntaje.", variable,
        if (minimo == 2L) "dos opciones sustantivas" else "una opción sustantiva"), variable = variable)
    }
    out
  })
  rango <- cv$rango %||% list(0, 100)
  lo <- .indicadores_caso_num1(rango[[1]], nombre, "rango")
  hi <- .indicadores_caso_num1(if (length(rango) >= 2L) rango[[2]] else NULL, nombre, "rango")
  if (length(rango) != 2L || lo >= hi) {
    .indicadores_caso_invalido(nombre, "el rango son dos números, el menor primero (0 a 100 por defecto).", campo = "rango")
  }
  list(preguntas = preguntas, rango = list(lo, hi),
       vars_fuente = vapply(preguntas, `[[`, character(1), "variable"))
}

.indicadores_caso_norm_suma <- function(cv, nombre) {
  modo <- .origen_externo_chr(cv$modo %||% "suma")
  if (identical(modo, "conteo")) {
    conds <- lapply(.indicadores_caso_lista(cv$condiciones, nombre, "condiciones"),
                    .indicadores_caso_norm_condicion, nombre = nombre)
    return(list(modo = "conteo", condiciones = conds,
                vars_fuente = vapply(conds, `[[`, character(1), "variable")))
  }
  if (!identical(modo, "suma")) {
    .indicadores_caso_invalido(nombre, sprintf("el modo \"%s\" no existe: usa suma o conteo.", modo), campo = "modo")
  }
  fuentes <- lapply(.indicadores_caso_lista(cv$fuentes, nombre, "fuentes"), function(f) {
    if (is.character(f)) f <- list(variable = f)
    list(variable = .indicadores_caso_var(f$variable %||% f$indicador, nombre, "una fuente"),
         peso = .indicadores_caso_peso(f$peso, nombre, positivo = FALSE))
  })
  list(modo = "suma", fuentes = fuentes, vars_fuente = vapply(fuentes, `[[`, character(1), "variable"))
}

.indicadores_caso_norm_nivel <- function(cv, nombre) {
  fuente <- .indicadores_caso_var(cv$fuente %||% cv$indicador, nombre, "la fuente")
  tramos <- lapply(.indicadores_caso_lista(cv$tramos, nombre, "tramos", minimo = 2L), function(t) {
    codigo <- .origen_externo_chr(t$codigo)
    if (!nzchar(codigo)) .indicadores_caso_invalido(nombre, "cada tramo necesita su código.", campo = "tramos")
    etiqueta <- .origen_externo_chr(t$etiqueta)
    desde <- .indicadores_caso_num1(t$desde, nombre, "desde")
    hasta <- .indicadores_caso_num1(t$hasta, nombre, "hasta")
    if (desde >= hasta) .indicadores_caso_invalido(nombre, sprintf("el tramo \"%s\" empieza donde termina o después.", codigo))
    # Sin etiqueta, el tramo se rotula con su rango: un rótulo igual al código haría que la
    # lectura de la base (reporte_data, paso 1) lo trate como rótulo y deje la columna como texto.
    rango <- paste(format(desde, trim = TRUE), "a", format(hasta, trim = TRUE))
    list(codigo = codigo, etiqueta = if (nzchar(etiqueta)) etiqueta else rango, desde = desde, hasta = hasta)
  })
  cods <- vapply(tramos, `[[`, character(1), "codigo")
  if (anyDuplicated(cods)) {
    .indicadores_caso_invalido(nombre, sprintf("el código de tramo \"%s\" se repite.", cods[duplicated(cods)][[1]]))
  }
  etqs <- vapply(tramos, `[[`, character(1), "etiqueta")
  if (any(etqs %in% cods)) {
    .indicadores_caso_invalido(nombre, sprintf(
      "la etiqueta del tramo \"%s\" es un código de tramo: ponle un nombre (por ejemplo, su rango).",
      etqs[etqs %in% cods][[1]]), campo = "tramos")
  }
  desde <- vapply(tramos, `[[`, numeric(1), "desde")
  hasta <- vapply(tramos, `[[`, numeric(1), "hasta")
  if (is.unsorted(desde, strictly = TRUE) || any(utils::head(hasta, -1L) > desde[-1L])) {
    .indicadores_caso_invalido(nombre, "los tramos van de menor a mayor y no se pisan.", campo = "tramos")
  }
  list(fuente = fuente, tramos = tramos,
       escala = lapply(tramos, function(t) list(codigo = t$codigo, etiqueta = t$etiqueta)),
       vars_fuente = fuente)
}

.indicadores_caso_norm_indice <- function(cv, nombre) {
  comps <- lapply(.indicadores_caso_lista(cv$componentes, nombre, "componentes"), function(k) {
    if (is.character(k)) k <- list(variable = k)
    list(variable = .indicadores_caso_var(k$variable %||% k$indicador, nombre, "un componente"),
         peso = .indicadores_caso_peso(k$peso, nombre, positivo = TRUE))
  })
  list(componentes = comps, vars_fuente = vapply(comps, `[[`, character(1), "variable"))
}

.indicadores_caso_norm_condiciones <- function(cv, nombre) {
  modo <- .origen_externo_chr(cv$modo %||% "alguna")
  if (!modo %in% INDICADORES_CASO_MODOS_CONDICIONES) {
    .indicadores_caso_invalido(nombre, sprintf("el modo \"%s\" no existe: usa %s.", modo,
                                               paste(INDICADORES_CASO_MODOS_CONDICIONES, collapse = ", ")), campo = "modo")
  }
  conds <- lapply(.indicadores_caso_lista(cv$condiciones, nombre, "condiciones"),
                  .indicadores_caso_norm_condicion, nombre = nombre)
  list(modo = modo, condiciones = conds, escala = .base_variables_escala_alguna(),
       vars_fuente = vapply(conds, `[[`, character(1), "variable"))
}

.indicadores_caso_norm_razon <- function(cv, nombre) {
  num <- .indicadores_caso_var(cv$numerador, nombre, "el numerador")
  den <- .indicadores_caso_var(cv$denominador, nombre, "el denominador")
  list(numerador = num, denominador = den, vars_fuente = c(num, den))
}

#' Normaliza una calculada de las reglas de indicadores
#'
#' @param cv calculada con `nombre`, `etiqueta`, `regla` y los campos de su regla.
#' @param con_lista variables con lista de respuestas: sus 80–99 son sin dato.
#' @param multiples variables de opción múltiple: solo una condición las admite.
#' @keywords internal
indicadores_caso_validar <- function(cv, con_lista = character(0), multiples = character(0)) {
  cv <- cv %||% list()
  nombre <- .origen_externo_chr(cv[["nombre"]])
  if (!nzchar(nombre) || !grepl(.BASE_VARIABLES_NOMBRE_RE, nombre)) {
    stop_api(422, "E_INDICADOR_CASO_INVALIDO", sprintf("\"%s\" no es un nombre de variable válido.", nombre),
             details = list(nombre = nombre))
  }
  regla <- .origen_externo_chr(cv[["regla"]])
  if (!regla %in% INDICADORES_CASO_REGLAS) {
    .indicadores_caso_invalido(nombre, sprintf("la regla \"%s\" no es de indicadores: usa %s.", regla,
                                               paste(INDICADORES_CASO_REGLAS, collapse = ", ")), regla = regla)
  }
  partes <- switch(regla,
    puntaje = .indicadores_caso_norm_puntaje(cv, nombre),
    suma = .indicadores_caso_norm_suma(cv, nombre),
    nivel = .indicadores_caso_norm_nivel(cv, nombre),
    indice = .indicadores_caso_norm_indice(cv, nombre),
    condiciones = .indicadores_caso_norm_condiciones(cv, nombre),
    razon = .indicadores_caso_norm_razon(cv, nombre))
  fuentes <- unique(partes$vars_fuente)
  if (nombre %in% fuentes) .indicadores_caso_invalido(nombre, "no puede calcularse a partir de sí misma.")
  # Una opción múltiple solo entra como condición (por códigos): no es un número.
  if (!(identical(regla, "condiciones") || identical(partes$modo, "conteo"))) {
    multiple <- intersect(fuentes, multiples)
    if (length(multiple)) {
      .indicadores_caso_invalido(nombre, sprintf(
        "\"%s\" admite varias respuestas: solo una condición la puede usar.", multiple[[1]]), variable = multiple[[1]])
    }
  }
  etiqueta <- .origen_externo_chr(cv[["etiqueta"]])
  out <- list(nombre = nombre, etiqueta = if (nzchar(etiqueta)) etiqueta else nombre, regla = regla,
              variables = as.list(fuentes))
  campos <- setdiff(names(partes), c("vars_fuente", "escala"))
  out[campos] <- partes[campos]
  if (regla %in% c("puntaje", "suma", "indice")) {
    out$cobertura <- indicadores_cobertura_leer(cv$cobertura)
    if (is.na(out$cobertura)) {
      .indicadores_caso_invalido(nombre, INDICADORES_COBERTURA_MENSAJE, campo = "cobertura")
    }
  }
  if (!identical(regla, "puntaje")) out$especiales_na <- as.list(intersect(fuentes, con_lista))
  out$escala <- partes$escala %||% list()
  # El indicador dueño de la columna (indicadores_migracion.R): se conserva.
  if (nzchar(.origen_externo_chr(cv[["indicador"]]))) out$indicador <- .origen_externo_chr(cv[["indicador"]])
  out
}

#' Valida las calculadas de una base juntas
#'
#' Normaliza las de las reglas de indicadores (las demás pasan como están),
#' exige que cada fuente sea una columna de la data o otra calculada y rechaza
#' las que dependen de sí mismas a través de otras (422 E_INDICADOR_CASO_CICLO).
#' @param columnas columnas de la data normalizada de la base, sin calculadas.
#' @keywords internal
indicadores_caso_validar_conjunto <- function(calcs, columnas, con_lista = character(0),
                                              multiples = character(0)) {
  calcs <- calcs %||% list()
  nombres <- vapply(calcs, function(cv) .origen_externo_chr(cv[["nombre"]]), character(1))
  if (anyDuplicated(nombres)) {
    d <- nombres[duplicated(nombres)][[1]]
    stop_api(422, "E_INDICADOR_CASO_INVALIDO", sprintf("\"%s\" está declarada dos veces en la base.", d),
             details = list(nombre = d))
  }
  # Una calculada sin escala propia es un número: sus 80–99 son valores.
  con_lista <- setdiff(con_lista, nombres[vapply(calcs, function(cv) base_variables_regla_numerica(cv[["regla"]]), logical(1))])
  calcs <- lapply(calcs, function(cv) {
    # Las de Carga (alguna, recodificar, formula) ya vienen validadas por su
    # camino; una regla que no es de ninguna de las dos listas falla aquí.
    if (!.origen_externo_chr(cv[["regla"]]) %in% .BASE_VARIABLES_REGLAS) {
      indicadores_caso_validar(cv, con_lista = con_lista, multiples = multiples)
    } else cv
  })
  for (cv in calcs) {
    faltan <- setdiff(.base_variables_lista(cv[["variables"]]), c(columnas, nombres))
    if (length(faltan)) {
      stop_api(422, "E_INDICADOR_CASO_INVALIDO", sprintf(
        "\"%s\" usa %s, que no está en la base ni es otra variable calculada.",
        .origen_externo_chr(cv[["nombre"]]), paste(sprintf("\"%s\"", faltan), collapse = ", ")),
        details = list(nombre = .origen_externo_chr(cv[["nombre"]]), faltan = as.list(faltan)))
    }
  }
  orden <- indicadores_caso_orden(calcs)
  if (length(orden$bloqueadas)) {
    stop_api(422, "E_INDICADOR_CASO_CICLO", sprintf(
      "%s dependen de sí mismas a través de otras variables calculadas.",
      paste(sprintf("\"%s\"", orden$bloqueadas), collapse = ", ")),
      details = list(nombres = as.list(orden$bloqueadas)))
  }
  calcs
}
