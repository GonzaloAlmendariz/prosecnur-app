# Varias bases en un tablero (ADR 0151, enmienda de varias bases; contrato E3, sección 15).
#
# Un estudio con varias bases (docentes, estudiantes, egresados...) publica un
# solo tablero. La base de datos se nombra siempre `base_datos`: en el resultado
# `base` ya es el número de casos del denominador.
#
# Documento:
#   bases          {predeterminada, rotulos}: la base que heredan las páginas y el
#                  rótulo visible de cada base, propio del tablero.
#   paginas[]      `base_datos`: la base de la página; null hereda la predeterminada.
#   consulta       `base_datos`: la base del bloque; null hereda la de su página.
#                  `comparar_bases`: la misma pregunta en varias bases
#                  (dashboard_tablero_comparar_bases.R).
#   cortes.origen  {variable: base_datos}: de qué base es cada filtro del lector;
#                  sin entrada, de la predeterminada.
#   capas          rotulos, excluidas, paletas, agrupaciones, escalas y territorio
#                  van por base: {base_datos: <la capa de siempre>}. Un mismo nombre
#                  de pregunta es otra pregunta en otra base (ADR 0061).
#
# Migración al leer, sin escribir: una capa plana (la forma de antes) se coloca
# bajo la base predeterminada; si el documento no la fija, bajo la base activa
# de hoy, que es con la que el tablero calculaba. Un documento sin
# `bases.predeterminada` se calcula con la base activa y la respuesta lo declara
# (`base_sin_fijar`). La forma se reconoce por el tipo de sus valores, nunca por
# el nombre de la clave.
#
# Se cruza por el nombre de la base (la clave de `estudio$bases`), el mismo
# identificador de Analítica, Gráficos y la matriz de equivalencias. Nunca por
# rótulo ni por posición.
#
# El motor de siempre calcula sobre una base: `.tablero_documento_de_base`
# proyecta el documento sobre una base (sus capas planas, sus filtros que
# aplican y sus bloques) y cada función del resolver lee esa proyección.

TABLERO_CAPAS_POR_BASE <- c("paletas", "rotulos", "excluidas", "agrupaciones", "escalas", "territorio")

# Clave de las capas planas cuando no se sabe de qué base son: una sesión sin
# bases declaradas en el estudio (una sola fuente de Analítica, sin nombre
# propio) o un documento normalizado sin sesión. Es el nombre interno que
# Gráficos da a la base única y que nunca se escribe en un rótulo. La proyección
# la lee para la base activa cuando el documento no fija la suya.
TABLERO_BASE_SIN_ESTUDIO <- "default"

#' Base con que se leen las capas planas de la sesión: la activa del estudio o,
#' si el estudio no declara bases, `TABLERO_BASE_SIN_ESTUDIO`
#' @keywords internal
.tablero_base_activa_de_sesion <- function(s) {
  .estudio_active_base_name(s) %||% TABLERO_BASE_SIN_ESTUDIO
}

# Topologías donde un nombre de variable es la misma pregunta en todas las bases
# (un solo instrumento). En las demás no se empareja por nombre (ADR 0062).
.TABLERO_TOPOLOGIAS_NOMBRES_COMPARABLES <- c("single", "integrated")

# --- Modelo: nombre de base, bases y capas --------------------------------------------

#' Nombre de una base del estudio como lo guarda el documento
#'
#' Es la clave de `estudio$bases`: un texto no vacío, sin "$" (Gráficos lo usa
#' como separador en `base$variable`). `NULL` es heredar.
#' @keywords internal
.tablero_base_nombre <- function(x, campo, contexto = list(), nulo = TRUE) {
  x <- .tablero_nulo(x)
  if (is.null(x) && nulo) return(NULL)
  ok <- .tablero_es_texto1(x) && nzchar(trimws(x)) && nchar(x) <= 200L && !grepl("$", x, fixed = TRUE)
  if (!ok) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("'%s' debe ser el nombre de una base del estudio.", campo), contexto, campo = campo)
  }
  trimws(x)
}

#' Bases del tablero: `{predeterminada, rotulos}`
#'
#' `predeterminada` es la base que heredan las páginas sin `base_datos`; null es
#' que el tablero todavía no la fijó. `rotulos` es el rótulo visible de cada
#' base, propio del tablero (`{base_datos: texto}`).
#' @keywords internal
.tablero_norm_bases <- function(x) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(list(predeterminada = NULL, rotulos = .tablero_objeto_vacio()))
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "'bases' debe ser un objeto con la base predeterminada y los rótulos.",
                   campo = "bases")
  }
  .tablero_exigir_claves(x, c("predeterminada", "rotulos"), "Las bases del tablero")
  rotulos <- .tablero_objeto_de_claves(x$rotulos, "bases.rotulos")
  for (b in names(rotulos)) {
    .tablero_base_nombre(b, "bases.rotulos", nulo = FALSE)
    rotulos[[b]] <- .tablero_texto_requerido(rotulos[[b]], "bases.rotulos", 80L, list(base_datos = b))
  }
  list(predeterminada = .tablero_base_nombre(x$predeterminada, "bases.predeterminada"), rotulos = rotulos)
}

# Capa vacía de cada tipo, la que lee el motor cuando una base no tiene la suya.
.tablero_capa_vacia <- function(capa) {
  switch(capa,
    excluidas = list(),
    escalas = list(confirmadas = list(), descartadas = list()),
    territorio = NULL,
    .tablero_objeto_vacio())
}

.tablero_capa_esta_vacia <- function(capa, v) {
  switch(capa,
    escalas = !length(v$confirmadas) && !length(v$descartadas),
    territorio = is.null(v),
    !length(v))
}

.tablero_capa_normalizador <- function(capa) {
  switch(capa,
    paletas = .tablero_norm_paletas, rotulos = .tablero_norm_rotulos, excluidas = .tablero_norm_excluidas,
    agrupaciones = .tablero_norm_agrupaciones, escalas = .tablero_norm_escalas,
    territorio = .tablero_norm_territorio)
}

#' ¿La capa viene plana (la forma de antes) o por base?
#'
#' Se reconoce por el TIPO de sus valores: un rótulo es texto, una lista de
#' agrupaciones o de excluidas es un arreglo, unas escalas planas traen
#' `confirmadas` o `descartadas` con arreglos, un territorio plano trae su
#' `variable` como texto y una paleta plana tiene colores como texto. Por base,
#' cada valor es un objeto. Vacía no es ninguna de las dos (`"vacia"`). Una capa
#' que mezcla las dos formas falla.
#' @return `"plana"`, `"por_base"` o `"vacia"`.
#' @keywords internal
.tablero_capa_forma <- function(capa, x) {
  x <- .tablero_nulo(x)
  if (is.null(x) || !length(x)) return("vacia")
  es_obj <- function(v) is.list(v) && length(v) > 0L && !is.null(names(v)) && all(nzchar(names(v)))
  if (identical(capa, "excluidas")) return(if (is.character(x) || is.null(names(x))) "plana" else "por_base")
  if (identical(capa, "escalas")) {
    plana <- all(names(x) %in% c("confirmadas", "descartadas")) && !any(vapply(x, es_obj, logical(1)))
    return(if (plana) "plana" else "por_base")
  }
  if (identical(capa, "territorio")) {
    return(if (.tablero_es_texto1(x$variable %||% NULL)) "plana" else "por_base")
  }
  if (!.tablero_es_objeto(x)) return("plana")   # la forma la rechaza el normalizador de la capa
  formas <- vapply(x, function(v) {
    v <- .tablero_nulo(v)
    if (is.null(v)) return("vacia")
    switch(capa,
      rotulos = if (is.character(v)) "plana" else "por_base",
      agrupaciones = if (is.null(names(v))) "plana" else "por_base",
      paletas = {
        vals <- unlist(lapply(v, function(w) if (is.character(w)) "plana" else if (is.list(w)) "por_base" else "plana"))
        if (!length(vals)) "vacia" else if (all(vals == "plana")) "plana" else if (all(vals == "por_base")) "por_base" else "mixta"
      })
  }, character(1))
  formas <- setdiff(unique(formas), "vacia")
  if (!length(formas)) return("vacia")
  if (length(formas) > 1L || "mixta" %in% formas) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("La capa '%s' mezcla valores de una sola base con valores por base.", capa), campo = capa)
  }
  formas
}

#' Normaliza una capa del documento en su forma por base
#'
#' Plana: se valida como siempre y se coloca bajo `base_migracion` (la
#' predeterminada o, sin ella, la base activa; sin ninguna,
#' `TABLERO_BASE_SIN_ESTUDIO`). Por base: cada base con
#' su capa validada. Una base con la capa vacía no se guarda (es lo mismo que no
#' tenerla).
#' @keywords internal
.tablero_norm_capa <- function(capa, x, base_migracion = NULL) {
  norm <- .tablero_capa_normalizador(capa)
  forma <- .tablero_capa_forma(capa, x)
  if (identical(forma, "vacia")) return(.tablero_objeto_vacio())
  if (identical(forma, "plana")) {
    v <- norm(x)
    if (.tablero_capa_esta_vacia(capa, v)) return(.tablero_objeto_vacio())
    return(stats::setNames(list(v), base_migracion %||% TABLERO_BASE_SIN_ESTUDIO))
  }
  out <- .tablero_objeto_vacio()
  for (b in names(x)) {
    .tablero_base_nombre(b, capa, nulo = FALSE)
    v <- norm(.tablero_nulo(x[[b]]))
    if (!.tablero_capa_esta_vacia(capa, v)) out[[b]] <- v
  }
  out
}

#' `cortes.origen`: de qué base es cada filtro declarado, `{variable: base_datos}`
#' @keywords internal
.tablero_norm_origen <- function(x, variables) {
  x <- .tablero_objeto_de_claves(.tablero_nulo(x), "cortes.origen")
  declaradas <- as.character(unlist(variables))
  for (v in names(x)) {
    if (!v %in% declaradas) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("'cortes.origen' dice la base de '%s', que no es un filtro declarado.", v),
        variable = v, declarados = as.list(declaradas))
    }
    x[[v]] <- .tablero_base_nombre(x[[v]], "cortes.origen", list(variable = v), nulo = FALSE)
  }
  x
}

# --- Base efectiva de una página y de un bloque -----------------------------------------

#' Base de una página: la suya o la predeterminada del documento (o `activa`)
#' @keywords internal
.tablero_base_de_pagina <- function(documento, pagina, activa = NULL) {
  pagina$base_datos %||% documento$bases$predeterminada %||% activa
}

#' Base de un bloque: la de su consulta, la de su página o la predeterminada
#'
#' Un bloque que compara bases no tiene una sola: devuelve NA.
#' @keywords internal
.tablero_base_de_bloque <- function(documento, pagina, bloque, activa = NULL) {
  q <- bloque$consulta
  if (length(q$comparar_bases %||% list())) return(NA_character_)
  q$base_datos %||% .tablero_base_de_pagina(documento, pagina, activa)
}

#' Base de la que es un filtro del lector: la de `cortes.origen` o la predeterminada
#' @keywords internal
.tablero_origen_filtro <- function(documento, variable, activa = NULL) {
  (documento$cortes$origen %||% list())[[variable]] %||% documento$bases$predeterminada %||% activa
}

#' Bases que usa el documento: la predeterminada, las de las páginas, las de los
#' bloques (y de los gráficos propios de los recorridos), las comparadas y las de los
#' filtros. En ese orden y sin repetir.
#' @keywords internal
.tablero_bases_usadas <- function(documento, activa = NULL) {
  out <- c(documento$bases$predeterminada %||% activa)
  for (p in .tablero_documento_con_graficos(documento)$paginas) {   # dashboard_tablero_escenas.R
    out <- c(out, .tablero_base_de_pagina(documento, p, activa))
    for (b in p$bloques) {
      q <- b$consulta
      out <- c(out, q$base_datos, vapply(q$comparar_bases %||% list(), `[[`, "", "base_datos"))
    }
  }
  out <- c(out, as.character(unlist(documento$cortes$origen %||% list())))
  unique(as.character(out[!is.na(out) & nzchar(out)]))
}

# --- Estudio: qué bases hay ----------------------------------------------------------------

#' Bases del estudio y su relación
#'
#' @return `list(nombres, madre (por base, NA si no es hija), topologia,
#'   nombres_comparables, activa)`. Sin bases declaradas, `nombres` vacío: el
#'   tablero calcula con la base que prepara Analítica, como antes.
#' @keywords internal
.tablero_bases_info <- function(sid, s = NULL) {
  s <- s %||% session_get(sid)
  bases <- (s$estudio %||% list())$bases %||% list()
  nombres <- names(bases) %||% character(0)
  madre <- vapply(nombres, function(b) {
    m <- as.character(bases[[b]]$parent_base %||% "")[1]
    if (is.na(m) || !nzchar(m)) NA_character_ else m
  }, character(1))
  topologia <- tryCatch(as.character(estudio_topology(sid) %||% NA_character_)[1], error = function(e) NA_character_)
  list(nombres = nombres, madre = madre, topologia = topologia,
       nombres_comparables = !is.na(topologia) && topologia %in% .TABLERO_TOPOLOGIAS_NOMBRES_COMPARABLES,
       activa = .estudio_active_base_name(s) %||% NA_character_)
}

#' Grano de una base: "instancia" si es hija de repeats (cuenta registros), "persona" si no
#' @keywords internal
.tablero_grano_base <- function(info, base) {
  if (!is.na(info$madre[base] %||% NA_character_)) "instancia" else "persona"
}

#' Rótulo visible de una base (decisión D6)
#'
#' El del tablero (`bases.rotulos`); si no tiene, la palabra de Gráficos
#' (`sufijo_por_base` del informe, con mayúscula inicial); si no, el alias de
#' Carga (`source_alias`), salvo que sea el título de la encuesta
#' (`.tablero_alias_es_titulo`); si no, el nombre de la base en formato título, sin
#' guiones bajos. La base interna "default" se rotula "Base".
#' @return `list(rotulo, origen)` con `origen` en `tablero`, `graficos`, `carga` o `nombre`.
#' @keywords internal
.tablero_rotulo_base <- function(s, documento, base) {
  propio <- (documento$bases$rotulos %||% list())[[base]]
  if (.tablero_es_texto1(propio) && nzchar(propio)) return(list(rotulo = propio, origen = "tablero"))
  palabra <- function(cfg) {
    pr <- (cfg %||% list())$presets$base
    as.character(unlist((pr$args$sufijo_por_base %||% pr$sufijo_por_base %||% list())[[base]] %||% ""))[1]
  }
  sufijo <- palabra(s$graficos_config_por_base[[base]])
  if (is.na(sufijo) || !nzchar(trimws(sufijo))) sufijo <- palabra(s$graficos_config)
  if (!is.na(sufijo) && nzchar(trimws(sufijo))) {
    sufijo <- trimws(sufijo)
    return(list(rotulo = paste0(toupper(substr(sufijo, 1L, 1L)), substr(sufijo, 2L, nchar(sufijo))),
                origen = "graficos"))
  }
  meta <- (s$estudio %||% list())$bases[[base]] %||% list()
  alias <- as.character(meta$source_alias %||% "")[1]
  if (!is.na(alias) && nzchar(trimws(alias)) && !.tablero_alias_es_titulo(s, base, alias)) return(list(rotulo = trimws(alias), origen = "carga"))
  # Sin nombre puesto por el analista, uno que la distinga de sus hermanas
  # (dashboard_tablero_bases_rotulo.R): una hija de repeticiones, por su grupo; la base
  # interna "default", "Base principal" si el estudio tiene más de una base.
  .tablero_rotulo_base_derivado(s, base, meta)
}

# --- Filtros que aplican a una base (decisión D2) -------------------------------------------

#' ¿Un filtro de la base `origen` se aplica a un bloque de la base `destino`?
#'
#' Sí si es la misma base, si el bloque es de una hija y el filtro de su madre
#' (la hija trae las columnas de la madre por el join de repeats) o si el
#' estudio tiene un solo instrumento (topología `single` o `integrated`, donde
#' un nombre es la misma pregunta). Entre bases separadas nunca se empareja por
#' nombre (ADR 0062). Emparejar por segmento del estudio (ADR 0107) queda para
#' otra etapa.
#' @keywords internal
.tablero_filtro_aplica <- function(origen, destino, info) {
  if (is.null(origen) || is.null(destino) || is.na(origen) || is.na(destino)) return(TRUE)
  if (identical(origen, destino)) return(TRUE)
  if (identical(unname(info$madre[destino] %||% NA_character_), origen)) return(TRUE)
  isTRUE(info$nombres_comparables)
}

#' Columnas de la madre en la base analítica de una hija de repeats
#'
#' Frecuencias calcula la hija sin las variables que hereda de su madre
#' (`.repeat_frecuencias_plan_por_servicio`): sus tablas son de las preguntas
#' propias. Para que un filtro de la madre se aplique a un bloque de la hija
#' (decisión D2), se adjuntan las columnas de la madre que la hija trae por el
#' join de repeats (`preparadas`), emparejando cada fila por su identificador de
#' instancia (`_index`), nunca por posición. No cambia ninguna tabla: solo
#' agrega columnas. Si el identificador falta o se repite, no se adjunta nada y
#' el filtro de la madre se avisa como no aplicable.
#' @keywords internal
.tablero_hija_con_madre <- function(sid, base, data, enriquecida, preparadas) {
  info <- .tablero_bases_info(sid)
  madre <- unname(info$madre[base] %||% NA_character_)
  if (is.na(madre) || !is.data.frame(enriquecida)) return(data)
  de_madre <- setdiff(intersect(names(enriquecida), names(preparadas$data_sources[[madre]] %||% list())),
                      c(names(data), "_index", "_parent_index", "_parent_table_name", "_submission__id", "peso"))
  clave <- "_index"
  if (!length(de_madre) || !clave %in% names(data) || !clave %in% names(enriquecida)) return(data)
  id_d <- as.character(data[[clave]]); id_e <- as.character(enriquecida[[clave]])
  if (anyDuplicated(id_e) || anyNA(id_e) || anyNA(id_d)) return(data)
  fila <- match(id_d, id_e)
  if (anyNA(fila)) return(data)
  for (v in de_madre) {
    col <- enriquecida[[v]][fila]
    for (a in c("labels", "label")) {
      val <- attr(enriquecida[[v]], a, exact = TRUE)
      if (!is.null(val)) attr(col, a) <- val
    }
    data[[v]] <- col
  }
  data
}

#' Aviso de un filtro que no se aplica a la base del bloque
#' @keywords internal
.tablero_aviso_filtro_no_aplica <- function(par, origen, rotulo_origen, rotulo_destino, campo = "lector") {
  list(codigo = "filtro_no_aplica",
       mensaje = sprintf("El filtro de '%s' es de la base %s y no existe en la base %s: la cifra se calcula con todos los casos de %s.",
                         par$variable, rotulo_origen, rotulo_destino, rotulo_destino),
       filtro = par, campo = campo, base_datos = origen, rotulo_base = rotulo_origen)
}

#' Reparte un corte del lector entre los filtros que se aplican a la base y los que no
#'
#' @param corte Pares ya validados contra los filtros declarados.
#' @param fuente Fuente de la base del bloque (para la topología de un solo
#'   instrumento: el filtro aplica si la variable está en esa base).
#' @return `list(aplica, avisos)`.
#' @keywords internal
.tablero_corte_de_base <- function(corte, documento, base, info, fuente = NULL, s = NULL, activa = NULL) {
  aplica <- list(); avisos <- list()
  for (p in corte %||% list()) {
    origen <- .tablero_origen_filtro(documento, p$variable, activa)
    ok <- .tablero_filtro_aplica(origen, base, info)
    # De otra base (madre o un solo instrumento), la variable tiene que estar en esta.
    if (ok && !identical(origen, base) && !is.null(fuente)) ok <- p$variable %in% names(fuente$data)
    if (ok) { aplica[[length(aplica) + 1L]] <- p; next }
    s <- s %||% session_get(info$sid %||% fuente$sid)
    avisos[[length(avisos) + 1L]] <- .tablero_aviso_filtro_no_aplica(
      p, origen, .tablero_rotulo_base(s, documento, origen)$rotulo, .tablero_rotulo_base(s, documento, base)$rotulo)
  }
  list(aplica = aplica, avisos = avisos)
}

# --- Proyección del documento sobre una base -------------------------------------------------

#' El documento como lo lee el motor para una base
#'
#' Capas planas de esa base (vacías si no tiene), los filtros declarados que se
#' aplican a ella (`cortes.variables` y sus formas, sin `origen`), las páginas
#' con solo los bloques de esa base y sin el filtro fijo de una página de otra
#' base cuando no se le aplica. Un documento sin `bases` (la forma de antes, la
#' que arman los tests) ya está plano y vuelve igual.
#' @keywords internal
.tablero_documento_de_base <- function(documento, base, info, activa = NULL) {
  if (is.null(documento) || !"bases" %in% names(documento)) return(documento)
  d <- documento
  # Las capas que se leyeron sin saber su base (`TABLERO_BASE_SIN_ESTUDIO`) son de la
  # base activa mientras el documento no fije la suya.
  sin_estudio <- is.null(documento$bases$predeterminada) &&
    (!length(info$nombres) || identical(base, activa %||% unname(info$activa)))
  for (capa in TABLERO_CAPAS_POR_BASE) {
    capa_doc <- documento[[capa]] %||% list()
    v <- capa_doc[[base]]
    if (is.null(v) && sin_estudio) v <- capa_doc[[TABLERO_BASE_SIN_ESTUDIO]]
    d[capa] <- list(if (is.null(v)) .tablero_capa_vacia(capa) else v)
  }
  vars <- as.character(unlist(documento$cortes$variables))
  quedan <- vars[vapply(vars, function(v) .tablero_filtro_aplica(.tablero_origen_filtro(documento, v, activa), base, info),
                        logical(1))]
  d$cortes$variables <- as.list(quedan)
  formas <- documento$cortes$formas %||% list()
  d$cortes$formas <- if (length(formas)) formas[intersect(names(formas), quedan)] else formas
  if (!length(d$cortes$formas)) d$cortes$formas <- .tablero_objeto_vacio()
  d$cortes$origen <- NULL
  d$paginas <- lapply(documento$paginas, function(p) {
    pb <- .tablero_base_de_pagina(documento, p, activa)
    p$bloques <- Filter(function(b) identical(.tablero_base_de_bloque(documento, p, b, activa), base), p$bloques)
    if (!is.null(p$filtro) && !.tablero_filtro_aplica(pb, base, info)) p["filtro"] <- list(NULL)
    p
  })
  d$bases <- NULL
  d$base_datos <- base
  d
}

#' Avisos de una página cuyo filtro fijo es de otra base y no se aplica al bloque
#' @keywords internal
.tablero_avisos_filtro_pagina <- function(documento, pagina, base, info, s, activa = NULL) {
  if (is.null(documento) || !"bases" %in% names(documento) || is.null(pagina) || is.null(pagina$filtro)) return(list())
  pb <- .tablero_base_de_pagina(documento, pagina, activa)
  if (.tablero_filtro_aplica(pb, base, info)) return(list())
  list(.tablero_aviso_filtro_no_aplica(pagina$filtro, pb, .tablero_rotulo_base(s, documento, pb)$rotulo,
                                       .tablero_rotulo_base(s, documento, base)$rotulo, campo = "pagina"))
}

# --- Errores de base --------------------------------------------------------------------------

#' Falla con E_TABLERO_BASE: la base no existe en el estudio o no se puede preparar
#' @keywords internal
.tablero_base_error <- function(status, mensaje, ...) {
  stop_api(status, "E_TABLERO_BASE", mensaje, details = list(...))
}

# --- Contexto de un pedido: una fuente por base, preparada una sola vez -----------------------

#' Contexto de un pedido con varias bases
#'
#' Guarda el documento, las bases del estudio y, a medida que se piden, las
#' fuentes de cada base (`.tablero_ctx_fuente`). Así un pedido prepara cada base
#' una sola vez.
#' @keywords internal
.tablero_ctx <- function(sid, documento = NULL) {
  ctx <- new.env(parent = emptyenv())
  ctx$sid <- sid
  ctx$s <- session_get(sid)
  ctx$documento <- documento %||% .tablero_leer(ctx$s)
  ctx$info <- .tablero_bases_info(sid, ctx$s)
  ctx$info$sid <- sid
  ctx$fuentes <- new.env(parent = emptyenv())
  ctx
}

#' Bases que Analítica prepara (una vez por contexto)
#' @keywords internal
.tablero_ctx_preparadas <- function(ctx) {
  if (is.null(ctx$preparadas)) ctx$preparadas <- .tablero_fuentes_preparadas(ctx$sid)
  ctx$preparadas
}

#' Base activa del tablero: la que calcula hoy Analítica
#'
#' Sin preparar las bases si el estudio declara la suya; si no, la que elige
#' Analítica entre las preparadas.
#' @keywords internal
.tablero_ctx_activa <- function(ctx) {
  if (!is.na(ctx$info$activa)) return(ctx$info$activa)
  .tablero_ctx_preparadas(ctx)$activa
}

#' Base predeterminada efectiva: la del documento o, sin fijar, la activa
#' @keywords internal
.tablero_ctx_predeterminada <- function(ctx) {
  ctx$documento$bases$predeterminada %||% .tablero_ctx_activa(ctx)
}

#' Fuente de una base para el pedido, con el documento proyectado sobre ella
#' @keywords internal
.tablero_ctx_fuente <- function(ctx, base = NULL) {
  base <- base %||% .tablero_ctx_predeterminada(ctx)
  clave <- paste0("f:", base)
  if (is.null(ctx$fuentes[[clave]])) {
    f <- .tablero_fuente(ctx$sid, base, preparadas = .tablero_ctx_preparadas(ctx))
    assign(clave, .tablero_fuente_con_documento(f, ctx$documento), envir = ctx$fuentes)
  }
  ctx$fuentes[[clave]]
}

#' Documento proyectado sobre una base, con el contexto del pedido
#' @keywords internal
.tablero_ctx_documento <- function(ctx, base) {
  .tablero_documento_de_base(ctx$documento, base, ctx$info, .tablero_ctx_activa(ctx))
}

#' ¿El tablero tiene que fijar su base antes de publicarse? (decisión D8)
#'
#' Sí cuando el estudio tiene más de una base y el documento no dice cuál es la predeterminada.
#' @keywords internal
.tablero_base_sin_fijar <- function(documento, info) {
  is.null(documento$bases$predeterminada) && length(.tablero_bases_principales(info)) > 1L
}

#' Encuestas del estudio según `info` (ADR 0157): las bases sin madre. La tabla de
#' un grupo que se repite no pide fijar base.
#' @keywords internal
.tablero_bases_principales <- function(info) {
  nombres <- info$nombres %||% character(0)
  madre <- info$madre
  if (is.null(madre) || length(madre) != length(nombres)) return(nombres)
  nombres[is.na(madre)]
}

#' Falla con E_TABLERO_BASE_SIN_FIJAR (409) si el tablero tiene que fijar su base (D8)
#' @keywords internal
.tablero_exigir_base_fijada <- function(documento, info, activa = NULL) {
  if (!.tablero_base_sin_fijar(documento, info)) return(invisible(TRUE))
  stop_api(409, "E_TABLERO_BASE_SIN_FIJAR",
           sprintf("El estudio tiene %d bases y el tablero no dice de cuál es: fija su base predeterminada antes de publicar.",
                   length(.tablero_bases_principales(info))),
           details = list(bases = as.list(.tablero_bases_principales(info)), activa = activa %||% info$activa))
}

#' Bases que no existen en el estudio y que el documento todavía nombra
#'
#' Quedan así cuando se quita una base: el documento conserva sus referencias y
#' el resolver falla con E_TABLERO_BASE por bloque, para que el analista decida.
#' @keywords internal
.tablero_bases_faltantes <- function(documento, info) {
  if (!length(info$nombres)) return(character(0))
  setdiff(.tablero_bases_usadas(documento), info$nombres)
}

#' Exige que la base exista en el estudio (o que el estudio no declare bases)
#' @keywords internal
.tablero_exigir_base <- function(ctx, base, ...) {
  if (length(ctx$info$nombres) && !base %in% ctx$info$nombres) {
    .tablero_base_error(409,
      sprintf("La base '%s' ya no está en el estudio: elige otra base para lo que la usa.", base),
      base_datos = base, motivo = "no_existe", bases = as.list(ctx$info$nombres), ...)
  }
  invisible(TRUE)
}

# --- Renombrar o quitar una base del estudio (session_store.R) --------------------------------

# Cambia una base por otra en todo lo que la nombra: predeterminada, rótulos,
# capas, origen de los filtros, páginas, consultas (también las de los gráficos
# propios de los recorridos) y bases comparadas.
.tablero_documento_renombrar_base <- function(documento, anterior, nueva) {
  cambia <- function(x) if (identical(x, anterior)) nueva else x
  renombra <- function(obj) {
    if (!length(obj) || is.null(names(obj))) return(obj)
    names(obj)[names(obj) == anterior] <- nueva
    obj
  }
  documento$bases$predeterminada <- cambia(documento$bases$predeterminada)
  documento$bases$rotulos <- renombra(documento$bases$rotulos)
  for (capa in TABLERO_CAPAS_POR_BASE) documento[[capa]] <- renombra(documento[[capa]])
  if (length(documento$cortes$origen)) documento$cortes$origen <- lapply(documento$cortes$origen, cambia)
  bloque <- function(b) {
    if (is.null(b$consulta)) return(b)
    if (!is.null(b$consulta$base_datos)) b$consulta$base_datos <- cambia(b$consulta$base_datos)
    b$consulta$comparar_bases <- lapply(b$consulta$comparar_bases %||% list(), function(cb) {
      cb$base_datos <- cambia(cb$base_datos); cb
    })
    b
  }
  documento$paginas <- lapply(documento$paginas, function(p) {
    if (!is.null(p$base_datos)) p$base_datos <- cambia(p$base_datos)
    p$bloques <- lapply(p$bloques, bloque)
    p
  })
  if (length(documento$recorridos)) {
    documento$recorridos <- lapply(documento$recorridos, function(r) { r$graficos <- lapply(r$graficos, bloque); r })
  }
  documento
}

#' El tablero cuando el estudio renombra una base
#'
#' Reescribe la base en el documento y sube su revisión (un editor abierto con
#' la revisión anterior no puede guardar encima). Recibe y devuelve la sesión;
#' quien llama (`estudio_rename_base`) la marca como modificada. Sin documento
#' guardado no hace nada. Si el documento guardado no se puede leer, lo deja
#' como está y lo dice en el registro: sus referencias quedan con el nombre
#' viejo y el resolver responde E_TABLERO_BASE por bloque.
#' @keywords internal
.tablero_al_renombrar_base <- function(s, anterior, nueva) {
  crudo <- s[["dashboard_tablero"]]
  if (!is.list(crudo)) return(s)
  doc <- tryCatch(.tablero_normalizar(crudo, base_activa = .tablero_base_activa_de_sesion(s)),
                  api_error = function(e) {
                    message("[tablero] no se pudo leer el tablero guardado para renombrar la base '", anterior,
                            "': ", conditionMessage(e))
                    NULL
                  })
  if (is.null(doc)) return(s)
  if (!anterior %in% c(.tablero_bases_usadas(doc), names(doc$bases$rotulos),
                       unlist(lapply(TABLERO_CAPAS_POR_BASE, function(k) names(doc[[k]]))))) {
    return(s)
  }
  doc <- .tablero_documento_renombrar_base(doc, anterior, nueva)
  doc$revision <- doc$revision + 1L
  s[["dashboard_tablero"]] <- doc
  s
}

#' El tablero cuando el estudio quita una base
#'
#' No se borra nada: lo que nombra la base se conserva y queda como base
#' faltante (`GET /api/dashboard/tablero` la lista en `bases_faltantes` y el
#' resolver responde E_TABLERO_BASE en los bloques que la usan). Si el documento
#' no fijaba su base y calculaba con la que se quitó, se fija en ella para que
#' sus capas no pasen en silencio a otra base. Sube la revisión si el documento
#' la usaba.
#' @keywords internal
.tablero_al_quitar_base <- function(s, base, activa_anterior = NULL) {
  crudo <- s[["dashboard_tablero"]]
  if (!is.list(crudo)) return(s)
  doc <- tryCatch(.tablero_normalizar(crudo, base_activa = activa_anterior %||% .tablero_base_activa_de_sesion(s)),
                  api_error = function(e) {
                    message("[tablero] no se pudo leer el tablero guardado al quitar la base '", base, "': ",
                            conditionMessage(e))
                    NULL
                  })
  if (is.null(doc)) return(s)
  activa <- activa_anterior %||% NA_character_
  usada <- base %in% .tablero_bases_usadas(doc, activa)
  if (!usada) return(s)
  if (is.null(doc$bases$predeterminada) && identical(activa, base)) doc$bases$predeterminada <- base
  doc$revision <- doc$revision + 1L
  s[["dashboard_tablero"]] <- doc
  s
}
