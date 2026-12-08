# Partes de un resultado del tablero (plan del Dashboard, etapa E2; ADR 0151 §7).
#
# Dos consultas no son una sola cifra:
#   - varias variables (bloques Escala, Tabla, Radar, Mapa de calor): una parte
#     por variable, con `clave` = nombre de la variable;
#   - ítems (bloque Fila de cifras): una parte por ítem, con `clave` = id del ítem.
#
# Cada parte es el resultado de la cifra suelta de su variable, con el mismo
# filtro y los mismos filtros declarados: sale de `.tablero_calcular_consulta`
# (dashboard_tablero_resolver.R), así que el mínimo de casos, la supresión
# complementaria (P11, P12), las filas del total bajo filtro y la base
# suprimida son las mismas. Aquí no se calcula ninguna cifra.
#
# Rótulo de cada parte (hallazgos R3 y R4 de la prueba con un estudio real): `etiqueta` es el texto de
# la pregunta de la parte en el instrumento (`survey.label` de su variable, el mismo que GET /fuente
# publica en `variables[].etiqueta`); en un ítem de la fila de cifras con `codigo`, `etiqueta_opcion`
# es el rótulo de esa opción en el instrumento o el de la agrupación del documento con ese id. Si la
# fuente no tiene el texto (sin rótulo en el instrumento, o un conteo de casos, que no tiene pregunta),
# el campo no va: la app no recibe el nombre de la variable en su lugar.
#
# Forma del resultado con partes: los campos de siempre (medida, variables,
# cruce, corte, ponderado, escala, orden_filas, proporciones_suman_uno, base,
# avisos, celdas) más `partes[{clave, etiqueta, etiqueta_opcion, resultado}]`. Arriba no viaja ninguna
# cifra: `celdas` vacío, `base` NA y `proporciones_suman_uno` NA; cada parte
# trae su base, sus celdas y sus avisos. `orden_filas` vale "consulta": las
# partes van en el orden de `variables` o de `items`. Un resultado sin partes
# no lleva la clave `partes`.
#
# Una parte cuya variable es también la de un filtro activo se calcula sin ese
# filtro (el resto del corte se conserva) y lo avisa con `sin_su_propio_filtro`:
# partir una pregunta por una de sus propias opciones da 100 % y 0 %. Vale para
# el filtro del lector y para los fijos. El corte que se aplicó es el `corte` de
# la parte; el aviso trae el filtro quitado (`filtro`) y la base usada (`base`).
#
# Ítem de una fila de cifras: `{id, medida, variables, codigo}`. Una cifra es de
# una sola pregunta (el conteo de la base, de ninguna) y no tiene segmento, así
# que la medida `cruce` no sirve. `codigo` elige la celda de una frecuencia o una
# múltiple; tiene que ser una opción de la variable (instrumento o dato) o, en
# una frecuencia, el id de una agrupación declarada de esa variable, y si no lo
# es falla. La parte trae todas las celdas (y sus `grupos`): elegir la del
# código es seleccionar, no calcular (plan, fila 12). Un ítem con `promedio` es
# la cifra del promedio de su escala (dashboard_tablero_promedio.R).
#
# Filtro fijo y comparación con el total: el corte que llega es el efectivo
# (fijos y lector), y cada parte se compara con su total si el bloque pide
# `comparar_total`.

#' ¿La consulta (normalizada) se resuelve por partes?
#' @keywords internal
.tablero_consulta_con_partes <- function(consulta) {
  length(consulta$items %||% list()) > 0L || length(consulta$variables %||% list()) > 1L
}

# Tope de partes por bloque. Una fila de cifras se lee de un vistazo y el
# prototipo aprobado la arma con dos a seis cifras; una escala o una tabla de
# varias preguntas llega a doce filas (la batería más larga de los proyectos de
# referencia tiene 11). Cada parte cuesta lo mismo que un bloque, en el editor y
# en cada estado del paquete.
TABLERO_MAX_ITEMS <- 6L
TABLERO_MAX_PARTES <- 12L

#' Falla si las partes de la consulta pasan el tope
#'
#' La llama `.tablero_exigir_consulta_calculable`, que revisa el documento
#' antes de resolver o de publicar.
#' @keywords internal
.tablero_exigir_partes_calculables <- function(consulta, bloque = NA_character_) {
  items <- consulta$items %||% list()
  if (length(items) > TABLERO_MAX_ITEMS) {
    .tablero_consulta_error(
      sprintf("Una fila de cifras admite hasta %d cifras y esta trae %d.", TABLERO_MAX_ITEMS, length(items)),
      bloque = bloque, campo = "items", recibidos = length(items), tope = TABLERO_MAX_ITEMS)
  }
  n_vars <- length(consulta$variables %||% list())
  if (n_vars > TABLERO_MAX_PARTES) {
    .tablero_consulta_error(
      sprintf("Un bloque admite hasta %d preguntas y este trae %d.", TABLERO_MAX_PARTES, n_vars),
      bloque = bloque, campo = "variables", recibidos = n_vars, tope = TABLERO_MAX_PARTES)
  }
  invisible(TRUE)
}

# Consulta de una variable con la forma de `.tablero_norm_consulta`, para que la
# parte y la cifra suelta compartan la caché de filas del total.
.tablero_parte_consulta <- function(medida, variables, cruce = NULL, comparar_total = FALSE) {
  .tablero_norm_consulta(list(medida = medida, variables = variables, cruce = cruce,
                              comparar_total = isTRUE(comparar_total)))
}

# Opciones que conoce una variable: las del instrumento y los valores de la base
# (en una múltiple, cada marca separada por espacio).
.tablero_parte_codigos_conocidos <- function(fuente, var) {
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  observados <- if (var %in% names(fuente$data)) {
    v <- as.character(fuente$data[[var]])
    unlist(strsplit(v[!is.na(v) & nzchar(v)], "[[:space:]]+"), use.names = FALSE)
  } else character(0)
  unique(c(if (!is.null(entrada)) as.character(entrada$names), observados))
}

.tablero_partes_de_items <- function(fuente, consulta, agrupaciones = NULL) {
  if (length(consulta$variables) || !is.null(consulta$cruce)) {
    .tablero_consulta_error(
      "Una fila de cifras toma sus preguntas de los ítems: la consulta del bloque no lleva variables ni segmento.",
      variables = consulta$variables, cruce = consulta$cruce %||% NA_character_)
  }
  lapply(consulta$items, function(it) {
    if (identical(it$medida, "cruce")) {
      .tablero_consulta_error(
        sprintf("El ítem '%s' pide un cruce, que necesita un segmento: una cifra usa frecuencia, múltiple, media, mediana o conteo.", it$id),
        item = it$id, medida = it$medida)
    }
    n_vars <- length(it$variables)
    if (n_vars > 1L || (n_vars == 0L && !identical(it$medida, "conteo"))) {
      .tablero_consulta_error(
        sprintf("El ítem '%s' necesita una sola pregunta; solo el conteo de casos va sin pregunta.", it$id),
        item = it$id, medida = it$medida, variables = it$variables)
    }
    if (!is.null(it$codigo)) {
      if (!it$medida %in% c("frecuencia", "multiple")) {
        .tablero_consulta_error(
          sprintf("El ítem '%s' elige la opción '%s', pero la medida '%s' no tiene opciones.", it$id, it$codigo, it$medida),
          item = it$id, medida = it$medida, codigo = it$codigo)
      }
      var <- it$variables[[1]]
      .tablero_exigir_variable(fuente, var)
      ids_grupos <- vapply(.tablero_grupos_de(agrupaciones, var), `[[`, "", "id")   # dashboard_tablero_agrupaciones.R
      if (it$codigo %in% ids_grupos && identical(it$medida, "multiple")) {
        .tablero_consulta_error(
          sprintf("El ítem '%s' elige la agrupación '%s' de una pregunta de respuesta múltiple: una persona marca varias opciones y la suma no se calcula.",
                  it$id, it$codigo),
          item = it$id, variable = var, codigo = it$codigo)
      }
      if (!it$codigo %in% c(.tablero_parte_codigos_conocidos(fuente, var), ids_grupos)) {
        .tablero_consulta_error(
          sprintf("El ítem '%s' elige la opción '%s', que '%s' no tiene en el instrumento, en la base ni en sus agrupaciones.",
                  it$id, it$codigo, var),
          item = it$id, variable = var, codigo = it$codigo, agrupaciones = as.list(ids_grupos))
      }
    }
    list(clave = it$id, codigo = it$codigo, consulta = .tablero_parte_consulta(it$medida, it$variables,
                                                                             comparar_total = consulta$comparar_total))
  })
}

.tablero_partes_de_variables <- function(consulta) {
  lapply(consulta$variables, function(v) {
    list(clave = v, consulta = .tablero_parte_consulta(consulta$medida, list(v), consulta$cruce,
                                                       comparar_total = consulta$comparar_total))
  })
}

# Texto de una pregunta en el instrumento, o NULL si no lo tiene.
.tablero_parte_texto_pregunta <- function(fuente, var) {
  sv <- fuente$survey
  i <- match(var, as.character(sv$name %||% character(0)))
  t <- if (is.na(i) || is.null(sv$label)) NA_character_ else trimws(as.character(sv$label[[i]]))
  if (length(t) != 1L || is.na(t) || !nzchar(t)) NULL else t
}

#' La pregunta como la nombra un aviso: su texto en el instrumento entre comillas dobles o,
#' sin texto, "esta pregunta". Nunca el nombre de la variable (S5 de la segunda prueba).
#' @keywords internal
.tablero_pregunta_en_aviso <- function(fuente, var) {
  t <- .tablero_parte_texto_pregunta(fuente, var)
  if (is.null(t)) "esta pregunta" else paste0("\"", t, "\"")
}

# Rótulo de una opción (instrumento) o de una agrupación del documento, o NULL.
.tablero_parte_texto_opcion <- function(fuente, var, codigo, agrupaciones) {
  if (is.null(codigo)) return(NULL)
  g <- Find(function(x) identical(x$id, codigo), .tablero_grupos_de(agrupaciones, var))   # dashboard_tablero_agrupaciones.R
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  t <- if (!is.null(g)) as.character(g$etiqueta %||% NA_character_) else if (is.null(entrada)) NA_character_ else
    as.character(entrada$labels)[match(codigo, as.character(entrada$names))]
  t <- trimws(t)
  if (length(t) != 1L || is.na(t) || !nzchar(t)) NULL else t
}

# Parte con sus rótulos: los campos van solo si la fuente tiene el texto.
.tablero_parte_con_rotulos <- function(fuente, pz, res, agrupaciones) {
  var <- unlist(pz$consulta$variables)
  var <- if (length(var) == 1L) var else NULL
  out <- list(clave = pz$clave)
  if (!is.null(var)) {
    out$etiqueta <- .tablero_parte_texto_pregunta(fuente, var)
    out$etiqueta_opcion <- .tablero_parte_texto_opcion(fuente, var, pz$codigo, agrupaciones)
  }
  c(out, list(resultado = res))
}

# Corte de una parte: sin el par de su propia variable.
.tablero_parte_corte <- function(corte, variables) {
  propia <- vapply(corte, function(p) p$variable %in% unlist(variables), logical(1))
  list(corte = corte[!propia], quitadas = vapply(corte[propia], `[[`, "", "variable"), pares_quitados = corte[propia])
}

# Aviso si las preguntas de una consulta categórica no comparten su lista de
# opciones. Se compara el `list_name` del instrumento, no los rótulos.
.tablero_partes_aviso_listas <- function(fuente, consulta) {
  if (!consulta$medida %in% c("frecuencia", "multiple", "cruce") || length(consulta$variables) < 2L) return(NULL)
  sv <- fuente$survey
  nombres <- as.character(sv$name %||% character(0))
  listas <- as.character(sv$list_name %||% rep(NA_character_, length(nombres)))
  vars <- unlist(consulta$variables)
  de <- listas[match(vars, nombres)]
  otras <- vars[-1][is.na(de[-1]) | is.na(de[[1]]) | de[-1] != de[[1]]]
  if (!length(otras)) return(NULL)
  list(codigo = "partes_con_otra_lista",
       mensaje = sprintf("%s no usa las mismas opciones que '%s': cada pregunta se calcula con las suyas.",
                         paste(sprintf("'%s'", otras), collapse = ", "), vars[[1]]),
       variables = as.list(otras))
}

#' Resuelve una consulta con varias variables o con ítems, una parte por cada una
#'
#' @param fuente Salida de `.tablero_fuente()`.
#' @param consulta Consulta ya normalizada (`.tablero_norm_consulta`) y revisada
#'   (`.tablero_exigir_consulta_calculable`).
#' @param corte Corte ya normalizado contra la base.
#' @param minimo Umbrales ya normalizados.
#' @param filtros Filtros declarados del documento o `NULL`.
#' @param agrupaciones `documento$agrupaciones` o `NULL`.
#' @return Resultado con `partes`, con la forma de la cabecera del archivo.
#' @keywords internal
.tablero_resolver_partes <- function(fuente, consulta, corte, minimo, filtros, agrupaciones = NULL) {
  hay_items <- length(consulta$items) > 0L
  piezas <- if (hay_items) .tablero_partes_de_items(fuente, consulta, agrupaciones) else .tablero_partes_de_variables(consulta)
  # Como la cifra suelta: el cruce (y el promedio por segmento) busca sus variables en la base de Cruces.
  for (pz in piezas) {
    if (!is.null(pz$consulta$cruce) && pz$consulta$medida %in% c("cruce", "promedio")) next
    for (v in pz$consulta$variables) .tablero_exigir_variable(fuente, v)
  }
  partes <- lapply(piezas, function(pz) {
    pc <- .tablero_parte_corte(corte, pz$consulta$variables)
    res <- .tablero_calcular_comparando(fuente, pz$consulta, pc$corte, minimo, filtros, agrupaciones)
    for (p in pc$pares_quitados) {
      res$avisos[[length(res$avisos) + 1L]] <- list(
        codigo = "sin_su_propio_filtro",
        mensaje = sprintf("La cifra de '%s' se calcula sin el filtro de esa misma pregunta.", p$variable),
        variables = list(p$variable), filtro = p, corte = pc$corte, base = res$base)
    }
    .tablero_parte_con_rotulos(fuente, pz, res, agrupaciones)
  })
  avisos <- list()
  aviso_listas <- if (hay_items) NULL else .tablero_partes_aviso_listas(fuente, consulta)
  if (!is.null(aviso_listas)) avisos[[1]] <- aviso_listas
  list(
    medida = consulta$medida,
    variables = consulta$variables,
    cruce = consulta$cruce %||% NA_character_,
    corte = corte,
    ponderado = isTRUE(fuente$ponderado),
    escala = switch(consulta$medida, media = , mediana = , promedio = "media", conteo = "conteo", "proporcion"),
    orden_filas = "consulta",
    proporciones_suman_uno = NA,
    base = NA_integer_,
    avisos = avisos,
    celdas = list(),
    partes = partes
  )
}
