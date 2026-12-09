# monitoreo_territorial_dimensiones.R — Monitoreo ata cada dimensión de cuota a su columna (ADR 0147 §8).
#
# Hojas de ruta declara las dimensiones y las envía en la foto; nunca ve la base. Monitoreo guarda, por fase,
# qué columna de la base trae cada dimensión categórica en una clave propia y persistible:
#
#   monitoreo_territorial_dimensiones = list(
#     schema = "monitoreo_territorial_dimensiones_v1",
#     pilot  = list(<clave> = <columna>, ...),
#     field  = list(<clave> = <columna>, ...)
#   )
#
# Sexo y edad no se atan aquí: siguen con `tcfg$sex_var` y `tcfg$age_var` (el mapeo de variables). Además de las
# dimensiones categóricas, la fase guarda dos columnas operativas con clave reservada (empiezan con "_", que una
# clave de dimensión normalizada no produce al escribirse a mano y que Hojas de ruta no usa):
#   - `_ficha`: el número de ficha de cada encuesta (avance por ficha, §6);
#   - `_centro_poblado`: el centro poblado de cada encuesta (consumo del tope por centro, §11; avance de la muestra
#     rural, ADR 0158 §9).
# Renombrar una columna en la base no deja desactualizado el envío: sólo cambia este mapeo.

MONITOREO_TERRITORIAL_DIMENSIONES_SCHEMA <- "monitoreo_territorial_dimensiones_v1"
.MONITOREO_TERRITORIAL_DIMENSIONES_CLAVE <- "monitoreo_territorial_dimensiones"
.MTDIM_ESPECIALES <- list(
  list(clave = "_ficha", etiqueta = "Número de ficha"),
  list(clave = "_centro_poblado", etiqueta = "Centro poblado")
)
.MTDIM_FASES <- c("pilot", "field")

# Una columna del cuerpo o de lo guardado: texto recortado, "" si viene vacía o nula.
.mtdim_columna <- function(x) trimws(calc_str(unlist(x, use.names = FALSE), ""))

#' Normaliza lo guardado (tolera un .pulso viejo sin la clave): por fase, una lista nombrada clave -> columna,
#' sin entradas vacías.
#' @keywords internal
monitoreo_territorial_dimensiones_normalizar <- function(x) {
  out <- list(schema = MONITOREO_TERRITORIAL_DIMENSIONES_SCHEMA, pilot = list(), field = list())
  if (!is.list(x)) return(out)
  for (fase in .MTDIM_FASES) {
    m <- x[[fase]]
    if (!is.list(m) || !length(names(m))) next
    vals <- lapply(m, .mtdim_columna)
    vals <- vals[nzchar(names(vals)) & vapply(vals, nzchar, TRUE)]
    out[[fase]] <- vals
  }
  out
}

#' El mapeo de una fase guardado en la sesión.
#' @keywords internal
monitoreo_territorial_dimensiones_fase <- function(s, fase) {
  todo <- monitoreo_territorial_dimensiones_normalizar(if (is.list(s)) s[[.MONITOREO_TERRITORIAL_DIMENSIONES_CLAVE]] else NULL)
  todo[[.monitoreo_territorial_phase(fase, "pilot")]] %||% list()
}

# El envío de la fase leído con el lector canónico (NULL sin envío por cuotas).
.mtdim_canon <- function(s, fase) {
  envio <- .mcamp_territorial_envio(s, fase)
  if (is.null(envio)) NULL else hojas_ruta_cuotas_canonicas(envio)
}

.mtdim_desconocida <- function(mensaje, details = list()) {
  stop_api(422, "E_MONITOREO_TERRITORIAL_DIMENSION_DESCONOCIDA", mensaje, details = details)
}

#' Aplica un cambio al mapeo de una fase. Pura: valida cada clave contra el catálogo del envío (422 con su
#' causa) y devuelve el mapeo completo. Una columna vacía o nula quita el mapeo de esa clave.
#' @param actual el mapeo guardado de la fase.
#' @param cambios lista nombrada clave -> columna.
#' @param canon el envío de la fase con `hojas_ruta_cuotas_canonicas()`.
#' @keywords internal
monitoreo_territorial_dimensiones_aplicar <- function(actual, cambios, canon) {
  if (!is.list(cambios) || !length(names(cambios))) {
    .mtdim_desconocida("Falta el mapeo: indica qué columna trae cada dimensión.", list())
  }
  dims <- if (is.list(canon) && isTRUE(canon$declarado)) canon$dimensiones else list()
  dim_de <- stats::setNames(dims, vapply(dims, function(d) d$clave, ""))
  especiales <- vapply(.MTDIM_ESPECIALES, function(e) e$clave, "")
  out <- actual %||% list()
  for (k in names(cambios)) {
    d <- dim_de[[k]]
    if (is.null(d) && !k %in% especiales) {
      .mtdim_desconocida(
        if (length(dims)) sprintf("\"%s\" no es una dimensión del envío de esta fase.", k)
        else "El envío de esta fase no declara dimensiones de cuota: no hay nada que atar a una columna.",
        list(clave = k, declaradas = as.list(names(dim_de)), especiales = as.list(especiales)))
    }
    if (!is.null(d) && d$tipo %in% c("sexo", "rango_edad")) {
      .mtdim_desconocida(sprintf("\"%s\" se lee con la variable de %s del mapeo de variables, no aquí.",
                                 d$etiqueta, if (identical(d$tipo, "sexo")) "sexo" else "edad"),
                         list(clave = k, tipo = d$tipo, variable = if (identical(d$tipo, "sexo")) "sex_var" else "age_var"))
    }
    col <- .mtdim_columna(cambios[[k]])
    if (nzchar(col)) out[[k]] <- col else out[[k]] <- NULL
  }
  out
}

# Estado de una columna frente a la base: mapeada, sin variable o columna ausente (sin base, no se acusa).
.mtdim_estado_columna <- function(columna, data) {
  if (!nzchar(columna)) return(list(estado = "sin_variable", columna_resuelta = ""))
  if (!is.data.frame(data) || !ncol(data)) return(list(estado = "mapeada", columna_resuelta = ""))
  res <- .monitoreo_territorial_resolve_data_col(data, columna)
  list(estado = if (nzchar(res)) "mapeada" else "columna_ausente", columna_resuelta = res)
}

#' Payload de la pantalla de dimensiones (GET /api/monitoreo/territorial/dimensiones). Puro.
#' @param canon el envío de la fase con el lector canónico (o NULL).
#' @param mapeo el mapeo guardado de la fase.
#' @param tcfg la configuración territorial (sexo y edad).
#' @param data la base de la fase (para resolver columnas); vacía si no hay.
#' @param instrumento el esquema del formulario (`.monitoreo_kobo_schema_for_phase`), para la etiqueta.
#' @param hay_rural el proyecto tiene muestra rural guardada (ADR 0158): el centro poblado también aplica.
#' @keywords internal
monitoreo_territorial_dimensiones_payload <- function(canon, mapeo = list(), tcfg = list(), data = data.frame(),
                                                      instrumento = NULL, fase = "", hay_rural = FALSE) {
  declarado <- is.list(canon) && isTRUE(canon$declarado)
  dims <- if (is.list(canon)) canon$dimensiones %||% list() else list()
  fila <- function(clave, etiqueta, tipo, niveles, fuente, columna) {
    e <- .mtdim_estado_columna(columna, data)
    list(clave = clave, etiqueta = etiqueta, tipo = tipo, niveles = niveles, fuente = fuente, columna = columna,
         columna_resuelta = e$columna_resuelta, estado = e$estado,
         etiqueta_pregunta = monitoreo_territorial_etiqueta_pregunta(instrumento, columna))
  }
  filas <- lapply(dims, function(d) {
    fuente <- switch(d$tipo, sexo = "sex_var", rango_edad = "age_var", "mapeo")
    columna <- switch(d$tipo, sexo = .mtdim_columna(tcfg$sex_var), rango_edad = .mtdim_columna(tcfg$age_var), .mtdim_columna(mapeo[[d$clave]]))
    fila(d$clave, d$etiqueta, d$tipo, d$niveles, fuente, columna)
  })
  hay_fichas <- is.list(canon) && length(canon$fichas) > 0L
  hay_areas <- is.list(canon) && any(vapply(canon$sedes %||% list(), function(s) {
    any(vapply(s$ambitos %||% list(), function(a) identical(a$tipo, "area"), TRUE))
  }, TRUE))
  especiales <- lapply(.MTDIM_ESPECIALES, function(e) {
    out <- fila(e$clave, e$etiqueta, "operativa", list(), "mapeo", .mtdim_columna(mapeo[[e$clave]]))
    out$aplica <- switch(e$clave, `_ficha` = hay_fichas, `_centro_poblado` = hay_areas || isTRUE(hay_rural), FALSE)
    out
  })
  list(
    ok = TRUE,
    schema = MONITOREO_TERRITORIAL_DIMENSIONES_SCHEMA,
    fase = fase,
    declarado = declarado,
    dimensiones = filas,
    especiales = especiales,
    filtro_edad = if (is.list(canon)) canon$filtro_edad else NULL,
    mapeo = mapeo,
    columnas = monitoreo_territorial_columnas(data)
  )
}

# Base, configuración e instrumento de la fase, como los lee la pestaña de mapeo.
.mtdim_contexto <- function(sid, fase = NULL) {
  s <- session_get(sid)
  snapshot <- s$monitoreo_snapshot %||% NULL
  data <- if (!is.null(snapshot) && is.data.frame(snapshot$data)) snapshot$data else data.frame()
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  fase <- .monitoreo_territorial_phase(if (nzchar(.mtdim_columna(fase))) fase else cfg$territorial$active_route_phase, "pilot")
  instrumento <- .monitoreo_kobo_schema_for_phase(sid, cfg, phase = fase)  # NULL sin formulario: la etiqueta queda NA
  list(s = s, data = data, cfg = cfg, fase = fase, instrumento = instrumento)
}

#' GET: el mapeo de dimensiones de la fase con su estado frente a la base.
#' @keywords internal
monitoreo_territorial_dimensiones_get <- function(sid, fase = NULL) {
  ctx <- .mtdim_contexto(sid, fase)
  monitoreo_territorial_dimensiones_payload(.mtdim_canon(ctx$s, ctx$fase), monitoreo_territorial_dimensiones_fase(ctx$s, ctx$fase),
                                            ctx$cfg$territorial %||% list(), ctx$data, ctx$instrumento, ctx$fase,
                                            hay_rural = length(.hrr_todo(ctx$s)$distritos) > 0L)
}

#' POST: guarda el mapeo de la fase (sólo esa fase; la otra no se toca) y marca el proyecto modificado.
#' Invalida el tablero territorial guardado, que no mira este mapeo en su llave.
#' @keywords internal
monitoreo_territorial_dimensiones_guardar <- function(sid, body = list()) {
  body <- if (is.list(body)) body else list()
  ctx <- .mtdim_contexto(sid, body$fase %||% body$phase)
  todo <- monitoreo_territorial_dimensiones_normalizar(ctx$s[[.MONITOREO_TERRITORIAL_DIMENSIONES_CLAVE]])
  todo[[ctx$fase]] <- monitoreo_territorial_dimensiones_aplicar(todo[[ctx$fase]], body$mapeo, .mtdim_canon(ctx$s, ctx$fase))
  session_set(sid, "monitoreo_territorial_dimensiones", todo)
  snap <- ctx$s$monitoreo_snapshot
  if (is.list(snap) && !is.null(snap$territorial_report_cache)) {
    snap$territorial_report_cache <- NULL
    session_set(sid, "monitoreo_snapshot", snap)
  }
  monitoreo_territorial_dimensiones_get(sid, ctx$fase)
}
