# =============================================================================
# Reglas custom — validación de schema por tipo (Sprint 4)
# =============================================================================
# Cada regla custom tiene estructura común + params específicos por tipo.
# Estas funciones validan que una definición venga completa y coherente
# antes de compilarla al plan. Lanza `stop_api(400, ...)` en error.
#
# Tipos soportados:
#   - no_nulo              — marca casos con NA en `variables[1]`.
#   - rango_num            — marca casos fuera de [min,max] en numérico.
#   - rango_fecha          — idem pero con fechas ISO (YYYY-MM-DD).
#   - outliers_iqr         — fuera de [Q1 - k·IQR, Q3 + k·IQR].
#   - outliers_z           — |z-score| > k.
#   - duplicados           — tuplas de variables repetidas.
#   - fuera_catalogo       — valor no en lista `valores`.
#   - coherencia_2v        — "si x <op> <valor_x> entonces y <op> <valor_y>"; en lugar
#                            de `valor_y` puede comparar con otra pregunta
#                            (`valor_y_variable`).
#   - condiciones          — "Condiciones combinadas": marca el caso cuando se cumplen
#                            todas (`modo = "todas"`) o alguna (`modo = "alguna"`)
#                            de `params$condiciones`; cada una compara una
#                            variable con un valor o con otra pregunta. Sin grupos
#                            anidados.
#   - select_multiple_hierarchy — si una opcion esta marcada, exige otras.
#   - select_multiple_exclusive — opciones excluyentes no conviven con otras.
#   - select_multiple_cardinality — min/max de opciones marcadas.
#   - select_multiple_selection — contiene/no contiene codigos esperados.
#   - continuidad_secuencia — huecos en una secuencia que el servidor numeró.
#   - cruce_identidad      — llave compartida + solape temporal en el mismo caso.
#   - bateria              — patrón en un conjunto de preguntas (misma respuesta,
#                            un código repetido, vacías); validacion_regla_bateria.R.
#   - formato              — cómo está escrita la respuesta: dígitos (cantidad,
#                            inicio), correo o patrón libre;
#                            validacion_regla_formato.R.
#   - comparar_fechas      — orden o duración entre dos fechas u horas, con su
#                            formato o repartidas en varias preguntas;
#                            validacion_regla_fechas.R (también lee rango_fecha).
#   - combinacion_catalogo — un lugar declarado en varias columnas (departamento,
#                            provincia, distrito, ubigeo) que no existe o no
#                            calza en un catálogo territorial;
#                            reglas_custom_catalogo.R.
#   - moda_en_grupo        — el valor de una pregunta difiere del más frecuente
#                            entre las encuestas de su grupo (otra pregunta);
#                            reglas_custom_moda_grupo.R.
#   - items_opuestos       — una pregunta de referencia y una o varias de
#                            sentido opuesto en el mismo extremo de su escala;
#                            validacion_regla_opuestos.R.

.regla_tipos_soportados <- c(
  "no_nulo", "rango_num", "rango_fecha",
  "outliers_iqr", "outliers_z",
  "duplicados", "fuera_catalogo", "coherencia_2v",
  "select_multiple_hierarchy", "select_multiple_exclusive",
  "select_multiple_cardinality", "select_multiple_selection",
  "continuidad_secuencia", "cruce_identidad",
  "condiciones", "bateria", "comparar_fechas", "formato",
  "combinacion_catalogo", "moda_en_grupo", "items_opuestos"
)

# Comparar con otra pregunta solo admite operadores de comparación: "está
# entre" o "contiene" no tienen sentido contra una columna.
.regla_operadores_comparar_variable <- c("==", "!=", ">", ">=", "<", "<=")
.regla_condiciones_modos <- c("todas", "alguna")

.regla_operadores_basicos <- c("==", "!=", ">", ">=", "<", "<=", "in", "not_in")
# "Está vacía" y "tiene respuesta" no llevan valor: miran si hay respuesta.
.regla_operadores_sin_valor <- c("is_empty", "not_empty")
.regla_operadores_gate <- c(
  .regla_operadores_basicos,
  "contains", "not_contains", "contains_any", "contains_all", "contains_none",
  .regla_operadores_sin_valor
)
.regla_tratamientos <- c(
  "ignore_rule", "exclude_cases", "replace_value", "set_value",
  "recode_map", "complete_select_multiple_hierarchy",
  "adjust_select_multiple", "nullify_fields"
)
.regla_alcances_tratamiento <- c("all", "selected", "single")

.validar_regla_custom <- function(r) {
  if (!is.list(r)) stop_api(400, "E_REGLA_INVALIDA", "La regla debe ser un objeto.")
  tipo <- as.character(r$tipo %||% "")
  if (!nzchar(tipo)) stop_api(400, "E_REGLA_TIPO_FALTA", "Falta 'tipo'.")
  if (!(tipo %in% .regla_tipos_soportados)) {
    stop_api(400, "E_REGLA_TIPO_NO_SOPORTADO",
             sprintf("Tipo '%s' no soportado. Válidos: %s",
                      tipo, paste(.regla_tipos_soportados, collapse = ", ")))
  }
  # En "Condiciones combinadas" las variables salen de las condiciones: se
  # validan primero para que una regla sin condiciones diga eso y no "faltan
  # variables".
  if (identical(tipo, "condiciones")) .regla_validar_condiciones(r$params %||% list())
  # En "Combinación fuera de catálogo" las variables salen de los papeles.
  if (identical(tipo, "combinacion_catalogo")) .regla_catalogo_validar(r)
  # En "Valor distinto al habitual en su grupo" salen de grupo y valor.
  if (identical(tipo, "moda_en_grupo")) .regla_moda_validar(r)
  # En "Ítems de sentido opuesto", antes del control genérico: con una sola
  # pregunta dice que falta la opuesta (validacion_regla_opuestos.R).
  if (identical(tipo, "items_opuestos")) .regla_opuestos_validar(r)
  vars <- if (tipo %in% c("condiciones", "combinacion_catalogo", "moda_en_grupo")) .regla_variables_efectivas(r)
          else unlist(r$variables %||% list())
  if (!length(vars) || any(!nzchar(vars))) {
    stop_api(400, "E_REGLA_SIN_VARS",
             "Falta 'variables' (debe incluir al menos 1 variable).")
  }
  params <- r$params %||% list()
  if (identical(tipo, "bateria")) .regla_bateria_validar(r)
  if (identical(tipo, "formato")) .regla_formato_validar(r)
  if (identical(tipo, "comparar_fechas")) .regla_fechas_validar(r)

  # Helper para coaccionar params opcionales a NA cuando vengan NULL o
  # de largo 0 — sin esto, `is.na(NULL)` devuelve logical(0) y el `&&`
  # explota con "missing value where TRUE/FALSE needed" antes de que
  # pudiéramos emitir un api_error claro.
  .as_num <- function(x) {
    if (is.null(x) || length(x) == 0L) return(NA_real_)
    suppressWarnings(as.numeric(x))[1]
  }
  .as_date <- function(x) {
    if (is.null(x) || length(x) == 0L) return(as.Date(NA))
    suppressWarnings(as.Date(x))[1]
  }

  # Validaciones por tipo.
  if (tipo == "rango_num") {
    mn <- .as_num(params$min)
    mx <- .as_num(params$max)
    if (is.na(mn) && is.na(mx)) {
      stop_api(400, "E_REGLA_RANGO_VACIO",
               "'rango_num' requiere al menos 'min' o 'max'.")
    }
    if (!is.na(mn) && !is.na(mx) && mn > mx) {
      stop_api(400, "E_REGLA_RANGO_INVERTIDO",
               "En 'rango_num', 'min' no puede ser mayor que 'max'.")
    }
  } else if (tipo == "rango_fecha") {
    mn <- .as_date(params$min)
    mx <- .as_date(params$max)
    if (is.na(mn) && is.na(mx)) {
      stop_api(400, "E_REGLA_RANGO_FECHA_VACIO",
               "'rango_fecha' requiere al menos 'min' o 'max' en formato YYYY-MM-DD.")
    }
    if (!is.na(mn) && !is.na(mx) && mn > mx) {
      stop_api(400, "E_REGLA_RANGO_FECHA_INVERTIDO",
               "En 'rango_fecha', 'min' no puede ser mayor que 'max'.")
    }
    tz <- as.character(params$timezone %||% "America/Lima")[1]
    if (is.na(tz) || !nzchar(tz) || !(tz %in% OlsonNames())) {
      stop_api(400, "E_REGLA_TIMEZONE_INVALIDO",
               "'rango_fecha' requiere una zona horaria valida.")
    }
    .regla_fechas_validar(r)
  } else if (tipo %in% c("outliers_iqr", "outliers_z")) {
    k <- .as_num(params$k)
    if (is.na(k) || k <= 0) {
      stop_api(400, "E_REGLA_OUTLIERS_K",
               "'outliers_*' requiere 'k' numérico > 0 (IQR: 1.5 típico · Z: 3 típico).")
    }
  } else if (tipo == "fuera_catalogo") {
    vals <- unlist(params$valores %||% list())
    if (!length(vals)) {
      stop_api(400, "E_REGLA_FUERA_CAT_VACIO",
               "'fuera_catalogo' requiere 'valores' (lista no vacía).")
    }
  } else if (tipo == "duplicados") {
    policy <- as.character(params$missing_key_policy %||% "ignore_missing")[1]
    if (!(policy %in% c("ignore_missing", "include_missing"))) {
      stop_api(400, "E_REGLA_DUPLICADOS_MISSING_POLICY",
               "missing_key_policy debe ser 'ignore_missing' o 'include_missing'.")
    }
  } else if (tipo == "coherencia_2v") {
    if (length(vars) < 2L) {
      stop_api(400, "E_REGLA_COHERENCIA_VARS",
               "'coherencia_2v' requiere 2 variables en 'variables'.")
    }
    ox <- as.character(params$op_x %||% "")
    oy <- as.character(params$op_y %||% "")
    if (!(ox %in% .regla_operadores_basicos)) {
      stop_api(400, "E_REGLA_OP_X",
               sprintf("'coherencia_2v': op_x inválido. Válidos: %s",
                        paste(.regla_operadores_basicos, collapse = ", ")))
    }
    if (!(oy %in% .regla_operadores_basicos)) {
      stop_api(400, "E_REGLA_OP_Y",
               sprintf("'coherencia_2v': op_y inválido. Válidos: %s",
                        paste(.regla_operadores_basicos, collapse = ", ")))
    }
    if (is.null(params$valor_x)) {
      stop_api(400, "E_REGLA_VALOR_X", "'coherencia_2v' requiere 'valor_x'.")
    }
    var_y <- trimws(calc_str(params$valor_y_variable))
    if (nzchar(var_y)) {
      # `[[` y no `$`: `params$valor_y` encontraría `valor_y_variable` por
      # coincidencia parcial de nombre.
      if (!is.null(params[["valor_y"]])) {
        stop_api(400, "E_REGLA_VALOR_Y",
                 "'coherencia_2v' compara con un valor o con otra pregunta, no con los dos: manda 'valor_y' o 'valor_y_variable'.")
      }
      if (!(oy %in% .regla_operadores_comparar_variable)) {
        stop_api(400, "E_REGLA_OP_Y",
                 sprintf("Para comparar con otra pregunta, op_y debe ser uno de: %s",
                         paste(.regla_operadores_comparar_variable, collapse = ", ")))
      }
      if (identical(var_y, as.character(vars[2]))) {
        stop_api(400, "E_REGLA_VALOR_Y", "'valor_y_variable' no puede ser la misma pregunta que compara.")
      }
    } else if (is.null(params[["valor_y"]])) {
      stop_api(400, "E_REGLA_VALOR_Y", "'coherencia_2v' requiere 'valor_y' o 'valor_y_variable'.")
    }
  } else if (tipo == "select_multiple_hierarchy") {
    map <- .transform_normalize_hierarchy_map(params$hierarchy_map %||% params$map %||% NULL)
    if (!length(map)) {
      stop_api(
        400,
        "E_REGLA_SM_HIERARCHY_MAP",
        "'select_multiple_hierarchy' requiere params$hierarchy_map con al menos una opcion."
      )
    }
  } else if (tipo == "select_multiple_exclusive") {
    codes <- .regla_chr_values(params$exclusive_codes %||% params$codes %||% params$valores %||% list())
    if (!length(codes)) {
      stop_api(400, "E_REGLA_SM_EXCLUSIVE_CODES",
               "'select_multiple_exclusive' requiere codigos excluyentes.")
    }
  } else if (tipo == "select_multiple_cardinality") {
    mn <- .as_num(params$min)
    mx <- .as_num(params$max)
    if (is.na(mn) && is.na(mx)) {
      stop_api(400, "E_REGLA_SM_CARDINALITY",
               "'select_multiple_cardinality' requiere al menos min o max.")
    }
    if (!is.na(mn) && !is.na(mx) && mn > mx) {
      stop_api(400, "E_REGLA_SM_CARDINALITY_INVERTIDA",
               "En cardinalidad select_multiple, min no puede ser mayor que max.")
    }
  } else if (tipo == "continuidad_secuencia") {
    # Sin params obligatorios: la secuencia es la propia columna. Se exige una
    # sola variable porque un hueco se define sobre un único orden.
    if (length(vars) != 1L) {
      stop_api(400, "E_REGLA_SECUENCIA_VARS",
               "'continuidad_secuencia' requiere exactamente una variable.")
    }
  } else if (tipo == "cruce_identidad") {
    # Una señal sola no es un hallazgo: el solape temporal mide una propiedad
    # del `end`, que se corre si el formulario queda abierto, y la llave
    # repetida puede ser legítima. El tipo existe para exigir las dos.
    if (length(vars) < 3L) {
      stop_api(400, "E_REGLA_CRUCE_VARS",
               "'cruce_identidad' requiere la variable de inicio, la de fin y al menos una llave.")
    }
  } else if (tipo == "select_multiple_selection") {
    op <- as.character(params$op %||% params$operator %||% "")
    if (!(op %in% c("contains", "not_contains", "contains_any", "contains_all", "contains_none"))) {
      stop_api(400, "E_REGLA_SM_SELECTION_OP",
               "Operador select_multiple inválido.")
    }
    codes <- .regla_chr_values(params$codes %||% params$valores %||% list())
    if (!length(codes)) {
      stop_api(400, "E_REGLA_SM_SELECTION_CODES",
               "'select_multiple_selection' requiere al menos un código.")
    }
  }
  # `no_nulo` no requiere params adicionales.

  action <- as.character(r$planned_action_type %||% "")
  if (nzchar(action) && !(action %in% .regla_tratamientos)) {
    stop_api(400, "E_REGLA_TRATAMIENTO",
             sprintf("Tratamiento previsto inválido: %s", action))
  }
  scope <- as.character(r$recommended_scope %||% "")
  if (nzchar(scope) && !(scope %in% .regla_alcances_tratamiento)) {
    stop_api(400, "E_REGLA_ALCANCE",
             sprintf("Alcance sugerido inválido: %s", scope))
  }

  # ---- Gate condicional opcional ---------------------------------------
  # Una regla custom puede traer `gate_expr` — una expresión ODK que define
  # cuándo se aplica (ej. "${tiene_hijos} = '1'"). Si no se provee, la regla
  # evalúa siempre.
  if (!is.null(r$gate_conditions) && length(r$gate_conditions)) {
    for (cond in r$gate_conditions) {
      var <- as.character(cond$variable %||% cond$var %||% "")
      op <- as.character(cond$op %||% cond$operator %||% "")
      if (!nzchar(var)) {
        stop_api(400, "E_REGLA_GATE_VAR", "Cada condición debe incluir variable.")
      }
      if (!(op %in% .regla_operadores_gate)) {
        stop_api(400, "E_REGLA_GATE_OP",
                 sprintf("Operador de condición inválido: %s", op))
      }
    }
  } else if (!is.null(r$gate_expr) && nzchar(as.character(r$gate_expr))) {
    gate_raw <- as.character(r$gate_expr)
    ok_gate <- tryCatch({
      .regla_gate_expr_to_r(gate_raw)
      TRUE
    }, error = function(e) FALSE)
    if (!isTRUE(ok_gate) && exists("odk_parse_to_ast", mode = "function", envir = globalenv())) {
      parsed <- tryCatch(odk_parse_to_ast(gate_raw, context = "relevant"),
                         error = function(e) list(degraded_to_raw = TRUE, ast = NULL))
      ok_gate <- !isTRUE(parsed$degraded_to_raw)
    }
    if (!isTRUE(ok_gate)) {
      stop_api(400, "E_REGLA_GATE_INVALIDO",
               sprintf("gate_expr no pudo parsearse: '%s'", gate_raw))
    }
  }

  invisible(TRUE)
}

# Una condición de "Condiciones combinadas": variable, operador y un valor (o
# una lista de valores con "in", "not_in" y "contains*") o la pregunta con la que
# se compara (`variable_comparada`). Nunca las dos cosas.
.regla_validar_condiciones <- function(params) {
  modo <- trimws(calc_str(params$modo))
  if (!(modo %in% .regla_condiciones_modos)) {
    stop_api(400, "E_REGLA_CONDICIONES_MODO",
             "'condiciones' requiere params$modo: \"todas\" o \"alguna\".")
  }
  conds <- params$condiciones %||% list()
  if (!is.list(conds) || !length(conds)) {
    stop_api(400, "E_REGLA_CONDICIONES_VACIAS",
             "'condiciones' requiere al menos una condición en params$condiciones.")
  }
  for (i in seq_along(conds)) .regla_validar_condicion(conds[[i]], i)
  invisible(TRUE)
}

.regla_validar_condicion <- function(cond, i) {
  if (!is.list(cond)) {
    stop_api(400, "E_REGLA_CONDICION_VAR", sprintf("La condición %d no es un objeto.", i))
  }
  var <- trimws(calc_str(cond$variable))
  if (!nzchar(var)) {
    stop_api(400, "E_REGLA_CONDICION_VAR", sprintf("La condición %d no dice qué pregunta revisa.", i))
  }
  op <- trimws(calc_str(cond$op))
  if (!(op %in% .regla_operadores_gate)) {
    stop_api(400, "E_REGLA_CONDICION_OP",
             sprintf("La condición %d tiene un operador inválido: '%s'. Válidos: %s",
                     i, op, paste(.regla_operadores_gate, collapse = ", ")))
  }
  comparada <- trimws(calc_str(cond$variable_comparada))
  if (nzchar(comparada)) {
    if (!is.null(cond$valor)) {
      stop_api(400, "E_REGLA_CONDICION_VALOR",
               sprintf("La condición %d compara con un valor o con otra pregunta, no con los dos.", i))
    }
    if (!(op %in% .regla_operadores_comparar_variable)) {
      stop_api(400, "E_REGLA_CONDICION_OP",
               sprintf("La condición %d compara con otra pregunta y solo admite: %s",
                       i, paste(.regla_operadores_comparar_variable, collapse = ", ")))
    }
    if (identical(comparada, var)) {
      stop_api(400, "E_REGLA_CONDICION_VALOR",
               sprintf("La condición %d compara una pregunta consigo misma.", i))
    }
    return(invisible(TRUE))
  }
  if (op %in% .regla_operadores_sin_valor) return(invisible(TRUE))
  if (op %in% c("in", "not_in", "contains", "not_contains", "contains_any", "contains_all", "contains_none")) {
    if (!length(.regla_chr_values(cond$valor))) {
      stop_api(400, "E_REGLA_CONDICION_VALOR",
               sprintf("La condición %d requiere al menos un valor en 'valor'.", i))
    }
  } else if (is.null(cond$valor) || !length(unlist(cond$valor)) ||
             !nzchar(trimws(calc_str(cond$valor)))) {
    stop_api(400, "E_REGLA_CONDICION_VALOR",
             sprintf("La condición %d requiere 'valor' o 'variable_comparada'.", i))
  }
  invisible(TRUE)
}

# Las variables que una regla lee. En "Condiciones combinadas" salen de las
# condiciones (la revisada y la comparada) aunque `variables` venga vacío; en
# `coherencia_2v` se suma la pregunta comparada. El resto usa `variables` tal cual.
.regla_variables_efectivas <- function(r) {
  vars <- as.character(unlist(r$variables %||% list(), use.names = FALSE))
  tipo <- as.character(r$tipo %||% "")[1]
  params <- r$params %||% list()
  if (identical(tipo, "condiciones")) {
    conds <- params$condiciones %||% list()
    extra <- unlist(lapply(conds, function(cond) {
      if (!is.list(cond)) return(character(0))
      c(trimws(calc_str(cond$variable)), trimws(calc_str(cond$variable_comparada)))
    }), use.names = FALSE)
    vars <- c(vars, extra)
  } else if (identical(tipo, "coherencia_2v")) {
    vars <- c(vars, trimws(calc_str(params$valor_y_variable)))
  } else if (identical(tipo, "combinacion_catalogo")) {
    # Los papeles mandan: la revisada (la más específica) primero.
    vars <- .regla_catalogo_variables(params)
  } else if (identical(tipo, "moda_en_grupo")) {
    # La revisada (valor) primero, luego el grupo.
    vars <- .regla_moda_variables(params)
  }
  vars <- vars[!is.na(vars) & nzchar(vars)]
  unique(vars)
}

.regla_chr_values <- function(x) {
  out <- as.character(unlist(x %||% list(), use.names = FALSE))
  out <- out[!is.na(out) & nzchar(trimws(out))]
  unique(trimws(out))
}

# Severidad: "error", "advertencia", "info". Default "error".
.regla_severidad <- function(r) {
  sev <- as.character(r$severidad %||% "error")
  if (!(sev %in% c("error", "advertencia", "info"))) sev <- "error"
  sev
}

# De dónde salió el criterio. Un sembrador puede proponer decenas de golpe; sin
# esta marca quedarían mezclados con los que el analista escribió con criterio
# propio y ya no se podrían revisar, re-sembrar ni descartar en bloque.
# Por defecto "manual": lo que llega sin declararse lo escribió una persona.
.regla_origenes <- c("manual", "sembrado")

.regla_origen <- function(r) {
  origen <- as.character(r$origen %||% "manual")[1]
  if (is.na(origen) || !(origen %in% .regla_origenes)) origen <- "manual"
  origen
}

.regla_tratamiento <- function(r) {
  action <- as.character(r$planned_action_type %||% "")
  if (!(action %in% .regla_tratamientos)) action <- .regla_tratamiento_default(as.character(r$tipo %||% ""))
  action
}

.regla_alcance_tratamiento <- function(r) {
  scope <- as.character(r$recommended_scope %||% "")
  if (!(scope %in% .regla_alcances_tratamiento)) scope <- .regla_alcance_default(as.character(r$tipo %||% ""))
  scope
}

.regla_tratamiento_default <- function(tipo) {
  switch(as.character(tipo),
    select_multiple_hierarchy = "complete_select_multiple_hierarchy",
    select_multiple_exclusive = "adjust_select_multiple",
    select_multiple_cardinality = "adjust_select_multiple",
    select_multiple_selection = "adjust_select_multiple",
    duplicados = "exclude_cases",
    fuera_catalogo = "recode_map",
    no_nulo = "set_value",
    "ignore_rule"
  )
}

.regla_alcance_default <- function(tipo) {
  switch(as.character(tipo),
    select_multiple_hierarchy = "all",
    fuera_catalogo = "all",
    select_multiple_exclusive = "selected",
    select_multiple_cardinality = "selected",
    select_multiple_selection = "selected",
    duplicados = "selected",
    no_nulo = "selected",
    "single"
  )
}
