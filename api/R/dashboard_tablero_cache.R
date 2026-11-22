# Caché de resultados del tablero (ADR 0151 §5).
#
# Los resultados resueltos son derivables: se guardan por (revisión del
# documento, id de bloque, corte, mínimo de casos) y nunca entran al .pulso.
#
# Dónde viven: en memoria, en un entorno de este archivo indexado por sesión, y
# NO en el estado de sesión. Una clave de sesión censada `cache_stripped` exige
# que `.pulso_strip_caches` (project_pulso.R) la resetee al guardar (lo vigila
# test-session-schema.R); fuera del estado, la caché no llega a `state.rds` por
# construcción y no necesita ese reset. Tampoco marca el proyecto como
# modificado. Las entradas de sesiones que ya no existen se purgan al escribir.
#
# Invalidación:
#   - al guardar el documento (`.tablero_guardar` llama a `.tablero_cache_invalidar`),
#     además de que la revisión forma parte de la clave;
#   - cuando cambia la base analítica: la firma junta la clave de caché de la
#     fuente de Analítica (`.analitica_source_cache_key`, la que Analítica deja
#     en `analitica_fuente`: fuente, universo y base activa), la configuración
#     de Analítica (peso, códigos especiales, exclusiones de Cruces) y un hash
#     del contenido de `analitica_rp_data_sources`, las bases que Analítica
#     prepara y que `.invalidate_processing_state` descarta cuando cambian los
#     datos. Es contenido y no identidad del objeto: Analítica puede volver a
#     preparar la misma base, y eso no debe vaciar la caché. Si la firma no
#     coincide, se descarta todo lo de la sesión.

.tablero_cache_estado <- new.env(parent = emptyenv())

#' Firma de la base analítica con que se calcularon los resultados
#' @keywords internal
.tablero_cache_firma <- function(sid) {
  s <- session_get(sid)
  cfg <- .analitica_get_config(sid)
  clave <- tryCatch(.analitica_source_cache_key(sid, .analitica_effective_source(s, cfg)),
                    error = function(e) NA_character_)
  datos <- s$analitica_rp_data_sources
  digest::digest(list(
    clave = clave,
    fuente = s$analitica_fuente %||% NA_character_,
    activa = estudio_active_base(sid) %||% NA_character_,
    config = cfg,
    datos = if (is.null(datos)) NA_character_ else digest::digest(datos, algo = "xxhash64")
  ))
}

# El modo de las cifras (dashboard_tablero_modo.R) entra en la clave aunque la
# revisión ya cambie al guardarlo: un resultado de un modo nunca sirve para el otro.
.tablero_cache_clave <- function(revision, bloque, corte, minimo, proteccion = TABLERO_PROTECCION_DEFECTO,
                                 mostrar_casos = FALSE) {
  digest::digest(list(revision = as.integer(revision), bloque = bloque, corte = corte,
                      minimo = list(as.integer(minimo$suprimir), as.integer(minimo$insuficiente)),
                      proteccion = as.character(proteccion), mostrar_casos = isTRUE(mostrar_casos)))
}

# Entradas vigentes de la sesión para esa firma (las de otra firma se descartan).
.tablero_cache_entradas <- function(sid, firma) {
  actual <- .tablero_cache_estado[[sid]]
  if (is.null(actual) || !identical(actual$firma, firma)) return(list())
  actual$entradas
}

.tablero_cache_purgar <- function() {
  vivas <- ls(.session_env, all.names = TRUE)
  muertas <- setdiff(ls(.tablero_cache_estado, all.names = TRUE), vivas)
  if (length(muertas)) rm(list = muertas, envir = .tablero_cache_estado)
  invisible(NULL)
}

.tablero_cache_guardar <- function(sid, firma, nuevas) {
  .tablero_cache_purgar()
  entradas <- .tablero_cache_entradas(sid, firma)
  for (k in names(nuevas)) entradas[k] <- list(nuevas[[k]])
  assign(sid, list(firma = firma, entradas = entradas), envir = .tablero_cache_estado)
  invisible(NULL)
}

#' Descarta los resultados guardados de la sesión
#' @keywords internal
.tablero_cache_invalidar <- function(sid) {
  if (exists(sid, envir = .tablero_cache_estado, inherits = FALSE)) rm(list = sid, envir = .tablero_cache_estado)
  .tablero_ee_memoria_invalidar(sid)   # familias de estados (dashboard_tablero_entre_estados.R)
  invisible(NULL)
}

# Bloques del documento por id, en el orden pedido. Un id que el documento no
# tiene es un error: no se descarta.
.tablero_bloques_por_id <- function(documento, ids) {
  todos <- unlist(lapply(documento$paginas, `[[`, "bloques"), recursive = FALSE)
  por_id <- stats::setNames(todos, vapply(todos, `[[`, "", "id"))
  faltan <- setdiff(ids, names(por_id))
  if (length(faltan)) {
    stop_api(404, "E_TABLERO_BLOQUE",
             sprintf("El tablero no tiene el bloque '%s'.", faltan[[1]]),
             details = list(bloques = as.list(faltan)))
  }
  por_id[ids]
}

#' Resuelve bloques del documento guardado, con caché
#'
#' Exige los cortes declarados del documento y sus umbrales de mínimo de casos.
#' Solo calcula los bloques que no están en la caché; la fuente se prepara
#' únicamente si falta alguno.
#' @param ids Ids de bloque; `NULL` son todos los del documento.
#' @return `list(revision, resultados)`; `resultados` por id de bloque.
#' @keywords internal
.tablero_resolver_documento <- function(sid, ids = NULL, corte = NULL) {
  documento <- .tablero_leer(session_get(sid))
  .tablero_exigir_calculable_documento(documento)
  if (is.null(ids)) {
    ids <- unlist(lapply(documento$paginas, function(p) vapply(p$bloques, `[[`, "", "id")), use.names = FALSE)
  }
  ids <- unique(as.character(ids))
  bloques <- .tablero_bloques_por_id(documento, ids)
  corte <- .tablero_corte_declarado(documento$cortes, corte)
  minimo <- documento$minimo_casos
  # Un bloque que no responde a los cortes se guarda con el corte vacío.
  claves <- vapply(bloques, function(b) {
    corte_b <- if (!is.null(b$consulta) && isFALSE(b$consulta$cortes)) list() else corte
    .tablero_cache_clave(documento$revision, b$id, corte_b, minimo, documento$proteccion, documento$mostrar_casos)
  }, character(1))
  entradas <- .tablero_cache_entradas(sid, .tablero_cache_firma(sid))
  # La ficha técnica lee la Ficha del estudio y Cálculo de muestra, que la firma de
  # la base no cubre: se resuelve siempre y no se guarda (dashboard_tablero_ficha.R).
  es_ficha <- vapply(bloques, .tablero_es_ficha, logical(1))
  faltan <- ids[!claves %in% names(entradas) | es_ficha]
  if (length(faltan)) {
    fuente <- .tablero_fuente(sid)
    # El documento da el filtro fijo de la página de cada bloque y las agrupaciones.
    nuevos <- .tablero_resolver_bloques(fuente, bloques[faltan], documento$cortes, corte, minimo,
                                        documento = documento)
    nuevas <- stats::setNames(lapply(faltan, function(id) nuevos[[id]]), claves[faltan])
    # La firma se toma después de preparar la fuente, que pudo poblar la caché de Analítica.
    firma <- .tablero_cache_firma(sid)
    .tablero_cache_guardar(sid, firma, nuevas[!faltan %in% ids[es_ficha]])
    entradas <- .tablero_cache_entradas(sid, firma)
    for (k in names(nuevas)) entradas[k] <- list(nuevas[[k]])
  }
  resultados <- list()
  for (i in seq_along(ids)) resultados[ids[[i]]] <- list(entradas[[claves[[i]]]])
  list(revision = documento$revision, resultados = resultados)
}
