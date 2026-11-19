# Qué respuesta cuenta como efectiva, con más de un criterio.
#
# El contrato admitía UN filtro —`platform_effective_filter: {variable, values}`—
# y eso alcanza mientras la única condición sea el consentimiento. No alcanza en
# cuanto el estudio exige dos: consentimiento sí Y encuesta terminada, o
# consentimiento sí Y modalidad telefónica. Con un solo campo, declarar la
# segunda condición obligaba a elegir cuál de las dos se comprobaba.
#
# Los criterios se guardan DENTRO del filtro que ya viaja en el `.pulso`, en
# `filters`, y no en una clave hermana:
#
#   platform_effective_filter:
#     variable: "Intro/Consent"      # el primer criterio, repetido
#     values:   ["Yes"]              # ídem
#     filters:  [{variable, values}, {variable, values}, …]
#
# La repetición es deliberada. `variable`/`values` siguen siendo verdad —son el
# primer criterio— así que todo lo que ya los leía sigue leyendo algo correcto:
# el PDF telefónico, los tests que fijan el contrato y cualquier proyecto
# guardado antes de esto. Una clave hermana `platform_effective_filters` habría
# dejado a esos consumidores viendo una definición de efectiva incompleta sin
# que nada fallara, que es la peor forma de romper algo.
#
# Se combinan con Y, no con O, y no es configurable. «Efectiva» significa que
# la respuesta cumple todo lo que el estudio pide; un O convertiría el filtro en
# una definición que nadie puede auditar después —«cuenta si consintió O si
# terminó» no es una definición de efectiva, es dos—. Dentro de un criterio, en
# cambio, los valores son alternativas: una variable con `["Yes", "Sí"]` acepta
# cualquiera de las dos escrituras de la misma respuesta.

#' Un criterio limpio, o NULL si no dice nada.
.monitoreo_effective_criterion <- function(raw) {
  if (!is.list(raw)) return(NULL)
  variable <- .monitoreo_scalar(
    raw$variable %||% raw$field %||% raw$question %||% raw$pregunta,
    ""
  )
  values <- .monitoreo_chr_vec(
    raw$values %||% raw$value %||% raw$options %||% raw$opciones
  )
  values <- values[nzchar(values)]
  if (!nzchar(variable) || !length(values)) return(NULL)
  list(
    variable = variable,
    values = as.list(values),
    label = .monitoreo_scalar(raw$label %||% raw$etiqueta, variable),
    value_label = .monitoreo_scalar(raw$value_label %||% raw$etiqueta_valor, "")
  )
}

#' Los criterios declarados, en orden y sin repetir variable.
#'
#' El primero sale de `variable`/`values` del propio filtro —que es donde vivía
#' el único criterio posible— y el resto de `filters`. Si `filters` ya trae ese
#' mismo primero, no se duplica: la lista es la fuente y el par suelto, su
#' reflejo.
.monitoreo_effective_criteria <- function(raw, profile = list()) {
  if (!is.list(raw)) raw <- list()
  primero <- .monitoreo_effective_criterion(list(
    variable = raw$variable %||% raw$field %||% raw$question %||% raw$pregunta
      %||% profile$platform_effective_var %||% profile$effective_filter_var,
    values = raw$values %||% raw$value %||% raw$options %||% raw$opciones
      %||% profile$platform_effective_values %||% profile$effective_filter_values,
    label = raw$label %||% raw$etiqueta,
    value_label = raw$value_label %||% raw$etiqueta_valor
  ))

  declarados <- raw$filters %||% raw$filtros %||% list()
  if (!is.list(declarados)) declarados <- list()
  # `jsonlite` puede entregar un solo criterio como lista plana en vez de lista
  # de listas; se envuelve para no iterar sus campos como si fueran criterios.
  if (length(declarados) && !is.null(names(declarados))) declarados <- list(declarados)
  resto <- Filter(Negate(is.null), lapply(declarados, .monitoreo_effective_criterion))

  criterios <- c(if (is.null(primero)) list() else list(primero), resto)
  if (!length(criterios)) return(list())

  vistos <- character(0)
  salida <- list()
  for (criterio in criterios) {
    clave <- .monitoreo_text_key(criterio$variable)
    if (clave %in% vistos) next
    vistos <- c(vistos, clave)
    salida[[length(salida) + 1L]] <- criterio
  }
  salida
}

#' El bloque `platform_effective_filter` ya normalizado.
#'
#' Reemplaza la construcción literal que vivía en `monitoreo_engine.R` —archivo
#' congelado a crecimiento— y de paso la deja más corta allá.
.monitoreo_effective_filter_block <- function(raw, profile = list()) {
  if (!is.list(raw)) raw <- list()
  criterios <- .monitoreo_effective_criteria(raw, profile)
  configurado <- length(criterios) > 0L
  primero <- if (configurado) criterios[[1]] else NULL
  list(
    enabled = .monitoreo_bool(raw$enabled %||% raw$activo, configurado),
    variable = primero$variable %||% "",
    values = primero$values %||% list(),
    filters = criterios,
    label = .monitoreo_scalar(raw$label %||% raw$etiqueta, primero$variable %||% ""),
    value_label = .monitoreo_scalar(raw$value_label %||% raw$etiqueta_valor, ""),
    source_kind = .monitoreo_scalar(raw$source_kind %||% raw$provider %||% raw$proveedor, "")
  )
}

#' Máscara de las filas que cumplen TODOS los criterios declarados.
#'
#' Sin criterios devuelve todo `TRUE`: un filtro sin declarar no descarta nada,
#' que es distinto de un filtro que no encuentra su columna —ese sí devuelve
#' todo `FALSE`, porque la definición existe y el corte no la cumple—.
.monitoreo_effective_criteria_mask <- function(df, criterios) {
  if (is.null(df) || !is.data.frame(df) || !nrow(df)) return(logical(0))
  if (!length(criterios)) return(rep(TRUE, nrow(df)))

  mask <- rep(TRUE, nrow(df))
  for (criterio in criterios) {
    aceptados <- .monitoreo_text_key(.monitoreo_chr_vec(criterio$values))
    aceptados <- aceptados[nzchar(aceptados)]
    if (!length(aceptados)) next
    col <- .monitoreo_report_filter_column(df, criterio$variable)
    if (!nzchar(col)) return(rep(FALSE, nrow(df)))
    raw <- as.character(df[[col]] %||% "")
    raw[is.na(raw)] <- ""
    clean <- .monitoreo_text_key(raw)
    # Las respuestas de selección múltiple llegan como «A | B»; se comparan
    # también con los separadores colapsados para que un valor aceptado dentro
    # de una respuesta compuesta cuente.
    clean_compound <- .monitoreo_text_key(gsub("\\s*[|/]\\s*", " ", raw))
    mask <- mask & (clean %in% aceptados | clean_compound %in% aceptados)
  }
  mask
}

#' Cuántas respuestas deja cada criterio del filtro de efectiva (19 nov 2026).
#'
#' La pantalla que define el filtro no decía qué efecto tenía: se guardaba
#' "Intro/Consent = Yes y Intro/testreal = real" sin saber si quedaban 240 o 12.
#' Aquí se cuenta sobre las respuestas de plataforma del corte, sin las marcadas
#' como prueba (la misma base que usa `.monitoreo_report_effective_filter_mask`):
#'
#' - `base`: respuestas de plataforma que no son prueba.
#' - por criterio, `cumplen` (las que cumplen ese criterio solo) y `quedan`
#'   (las que cumplen ese y todos los anteriores, que es lo que el Y produce).
#' - `efectivas`: las que quedan después del último criterio.
#'
#' Los criterios llegan del borrador de la pantalla, no del perfil guardado,
#' para que el conteo acompañe la edición antes de guardar.
monitoreo_efectiva_conteo <- function(data, profile = list(), filtros = list()) {
  vacio <- list(base = 0L, efectivas = 0L, criterios = list())
  if (is.null(data) || !is.data.frame(data) || !nrow(data)) return(vacio)
  if (".source_role" %in% names(data)) {
    es_respuesta <- tolower(trimws(as.character(data$.source_role))) == "respuestas"
    es_respuesta[is.na(es_respuesta)] <- FALSE
    data <- data[es_respuesta, , drop = FALSE]
  }
  if (!nrow(data)) return(vacio)
  profile <- monitoreo_normalize_profile(profile)
  no_prueba <- !.monitoreo_report_platform_test_mask(data, profile)
  no_prueba[is.na(no_prueba)] <- FALSE
  base <- data[no_prueba, , drop = FALSE]
  criterios <- .monitoreo_effective_criteria(list(filters = filtros))
  if (!nrow(base)) {
    vacio$criterios <- lapply(criterios, function(c) list(variable = c$variable, values = c$values, cumplen = 0L, quedan = 0L, columna = ""))
    return(vacio)
  }
  acumulada <- rep(TRUE, nrow(base))
  salida <- lapply(criterios, function(criterio) {
    propia <- .monitoreo_effective_criteria_mask(base, list(criterio))
    propia[is.na(propia)] <- FALSE
    acumulada <<- acumulada & propia
    list(
      variable = criterio$variable,
      values = criterio$values,
      cumplen = as.integer(sum(propia)),
      quedan = as.integer(sum(acumulada)),
      columna = .monitoreo_report_filter_column(base, criterio$variable)
    )
  })
  list(base = as.integer(nrow(base)), efectivas = as.integer(sum(acumulada)), criterios = salida)
}
