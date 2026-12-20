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
#   porcentaje) y estado. Con varias variables o con ítems el resultado trae
#   además `partes`, una por variable o ítem (dashboard_tablero_resolver_partes.R).
#   Formas aditivas de la etapa E3:
#   - `grupos`: celdas de las agrupaciones declaradas de la variable, en una
#     frecuencia (dashboard_tablero_agrupaciones.R);
#   - medida `promedio`: una celda "promedio" por tabla y `codigos`, los que
#     entran (dashboard_tablero_promedio.R);
#   - `comparar_total`: `total` (el resultado sin ningún filtro) y, en cada
#     celda y grupo, `valor_total` y `diferencia`;
#   - `corte` es el corte efectivo: filtro fijo de la página, del bloque y del
#     lector (`.tablero_corte_efectivo`).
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
#                                        variable declarada y `cruzar_dos` TRUE
#                                        (cada celda ya es la base de un estado).
#                                        Un filtro fijo cuenta como corte.
#   cruce                                sí, salvo sin corte entre dos variables
#                                        declaradas como filtro y `cruzar_dos` TRUE
# Límite aceptado: sin corte, un caso de una opción suprimida puede despejarse
# restando el 0 publicado de una categoría de un filtro.
#
# Las funciones de distribución y de relación del Dashboard actual no se usan
# aquí (ADR 0151 §6); el test del resolver lo comprueba sobre este archivo.

# --- Fuente ----------------------------------------------------------------------

#' Bases que Analítica prepara para la sesión y cuál es la activa
#'
#' Las mismas fuentes que la vista previa de Frecuencias
#' (`.frecuencias_preview_fuentes`): `.load_rp_sources()` y, como base activa, la
#' que Analítica elige entre las de su recorte. Sin base analítica, 409.
#'
#' Se leen una vez mientras no cambie nada de lo que las produce
#' (dashboard_tablero_memo_base.R).
#' @return `list(data_sources, inst_sources, activa, nombres)`.
#' @keywords internal
.tablero_fuentes_preparadas <- function(sid) {
  .tablero_memo_preparadas(sid, function() .tablero_fuentes_preparadas_leer(sid))
}

.tablero_fuentes_preparadas_leer <- function(sid) {
  src <- tryCatch(.load_rp_sources(sid), api_error = function(e) {
    if (identical(e$code, "E_NO_RP_DATA")) {
      stop_api(409, "E_TABLERO_SIN_BASE",
               "El tablero no tiene de dónde calcular: el estudio todavía no tiene base analítica preparada. Prepárala en Procesamiento, sección Analítica.")
    }
    stop(e)
  })
  scoped <- estudio_processing_filter_sources(sid, src$data_sources, src$inst_sources)
  if (!length(scoped$data_sources)) {
    stop_api(409, "E_TABLERO_SIN_BASE",
             "El tablero no tiene de dónde calcular: el estudio todavía no tiene base analítica preparada. Prepárala en Procesamiento, sección Analítica.")
  }
  list(data_sources = src$data_sources, inst_sources = src$inst_sources,
       activa = .analitica_active_source_name(sid, names(scoped$data_sources)),
       nombres = names(src$data_sources))
}

#' Configuración de Analítica con que se lee UNA base (decisión D7)
#'
#' La base activa se lee exactamente como la vista previa de Frecuencias
#' (`.analitica_get_config`). Otra base, con la suya: si el estudio tiene la
#' configuración por base (ADR 0061), la propia o, si no tiene, la de partida,
#' sin heredar la de otra base; si no, la del estudio. Las recodificaciones de
#' Codificación (`grupos_recod`) son las de esa base.
#' @return `list(cfg, propia)`: `propia` es FALSE si la base no tiene configuración propia.
#' @keywords internal
.tablero_cfg_de_base <- function(sid, base, activa = NULL) {
  s <- session_get(sid)
  activa <- activa %||% (estudio_active_base(sid) %||% NA_character_)
  por_base <- .analitica_config_es_por_base(sid)
  if (is.null(base) || identical(base, activa) || !por_base) {
    cfg <- .analitica_cfg_with_effective_source(sid, .analitica_get_config(sid))
    propia <- !por_base || !is.null(.analitica_cfg_para_base(sid, base %||% activa, s))
    return(list(cfg = cfg, propia = propia))
  }
  propia_cfg <- .analitica_cfg_para_base(sid, base, s)
  cfg <- propia_cfg %||% .analitica_default_config()
  cfg$grupos_recod <- tryCatch(codif_get(sid, "grupos_recod", source = base) %||% list(),
                               error = function(e) list())
  bases <- (s$estudio %||% list())$bases %||% list()
  cfg$fuente_preferida <- .analitica_effective_source(s, cfg, bases[intersect(base, names(bases))])
  list(cfg = cfg, propia = !is.null(propia_cfg))
}

#' Data e instrumento de una base, por la ruta de Analítica
#'
#' La de `.load_rp_sources()` si la prepara; si el estudio la recorta (hermanas
#' independientes), con los mismos pasos por base de Analítica
#' (`.armz_fuentes_hermanas`). Una base que el estudio no tiene o que no se puede
#' preparar falla con E_TABLERO_BASE y su causa.
#' @keywords internal
.tablero_par_de_base <- function(sid, base, preparadas, cfg) {
  if (base %in% names(preparadas$data_sources)) {
    return(list(data = preparadas$data_sources[[base]], inst = preparadas$inst_sources[[base]]))
  }
  s <- session_get(sid)
  nombres <- names(((s$estudio %||% list())$bases) %||% list())
  if (!base %in% nombres) {
    .tablero_base_error(409, sprintf("La base '%s' no está en el estudio.", base),
                        base_datos = base, motivo = "no_existe", bases = as.list(nombres))
  }
  extra <- tryCatch(.armz_fuentes_hermanas(sid, base, cfg), api_error = function(e) e)
  if (inherits(extra, "api_error") || !is.data.frame(extra$data_sources[[base]])) {
    causa <- if (inherits(extra, "api_error")) extra$message else "no trae data"
    .tablero_base_error(409,
      sprintf("La base '%s' no está preparada para calcular: %s Prepárala en Procesamiento, sección Analítica.",
              base, causa),
      base_datos = base, motivo = "no_preparada")
  }
  list(data = extra$data_sources[[base]], inst = extra$inst_sources[[base]])
}

#' Base e instrumento con que Analítica calcula una base
#'
#' Mismo camino que la vista previa de Frecuencias para esa base:
#' `.analitica_frecuencias_args_fn()` con la configuración de ESA base
#' (`.tablero_cfg_de_base`), su peso declarado y, en una hija de repeats, las
#' columnas de su madre. La fuente del cruce (la de Cruces) se prepara la primera
#' vez que se pide.
#' @param sid Sesión.
#' @param base_datos Base del estudio; `NULL` es la activa (la de siempre).
#' @param preparadas `.tablero_fuentes_preparadas()` ya leídas (un pedido con
#'   varias bases las lee una vez).
#' @return Lista con `sid`, `base`, `rotulo_base`, `bases`, `activa`,
#'   `configurada`, `data`, `instrumento`, `survey`, `orders_list`,
#'   `codigos_especiales`, `mostrar_todo`, `ponderado`, `peso` (nombre de la
#'   columna o `NULL`), `avisos` y `cache` (entorno).
#' @keywords internal
.tablero_fuente <- function(sid, base_datos = NULL, preparadas = NULL) {
  preparadas <- preparadas %||% .tablero_fuentes_preparadas(sid)
  base <- base_datos %||% preparadas$activa
  # Un estudio de una sola fuente cuyo nombre difiere del de la base activa: es la misma base.
  if (!base %in% preparadas$nombres && length(preparadas$nombres) == 1L &&
      identical(base, estudio_active_base(sid) %||% NA_character_)) {
    base <- preparadas$nombres[[1]]
  }
  cb <- .tablero_cfg_de_base(sid, base, preparadas$activa)
  cfg <- cb$cfg
  # La base preparada no depende del documento: se prepara una vez y se reusa entre
  # pedidos (dashboard_tablero_memo_base.R). Una base que Analítica no tiene preparada
  # se lee en cada pedido y su lectura entra en lo que distingue la entrada.
  par <- if (base %in% names(preparadas$data_sources)) NULL else .tablero_par_de_base(sid, base, preparadas, cfg)
  prep <- .tablero_memo_fuente(sid, base, list(cfg, par, preparadas$activa),
                               function() .tablero_fuente_preparar(sid, base, preparadas, cfg, par))
  avisos <- prep$avisos
  s <- session_get(sid)
  rotulo <- .tablero_rotulo_base(s, .tablero_leer(s), base)$rotulo
  if (!cb$propia) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "base_sin_configuracion",
      mensaje = sprintf("La base %s no tiene configuración propia de Analítica: se lee con la configuración de partida (sin pesos, sin exclusiones ni etiquetas propias).",
                        rotulo),
      base_datos = base, rotulo_base = rotulo)
  }
  inst <- prep$instrumento
  peso <- prep$peso
  list(
    sid = sid,
    base = base,
    rotulo_base = rotulo,
    bases = as.list(preparadas$nombres),
    activa = preparadas$activa,
    configurada = isTRUE(cb$propia),
    data = prep$data,
    instrumento = inst,
    survey = inst$survey,
    orders_list = prep$orders_list,
    codigos_especiales = prep$codigos_especiales,
    mostrar_todo = prep$mostrar_todo,
    ponderado = !is.null(peso),
    peso = peso,
    avisos = avisos,
    # Listas ordinales efectivas de Analítica (las declaradas y, sin declarar, las
    # que Analítica detecta): solo en ellas se calcula el promedio de escala.
    ordinal_lists = prep$ordinal_lists,
    # Qué preparación de la base es esta (dashboard_tablero_memo_base.R).
    preparada = prep$preparada,
    cache = new.env(parent = emptyenv()),
    # Familias de estados y filas del total, por sesión, base y firma de la base
    # (dashboard_tablero_entre_estados.R). Se toma al final: preparar la fuente
    # pudo poblar la caché de Analítica, que entra en la firma.
    memoria = .tablero_ee_memoria_sesion(sid, base)
  )
}

#' La parte de la fuente que no depende del documento ni del pedido
#'
#' Data e instrumento como los deja Analítica para Frecuencias, las listas de
#' respuestas completas, los códigos especiales, las listas ordinales y los
#' avisos del motor. Es lo que guarda `.tablero_memo_fuente`.
#' @param par Lectura de la base si Analítica no la tiene preparada; `NULL` la toma de `preparadas`.
#' @keywords internal
.tablero_fuente_preparar <- function(sid, base, preparadas, cfg, par = NULL) {
  par <- par %||% .tablero_par_de_base(sid, base, preparadas, cfg)
  avisos <- list()
  args <- withCallingHandlers(
    .analitica_frecuencias_args_fn(sid, cfg)(par$data, par$inst, base),
    warning = function(w) {
      avisos[[length(avisos) + 1L]] <<- list(codigo = "motor", mensaje = conditionMessage(w))
      invokeRestart("muffleWarning")
    }
  )
  # Una hija de repeats: las columnas de su madre, para filtrarla por ellas (dashboard_tablero_bases.R).
  data <- .tablero_hija_con_madre(sid, base, args$data, par$data, preparadas)
  # Mismo completado de listas de respuestas que `.freq_reporte_contexto`.
  inst <- args$instrumento
  list(data = data, instrumento = inst,
       orders_list = .freq_augment_orders_list_from_choices(
         orders_list = inst$orders_list, survey = inst$survey, choices = inst$choices),
       codigos_especiales = args$codigos_solo_si_presentes,
       mostrar_todo = isTRUE(args$mostrar_todo),
       ordinal_lists = as.character(unlist(args$ordinal_lists %||% character(0))),
       peso = if ("peso" %in% names(data)) "peso" else NULL,
       avisos = avisos)
}

# Preparación de Cruces para la base activa, la de `analitica_cruces_preview()`. Otra base, con la
# configuración por base, se prepara con la suya (dashboard_tablero_cruces_otra_base.R).
# Con variables de cruce configuradas se usa esa preparación (sus exclusiones
# quitan filas de toda la base). Si Cruces no tiene variables configuradas, o la
# base activa no trae ninguna, se prepara con el segmento pedido como única
# variable de cruce (sin exclusiones, porque no hay ninguna configurada para él).
.tablero_fuente_cruces <- function(fuente, segmento) {
  clave <- paste0("cruces::", segmento)
  if (!is.null(fuente$cache[[clave]])) return(fuente$cache[[clave]])
  # Otra base que la activa, con configuración por base: Cruces con la configuración de esa base
  # (dashboard_tablero_cruces_otra_base.R).
  preparar <- if (.tablero_cruce_en_otra_base(fuente)) .tablero_fuente_cruces_de_otra_base else .tablero_fuente_cruces_preparar
  # Entre pedidos se reusa mientras la base preparada sea la misma (dashboard_tablero_memo_base.R).
  out <- .tablero_memo_cruces(fuente, segmento, function() preparar(fuente, segmento))
  assign(clave, out, envir = fuente$cache)
  out
}

.tablero_fuente_cruces_preparar <- function(fuente, segmento) {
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
  list(
    data = data,
    sin_configuracion = sin_configuracion,
    ctx = .cruces_contexto_instrumento(inst),
    repeat_design = p$repeat_design_by_base[[fuente$base]],
    cruzar_configurado = p$cruces_val[p$cruces_val %in% names(data)],
    excluidas = as.character((p$cruces_map %||% list())[[segmento]] %||% character(0)),
    orden = as.character(p$orden_cruces %||% "desc"),
    ordinal_lists = p$ordinal_lists_by_base[[fuente$base]] %||% character(0),
    notas = .notas_pie_normalizar(p$notas)
  )
}

#' Un cruce se calcula con la configuración de Analítica de la base activa
#'
#' La preparación de Cruces (`.analitica_cruces_preparar`) revisa todas las
#' bases con la configuración de la activa. Si el estudio tiene la configuración
#' por base (ADR 0061), otra base se cruza con su propia configuración
#' (dashboard_tablero_cruces_otra_base.R), salvo una hija de repeats: su grano
#' necesita el diseño de repeats que solo prepara Cruces de la activa. Esa no se
#' calcula y se dice por qué.
#' @keywords internal
.tablero_exigir_cruce_en_la_activa <- function(fuente, segmento) {
  activa <- fuente$activa %||% NA_character_
  if (is.na(activa) || identical(fuente$base, activa) || !.analitica_config_es_por_base(fuente$sid)) {
    return(invisible(TRUE))
  }
  s <- session_get(fuente$sid)
  rot_activa <- .tablero_rotulo_base(s, .tablero_leer(s), activa)$rotulo
  .tablero_base_error(409,
    sprintf("Los cruces de una base de repeats se calculan solo cuando es la base activa de Analítica (ahora es %s). Esta cifra es de la base %s: para cruzarla, activa esa base en Analítica.",
            rot_activa, fuente$rotulo_base %||% fuente$base),
    base_datos = fuente$base, activa = activa, segmento = segmento, motivo = "cruce_fuera_de_la_activa")
}

#' Con filtro, el cruce exige que la base de Cruces tenga las mismas filas que la analítica
#'
#' La protección entre estados calcula sobre la base analítica (la de
#' Frecuencias). Si Cruces quita filas (exclusiones de categorías de cruce, que
#' sacan casos de toda la base), sus columnas no suman lo que publica la
#' frecuencia con el mismo filtro y la protección no vale: el cruce no se publica
#' con filtro.
#' @keywords internal
.tablero_exigir_cruces_mismas_filas <- function(fuente, fc, segmento, corte) {
  if (!length(corte)) return(invisible(TRUE))
  n_a <- nrow(fuente$data); n_c <- nrow(fc$data)
  if (!identical(as.integer(n_a), as.integer(n_c))) {
    .tablero_corte_error(
      sprintf("El cruce por '%s' no se publica con filtro: Cruces trabaja sobre %d casos y la base analítica tiene %d (las exclusiones de categorías de Cruces quitan casos de toda la base), así que sus cifras con filtro no se protegen contra las de Frecuencias.",
              segmento, as.integer(n_c), as.integer(n_a)),
      segmento = segmento, casos_cruces = as.integer(n_c), casos_analitica = as.integer(n_a),
      excluidas = as.list(fc$excluidas), variables = lapply(corte, `[[`, "variable"))
  }
  invisible(TRUE)
}

# --- Corte -----------------------------------------------------------------------

.tablero_corte_error <- function(mensaje, ...) {
  stop_api(400, "E_TABLERO_CORTE", mensaje, details = list(...))
}

# Forma del corte, sin mirar la base: pares variable y código, de hasta dos
# variables distintas. Varios pares de la misma variable son varias opciones de
# un mismo filtro y se suman (O); variables distintas se cruzan (Y). Devuelve un
# par por variable, en el orden en que aparece cada una, con `codigo` (la
# primera opción) y, solo si hay más de una, `codigos` (todas, sin repetir). Un
# filtro de una opción queda igual que antes de las varias opciones.
.tablero_corte_forma <- function(corte) {
  if (is.null(corte) || !length(corte)) return(list())
  if (.tablero_es_objeto(corte) && !is.null(corte$variable)) corte <- list(corte)
  if (!is.list(corte) || !is.null(names(corte))) {
    .tablero_corte_error("El corte debe ser una lista de pares variable y categoría.")
  }
  pares <- unlist(lapply(corte, function(p) {
    var <- if (is.list(p) && is.character(p$variable) && length(p$variable) == 1L) trimws(p$variable) else ""
    # `codigos` (varias opciones de un filtro, la forma interna) o `codigo` (una).
    cods <- if (is.list(p) && !is.null(p$codigos)) unlist(p$codigos, use.names = FALSE) else if (is.list(p)) p$codigo else NULL
    ok <- length(cods) >= 1L && !anyNA(cods) && (is.character(cods) || is.numeric(cods))
    cods <- if (ok) trimws(as.character(cods)) else ""
    if (!nzchar(var) || !all(nzchar(cods))) {
      .tablero_corte_error("Cada corte necesita la variable y el código de la categoría.")
    }
    lapply(cods, function(k) list(variable = var, codigo = k))
  }), recursive = FALSE)
  vars <- vapply(pares, `[[`, "", "variable")
  distintas <- unique(vars)
  if (length(distintas) > 2L) {
    .tablero_corte_error("El tablero admite como máximo dos cortes cruzados.", recibidos = length(distintas))
  }
  lapply(distintas, function(v) {
    .tablero_corte_par(v, unique(vapply(pares[vars == v], `[[`, "", "codigo")))
  })
}

# Un par del corte con sus opciones: `codigos` solo con más de una.
.tablero_corte_par <- function(variable, codigos) {
  if (length(codigos) > 1L) list(variable = variable, codigo = codigos[[1]], codigos = codigos)
  else list(variable = variable, codigo = codigos[[1]])
}

# Códigos de un par del corte: `codigos` si lo trae (forma interna) o su `codigo`.
.tablero_corte_codigos <- function(p) {
  as.character(p$codigos %||% p$codigo)
}

# ¿Algún filtro del corte lleva más de una opción?
.tablero_corte_con_varias <- function(corte) {
  any(vapply(corte %||% list(), function(p) length(.tablero_corte_codigos(p)) > 1L, logical(1)))
}

# Agrupa por variable un corte que puede traer pares sueltos de la misma variable,
# sin validar (eso es `.tablero_corte_forma`).
.tablero_corte_agrupar <- function(corte) {
  vars <- vapply(corte, `[[`, "", "variable")
  if (!anyDuplicated(vars)) return(corte)
  lapply(unique(vars), function(v) {
    .tablero_corte_par(v, unique(unlist(lapply(corte[vars == v], .tablero_corte_codigos), use.names = FALSE)))
  })
}

# El corte como lista de pares `{variable, codigo}`, uno por opción: la forma en que
# viaja al cliente (`Resultado.corte`), al paquete y a los nombres de estado.
.tablero_corte_pares <- function(corte) {
  unlist(lapply(corte %||% list(), function(p) {
    lapply(.tablero_corte_codigos(p), function(k) list(variable = p$variable, codigo = k))
  }), recursive = FALSE) %||% list()
}

# Mismo filtro: misma variable y las mismas opciones, en cualquier orden.
.tablero_corte_mismo_par <- function(a, b) {
  identical(a$variable, b$variable) && setequal(.tablero_corte_codigos(a), .tablero_corte_codigos(b))
}

#' Exige una opción por filtro con protección estricta
#'
#' En modo estricto el tablero oculta cifras de pocos casos. Con dos opciones de un filtro sumadas, la resta
#' contra el estado de una sola despejaría la cifra oculta de la otra; por eso varias opciones a la vez son del
#' modo aviso (decisión del hilo de filtros con varias opciones, 2026-12-18).
#' @keywords internal
.tablero_corte_exigir_una_en_estricta <- function(fuente, corte, minimo) {
  if (!.tablero_corte_con_varias(corte) || !.tablero_modo(fuente, minimo)$estricta) return(invisible(TRUE))
  varias <- Filter(function(p) length(.tablero_corte_codigos(p)) > 1L, corte)
  .tablero_corte_error(
    "Con protección estricta cada filtro se elige de a una opción: sumar opciones dejaría despejar por resta las cifras que se ocultan.",
    variable = varias[[1]]$variable, codigos = as.list(.tablero_corte_codigos(varias[[1]])))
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
# ignora. Las opciones de un filtro quedan en el orden del instrumento.
.tablero_corte_normalizar <- function(fuente, corte) {
  corte <- .tablero_corte_forma(corte)
  data <- fuente$data
  lapply(corte, function(p) {
    var <- p$variable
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
    del_instrumento <- if (!is.null(entrada)) as.character(entrada$names) else character(0)
    conocidos <- c(observados, del_instrumento)
    cods <- .tablero_corte_codigos(p)
    for (cod in cods) {
      if (!cod %in% conocidos) {
        .tablero_corte_error(sprintf("La categoría '%s' no existe en la variable de corte '%s'.", cod, var),
                             variable = var, codigo = cod)
      }
    }
    orden <- match(cods, unique(c(del_instrumento, sort(observados))))
    .tablero_corte_par(var, cods[order(orden)])
  })
}

# Filas de la base que cumplen el corte. Conserva los atributos de columna
# (`labels`, `label`) y los de la base (por ejemplo `repeat_design`) que `[`
# puede soltar. Una variable de corte que esta base no trae es un error.
.tablero_filtrar <- function(data, corte) {
  if (!length(corte)) return(data)
  keep <- rep(TRUE, nrow(data))
  # Pares sueltos de una misma variable son opciones de un filtro: se suman (O).
  corte <- .tablero_corte_agrupar(corte)
  for (p in corte) {
    if (!p$variable %in% names(data)) {
      .tablero_corte_error(sprintf("La variable de corte '%s' no está en la base de esta tabla.", p$variable),
                           variable = p$variable)
    }
    v <- as.character(data[[p$variable]])
    keep <- keep & !is.na(v) & v %in% .tablero_corte_codigos(p)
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
    # El corte tiene que ser de otro filtro declarado: con un filtro fijo de una
    # variable no declarada, ninguna celda es la base de otro estado publicado.
    otra <- n_corte == 1L && !identical(corte[[1]]$variable, var) && declarada(corte[[1]]$variable)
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

# --- Lo que el documento guarda y el motor no calcula ------------------------------
#
# Desde la etapa E3 se calculan el filtro fijo de página y de bloque, la
# comparación con el total, el promedio y las agrupaciones. Lo que queda aquí es
# el tope de partes de un bloque (dashboard_tablero_resolver_partes.R), que se
# revisa antes de resolver o de publicar para fallar sin calcular nada.

#' Falla si la consulta (ya normalizada) pasa un tope del tablero
#' @keywords internal
.tablero_exigir_consulta_calculable <- function(consulta, bloque = NA_character_) {
  .tablero_exigir_partes_calculables(consulta, bloque)   # dashboard_tablero_resolver_partes.R
  invisible(TRUE)
}

#' Falla si algún bloque del documento pasa un tope del tablero
#' @keywords internal
.tablero_exigir_calculable_documento <- function(documento) {
  # Los gráficos propios de los recorridos también (dashboard_tablero_escenas.R).
  for (p in .tablero_documento_con_graficos(documento)$paginas) {
    for (b in p$bloques) if (!is.null(b$consulta)) .tablero_exigir_consulta_calculable(b$consulta, b$id)
  }
  invisible(TRUE)
}

# --- Filtro fijo, tope de variables y comparación con el total ----------------------
#
# Corte efectivo de una cifra (ADR 0151 §7, enmienda del 2026-11-20): el filtro
# fijo de la página, el del bloque y el del lector, en ese orden. Los fijos
# cuentan como filtro para la supresión complementaria y para el tope.
#   - Dos fijos sobre la misma variable con códigos distintos se contradicen:
#     E_TABLERO_CORTE (el guardado ya lo impide; aquí se vuelve a mirar).
#   - Un filtro del lector sobre la variable de un fijo no se aplica: rige el
#     fijo y el resultado lo avisa (`filtro_fijo_prevalece`).
#   - Tope: entre los filtros y el segmento de un cruce, a lo más dos variables.
#     Un cruce con dos filtros (tres variables) falla con E_TABLERO_CORTE. El
#     segmento cuenta aparte: un cruce admite un solo filtro, también si ese
#     filtro es de la variable del segmento (regla C3).
TABLERO_TOPE_VARIABLES <- 2L

#' Corte efectivo de una cifra y sus avisos
#' @param fijos Pares de los filtros fijos (página, bloque), ya validados.
#' @param lector Corte del lector, ya validado.
#' @param segmento Variable de segmento del cruce o `NULL`.
#' @return `list(corte, avisos)`.
#' @keywords internal
.tablero_corte_efectivo <- function(fijos, lector, segmento = NULL, bloque = NA_character_) {
  fijos <- fijos %||% list()
  vars_f <- vapply(fijos, `[[`, "", "variable")
  cods_f <- vapply(fijos, `[[`, "", "codigo")
  for (v in unique(vars_f[duplicated(vars_f)])) {
    if (length(unique(cods_f[vars_f == v])) > 1L) {
      .tablero_corte_error(
        sprintf("El filtro de la página y el del bloque usan '%s' con categorías distintas.", v),
        bloque = bloque, variable = v, codigos = as.list(unique(cods_f[vars_f == v])))
    }
  }
  fijos <- fijos[!duplicated(vars_f)]
  vars_f <- vars_f[!duplicated(vars_f)]
  avisos <- list()
  pisa <- vapply(lector %||% list(), function(p) p$variable %in% vars_f, logical(1))
  for (p in (lector %||% list())[pisa]) {
    fijo <- fijos[[match(p$variable, vars_f)]]
    if (!.tablero_corte_mismo_par(fijo, p)) {
      avisos[[length(avisos) + 1L]] <- list(
        codigo = "filtro_fijo_prevalece",
        mensaje = sprintf("Esta cifra tiene un filtro fijo en '%s' y no responde al filtro del lector en esa pregunta.",
                          p$variable),
        variables = list(p$variable))
    }
  }
  corte <- c(fijos, (lector %||% list())[!pisa])
  # El segmento cuenta aparte: un cruce admite un solo filtro aunque sea de su misma variable (C3).
  vars <- c(unique(vapply(corte, `[[`, "", "variable")), segmento)
  if (length(vars) > TABLERO_TOPE_VARIABLES) {
    .tablero_corte_error(
      sprintf("La cifra suma %d variables entre filtros y segmento del cruce; el tope es %d.",
              length(vars), TABLERO_TOPE_VARIABLES),
      bloque = bloque, variables = as.list(vars), tope = TABLERO_TOPE_VARIABLES)
  }
  list(corte = corte, avisos = avisos)
}

# Clave de una celda para compararla con la del total: código y segmento. Una
# celda sin código (valor fuera del instrumento) no se compara.
.tablero_clave_celda <- function(c) {
  if (is.na(c$codigo %||% NA_character_)) return(NA_character_)
  paste0(c$codigo, "\001", c$segmento_codigo %||% NA_character_)
}

.tablero_comparar_celdas <- function(celdas, celdas_total) {
  claves_t <- vapply(celdas_total, .tablero_clave_celda, character(1))
  valores_t <- vapply(celdas_total, function(c) if (identical(c$estado, "publicable")) as.numeric(c$valor) else NA_real_,
                      numeric(1))
  lapply(celdas, function(c) {
    k <- .tablero_clave_celda(c)
    vt <- if (is.na(k) || !k %in% claves_t) NA_real_ else valores_t[[match(k, claves_t)]]
    c$valor_total <- vt
    c$diferencia <- if (is.na(vt) || is.na(c$valor %||% NA_real_)) NA_real_ else as.numeric(c$valor) - vt
    c
  })
}

#' Agrega al resultado la cifra del total y la diferencia, celda por celda
#'
#' `total` es el resultado de la misma consulta sin ningún filtro (ni fijo ni
#' del lector): la cifra del estudio, con sus propias reglas del mínimo. Cada
#' celda y cada grupo reciben `valor_total` (el valor del total si allí es
#' publicable) y `diferencia` (valor menos valor_total, si los dos se publican).
#' @keywords internal
.tablero_comparar_con_total <- function(res, total) {
  total$total <- NULL
  res$celdas <- .tablero_comparar_celdas(res$celdas, total$celdas)
  sin_codigo <- sum(vapply(res$celdas, function(c) is.na(c$codigo %||% NA_character_), logical(1)))
  if (sin_codigo) {
    res$avisos[[length(res$avisos) + 1L]] <- list(
      codigo = "fila_sin_comparacion",
      mensaje = sprintf("%d fila(s) sin código del instrumento no se comparan con el total: se reconocen por código y estas no lo tienen.",
                        sin_codigo))
  }
  if (!is.null(res$grupos)) res$grupos <- .tablero_comparar_celdas(res$grupos, total$grupos %||% list())
  res$total <- total
  res
}

# Resultado de una consulta de una variable, con la comparación si la pide.
.tablero_calcular_comparando <- function(fuente, consulta, corte, minimo, filtros, agrupaciones = NULL) {
  res <- .tablero_calcular_consulta(fuente, consulta, corte, minimo, filtros, agrupaciones)
  if (!isTRUE(consulta$comparar_total)) return(res)
  total <- if (length(corte)) .tablero_calcular_consulta(fuente, consulta, list(), minimo, filtros, agrupaciones) else res
  .tablero_comparar_con_total(res, total)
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
.tablero_medida_frecuencia <- function(fuente, data, var, multiple, minimo, complementaria = TRUE,
                                       universo = NULL) {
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
    mensaje = sprintf("En %s una persona puede marcar varias opciones: los porcentajes se calculan sobre quienes marcaron al menos una y no suman 100 %%.",
                      .tablero_pregunta_en_aviso(fuente, var))
  )) else list()
  if (!nrow(tab)) return(list(base = 0L, celdas = list(), avisos = avisos, crudo = list(n = integer(0))))
  # El Total es siempre la última fila que agrega freq_table_spss (no se busca por rótulo).
  i_total <- nrow(tab)
  base <- as.integer(tab$n_casos[[i_total]])
  cuerpo <- .tablero_cuerpo_archivo(tab[seq_len(i_total - 1L), , drop = FALSE])
  etiquetas <- cuerpo$etiqueta
  codigos <- .frecuencias_preview_codigos(etiquetas, var, fuente$data, fuente$orders_list)
  n <- cuerpo$n_casos
  pct <- cuerpo$pct
  if (!is.null(universo)) {
    filas <- .tablero_alinear_filas(universo, codigos, etiquetas)
    codigos <- filas$codigo
    etiquetas <- filas$etiqueta
    n <- ifelse(is.na(filas$i), 0L, n[filas$i])
    pct <- ifelse(is.na(filas$i), 0, pct[filas$i])
  }
  grupos <- if (multiple || !complementaria) list() else list(list(idx = seq_along(n), total = base))
  estado <- .tablero_aplicar_minimo(n, base, minimo, grupos)
  if (length(cuerpo$fusionadas)) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "filas_fusionadas",
      mensaje = sprintf("En %s hay opciones con el mismo rótulo; se suman en una fila, como en el archivo de Frecuencias.",
                        .tablero_pregunta_en_aviso(fuente, var)),
      etiquetas = as.list(cuerpo$fusionadas))
  }
  if (any(is.na(codigos))) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "fila_sin_codigo",
      mensaje = sprintf("%d fila(s) de %s no tienen un código único en el instrumento (dos opciones comparten rótulo o el valor no está en la lista); se publican con su rótulo.",
                        sum(is.na(codigos)), .tablero_pregunta_en_aviso(fuente, var)),
      etiquetas = as.list(etiquetas[is.na(codigos)]))
  }
  # `crudo`: las filas sin enmascarar, para agrupaciones y promedio. No sale del resolver.
  list(base = base, avisos = avisos,
       celdas = .tablero_celdas(codigos, etiquetas, pct, n, base, estado),
       crudo = list(codigos = codigos, etiquetas = etiquetas, n = as.integer(n), pct = as.numeric(pct),
                    estado = estado, base = base))
}

# --- Filas estables entre estados (ADR 0151 §7) ------------------------------------
#
# Qué filas trae un resultado no puede depender de qué opciones tienen casos en
# ese estado: con un filtro de pocos casos, la lista de filas diría qué
# respondieron esas personas aunque ninguna cifra se publique. Con un filtro,
# las filas (y en un cruce, las columnas) son las del resultado sin filtro de
# la misma consulta, en su orden; una fila que en el estado no tiene casos va
# con 0 y su estado lo decide el mínimo. Una base menor que `suprimir` no
# publica ninguna celda (`.tablero_resolver_consulta`).

# Posiciones de las filas del universo en las filas del estado. Una fila se
# reconoce por su código; una fila sin código (valor fuera del instrumento) por
# el valor tal cual, que es como la nombra Frecuencias. Las filas del estado que
# el universo no trae van al final.
.tablero_alinear_filas <- function(universo, codigos, etiquetas) {
  clave <- function(cod, eti) ifelse(is.na(cod), paste0("\001", eti), cod)
  k_est <- clave(codigos, etiquetas)
  k_uni <- clave(universo$codigo, universo$etiqueta)
  i <- match(k_uni, k_est)
  sobran <- setdiff(seq_along(k_est), i)
  list(codigo = c(as.character(universo$codigo), codigos[sobran]),
       etiqueta = c(as.character(universo$etiqueta), etiquetas[sobran]),
       i = c(i, sobran))
}

# Filas (y columnas de un cruce) del resultado sin filtro de la consulta, en la
# caché de la fuente: el paquete pide la misma consulta en cada estado.
.tablero_universo <- function(fuente, consulta, minimo, filtros) {
  clave <- paste0("universo:", digest::digest(list(consulta, minimo), algo = "xxhash64"))
  memoria <- .tablero_ee_memoria(fuente)   # dashboard_tablero_entre_estados.R
  memo <- is.environment(memoria)
  if (memo && !is.null(memoria[[clave]])) return(memoria[[clave]])
  total <- .tablero_calcular_consulta(fuente, consulta, list(), minimo, filtros)
  celdas <- total$celdas
  cod <- vapply(celdas, function(c) as.character(c$codigo %||% NA_character_), character(1))
  eti <- vapply(celdas, function(c) as.character(c$etiqueta %||% NA_character_), character(1))
  seg <- vapply(celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  seg_eti <- vapply(celdas, function(c) as.character(c$segmento_etiqueta %||% NA_character_), character(1))
  fila <- !duplicated(paste0(cod, "\001", eti))
  col <- !duplicated(seg)
  out <- list(codigo = cod[fila], etiqueta = eti[fila],
              columnas = list(codigo = seg[col & !is.na(seg)], etiqueta = seg_eti[col & !is.na(seg)]))
  if (memo) assign(clave, out, envir = memoria)
  out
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
  list(base = base, avisos = list(), valor_crudo = as.numeric(tabn$valor[[i_media]]),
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
.tablero_medida_cruce <- function(fuente, corte, var, segmento, minimo, complementaria = TRUE, universo = NULL) {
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
  .tablero_exigir_cruces_mismas_filas(fuente, fc, segmento, corte)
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
      mensaje = sprintf("En %s una persona puede marcar varias opciones: los porcentajes de cada columna no suman 100 %%.",
                        .tablero_pregunta_en_aviso(fuente, var)))
  }
  if (isTRUE(fc$sin_configuracion)) {
    avisos[[length(avisos) + 1L]] <- list(
      codigo = "sin_configuracion_de_cruces",
      mensaje = "Cruces no tiene variables de cruce configuradas para esta base: el cruce se calcula sin exclusiones de categorías.")
  }
  # Cruces deja fuera las respuestas con un código que no está en la lista y Frecuencias las cuenta: se avisa
  # cuántas son, sin cambiar la cifra (decisión del 2026-11-25; dashboard_tablero_brecha.R).
  if (!isTRUE(tb$sin_datos)) {
    fuera <- .tablero_codigos_fuera_de_lista(tdata, var, as.character(tb$codes_row), multiple)
    if (fuera > 0L) avisos[[length(avisos) + 1L]] <- .tablero_aviso_codigos_fuera(fuera)
  }
  out <- list(base = base, avisos = avisos, celdas = list(), multiple = multiple, orden = fc$orden,
              cuenta = .tablero_cruce_cuenta(tb, segmento, fc, g, tdata))   # dashboard_tablero_cruce_otra_base.R
  if (isTRUE(tb$sin_datos)) return(out)
  e <- tb$estratos[[segmento]]
  if (is.null(e)) {
    .tablero_consulta_error(sprintf("El segmento '%s' no tiene categorías en el instrumento ni en la base.", segmento),
                            variable = segmento)
  }
  # Filas y columnas: las del estado o, con un filtro, las del cruce sin filtro (filas estables).
  if (is.null(universo)) {
    fila_cod <- as.character(tb$codes_row); fila_eti <- as.character(tb$opciones)
    col_cod <- as.character(e$codes); col_eti <- as.character(e$labels)
  } else {
    filas_u <- .tablero_alinear_filas(universo, as.character(tb$codes_row), as.character(tb$opciones))
    fila_cod <- filas_u$codigo; fila_eti <- filas_u$etiqueta
    sobran <- setdiff(as.character(e$codes), universo$columnas$codigo)
    col_cod <- c(universo$columnas$codigo, sobran)
    col_eti <- c(universo$columnas$etiqueta, as.character(e$labels)[match(sobran, as.character(e$codes))])
  }
  # El rótulo de un grupo es el de su opción en las frecuencias, con la regla de Frecuencias ("Otro" es "Otros",
  # etiqueta_otros.R): la misma categoría no sale con dos nombres (QA desde el disco del 2026-11-25).
  col_eti <- .freq_clean_other_label_es(col_eti)
  fila_eti <- .freq_clean_other_label_es(fila_eti)
  i_fila <- match(fila_cod, as.character(tb$codes_row))
  filas <- seq_along(fila_cod)
  cols <- seq_along(col_cod)
  con_peso <- get_pesos(tdata, "peso") > 0
  v_estr <- as.character(tdata[[segmento]])
  claves <- if (identical(e$clave, "codigo")) e$codes else e$labels
  n <- integer(0); pct <- numeric(0); den <- integer(0)
  cod <- character(0); eti <- character(0); seg_cod <- character(0); seg_eti <- character(0)
  for (jj in cols) {
    j <- match(col_cod[[jj]], as.character(e$codes))
    if (is.na(j)) {
      # Columna sin casos en este estado: base 0, todas sus celdas suprimidas por el mínimo.
      n_j <- rep(0L, length(filas)); p_j <- rep(0, length(filas)); d_j <- 0L
    } else {
      mask_s <- !is.na(v_estr) & v_estr == claves[[j]]
      n_j <- contar_por_opcion(data = tdata, var = var, codes = fila_cod, tp = tb$tp,
                               mask = mask_s & con_peso, weight_col = col_sin_peso)
      p_j <- ifelse(is.na(i_fila), 0, as.numeric(e$pct[, j])[i_fila])
      d_j <- as.integer(e$casos[[j]])
    }
    n <- c(n, as.integer(n_j))
    pct <- c(pct, p_j)
    den <- c(den, rep(d_j, length(filas)))
    cod <- c(cod, fila_cod)
    eti <- c(eti, fila_eti)
    seg_cod <- c(seg_cod, rep(col_cod[[jj]], length(filas)))
    seg_eti <- c(seg_eti, rep(col_eti[[jj]], length(filas)))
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
      mensaje = sprintf("En Cruces está excluida de %s: %s. Sus casos salen de toda la base y la columna queda vacía.",
                        .tablero_pregunta_en_aviso(fuente, segmento), paste(excluidas, collapse = ", ")),
      codigos = as.list(excluidas))
  }
  # Casos con un valor que no es ningún grupo (dashboard_tablero_casos_fuera.R).
  out$avisos <- c(out$avisos, .tablero_aviso_segmento_sin_columna(fuente, segmento, e$valores_sin_columna))
  out$celdas <- .tablero_celdas(cod, eti, pct, n, den, estado, segmento_codigo = seg_cod, segmento_etiqueta = seg_eti)
  out$crudo <- list(codigos = cod, etiquetas = eti, n = as.integer(n), pct = as.numeric(pct), estado = estado,
                    denominador = den, segmento_codigo = seg_cod, segmento_etiqueta = seg_eti,
                    columnas = list(codigo = col_cod, etiqueta = col_eti))
  out
}

# --- Entradas --------------------------------------------------------------------

#' Resuelve una consulta del tablero con las funciones de Analítica
#'
#' @param fuente Salida de `.tablero_fuente()`.
#' @param consulta Consulta del bloque (se normaliza con `.tablero_norm_consulta()`).
#' @param corte Filtro del lector: hasta dos pares `list(variable, codigo)`, por
#'   código.
#' @param minimo Umbrales `list(suprimir, insuficiente)`.
#' @param filtros Filtros declarados del documento, `list(variables,
#'   cruzar_dos)` (`documento$cortes`); deciden si va la supresión
#'   complementaria (`.tablero_complementaria_aplica`). `NULL` no declara
#'   ninguno.
#' @param agrupaciones `documento$agrupaciones` (dashboard_tablero_agrupaciones.R);
#'   `NULL` no declara ninguna.
#' @param filtro_pagina Filtro fijo de la página del bloque, `list(variable,
#'   codigo)` o `NULL`. El filtro fijo del bloque viaja en `consulta$filtro`.
#' @param bloque Id del bloque, para los mensajes.
#' @return Resultado con la forma descrita en la cabecera del archivo.
#' @keywords internal
.tablero_resolver_consulta <- function(fuente, consulta, corte = NULL,
                                       minimo = list(suprimir = 5L, insuficiente = 30L),
                                       filtros = NULL, agrupaciones = NULL, filtro_pagina = NULL,
                                       bloque = NA_character_) {
  consulta <- .tablero_norm_consulta(consulta)
  if (is.null(consulta)) {
    .tablero_consulta_error("La consulta está vacía.")
  }
  # Cobertura y participación: las bases del estudio, sin preguntas ni filtros (dashboard_tablero_cobertura.R).
  if (isTRUE(consulta$cobertura)) return(.tablero_cobertura_resolver(fuente, consulta, minimo))
  .tablero_exigir_consulta_calculable(consulta, bloque)
  # Con `cruce`, se parte por él o falla (dashboard_tablero_consulta_segmento.R).
  .tablero_exigir_segmento(fuente, consulta, bloque)
  consulta <- .tablero_consulta_segmentada(consulta)
  minimo <- .tablero_minimo_normalizar(minimo)
  lector <- .tablero_corte_normalizar(fuente, corte)
  .tablero_corte_exigir_una_en_estricta(fuente, lector, minimo)
  fijos <- lapply(Filter(Negate(is.null), list(filtro_pagina, consulta$filtro)),
                  function(p) .tablero_corte_normalizar(fuente, list(p))[[1]])
  # Pregunta filtro con su subpregunta (dashboard_tablero_salto.R).
  if (!is.null(consulta$salto)) return(.tablero_salto_resolver(fuente, consulta, fijos, lector, minimo, filtros, agrupaciones, bloque))
  segmento <- if (consulta$medida %in% c("cruce", "promedio")) consulta$cruce else NULL
  efectivo <- .tablero_corte_efectivo(fijos, lector, segmento, bloque)
  corte <- efectivo$corte
  # Varias variables o ítems: una parte por cada una (dashboard_tablero_resolver_partes.R).
  res <- if (.tablero_consulta_con_partes(consulta)) {
    .tablero_resolver_partes(fuente, consulta, corte, minimo, filtros, agrupaciones)
  } else {
    # El cruce busca sus variables en la base de Cruces (ver `.tablero_medida_cruce`).
    if (is.null(segmento)) {
      for (v in consulta$variables) .tablero_exigir_variable(fuente, v)
    }
    .tablero_calcular_comparando(fuente, consulta, corte, minimo, filtros, agrupaciones)
  }
  res$avisos <- c(res$avisos, efectivo$avisos)
  res <- .tablero_brecha_agregar(fuente, consulta, res, minimo)   # dashboard_tablero_brecha.R
  res <- .tablero_lineas_nivel_agregar(fuente, consulta, res, minimo)   # dashboard_tablero_lineas_nivel.R
  .tablero_indicadores_agregar(fuente, consulta, res, minimo)   # dashboard_tablero_panorama.R, dashboard_tablero_fortalezas.R
}

# Núcleo de `.tablero_resolver_consulta`: consulta, corte (efectivo) y mínimo ya
# normalizados y validados. Lo usa también `.tablero_universo` para el resultado
# sin filtro, que no es una resolución pedida.
.tablero_calcular_consulta <- function(fuente, consulta, corte, minimo, filtros, agrupaciones = NULL) {
  medida <- consulta$medida
  # Modo de las cifras (dashboard_tablero_modo.R): en modo aviso se calcula con
  # umbrales en cero y sin protección, y el final pone los avisos de base.
  modo <- .tablero_modo(fuente, minimo)
  minimo <- modo$minimo
  # Con un filtro, las filas son las del resultado sin filtro (filas estables, ADR 0151 §7).
  universo <- if (length(corte) && medida %in% c("frecuencia", "multiple", "cruce")) {
    .tablero_universo(fuente, consulta, minimo, filtros)
  } else NULL
  var <- if (identical(medida, "conteo")) NULL else .tablero_una_variable(consulta)
  if (identical(medida, "promedio")) {
    res <- .tablero_medida_promedio(fuente, consulta, corte, minimo, filtros)   # dashboard_tablero_promedio.R
  } else if (identical(medida, "cruce")) {
    res <- .tablero_medida_cruce(fuente, corte, var, consulta$cruce, minimo,
                                 complementaria = .tablero_complementaria_aplica(var, corte, filtros, consulta$cruce %||% ""),
                                 universo = universo)
  } else {
    data <- .tablero_filtrar(fuente$data, corte)
    res <- switch(medida,
      frecuencia = .tablero_medida_frecuencia(
        fuente, data, var, FALSE, minimo,
        complementaria = .tablero_complementaria_aplica(var, corte, filtros),
        universo = universo),
      multiple = .tablero_medida_frecuencia(fuente, data, var, TRUE, minimo, universo = universo),
      media = .tablero_medida_media(fuente, data, var, minimo),
      mediana = .tablero_mediana_calcular(fuente, data, var, minimo, consulta, corte, filtros, modo),   # dashboard_tablero_mediana.R
      conteo = .tablero_medida_conteo(fuente, data, consulta, minimo),
      tramos = .tablero_medida_tramos(fuente, data, var, minimo, consulta$tramos),   # dashboard_tablero_histograma.R
      orden = .tablero_medida_orden(fuente, data, var, minimo)   # dashboard_tablero_orden.R
    )
  }
  # Protección entre estados (dashboard_tablero_entre_estados.R): con un filtro
  # declarado, el estado de cada celda sale de la tabla de todas sus categorías.
  # El cruce también sin filtro: cada columna es un estado de la red de su pregunta.
  if (modo$estricta && ((length(corte) && medida %in% c("frecuencia", "multiple")) || identical(medida, "cruce"))) {
    res <- .tablero_proteger_resultado(fuente, consulta, var, res, corte, minimo, filtros, universo,
                                       .tablero_grupos_de(agrupaciones, var))
  }
  if (modo$estricta && length(corte) && identical(medida, "media")) {
    res <- .tablero_proteger_media(fuente, consulta, var, res, corte, minimo, filtros)
  }
  # Estado de filtro que no se publica en todo el tablero (dashboard_tablero_grupo_vecino.R): su base va NA desde aquí.
  if (modo$estricta) res <- .tablero_estado_oculto_marcar(res, fuente, corte, filtros, minimo)
  # Casos sin respuesta en la pregunta que parte el cruce (dashboard_tablero_sin_respuesta.R): se deciden una vez,
  # con la base ya protegida, y el aviso de grupos que no suman el total lee esa decisión
  # (dashboard_tablero_cruce_otra_base.R). Con la misma regla, los casos de `segmento_sin_columna`.
  sin_respuesta <- NULL
  if (identical(medida, "cruce")) {
    sin_respuesta <- .tablero_sin_respuesta_en_cruce(consulta$cruce, res$cuenta, as.integer(res$base), modo)
    res$avisos <- .tablero_avisos_de_cruce_publicables(res$avisos, as.integer(res$base), modo)
    res$avisos <- c(res$avisos, .tablero_cruce_aviso_otra_base(fuente, var, corte, res$cuenta, modo, sin_respuesta))
  }
  escala <- switch(medida, media = , mediana = , promedio = "media", conteo = "conteo", "proporcion")
  suman_uno <- switch(medida,
    frecuencia = TRUE, tramos = TRUE, orden = TRUE, multiple = FALSE, cruce = !isTRUE(res$multiple), NA)
  orden <- if (!is.null(consulta$cruce) && medida %in% c("cruce", "promedio")) paste0("cruces_", res$orden) else "cuestionario"
  base <- as.integer(res$base)
  avisos <- res$avisos
  celdas <- res$celdas
  # Agrupaciones declaradas de la variable (dashboard_tablero_agrupaciones.R).
  g <- if (medida %in% c("frecuencia", "multiple", "cruce")) {
    .tablero_grupos_resolver(fuente, medida, var, res, minimo, agrupaciones)
  } else list(grupos = NULL, avisos = list())
  grupos <- g$grupos
  avisos <- c(avisos, g$avisos)
  # Base menor que `suprimir`: ninguna celda, ni la lista de opciones con casos. Un
  # estado cerrado por la auditoría (`dos_variables_no_se_publica`) tampoco publica
  # nada, pero su causa no es la base: no lleva el aviso de base suprimida.
  cerrado <- any(vapply(avisos, function(a) identical(a$codigo, "dos_variables_no_se_publica"), logical(1)))
  if ((is.na(base) || base < minimo$suprimir) && !isTRUE(res$estado_oculto)) {
    celdas <- list()
    if (!is.null(grupos)) grupos <- list()
    avisos <- Filter(function(a) !identical(a$codigo, "grupo_protege_opcion"), avisos)
    if (!cerrado) avisos[[length(avisos) + 1L]] <- list(codigo = "base_suprimida",
      mensaje = sprintf("La base tiene menos de %d casos: no se publica ninguna cifra ni qué opciones tienen respuestas.",
                        minimo$suprimir))
  }
  out <- list(
    medida = medida,
    variables = consulta$variables,
    cruce = consulta$cruce %||% NA_character_,
    corte = corte,
    ponderado = isTRUE(fuente$ponderado),
    escala = escala,
    orden_filas = orden,
    proporciones_suman_uno = suman_uno,
    base = if (is.na(base) || base < minimo$suprimir) NA_integer_ else base,
    avisos = avisos,
    celdas = celdas
  )
  if (!is.null(grupos)) out$grupos <- grupos
  if (!is.null(res$codigos)) out$codigos <- res$codigos
  if (is.list(res$orden) && length(celdas)) out$orden <- res$orden   # dashboard_tablero_orden.R; el "desc" de un cruce es el orden de sus filas
  # Promedio (dashboard_tablero_promedio.R): la base de la tabla va aparte y la del
  # promedio se oculta si el promedio se oculta para no despejar una opción.
  if (!is.null(res$base_tabla)) {
    bt <- as.integer(res$base_tabla)
    out$base_tabla <- if (is.na(bt) || bt < minimo$suprimir) NA_integer_ else bt
  }
  if (isTRUE(res$base_oculta)) out$base <- NA_integer_
  if (!is.null(sin_respuesta)) out[[TABLERO_SIN_RESPUESTA_CAMPO]] <- sin_respuesta
  if (modo$estricta) out <- .tablero_estados_ocultos_resultado(out, res, fuente, medida, var, consulta$cruce, corte, filtros, minimo)
  out$avisos <- c(out$avisos, .tablero_base_de_cruces_aviso(fuente, consulta, corte, out, modo))   # dashboard_tablero_base_de_cruces.R
  .tablero_modo_resultado(out, modo)
}

#' Fuente con lo que el documento declara para el cálculo
#'
#' `escalas`: las listas confirmadas como escala. `segmentos`: por variable, los
#' segmentos con que el documento la cruza (la protección entre estados arma una
#' sola tabla con ellos y los filtros declarados). `proteccion` y
#' `mostrar_casos`: el modo de las cifras (dashboard_tablero_modo.R).
#' @keywords internal
.tablero_fuente_con_documento <- function(fuente, documento) {
  # Con varias bases, lo que el documento declara para la base de la fuente (dashboard_tablero_bases.R).
  documento <- .tablero_documento_para_fuente(fuente, documento)
  fuente$escalas <- documento$escalas
  fuente$proteccion <- documento$proteccion %||% TABLERO_PROTECCION_DEFECTO
  fuente$mostrar_casos <- isTRUE(documento$mostrar_casos)
  segs <- list()
  for (p in documento$paginas) for (b in p$bloques) {
    q <- b$consulta
    # Un mapa o unas áreas de resultado cruzan su pregunta por la variable territorial (dashboard_tablero_geo.R).
    if (.tablero_geo_es_mapa(b) && !is.null(q) && !is.null(documento$territorio) &&
        identical(.tablero_geo_forma(b, documento$territorio$variable), "resultado")) {
      q$cruce <- documento$territorio$variable
      q$medida <- if (identical(q$medida, "promedio")) "promedio" else "cruce"
    }
    if (is.null(.tablero_segmento_de_consulta(q))) next   # dashboard_tablero_consulta_segmento.R
    for (v in c(unlist(q$variables), q$salto$subpregunta)) segs[[v]] <- unique(c(segs[[v]], q$cruce))
  }
  fuente$segmentos <- segs
  fuente
}

#' El documento proyectado sobre la base de la fuente
#'
#' Un documento con `bases` se proyecta (`.tablero_documento_de_base`); uno ya
#' plano (la forma de antes o una proyección) vuelve igual.
#' @keywords internal
.tablero_documento_para_fuente <- function(fuente, documento) {
  if (is.null(documento) || !"bases" %in% names(documento) || is.null(fuente$base)) return(documento)
  info <- .tablero_bases_info(fuente$sid)
  .tablero_documento_de_base(documento, fuente$base, info, fuente$activa %||% info$activa)
}

# Filtro fijo de la página de cada bloque: el de `pagina` o, sin ella, el de la
# página del documento que contiene el bloque.
.tablero_filtro_pagina_de <- function(id, pagina, documento) {
  if (!is.null(pagina)) return(pagina$filtro)
  for (p in documento$paginas %||% list()) {
    if (id %in% vapply(p$bloques, `[[`, "", "id")) return(p$filtro)
  }
  NULL
}

#' Resuelve los bloques de una página
#'
#' Es lo que ve el lector, así que el corte tiene que estar entre los cortes
#' declarados del documento (`.tablero_corte_declarado`). Un bloque sin
#' consulta (texto, imagen) devuelve `NULL`. Un bloque cuya consulta declara
#' `cortes = FALSE` se resuelve sin el corte del lector, pero con sus filtros
#' fijos.
#' @param bloques Lista de bloques (forma de `.tablero_normalizar()`).
#' @param cortes_declarados `documento$cortes`: `list(variables, cruzar_dos)`.
#' @param pagina Página de los bloques (forma de `.tablero_normalizar()`): da el
#'   filtro fijo de página. Sin ella, se busca la página de cada bloque en
#'   `documento`.
#' @param documento Documento normalizado: da las agrupaciones y, sin `pagina`,
#'   la página de cada bloque. `NULL` no declara agrupaciones ni filtros de
#'   página.
#' @return Lista con nombres: un resultado por id de bloque.
#' @keywords internal
.tablero_resolver_bloques <- function(fuente, bloques, cortes_declarados, corte = NULL,
                                      minimo = list(suprimir = 5L, insuficiente = 30L), pagina = NULL,
                                      documento = NULL) {
  for (b in bloques) if (!is.null(b$consulta)) .tablero_exigir_consulta_calculable(.tablero_norm_consulta(b$consulta), b$id)
  corte <- .tablero_corte_declarado(cortes_declarados, corte)
  # Varias bases (dashboard_tablero_bases.R): el documento se lee proyectado sobre la base
  # de la fuente y del corte del lector quedan los filtros que se aplican a esa base; los
  # demás se avisan en cada bloque (`filtro_no_aplica`).
  avisos_lector <- list()
  avisos_pagina <- list()
  if (!is.null(documento) && "bases" %in% names(documento)) {
    info <- .tablero_bases_info(fuente$sid)
    activa <- fuente$activa %||% info$activa
    s <- session_get(fuente$sid)
    reparto <- .tablero_corte_de_base(corte, documento, fuente$base, info, fuente, s, activa)
    corte <- reparto$aplica
    avisos_lector <- reparto$avisos
    # El filtro fijo de una página de otra base que no se aplica a la base del bloque.
    for (b in bloques) {
      pg <- pagina %||% Find(function(p) b$id %in% vapply(p$bloques, `[[`, "", "id"), documento$paginas)
      avisos_pagina[[b$id]] <- .tablero_avisos_filtro_pagina(documento, pg, fuente$base, info, s, activa)
    }
    documento <- .tablero_documento_de_base(documento, fuente$base, info, activa)
    cortes_declarados <- documento$cortes
    if (!is.null(pagina)) {
      proyectada <- Filter(function(p) identical(p$id, pagina$id), documento$paginas)
      if (length(proyectada)) pagina <- proyectada[[1]]
    }
  }
  # Escalas confirmadas y segmentos de los cruces del documento (promedio, extremos y
  # protección entre estados las leen de la fuente).
  if (!is.null(documento)) fuente <- .tablero_fuente_con_documento(fuente, documento)
  out <- list()
  for (b in bloques) {
    id <- .tablero_id(b$id, "un bloque")
    consulta <- b$consulta
    # La ficha técnica no tiene consulta ni responde al corte (dashboard_tablero_ficha.R).
    if (.tablero_es_ficha(b)) { out[[id]] <- .tablero_ficha_resultado(fuente, minimo); next }
    # Un mapa se parte por la variable territorial del documento (dashboard_tablero_geo.R).
    if (.tablero_geo_es_mapa(b)) {
      out[[id]] <- .tablero_geo_resolver_bloque(fuente, b, corte, minimo, documento,
                                                .tablero_filtro_pagina_de(id, pagina, documento))
      next
    }
    if (is.null(consulta)) {
      out[id] <- list(NULL)
      next
    }
    corte_b <- if (isFALSE(consulta$cortes)) NULL else corte
    out[[id]] <- .tablero_resolver_consulta(fuente, consulta, corte_b, minimo, filtros = cortes_declarados,
                                            agrupaciones = documento$agrupaciones,
                                            filtro_pagina = .tablero_filtro_pagina_de(id, pagina, documento),
                                            bloque = id)
  }
  .tablero_con_avisos_de_base(out, avisos_lector, avisos_pagina, bloques)
}

# Suma a cada resultado los filtros que no se aplican a su base: los del lector a
# los bloques que responden al lector; el fijo de una página de otra base, a los
# bloques de esa página. La ficha técnica no responde a filtros y no los lleva.
.tablero_con_avisos_de_base <- function(out, lector, de_pagina, bloques) {
  for (b in bloques) {
    id <- b$id
    r <- out[[id]]
    if (is.null(r) || .tablero_es_ficha(b)) next
    extra <- c(if (!isFALSE(b$consulta$cortes)) lector, de_pagina[[id]])
    if (!length(extra)) next
    r$avisos <- c(r$avisos, extra)
    out[[id]] <- r
  }
  out
}

# --- Resumen de la fuente (GET /api/dashboard/tablero/fuente) ----------------------

# Tipo de una variable para el editor: unica, multiple, numerica u otra.
.tablero_tipo_variable <- function(fuente, var, tipo_xls) {
  if (grepl("^rank\\b", tipo_xls)) return("orden")
  if (grepl("^select_multiple", tipo_xls)) return("multiple")
  if (grepl("^select_one", tipo_xls)) return("unica")
  if (tipo_xls %in% c("integer", "decimal", "range")) return("numerica")
  "otra"
}

#' ¿La lista de opciones se pinta como escala?
#'
#' La regla de la app (`listasDeLaFuente` de
#' `frontend/src/features/dashboard/tablero/modelo/paletas.ts`): la misma que el
#' promedio, la lista es escala si Analítica la tiene por ordinal
#' (`.tablero_escala_confirmada`). NA sin lista. Un test compara la regla con el
#' frontend.
#' @keywords internal
.tablero_escala_pintada <- function(fuente, lista) {
  if (length(lista) != 1L || is.na(lista) || !nzchar(lista)) return(NA)
  .tablero_escala_confirmada(fuente, lista)
}

#' Opciones no sustantivas de una pregunta (residuales de una escala)
#'
#' Una opción es no sustantiva si es un código especial configurado en Analítica
#' (`fuente$codigos_especiales`, los que Frecuencias y el promedio dejan fuera) o
#' si la marca el detector único que usa el promedio
#' (`.tablero_promedio_no_sustantivos`: la columna `especial` de `choices`, los
#' códigos 90 a 99 y los rótulos de no respuesta de
#' `.graficos_no_sustantivos_escala`). Se evalúa en toda lista de opciones. Ese
#' detector es de escalas y marca también la categoría residual con contenido
#' ("Otro", "Ninguna de las anteriores") porque no es un punto de la escala; en
#' una lista que no se pinta como escala esa opción es una respuesta y no se
#' marca, salvo que Analítica o `choices$especial` la declaren
#' (`.TABLERO_RESIDUALES_DE_CONTENIDO`).
#' @return Lógico alineado con `codigos`.
#' @keywords internal
.tablero_opciones_no_sustantivas <- function(fuente, var, codigos, lista) {
  especiales <- as.character(unlist(fuente$codigos_especiales %||% character(0)))
  configurado <- codigos %in% especiales
  detector <- codigos %in% .tablero_promedio_no_sustantivos(fuente, var)   # dashboard_tablero_promedio.R
  if (isTRUE(.tablero_escala_pintada(fuente, lista))) return(configurado | detector)
  declarado <- codigos %in% .graficos_no_sustantivos_especiales_meta(lista, (fuente$instrumento %||% list())$choices)
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  etiquetas <- if (is.null(entrada)) rep(NA_character_, length(codigos)) else
    as.character(entrada$labels)[match(codigos, as.character(entrada$names))]
  residual <- vapply(etiquetas, function(e) any(grepl(.TABLERO_RESIDUALES_DE_CONTENIDO, .graficos_no_sustantivos_formas(e), perl = TRUE)),
                     logical(1), USE.NAMES = FALSE)
  configurado | declarado | (detector & !residual)
}

# Rótulos (en minúsculas y sin tildes, `.graficos_no_sustantivos_formas`) de una
# categoría residual con contenido. Son las entradas "otr[oa]s?" y "ninguno de
# los anteriores" de `.NO_SUSTANTIVOS_ROTULO_ESCALA`; un test vigila que sigan
# allí.
.TABLERO_RESIDUALES_DE_CONTENIDO <- "^(otr[oa]s?|ningun[oa] de (los|las) (anteriores|opciones))\\b"

#' Qué base usa el tablero y qué variables ofrece
#'
#' Base activa, casos, si hay peso, cada variable del instrumento presente en la
#' base con su tipo y su lista de opciones (por código) y, para las de respuesta
#' única, sus categorías con casos sin ponderar (peso > 0), marcando las que no
#' llegan a `suprimir`. Esas son las que sirven como corte.
#'
#' Además, por la estructura del instrumento y sin leer rótulos:
#' - `seccion`: el grupo (`begin_group` o `begin_repeat`) más cercano que la
#'   contiene, `{id, etiqueta}`, o NULL fuera de todo grupo. La etiqueta va sin la
#'   marca de Markdown y, si el grupo no tiene, es su nombre en llano
#'   (`.tablero_nombre_de_grupo`).
#' - `seccion_raiz`: el grupo de primer nivel que la contiene, con la misma forma.
#' - `territorial`: `{nivel, coinciden, opciones}` si las opciones de una pregunta de
#'   una opción nombran áreas del INEI (`.tablero_fuente_territorial`), o NULL.
#' - `opciones[].no_sustantiva`: TRUE/FALSE en toda lista, si la opción es una
#'   no respuesta o queda fuera de la escala (`.tablero_opciones_no_sustantivas`).
#' - `lista`: el `list_name` de sus opciones, o NA.
#' - `escala_detectada`: si la lista está entre las listas ordinales efectivas
#'   de Analítica (declaradas o detectadas), `fuente$ordinal_lists`. Es una
#'   propuesta. NA sin lista.
#' - `escala_confirmada` y `ordinal`: si el analista confirmó la lista como
#'   escala (`documento$escalas$confirmadas`, decisión 2 del dueño). NA sin lista.
#' - `admite_promedio`: pregunta de una opción con la lista confirmada.
#' - `bateria`: cuántas preguntas de opciones seguidas, con la misma lista y en
#'   el mismo grupo, forman la racha de esta pregunta (1 si va sola). Tres o
#'   más es como se ve una escala.
#' - `contexto`: el texto de la nota que abre una batería (dos o más preguntas
#'   seguidas con la misma lista dentro del mismo grupo), o NA.
#' - `casos`: `cuentan` y `con_peso`, los dos con la definición del bloque de
#'   conteo y del paquete (`.frecuencias_base_con_peso`: sin ponderar, peso > 0).
#' Con `filtro`, los `n` de `categorias` son los del filtro (dashboard_tablero_categorias.R)
#' y el resultado trae `filtro`; los casos siguen siendo los del estudio.
#' @keywords internal
.tablero_fuente_resumen <- function(fuente, minimo = TABLERO_MINIMO_DEFECTO, escalas = NULL, filtro = NULL) {
  if (!is.null(escalas)) fuente$escalas <- escalas
  # Se arma una vez por base preparada y por lo que la fuente trae del documento y
  # del pedido (dashboard_tablero_memo_base.R): todo lo liviano de la fuente va en la clave.
  liviano <- fuente[setdiff(names(fuente), .TABLERO_FUENTE_PESADO)]
  .tablero_memo_resumen(fuente, list(liviano, minimo, filtro),
                        function() .tablero_fuente_resumen_armar(fuente, minimo, filtro))
}

# Lo que no entra en la clave del resumen: lo que la base preparada ya identifica
# (`preparada`), las memorias del pedido y los segmentos de los cruces del
# documento, que solo lee la red entre estados (`.tablero_red_ejes`) y el resumen
# no usa. Todo lo demás de la fuente, sí.
.TABLERO_FUENTE_PESADO <- c("data", "instrumento", "survey", "orders_list", "cache", "memoria", "segmentos")

.tablero_fuente_resumen_armar <- function(fuente, minimo, filtro) {
  data <- fuente$data
  sv <- fuente$survey
  fc <- .tablero_categorias_filtro(fuente, filtro)   # dashboard_tablero_categorias.R
  con_peso <- .peso_vec(fc$data) > 0
  # En modo aviso una categoría chica se puede elegir y solo se avisa (dashboard_tablero_modo.R).
  umbral_categoria <- .tablero_modo_umbral_categoria(fuente, minimo)
  nombres <- as.character(sv$name %||% character(0))
  tipos <- as.character(sv$type %||% character(0))
  etiquetas <- as.character(sv$label %||% rep(NA_character_, length(nombres)))
  listas <- as.character(sv$list_name %||% rep(NA_character_, length(nombres)))
  listas[!nzchar(listas)] <- NA_character_
  # Un recorrido del cuestionario: grupo que contiene cada fila, la nota más
  # reciente del grupo y la batería (fila de inicio) a la que pertenece.
  seccion_de <- vector("list", length(nombres))
  raiz_de <- vector("list", length(nombres))
  contexto_de <- rep(NA_character_, length(nombres))
  pila <- list()
  nota <- NA_character_
  for (i in seq_along(nombres)) {
    t <- tipos[[i]]
    if (is.na(t)) next
    if (t %in% c("begin_group", "begin_repeat")) {
      # Sin la marca de Markdown del formulario; sin etiqueta, su nombre en llano (dashboard_tablero_secciones.R).
      pila[[length(pila) + 1L]] <- list(id = nombres[[i]], etiqueta = .tablero_nombre_de_grupo(etiquetas[[i]], nombres[[i]]))
      nota <- NA_character_
      next
    }
    if (t %in% c("end_group", "end_repeat")) {
      if (length(pila)) pila[[length(pila)]] <- NULL
      nota <- NA_character_
      next
    }
    if (identical(t, "note")) { nota <- .tablero_sin_markdown(etiquetas[[i]]); next }
    if (length(pila)) {
      seccion_de[i] <- list(pila[[length(pila)]])
      raiz_de[i] <- list(pila[[1]])
    }
    contexto_de[[i]] <- nota
  }
  # Batería: preguntas de opciones seguidas (sin otras preguntas entre ellas) con la misma lista y el mismo grupo.
  # Cuentan las preguntas que se muestran; un cálculo o un metadato entre dos no corta la batería.
  preguntas <- which(!is.na(tipos) & grepl("^(select_|integer|decimal|range|text|date|time|geopoint)", tipos))
  # `bateria` es el largo de la racha a la que pertenece cada pregunta (1 si va sola).
  bateria <- rep(1L, length(nombres))
  sigue <- function(a, b) grepl("^select_", tipos[[a]]) && grepl("^select_", tipos[[b]]) && !is.na(listas[[a]]) &&
    identical(listas[[a]], listas[[b]]) && identical(seccion_de[[a]]$id, seccion_de[[b]]$id)
  j <- 1L
  while (j <= length(preguntas)) {
    fin <- j
    while (fin < length(preguntas) && sigue(preguntas[[fin]], preguntas[[fin + 1L]])) fin <- fin + 1L
    bateria[preguntas[j:fin]] <- as.integer(fin - j + 1L)
    j <- fin + 1L
  }
  en_bateria <- bateria >= 2L
  variables <- list()
  for (i in seq_along(nombres)) {
    v <- nombres[[i]]
    if (is.na(v) || !nzchar(v) || !.has_var_or_dummies(data, v)) next
    tipo <- .tablero_tipo_variable(fuente, v, tipos[[i]])
    if (identical(tipo, "otra")) next
    entrada <- .freq_orders_entry(fuente$orders_list, v)
    no_sust <- if (is.null(entrada)) logical(0) else
      .tablero_opciones_no_sustantivas(fuente, v, as.character(entrada$names), listas[[i]])
    opciones <- if (is.null(entrada)) list() else lapply(seq_along(entrada$names), function(k) {
      list(codigo = as.character(entrada$names[[k]]), etiqueta = as.character(entrada$labels[[k]]),
           no_sustantiva = no_sust[[k]])
    })
    corte <- identical(tipo, "unica") && v %in% names(data)
    categorias <- if (corte) .tablero_categorias_de(data, v, opciones, fc$data, con_peso, umbral_categoria) else list()
    lista <- listas[[i]]
    variables[[length(variables) + 1L]] <- list(
      variable = v, etiqueta = if (is.na(etiquetas[[i]])) v else etiquetas[[i]], tipo = tipo,
      opciones = opciones, sirve_como_corte = corte, categorias = categorias,
      seccion = seccion_de[[i]],
      seccion_raiz = raiz_de[[i]],
      # Nivel del mapa si sus opciones nombran áreas del INEI (dashboard_tablero_fuente_territorial.R); NULL si no.
      territorial = if (identical(tipo, "unica")) .tablero_fuente_territorial(opciones) else NULL,
      bateria = bateria[[i]],
      lista = lista,
      # Lo que propone Analítica (sus listas ordinales efectivas) y lo que confirmó el
      # analista en Datos antes del 2026-12-10; hoy las dos salen de Analítica (`.tablero_escala_confirmada`).
      escala_detectada = if (is.na(lista)) NA else lista %in% as.character(fuente$ordinal_lists %||% character(0)),
      escala_confirmada = if (is.na(lista)) NA else .tablero_escala_confirmada(fuente, lista),
      ordinal = if (is.na(lista)) NA else .tablero_escala_confirmada(fuente, lista),
      admite_promedio = identical(tipo, "unica") && .tablero_admite_promedio(fuente, lista),
      contexto = if (en_bateria[[i]] && !is.na(contexto_de[[i]]) && nzchar(contexto_de[[i]])) contexto_de[[i]] else NA_character_)
  }
  # Una sola definición de los casos del estudio: la del bloque de conteo y del paquete (hallazgo M5).
  casos <- .frecuencias_base_con_peso(data)
  out <- list(base = fuente$base, bases = fuente$bases, casos = list(cuentan = casos, con_peso = casos),
              ponderado = isTRUE(fuente$ponderado), variables = variables, avisos = fuente$avisos)
  if (!is.null(fc$filtro)) out$filtro <- fc$filtro
  out
}
