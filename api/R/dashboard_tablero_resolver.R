# Resolver de consultas del tablero (ADR 0151, secciones 6 y 7).
#
# Una cifra, una función. El tablero no calcula frecuencias ni porcentajes por
# su cuenta: cada medida sale de la función de Analítica que escribe el archivo
# correspondiente, sobre la misma base que Analítica prepara para ese archivo.
#
#   fuente      `.frecuencias_preview_fuentes()` + `.analitica_frecuencias_args_fn()`
#               (analitica_frecuencias_preview.R, analitica_frecuencias_export.R):
#               base analítica ACTIVA, revisada, con universo de análisis, sin las
#               variables excluidas y con `peso` si el estudio pondera.
#   frecuencia  `freq_table_spss(casos = TRUE)` (reporte_frecuencias.R): peso,
#   multiple    regla de códigos especiales (`codigos_solo_si_presentes`) y, en la
#               múltiple, base de personas que marcaron al menos una opción.
#               El código de cada fila se recupera con
#               `.frecuencias_preview_codigos()`, el mismo paso de la vista previa.
#   media       `.freq_resumen_archivo()` (fila "Promedio"; "Casos válidos" es la base).
#   conteo      `.frecuencias_base_con_peso()` sin variable y
#               `.frecuencias_base_categorica()` con una variable
#               (analitica_frecuencias_base.R).
#   cruce       Fuente propia, la de Cruces: `.analitica_cruces_preparar()`
#               (analitica_cruces_export.R), con la exclusión de categorías de cruce
#               (quita filas de toda la base) y el grano de repeats
#               (`.cruces_grano_preparar()` / `.cruces_grano_tabla()`), como
#               `analitica_cruces_preview()`. La tabla sale de
#               `.cruces_tabla_archivo(casos_sin_ponderar = TRUE)`
#               (reporte_cruces_tabla.R), en el orden de filas de Cruces; el n sin
#               ponderar de cada celda, de `contar_por_opcion()` sin peso.
#
# Forma del resultado, igual para todas las medidas:
#   medida, variables, cruce, corte, ponderado, escala ("proporcion", "media" o
#   "conteo"), orden_filas ("cuestionario" o el orden de Cruces),
#   proporciones_suman_uno (FALSE en la múltiple: una persona marca varias; NA en
#   media y conteo), base, avisos y celdas. Cada celda: codigo, etiqueta,
#   segmento_codigo y segmento_etiqueta (solo en el cruce; NA en las demás),
#   valor, n (casos sin ponderar de la celda), denominador (la base de su
#   porcentaje) y estado.
#
# Mínimo de casos (sección 7). Todo n es sin ponderar y cuenta solo casos con
# peso > 0. La BASE es el denominador del porcentaje: la de la tabla en una
# frecuencia, la columna en un cruce, las personas con al menos una marca en una
# múltiple, los casos válidos en una media.
#   base < suprimir                      "suprimida": nada (n, valor, denominador)
#   celda de 1 a suprimir-1 casos        "suprimida": nada
#   suprimir <= base < insuficiente      "base_insuficiente": n, sin valor
#   base >= insuficiente                 "publicable": n y valor
#   celda en 0                           se publica 0 (y 0 % si la base llega a
#                                        insuficiente); nunca se suprime por ser 0
#   conteo: n < suprimir suprimido; si no, publicable.
# Supresión complementaria (frecuencia de una opción y filas y columnas del
# cruce, no en la múltiple): si en un grupo con total público (>= suprimir) queda
# exactamente una celda suprimida con casos (n > 0), se suprime además la celda
# visible de menor n mayor que 0. Una celda en 0 no la dispara ni es candidata.
# Se repite hasta que ningún grupo quede con una sola suprimida con casos, para
# que la celda tampoco se despeje cruzando fila y columna.
# Cuándo se aplica (enmienda P11 y P12 del ADR 0151 §7,
# `.tablero_complementaria_aplica`):
#   frecuencia sin corte                 no: la opción de 1 a suprimir-1 queda
#                                        suprimida y las demás se publican
#   frecuencia con uno o dos cortes      sí, salvo la de una variable declarada
#                                        como filtro con un solo corte de otra
#                                        variable y `cruzar_dos` TRUE (cada
#                                        celda ya es la base de un estado)
#   cruce                                sí, salvo sin corte entre dos variables
#                                        declaradas como filtro y `cruzar_dos` TRUE
# Límite aceptado: sin corte, un caso de una opción suprimida puede despejarse
# restando el 0 publicado de una categoría de un filtro.
#
# Las funciones de distribución y de relación del Dashboard actual no se usan
# aquí (ADR 0151 §6); el test del resolver lo comprueba sobre este archivo.

# --- Fuente ----------------------------------------------------------------------

#' Base e instrumento con que Analítica calcula para la sesión
#'
#' Mismo camino que la vista previa de Frecuencias: base analítica activa,
#' preparada con la configuración de Analítica. Sin base analítica, 409. La
#' fuente del cruce (la de Cruces) se prepara la primera vez que se pide.
#' @param sid Sesión.
#' @return Lista con `sid`, `base`, `bases`, `data`, `instrumento`, `survey`,
#'   `orders_list`, `codigos_especiales`, `mostrar_todo`, `ponderado`, `peso`
#'   (nombre de la columna o `NULL`), `avisos` y `cache` (entorno).
#' @keywords internal
.tablero_fuente <- function(sid) {
  f <- tryCatch(.frecuencias_preview_fuentes(sid), api_error = function(e) {
    if (identical(e$code, "E_NO_RP_DATA")) {
      stop_api(409, "E_TABLERO_SIN_BASE",
               "El tablero no tiene de dónde calcular: el estudio todavía no tiene base analítica preparada. Prepárala en Procesamiento, sección Analítica.")
    }
    stop(e)
  })
  cfg <- .analitica_cfg_with_effective_source(sid, .analitica_get_config(sid))
  avisos <- list()
  args <- withCallingHandlers(
    .analitica_frecuencias_args_fn(sid, cfg)(f$data, f$inst, f$base),
    warning = function(w) {
      avisos[[length(avisos) + 1L]] <<- list(codigo = "motor", mensaje = conditionMessage(w))
      invokeRestart("muffleWarning")
    }
  )
  # Mismo completado de listas de respuestas que `.freq_reporte_contexto`.
  inst <- args$instrumento
  orders_freq <- .freq_augment_orders_list_from_choices(
    orders_list = inst$orders_list, survey = inst$survey, choices = inst$choices
  )
  peso <- if ("peso" %in% names(args$data)) "peso" else NULL
  list(
    sid = sid,
    base = f$base,
    bases = as.list(f$bases),
    data = args$data,
    instrumento = inst,
    survey = inst$survey,
    orders_list = orders_freq,
    codigos_especiales = args$codigos_solo_si_presentes,
    mostrar_todo = isTRUE(args$mostrar_todo),
    ponderado = !is.null(peso),
    peso = peso,
    avisos = avisos,
    cache = new.env(parent = emptyenv())
  )
}

# Preparación de Cruces para la base activa, la de `analitica_cruces_preview()`.
# Con variables de cruce configuradas se usa esa preparación (sus exclusiones
# quitan filas de toda la base). Si Cruces no tiene variables configuradas, o la
# base activa no trae ninguna, se prepara con el segmento pedido como única
# variable de cruce (sin exclusiones, porque no hay ninguna configurada para él).
.tablero_fuente_cruces <- function(fuente, segmento) {
  clave <- paste0("cruces::", segmento)
  if (!is.null(fuente$cache[[clave]])) return(fuente$cache[[clave]])
  sid <- fuente$sid
  p <- .analitica_cruces_preparar(sid, modo = "estandar")
  sin_configuracion <- !is.null(p$vacio) || !fuente$base %in% names(p$data_sources)
  if (sin_configuracion) {
    p <- .analitica_cruces_preparar(sid, cruces = segmento, modo = "estandar")
  }
  if (!is.null(p$vacio) || !fuente$base %in% names(p$data_sources)) {
    columnas <- unique(c(names(fuente$data), unlist(lapply(.load_rp_sources(sid)$data_sources, names))))
    if (!segmento %in% columnas) {
      stop_api(400, "E_TABLERO_VARIABLE",
               sprintf("La variable de segmento '%s' no está en la base analítica.", segmento),
               details = list(variable = segmento, base = fuente$base))
    }
    .tablero_consulta_error(
      sprintf("'%s' no sirve como segmento: Cruces solo parte por variables de selección única o múltiple.", segmento),
      variable = segmento)
  }
  data <- p$data_sources[[fuente$base]]
  inst <- p$inst_sources[[fuente$base]]
  if (!segmento %in% names(data)) {
    stop_api(400, "E_TABLERO_VARIABLE",
             sprintf("La variable de segmento '%s' no está en la base analítica.", segmento),
             details = list(variable = segmento, base = fuente$base))
  }
  if (!segmento %in% c(p$cruces_val, .analitica_categoricas(inst))) {
    .tablero_consulta_error(
      sprintf("'%s' no sirve como segmento: Cruces solo parte por variables de selección única o múltiple.", segmento),
      variable = segmento)
  }
  out <- list(
    data = data,
    sin_configuracion = sin_configuracion,
    ctx = .cruces_contexto_instrumento(inst),
    repeat_design = p$repeat_design_by_base[[fuente$base]],
    cruzar_configurado = p$cruces_val[p$cruces_val %in% names(data)],
    excluidas = as.character((p$cruces_map %||% list())[[segmento]] %||% character(0)),
    orden = as.character(p$orden_cruces %||% "original"),
    ordinal_lists = p$ordinal_lists_by_base[[fuente$base]] %||% character(0),
    notas = .notas_pie_normalizar(p$notas)
  )
  assign(clave, out, envir = fuente$cache)
  out
}

# --- Corte -----------------------------------------------------------------------

.tablero_corte_error <- function(mensaje, ...) {
  stop_api(400, "E_TABLERO_CORTE", mensaje, details = list(...))
}

# Forma del corte, sin mirar la base: hasta dos pares variable y código, con
# variables distintas. Devuelve la lista de pares como texto.
.tablero_corte_forma <- function(corte) {
  if (is.null(corte) || !length(corte)) return(list())
  if (.tablero_es_objeto(corte) && !is.null(corte$variable)) corte <- list(corte)
  if (!is.list(corte) || !is.null(names(corte))) {
    .tablero_corte_error("El corte debe ser una lista de pares variable y categoría.")
  }
  if (length(corte) > 2L) {
    .tablero_corte_error("El tablero admite como máximo dos cortes cruzados.", recibidos = length(corte))
  }
  out <- lapply(corte, function(p) {
    var <- if (is.list(p) && is.character(p$variable) && length(p$variable) == 1L) trimws(p$variable) else ""
    cod <- if (is.list(p) && length(p$codigo) == 1L && !is.na(p$codigo)) trimws(as.character(p$codigo)) else ""
    if (!nzchar(var) || !nzchar(cod)) {
      .tablero_corte_error("Cada corte necesita la variable y el código de la categoría.")
    }
    list(variable = var, codigo = cod)
  })
  vars <- vapply(out, `[[`, "", "variable")
  if (anyDuplicated(vars)) {
    .tablero_corte_error("Los dos cortes usan la misma variable.", variable = vars[duplicated(vars)][[1]])
  }
  out
}

#' Exige que el corte use los cortes que el documento declara (ADR 0151 §7)
#'
#' Lo usa la resolución de los bloques del tablero, que es lo que ve el lector:
#' cada variable del corte tiene que estar entre `cortes$variables` y un segundo
#' corte exige `cortes$cruzar_dos`. La consulta suelta del editor
#' (`.tablero_resolver_consulta`) no pasa por aquí.
#' @keywords internal
.tablero_corte_declarado <- function(cortes_declarados, corte) {
  corte <- .tablero_corte_forma(corte)
  if (!length(corte)) return(corte)
  declaradas <- as.character(unlist(cortes_declarados$variables %||% list()))
  for (p in corte) {
    if (!p$variable %in% declaradas) {
      .tablero_corte_error(
        sprintf("'%s' no está entre los cortes que declara el tablero.", p$variable),
        variable = p$variable, declarados = as.list(declaradas))
    }
  }
  if (length(corte) == 2L && !isTRUE(cortes_declarados$cruzar_dos)) {
    .tablero_corte_error("El tablero no permite cruzar dos cortes.", variables = lapply(corte, `[[`, "variable"))
  }
  corte
}

# Valida el corte contra la base: cada variable una columna de respuesta única y
# cada código una categoría que la variable conoce (instrumento o dato). Nada se
# ignora.
.tablero_corte_normalizar <- function(fuente, corte) {
  corte <- .tablero_corte_forma(corte)
  data <- fuente$data
  lapply(corte, function(p) {
    var <- p$variable
    cod <- p$codigo
    if (!var %in% names(data)) {
      .tablero_corte_error(sprintf("La variable de corte '%s' no está en la base analítica.", var), variable = var)
    }
    det <- .freq_deteccion_variable(data, var, fuente$survey, NULL, fuente$orders_list)
    if (identical(det$tipo, "sm")) {
      .tablero_corte_error(sprintf("'%s' es una pregunta de respuesta múltiple y no sirve como corte.", var),
                           variable = var)
    }
    observados <- unique(as.character(data[[var]]))
    entrada <- .freq_orders_entry(fuente$orders_list, var)
    conocidos <- c(observados, if (!is.null(entrada)) as.character(entrada$names))
    if (!cod %in% conocidos) {
      .tablero_corte_error(sprintf("La categoría '%s' no existe en la variable de corte '%s'.", cod, var),
                           variable = var, codigo = cod)
    }
    p
  })
}

# Filas de la base que cumplen el corte. Conserva los atributos de columna
# (`labels`, `label`) y los de la base (por ejemplo `repeat_design`) que `[`
# puede soltar. Una variable de corte que esta base no trae es un error.
.tablero_filtrar <- function(data, corte) {
  if (!length(corte)) return(data)
  keep <- rep(TRUE, nrow(data))
  for (p in corte) {
    if (!p$variable %in% names(data)) {
      .tablero_corte_error(sprintf("La variable de corte '%s' no está en la base de esta tabla.", p$variable),
                           variable = p$variable)
    }
    v <- as.character(data[[p$variable]])
    keep <- keep & !is.na(v) & v == p$codigo
  }
  out <- data[keep, , drop = FALSE]
  for (nm in names(data)) {
    for (a in c("labels", "label")) {
      val <- attr(data[[nm]], a, exact = TRUE)
      if (!is.null(val) && is.null(attr(out[[nm]], a, exact = TRUE))) attr(out[[nm]], a) <- val
    }
  }
  propios <- setdiff(names(attributes(data)), c("names", "row.names", "class"))
  for (a in propios) {
    if (is.null(attr(out, a, exact = TRUE))) attr(out, a) <- attr(data, a, exact = TRUE)
  }
  out
}

# --- Mínimo de casos -------------------------------------------------------------

# Filtros declarados del documento (`documento$cortes`) como vector de variables
# y bandera de cruce doble. `NULL` (la consulta suelta del editor) no declara
# ninguno.
.tablero_filtros_normalizar <- function(filtros) {
  list(variables = as.character(unlist(filtros$variables %||% list(), use.names = FALSE)),
       cruzar_dos = isTRUE(filtros$cruzar_dos))
}

#' ¿Lleva supresión complementaria esta tabla? (ADR 0151 §7, enmienda P11 y P12)
#'
#' Tabla de verdad de la cabecera del archivo. Sin complementaria solo quedan
#' los casos en que ninguna celda puede despejarse de otro estado publicado:
#' la frecuencia sin corte, la frecuencia de un filtro declarado cuyas celdas
#' son la base de otro estado (un corte de otra variable con `cruzar_dos`) y el
#' cruce sin corte entre dos filtros declarados con `cruzar_dos`.
#' @param var Variable de la tabla.
#' @param corte Corte ya normalizado (lista de pares; vacía sin corte).
#' @param filtros `list(variables, cruzar_dos)` o `NULL`.
#' @param segmento Variable de segmento en un cruce; `NULL` en una frecuencia.
#' @return `TRUE` si se aplica la complementaria.
#' @keywords internal
.tablero_complementaria_aplica <- function(var, corte, filtros, segmento = NULL) {
  filtros <- .tablero_filtros_normalizar(filtros)
  n_corte <- length(corte %||% list())
  declarada <- function(v) !is.null(v) && v %in% filtros$variables
  if (is.null(segmento)) {
    if (n_corte == 0L) return(FALSE)
    otra <- n_corte == 1L && !identical(corte[[1]]$variable, var)
    return(!(declarada(var) && filtros$cruzar_dos && otra))
  }
  !(n_corte == 0L && declarada(var) && declarada(segmento) && filtros$cruzar_dos)
}

.tablero_minimo_normalizar <- function(minimo) {
  if (is.null(minimo)) return(TABLERO_MINIMO_DEFECTO)
  .tablero_norm_minimo(minimo)
}

# Estado de cada celda por su base (denominador) y su n.
.tablero_estado_celdas <- function(n, base, minimo) {
  base <- rep_len(as.numeric(base), length(n))
  ifelse(is.na(base) | base < minimo$suprimir, "suprimida",
         ifelse(!is.na(n) & n > 0 & n < minimo$suprimir, "suprimida",
                ifelse(base < minimo$insuficiente, "base_insuficiente", "publicable")))
}

# Supresión complementaria sobre un grupo (índices de celdas que suman un total).
# Devuelve el índice de la celda a suprimir además, o NA.
.tablero_complementaria_grupo <- function(idx, estado, n, total, minimo) {
  if (length(idx) < 2L || is.na(total) || total < minimo$suprimir) return(NA_integer_)
  con_casos <- idx[!is.na(n[idx]) & n[idx] > 0]
  if (sum(estado[con_casos] == "suprimida") != 1L) return(NA_integer_)
  candidatas <- con_casos[estado[con_casos] != "suprimida"]
  if (!length(candidatas)) return(NA_integer_)
  candidatas[which.min(n[candidatas])]
}

#' Aplica el mínimo de casos y la supresión complementaria a un juego de celdas
#'
#' @param n n sin ponderar de cada celda.
#' @param base Base (denominador sin ponderar) de cada celda.
#' @param grupos Lista de grupos; cada uno `list(idx, total)`: celdas que suman
#'   un total (una frecuencia de una opción, una fila o una columna de un cruce).
#' @return Vector de estados, uno por celda.
#' @keywords internal
.tablero_aplicar_minimo <- function(n, base, minimo, grupos = list()) {
  estado <- .tablero_estado_celdas(n, base, minimo)
  repeat {
    cambio <- FALSE
    for (g in grupos) {
      extra <- .tablero_complementaria_grupo(g$idx, estado, n, g$total, minimo)
      if (!is.na(extra)) {
        estado[extra] <- "suprimida"
        cambio <- TRUE
      }
    }
    if (!cambio) break
  }
  estado
}

# Celdas finales: cada campo viaja según el estado.
.tablero_celdas <- function(codigo, etiqueta, valor, n, denominador, estado,
                            segmento_codigo = NA_character_, segmento_etiqueta = NA_character_) {
  k <- length(n)
  segmento_codigo <- rep_len(as.character(segmento_codigo), k)
  segmento_etiqueta <- rep_len(as.character(segmento_etiqueta), k)
  denominador <- rep_len(as.integer(denominador), k)
  lapply(seq_len(k), function(i) {
    st <- estado[[i]]
    list(
      codigo = as.character(codigo[[i]]),
      etiqueta = as.character(etiqueta[[i]]),
      segmento_codigo = segmento_codigo[[i]],
      segmento_etiqueta = segmento_etiqueta[[i]],
      valor = if (identical(st, "publicable")) as.numeric(valor[[i]]) else NA_real_,
      n = if (identical(st, "suprimida")) NA_integer_ else as.integer(n[[i]]),
      denominador = if (identical(st, "suprimida")) NA_integer_ else denominador[[i]],
      estado = st
    )
  })
}

# --- Medidas ---------------------------------------------------------------------

.tablero_consulta_error <- function(mensaje, ...) {
  stop_api(400, "E_TABLERO_CONSULTA", mensaje, details = list(...))
}

# --- Lo que el documento guarda y todavía no se calcula ---------------------------
#
# El documento admite filtro fijo de página y de bloque, ítems de una fila de
# cifras, comparar con el total y la medida `promedio` (plan del Dashboard,
# etapa E0). Su cálculo llega en la etapa E3. Hasta entonces, una consulta o una
# página que los trae FALLA: calcularla sin ellos daría una cifra sobre otra
# base.

#' Falla si la consulta (ya normalizada) trae algo que todavía no se calcula
#' @keywords internal
.tablero_exigir_consulta_calculable <- function(consulta, bloque = NA_character_) {
  if (identical(consulta$medida, "promedio")) {
    stop_api(400, "E_TABLERO_MEDIDA", "La medida 'promedio' todavía no se calcula en el tablero.",
             details = list(bloque = bloque, medida = "promedio"))
  }
  pendientes <- c(filtro = !is.null(consulta$filtro), items = length(consulta$items) > 0L,
                  comparar_total = isTRUE(consulta$comparar_total))
  if (any(pendientes)) {
    campo <- names(pendientes)[pendientes][[1]]
    rotulo <- c(filtro = "El filtro fijo del bloque", items = "La fila de cifras con ítems",
                comparar_total = "La comparación con el total")[[campo]]
    .tablero_consulta_error(sprintf("%s todavía no se calcula en el tablero.", rotulo), bloque = bloque, campo = campo)
  }
  invisible(TRUE)
}

#' Falla si la página trae un filtro fijo, que todavía no se calcula
#' @keywords internal
.tablero_exigir_pagina_calculable <- function(pagina) {
  if (!is.null(pagina) && !is.null(pagina$filtro)) {
    .tablero_consulta_error("El filtro fijo de la página todavía no se calcula en el tablero.",
                            pagina = pagina$id, campo = "filtro")
  }
  invisible(TRUE)
}

#' Falla si alguna página o bloque del documento trae algo que todavía no se calcula
#' @keywords internal
.tablero_exigir_calculable_documento <- function(documento) {
  for (p in documento$paginas) {
    .tablero_exigir_pagina_calculable(p)
    for (b in p$bloques) if (!is.null(b$consulta)) .tablero_exigir_consulta_calculable(b$consulta, b$id)
  }
  invisible(TRUE)
}

.tablero_una_variable <- function(consulta) {
  if (length(consulta$variables) != 1L) {
    .tablero_consulta_error(sprintf("La medida '%s' se calcula sobre una sola variable.", consulta$medida),
                            medida = consulta$medida, variables = consulta$variables)
  }
  consulta$variables[[1]]
}

.tablero_exigir_variable <- function(fuente, var) {
  if (!.has_var_or_dummies(fuente$data, var)) {
    stop_api(400, "E_TABLERO_VARIABLE",
             sprintf("La variable '%s' no está en la base analítica.", var),
             details = list(variable = var, base = fuente$base))
  }
  invisible(TRUE)
}

# Frecuencia (una opción) o múltiple: `freq_table_spss(casos = TRUE)`.
.tablero_medida_frecuencia <- function(fuente, data, var, multiple, minimo, complementaria = TRUE) {
  det <- .freq_deteccion_variable(data, var, fuente$survey, NULL, fuente$orders_list)
  es_sm <- identical(det$tipo, "sm")
  if (multiple && !es_sm) {
    .tablero_consulta_error(sprintf("'%s' es de respuesta única: usa la medida 'frecuencia'.", var), variable = var)
  }
  if (!multiple && es_sm) {
    .tablero_consulta_error(sprintf("'%s' es de respuesta múltiple: usa la medida 'multiple'.", var), variable = var)
  }
  tab <- freq_table_spss(data, var, survey = fuente$survey, sm_vars_force = NULL,
                         orders_list = fuente$orders_list, mostrar_todo = fuente$mostrar_todo,
                         codigos_solo_si_presentes = fuente$codigos_especiales, casos = TRUE)
  avisos <- if (multiple) list(list(
    codigo = "multiple_no_suma_uno",
    mensaje = sprintf("En '%s' una persona puede marcar varias opciones: las proporciones se calculan sobre quienes marcaron al menos una y no suman 1.", var)
  )) else list()
  if (!nrow(tab)) return(list(base = 0L, celdas = list(), avisos = avisos))
  # El Total es siempre la última fila que agrega freq_table_spss (no se busca por rótulo).
  i_total <- nrow(tab)
  base <- as.integer(tab$n_casos[[i_total]])
  cuerpo <- .tablero_cuerpo_archivo(tab[seq_len(i_total - 1L), , drop = FALSE])
  etiquetas <- cuerpo$etiqueta
  codigos <- .frecuencias_preview_codigos(etiquetas, var, fuente$data, fuente$orders_list)
  n <- cuerpo$n_casos
  grupos <- if (multiple || !complementaria) list() else list(list(idx = seq_along(n), total = base))
  estado <- .tablero_aplicar_minimo(n, base, minimo, grupos)
  if (length(cuerpo$fusionadas)) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "filas_fusionadas",
      mensaje = sprintf("En '%s' hay opciones con el mismo rótulo; se suman en una fila, como en el archivo de Frecuencias.", var),
      etiquetas = as.list(cuerpo$fusionadas))
  }
  if (any(is.na(codigos))) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "fila_sin_codigo",
      mensaje = sprintf("%d fila(s) de '%s' no tienen un código único en el instrumento (dos opciones comparten rótulo o el valor no está en la lista); se publican con su rótulo.",
                        sum(is.na(codigos)), var),
      etiquetas = as.list(etiquetas[is.na(codigos)]))
  }
  list(base = base, avisos = avisos,
       celdas = .tablero_celdas(codigos, etiquetas, cuerpo$pct, n, base, estado))
}

# Filas de la tabla con los rótulos que escribe el archivo de Frecuencias
# (`.freq_clean_option_labels_for_export`, reporte_frecuencias.R): limpia el
# rótulo de "Otro" y, si dos filas quedan con el mismo rótulo, las suma como el
# archivo. Aquí además se suma `n_casos`, que esa función no conserva.
.tablero_cuerpo_archivo <- function(cuerpo) {
  etiqueta <- .freq_clean_other_label_es(as.character(cuerpo$Opciones))
  n <- as.numeric(cuerpo$n_casos)
  pct <- as.numeric(cuerpo$pct)
  fusionadas <- unique(etiqueta[duplicated(etiqueta)])
  if (length(fusionadas)) {
    grupo <- factor(etiqueta, levels = unique(etiqueta))
    n <- as.numeric(tapply(n, grupo, sum, na.rm = TRUE))
    pct <- as.numeric(tapply(pct, grupo, sum, na.rm = TRUE))
    etiqueta <- levels(grupo)
  }
  list(etiqueta = etiqueta, n_casos = as.integer(n), pct = pct, fusionadas = fusionadas)
}

# Media: `.freq_resumen_archivo()` (con peso si la base lo trae). La base son
# los casos válidos.
.tablero_medida_media <- function(fuente, data, var, minimo) {
  if (!var %in% names(data)) {
    .tablero_consulta_error(sprintf("'%s' no es una columna numérica de la base.", var), variable = var)
  }
  crudo <- data[[var]]
  presentes <- !is.na(crudo) & nzchar(as.character(crudo))
  if (any(presentes) && !any(is.finite(suppressWarnings(as.numeric(as.character(crudo[presentes])))))) {
    .tablero_consulta_error(sprintf("'%s' no es numérica: la media no se puede calcular.", var), variable = var)
  }
  tabn <- .freq_resumen_archivo(data, var)
  i_media <- which(tabn$estadistico == "Promedio")
  i_casos <- which(tabn$estadistico == "Casos válidos")
  if (length(i_media) != 1L || length(i_casos) != 1L) {
    stop_internal("El resumen numérico de Analítica no trae 'Promedio' y 'Casos válidos'.")
  }
  base <- as.integer(tabn$valor[[i_casos]])
  estado <- .tablero_estado_celdas(base, base, minimo)
  list(base = base, avisos = list(),
       celdas = .tablero_celdas("media", "Promedio", as.numeric(tabn$valor[[i_media]]), base, base, estado))
}

# Conteo: casos que cuentan (sin variable) o que respondieron la variable.
# No tiene porcentaje: bajo `suprimir` se suprime y si no se publica.
.tablero_medida_conteo <- function(fuente, data, consulta, minimo) {
  if (length(consulta$variables) > 1L) {
    .tablero_consulta_error("El conteo se calcula sobre la base o sobre una sola variable.",
                            variables = consulta$variables)
  }
  if (!length(consulta$variables)) {
    n <- .frecuencias_base_con_peso(data)
    etiqueta <- "Casos"
    codigo <- "casos"
  } else {
    var <- consulta$variables[[1]]
    n <- .frecuencias_base_categorica(data, var, survey = fuente$survey, orders_list = fuente$orders_list,
                                      mostrar_todo = fuente$mostrar_todo,
                                      codigos_solo_si_presentes = fuente$codigos_especiales)
    etiqueta <- "Casos que respondieron"
    codigo <- "respondieron"
  }
  n <- as.integer(n)
  estado <- if (n < minimo$suprimir) "suprimida" else "publicable"
  list(base = n, avisos = list(),
       celdas = .tablero_celdas(codigo, etiqueta, as.numeric(n), n, NA_integer_, estado))
}

# Cruce: una variable partida por un segmento, porcentaje por columna, sobre la
# fuente de Cruces.
.tablero_medida_cruce <- function(fuente, corte, var, segmento, minimo, complementaria = TRUE) {
  if (is.null(segmento)) {
    .tablero_consulta_error("El cruce necesita la variable de segmento en 'cruce'.", variable = var)
  }
  if (identical(segmento, var)) {
    .tablero_consulta_error("La variable y su segmento no pueden ser la misma.", variable = var)
  }
  # Un cruce admite un solo filtro: el segmento más dos filtros serían tres
  # variables (regla C3 del plan del Dashboard).
  if (length(corte) >= 2L) {
    .tablero_corte_error("Un cruce admite un solo filtro: su segmento y dos filtros serían tres variables.",
                         variable = var, segmento = segmento, variables = lapply(corte, `[[`, "variable"))
  }
  # Variable y segmento se buscan en la base de Cruces: en una base hija de
  # repeats trae además las variables de la madre (`.cruces_adjuntar_madre`).
  fc <- .tablero_fuente_cruces(fuente, segmento)
  if (!segmento %in% names(fc$data)) {
    stop_api(400, "E_TABLERO_VARIABLE",
             sprintf("La variable de segmento '%s' no está en la base analítica.", segmento),
             details = list(variable = segmento, base = fuente$base))
  }
  data <- .tablero_filtrar(fc$data, corte)
  if (!.has_var_or_dummies(data, var)) {
    stop_api(400, "E_TABLERO_VARIABLE",
             sprintf("La variable '%s' no está en la base de Cruces.", var),
             details = list(variable = var, base = fuente$base))
  }
  cruzar <- unique(c(fc$cruzar_configurado, segmento))
  grano <- .cruces_grano_preparar(data, fc$repeat_design, cruzar)
  g <- .cruces_grano_tabla(grano, var, data, fc$repeat_design, fc$notas)
  tdata <- g$data
  col_sin_peso <- ".pulso_sin_peso"
  while (col_sin_peso %in% names(tdata)) col_sin_peso <- paste0(col_sin_peso, "_")
  tb <- .cruces_tabla_archivo(
    data = tdata, var = var, CRUZAR_CON = segmento, survey = fc$ctx$survey,
    orders_list = fc$ctx$orders_list, orden = fc$orden, ordinal_lists = fc$ordinal_lists,
    dic_vars = fc$ctx$dic_vars, notas = g$notas, col_sin_peso = col_sin_peso,
    repeat_design = g$repeat_design, casos_sin_ponderar = TRUE
  )
  base <- as.integer(tb$total$casos %||% 0L)
  multiple <- identical(tb$tp, "sm")
  avisos <- list()
  if (multiple) {
    avisos[[1]] <- list(
      codigo = "multiple_no_suma_uno",
      mensaje = sprintf("En '%s' una persona puede marcar varias opciones: las proporciones de cada columna no suman 1.", var))
  }
  if (isTRUE(fc$sin_configuracion)) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "sin_configuracion_de_cruces",
      mensaje = "Cruces no tiene variables de cruce configuradas para esta base: el cruce se calcula sin exclusiones de categorías.")
  }
  out <- list(base = base, avisos = avisos, celdas = list(), multiple = multiple, orden = fc$orden)
  if (isTRUE(tb$sin_datos)) return(out)
  e <- tb$estratos[[segmento]]
  if (is.null(e)) {
    .tablero_consulta_error(sprintf("El segmento '%s' no tiene categorías en el instrumento ni en la base.", segmento),
                            variable = segmento)
  }
  filas <- seq_along(tb$codes_row)
  cols <- seq_along(e$codes)
  con_peso <- get_pesos(tdata, "peso") > 0
  v_estr <- as.character(tdata[[segmento]])
  claves <- if (identical(e$clave, "codigo")) e$codes else e$labels
  n <- integer(0); pct <- numeric(0); den <- integer(0)
  cod <- character(0); eti <- character(0); seg_cod <- character(0); seg_eti <- character(0)
  for (j in cols) {
    mask_s <- !is.na(v_estr) & v_estr == claves[[j]]
    n_j <- contar_por_opcion(data = tdata, var = var, codes = tb$codes_row, tp = tb$tp,
                             mask = mask_s & con_peso, weight_col = col_sin_peso)
    n <- c(n, as.integer(n_j))
    pct <- c(pct, as.numeric(e$pct[, j]))
    den <- c(den, rep(as.integer(e$casos[[j]]), length(filas)))
    cod <- c(cod, as.character(tb$codes_row))
    eti <- c(eti, as.character(tb$opciones))
    seg_cod <- c(seg_cod, rep(as.character(e$codes[[j]]), length(filas)))
    seg_eti <- c(seg_eti, rep(as.character(e$labels[[j]]), length(filas)))
  }
  k <- length(filas)
  idx_col <- lapply(cols, function(j) list(idx = (j - 1L) * k + filas, total = as.integer(e$casos[[j]])))
  idx_fila <- lapply(filas, function(i) {
    idx <- (cols - 1L) * k + i
    list(idx = idx, total = sum(n[idx]))
  })
  # En una múltiple las celdas de una columna no suman su base: solo las filas.
  grupos <- if (!complementaria) list() else if (multiple) idx_fila else c(idx_col, idx_fila)
  estado <- .tablero_aplicar_minimo(n, den, minimo, grupos)
  excluidas <- intersect(fc$excluidas, as.character(e$codes))
  if (length(excluidas)) {
    out$avisos[[length(out$avisos) + 1L]] <- list(
      codigo = "columnas_excluidas",
      mensaje = sprintf("En Cruces está excluida de '%s': %s. Sus casos salen de toda la base y la columna queda vacía.",
                        segmento, paste(excluidas, collapse = ", ")),
      codigos = as.list(excluidas))
  }
  fuera <- suppressWarnings(as.integer(e$valores_sin_columna))
  if (length(fuera) == 1L && !is.na(fuera) && fuera > 0L) {
    out$avisos[[length(out$avisos) + 1L]] <- list(
      codigo = "segmento_sin_columna",
      mensaje = sprintf("%d caso(s) tienen en '%s' un valor que no es ninguna categoría del segmento y quedan fuera de las columnas.",
                        fuera, segmento),
      casos = fuera)
  }
  out$celdas <- .tablero_celdas(cod, eti, pct, n, den, estado, segmento_codigo = seg_cod, segmento_etiqueta = seg_eti)
  out
}

# --- Entradas --------------------------------------------------------------------

#' Resuelve una consulta del tablero con las funciones de Analítica
#'
#' @param fuente Salida de `.tablero_fuente()`.
#' @param consulta Consulta del bloque (se normaliza con `.tablero_norm_consulta()`).
#' @param corte Hasta dos pares `list(variable, codigo)`, por código.
#' @param minimo Umbrales `list(suprimir, insuficiente)`.
#' @param filtros Filtros declarados del documento, `list(variables,
#'   cruzar_dos)` (`documento$cortes`); deciden si va la supresión
#'   complementaria (`.tablero_complementaria_aplica`). `NULL` no declara
#'   ninguno.
#' @return Resultado con la forma descrita en la cabecera del archivo.
#' @keywords internal
.tablero_resolver_consulta <- function(fuente, consulta, corte = NULL,
                                       minimo = list(suprimir = 5L, insuficiente = 30L),
                                       filtros = NULL) {
  consulta <- .tablero_norm_consulta(consulta)
  if (is.null(consulta)) {
    .tablero_consulta_error("La consulta está vacía.")
  }
  .tablero_exigir_consulta_calculable(consulta)
  minimo <- .tablero_minimo_normalizar(minimo)
  corte <- .tablero_corte_normalizar(fuente, corte)
  # El cruce busca sus variables en la base de Cruces (ver `.tablero_medida_cruce`).
  if (!identical(consulta$medida, "cruce")) {
    for (v in consulta$variables) .tablero_exigir_variable(fuente, v)
  }

  medida <- consulta$medida
  if (identical(medida, "cruce")) {
    var <- .tablero_una_variable(consulta)
    res <- .tablero_medida_cruce(fuente, corte, var, consulta$cruce, minimo,
                                 complementaria = .tablero_complementaria_aplica(var, corte, filtros, consulta$cruce %||% ""))
  } else {
    data <- .tablero_filtrar(fuente$data, corte)
    res <- switch(medida,
      frecuencia = .tablero_medida_frecuencia(
        fuente, data, .tablero_una_variable(consulta), FALSE, minimo,
        complementaria = .tablero_complementaria_aplica(.tablero_una_variable(consulta), corte, filtros)),
      multiple = .tablero_medida_frecuencia(fuente, data, .tablero_una_variable(consulta), TRUE, minimo),
      media = .tablero_medida_media(fuente, data, .tablero_una_variable(consulta), minimo),
      conteo = .tablero_medida_conteo(fuente, data, consulta, minimo)
    )
  }
  escala <- switch(medida, media = "media", conteo = "conteo", "proporcion")
  suman_uno <- switch(medida,
    frecuencia = TRUE, multiple = FALSE, cruce = !isTRUE(res$multiple), NA)
  orden <- if (identical(medida, "cruce")) paste0("cruces_", res$orden) else "cuestionario"
  base <- as.integer(res$base)
  list(
    medida = medida,
    variables = consulta$variables,
    cruce = consulta$cruce %||% NA_character_,
    corte = corte,
    ponderado = isTRUE(fuente$ponderado),
    escala = escala,
    orden_filas = orden,
    proporciones_suman_uno = suman_uno,
    base = if (is.na(base) || base < minimo$suprimir) NA_integer_ else base,
    avisos = res$avisos,
    celdas = res$celdas
  )
}

#' Resuelve los bloques de una página
#'
#' Es lo que ve el lector, así que el corte tiene que estar entre los cortes
#' declarados del documento (`.tablero_corte_declarado`). Un bloque sin
#' consulta (texto, imagen) devuelve `NULL`. Un bloque cuya consulta declara
#' `cortes = FALSE` se resuelve sin el corte.
#' @param bloques Lista de bloques (forma de `.tablero_normalizar()`).
#' @param cortes_declarados `documento$cortes`: `list(variables, cruzar_dos)`.
#' @param pagina Página de los bloques (forma de `.tablero_normalizar()`); con
#'   filtro fijo falla, porque todavía no se calcula. `NULL` no la revisa.
#' @return Lista con nombres: un resultado por id de bloque.
#' @keywords internal
.tablero_resolver_bloques <- function(fuente, bloques, cortes_declarados, corte = NULL,
                                      minimo = list(suprimir = 5L, insuficiente = 30L), pagina = NULL) {
  .tablero_exigir_pagina_calculable(pagina)
  for (b in bloques) if (!is.null(b$consulta)) .tablero_exigir_consulta_calculable(.tablero_norm_consulta(b$consulta), b$id)
  corte <- .tablero_corte_declarado(cortes_declarados, corte)
  out <- list()
  for (b in bloques) {
    id <- .tablero_id(b$id, "un bloque")
    consulta <- b$consulta
    if (is.null(consulta)) {
      out[id] <- list(NULL)
      next
    }
    corte_b <- if (isFALSE(consulta$cortes)) NULL else corte
    out[[id]] <- .tablero_resolver_consulta(fuente, consulta, corte_b, minimo, filtros = cortes_declarados)
  }
  out
}

# --- Resumen de la fuente (GET /api/dashboard/tablero/fuente) ----------------------

# Tipo de una variable para el editor: unica, multiple, numerica u otra.
.tablero_tipo_variable <- function(fuente, var, tipo_xls) {
  if (grepl("^select_multiple", tipo_xls)) return("multiple")
  if (grepl("^select_one", tipo_xls)) return("unica")
  if (tipo_xls %in% c("integer", "decimal", "range")) return("numerica")
  "otra"
}

#' Qué base usa el tablero y qué variables ofrece
#'
#' Base activa, casos, si hay peso, cada variable del instrumento presente en la
#' base con su tipo y su lista de opciones (por código) y, para las de respuesta
#' única, sus categorías con casos sin ponderar (peso > 0), marcando las que no
#' llegan a `suprimir`. Esas son las que sirven como corte.
#' @keywords internal
.tablero_fuente_resumen <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO) {
  data <- fuente$data
  sv <- fuente$survey
  con_peso <- .peso_vec(data) > 0
  nombres <- as.character(sv$name %||% character(0))
  tipos <- as.character(sv$type %||% character(0))
  etiquetas <- as.character(sv$label %||% rep(NA_character_, length(nombres)))
  variables <- list()
  for (i in seq_along(nombres)) {
    v <- nombres[[i]]
    if (is.na(v) || !nzchar(v) || !.has_var_or_dummies(data, v)) next
    tipo <- .tablero_tipo_variable(fuente, v, tipos[[i]])
    if (identical(tipo, "otra")) next
    entrada <- .freq_orders_entry(fuente$orders_list, v)
    opciones <- if (is.null(entrada)) list() else lapply(seq_along(entrada$names), function(k) {
      list(codigo = as.character(entrada$names[[k]]), etiqueta = as.character(entrada$labels[[k]]))
    })
    corte <- identical(tipo, "unica") && v %in% names(data)
    categorias <- list()
    if (corte) {
      valores <- as.character(data[[v]])
      codigos <- unique(c(vapply(opciones, `[[`, "", "codigo"),
                          sort(unique(valores[!is.na(valores) & nzchar(valores) & valores != "NA"]))))
      rotulos <- stats::setNames(vapply(opciones, `[[`, "", "etiqueta"), vapply(opciones, `[[`, "", "codigo"))
      categorias <- lapply(codigos, function(cod) {
        n <- as.integer(sum(con_peso & !is.na(valores) & valores == cod))
        list(codigo = cod, etiqueta = if (cod %in% names(rotulos)) unname(rotulos[[cod]]) else NA_character_,
             n = n, menos_del_minimo = n < minimo$suprimir)
      })
    }
    variables[[length(variables) + 1L]] <- list(
      variable = v, etiqueta = if (is.na(etiquetas[[i]])) v else etiquetas[[i]], tipo = tipo,
      opciones = opciones, sirve_como_corte = corte, categorias = categorias)
  }
  list(
    base = fuente$base,
    bases = fuente$bases,
    casos = list(cuentan = nrow(data), con_peso = as.integer(sum(con_peso))),
    ponderado = isTRUE(fuente$ponderado),
    variables = variables,
    avisos = fuente$avisos
  )
}
