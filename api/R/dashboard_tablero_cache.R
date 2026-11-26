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
#   - cuando cambia una base: la firma es POR BASE (varias bases, contrato E3 §15)
#     y junta la configuración de Analítica de esa base (peso, códigos especiales,
#     exclusiones, recodificaciones), su metadata del estudio (archivos, madre) y
#     un hash del contenido de esa base (y de su madre, si es hija) en
#     `analitica_rp_data_sources` y `analitica_rp_inst_sources`, las bases que
#     Analítica prepara y que `.invalidate_processing_state` descarta cuando
#     cambian los datos, más las etiquetas propias del proyecto. Es contenido y no
#     identidad del objeto: Analítica puede volver a preparar la misma base, y eso
#     no debe vaciar la caché. La firma NO depende de cuál es la base activa: un
#     bloque guarda su resultado bajo su base (la clave la lleva), así que cambiar
#     la activa en Analítica ya no cambia en silencio de qué base es un tablero
#     que fijó la suya. Si la firma de una base no coincide, se descarta lo de esa
#     base.

.tablero_cache_estado <- new.env(parent = emptyenv())

#' Firma de una base con que se calcularon los resultados
#' @param base_datos Base; `NULL` es la activa.
#' @keywords internal
.tablero_cache_firma <- function(sid, base_datos = NULL) {
  s <- session_get(sid)
  base <- base_datos %||% (estudio_active_base(sid) %||% NA_character_)
  cfg <- .tablero_cfg_de_base(sid, if (is.na(base)) NULL else base)$cfg
  madre <- as.character((((s$estudio %||% list())$bases %||% list())[[base]] %||% list())$parent_base %||% "")[1]
  nombres <- unique(c(base, if (!is.na(madre) && nzchar(madre)) madre))
  # Un estudio sin bases declaradas (o una base única con otro nombre): toda la fuente preparada.
  datos <- s$analitica_rp_data_sources
  insts <- s$analitica_rp_inst_sources
  if (any(nombres %in% names(datos))) {
    datos <- datos[intersect(nombres, names(datos))]
    insts <- insts[intersect(nombres, names(insts))]
  }
  digest::digest(list(
    base = base,
    config = cfg,
    meta = (((s$estudio %||% list())$bases %||% list())[intersect(nombres, names(s$estudio$bases %||% list()))]),
    datos = if (is.null(datos)) NA_character_ else digest::digest(datos, algo = "xxhash64"),
    insts = if (is.null(insts)) NA_character_ else digest::digest(insts, algo = "xxhash64"),
    etiquetas = s$label_overrides %||% NULL
  ))
}

# El modo de las cifras (dashboard_tablero_modo.R) entra en la clave aunque la
# revisión ya cambie al guardarlo: un resultado de un modo nunca sirve para el otro.
# La base del bloque también: un documento que no fija su base calcula con la activa.
.tablero_cache_clave <- function(revision, bloque, corte, minimo, proteccion = TABLERO_PROTECCION_DEFECTO,
                                 mostrar_casos = FALSE, base = NULL) {
  digest::digest(list(revision = as.integer(revision), bloque = bloque, corte = corte,
                      minimo = list(as.integer(minimo$suprimir), as.integer(minimo$insuficiente)),
                      proteccion = as.character(proteccion), mostrar_casos = isTRUE(mostrar_casos),
                      base = base))
}

# Entradas vigentes de un grupo (una base, o las bases de un bloque que compara)
# para esa firma (las de otra firma se descartan).
.tablero_cache_entradas <- function(sid, firma, grupo = "") {
  actual <- (.tablero_cache_estado[[sid]] %||% list())[[grupo]]
  if (is.null(actual) || !identical(actual$firma, firma)) return(list())
  actual$entradas
}

.tablero_cache_purgar <- function() {
  vivas <- ls(.session_env, all.names = TRUE)
  muertas <- setdiff(ls(.tablero_cache_estado, all.names = TRUE), vivas)
  if (length(muertas)) rm(list = muertas, envir = .tablero_cache_estado)
  invisible(NULL)
}

.tablero_cache_guardar <- function(sid, firma, nuevas, grupo = "") {
  .tablero_cache_purgar()
  entradas <- .tablero_cache_entradas(sid, firma, grupo)
  for (k in names(nuevas)) entradas[k] <- list(nuevas[[k]])
  todo <- .tablero_cache_estado[[sid]] %||% list()
  todo[[grupo]] <- list(firma = firma, entradas = entradas)
  assign(sid, todo, envir = .tablero_cache_estado)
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

# ¿El bloque se calcula con una base? Texto, imagen y demás bloques sin consulta, no;
# la ficha técnica y los mapas, sí.
.tablero_bloque_con_datos <- function(b) {
  !is.null(b$consulta) || .tablero_es_ficha(b) || .tablero_geo_es_mapa(b)
}

# Página de cada bloque del documento, por id.
.tablero_paginas_por_bloque <- function(documento) {
  out <- list()
  for (p in documento$paginas) for (b in p$bloques) out[[b$id]] <- p
  out
}

#' Resuelve bloques del documento guardado, con caché
#'
#' Exige los cortes declarados del documento y sus umbrales de mínimo de casos.
#' Cada bloque se calcula con su base (la de su consulta, la de su página o la
#' predeterminada; dashboard_tablero_bases.R): los bloques se agrupan por base y
#' cada base se prepara una vez, solo si le falta algún resultado. Un bloque que
#' compara bases se calcula con las suyas (dashboard_tablero_comparar_bases.R).
#'
#' Una base que el documento nombra y el estudio ya no tiene falla con
#' E_TABLERO_BASE y la lista de bloques que la usan (`details.bloques`). Con
#' `errores_por_bloque = TRUE`, en vez de fallar, el bloque que falla con un
#' error de dominio va en `errores` (`{codigo, mensaje, status, details}`) con su
#' resultado en null, y los demás se resuelven.
#' @param ids Ids de bloque; `NULL` son todos los del documento.
#' @return `list(revision, resultados, errores)`; `resultados` por id de bloque.
#' @keywords internal
.tablero_resolver_documento <- function(sid, ids = NULL, corte = NULL, errores_por_bloque = FALSE) {
  ctx <- .tablero_ctx(sid)
  documento <- ctx$documento
  .tablero_exigir_calculable_documento(documento)
  if (is.null(ids)) {
    ids <- unlist(lapply(documento$paginas, function(p) vapply(p$bloques, `[[`, "", "id")), use.names = FALSE)
  }
  ids <- unique(as.character(ids))
  bloques <- .tablero_bloques_por_id(documento, ids)
  corte <- .tablero_corte_declarado(documento$cortes, corte)
  minimo <- documento$minimo_casos
  pagina_de <- .tablero_paginas_por_bloque(documento)
  activa <- .tablero_ctx_activa(ctx)
  # Grupo de cada bloque: su base o, si compara bases, las suyas.
  grupo_de <- vapply(bloques, function(b) {
    base <- .tablero_base_de_bloque(documento, pagina_de[[b$id]], b, activa)
    if (!is.na(base)) return(base)
    paste0("comparar:", paste(sort(vapply(b$consulta$comparar_bases, `[[`, "", "base_datos")), collapse = "+"))
  }, character(1))
  bases_de <- lapply(seq_along(bloques), function(i) {
    if (startsWith(grupo_de[[i]], "comparar:")) vapply(bloques[[i]]$consulta$comparar_bases, `[[`, "", "base_datos")
    else grupo_de[[i]]
  })
  errores <- list()
  # Un bloque sin datos (texto, imagen) no necesita su base.
  con_datos <- vapply(bloques, .tablero_bloque_con_datos, logical(1))
  # Bases que el estudio ya no tiene: se dice en qué bloques, no se calcula con otra.
  if (length(ctx$info$nombres)) {
    faltan <- con_datos & vapply(bases_de, function(bs) any(!bs %in% ctx$info$nombres), logical(1))
    if (any(faltan)) {
      bases_faltantes <- unique(unlist(lapply(bases_de[faltan], function(bs) setdiff(bs, ctx$info$nombres))))
      e <- list(code = "E_TABLERO_BASE", status = 409L,
                message = sprintf("El tablero usa una base que ya no está en el estudio ('%s'): elige otra base para %s.",
                                  bases_faltantes[[1]], if (sum(faltan) == 1L) "ese bloque" else "esos bloques"),
                details = list(motivo = "no_existe", bases = as.list(bases_faltantes),
                               bloques = as.list(ids[faltan]), disponibles = as.list(ctx$info$nombres)))
      if (!isTRUE(errores_por_bloque)) stop_api(e$status, e$code, e$message, details = e$details)
      for (id in ids[faltan]) errores[[id]] <- list(codigo = e$code, mensaje = e$message, status = e$status,
                                                    details = e$details)
    }
  }
  claves <- vapply(seq_along(bloques), function(i) {
    b <- bloques[[i]]
    corte_b <- if (!is.null(b$consulta) && isFALSE(b$consulta$cortes)) list() else corte
    .tablero_cache_clave(documento$revision, b$id, corte_b, minimo, documento$proteccion, documento$mostrar_casos,
                         base = grupo_de[[i]])
  }, character(1))
  # La ficha técnica lee la Ficha del estudio y Cálculo de muestra, que la firma de
  # la base no cubre: se resuelve siempre y no se guarda (dashboard_tablero_ficha.R).
  # La cobertura también: lee todas las bases y el padrón de Cálculo de muestra o de
  # Monitoreo (dashboard_tablero_cobertura.R).
  es_ficha <- vapply(bloques, function(b) .tablero_es_ficha(b) || isTRUE(b$consulta$cobertura), logical(1))
  firma_de <- function(g, bs) {
    if (!startsWith(g, "comparar:")) return(.tablero_cache_firma(sid, g))
    digest::digest(lapply(bs, function(b) .tablero_cache_firma(sid, b)))
  }
  resultados <- list()
  for (i in which(!con_datos)) resultados[ids[[i]]] <- list(NULL)
  for (g in unique(grupo_de[con_datos])) {
    en <- which(grupo_de == g & con_datos & !ids %in% names(errores))
    if (!length(en)) next
    bs <- bases_de[[en[[1]]]]
    entradas <- .tablero_cache_entradas(sid, firma_de(g, bs), g)
    faltan_i <- en[!claves[en] %in% names(entradas) | es_ficha[en]]
    if (length(faltan_i)) {
      nuevos <- tryCatch(
        .tablero_resolver_grupo(ctx, g, bloques[faltan_i], corte, minimo),
        api_error = function(e) e)
      if (inherits(nuevos, "api_error")) {
        if (!isTRUE(errores_por_bloque)) stop(nuevos)
        nuevos <- .tablero_resolver_grupo_bloque_a_bloque(ctx, g, bloques[faltan_i], corte, minimo)
        for (id in names(nuevos$errores)) errores[[id]] <- nuevos$errores[[id]]
        nuevos <- nuevos$resultados
      }
      ok_i <- faltan_i[ids[faltan_i] %in% names(nuevos)]
      nuevas <- stats::setNames(lapply(ids[ok_i], function(id) nuevos[[id]]), claves[ok_i])
      # La firma se toma después de preparar la fuente, que pudo poblar la caché de Analítica.
      firma <- firma_de(g, bs)
      .tablero_cache_guardar(sid, firma, nuevas[!es_ficha[ok_i]], g)
      entradas <- .tablero_cache_entradas(sid, firma, g)
      for (k in names(nuevas)) entradas[k] <- list(nuevas[[k]])
    }
    for (i in en) if (claves[[i]] %in% names(entradas)) resultados[ids[[i]]] <- list(entradas[[claves[[i]]]])
  }
  out <- list()
  for (id in ids) out[id] <- list(if (id %in% names(errores)) NULL else resultados[[id]])
  list(revision = documento$revision, resultados = out, errores = errores)
}

#' Resuelve los bloques de un grupo: los de una base o los que comparan las mismas bases
#' @keywords internal
.tablero_resolver_grupo <- function(ctx, grupo, bloques, corte, minimo) {
  documento <- ctx$documento
  pagina_de <- .tablero_paginas_por_bloque(documento)
  if (startsWith(grupo, "comparar:")) {
    out <- list()
    for (b in bloques) {
      out[[b$id]] <- .tablero_resolver_comparar_bases(ctx, b$consulta, if (isFALSE(b$consulta$cortes)) list() else corte,
                                                      minimo, pagina = pagina_de[[b$id]], bloque = b$id)
    }
    return(out)
  }
  fuente <- .tablero_ctx_fuente(ctx, grupo)
  # El documento da el filtro fijo de la página de cada bloque, las agrupaciones y la base de cada filtro.
  out <- .tablero_resolver_bloques(fuente, bloques, documento$cortes, corte, minimo, documento = documento)
  # Ficha técnica con todas las bases del tablero (decisión D5).
  for (b in bloques) {
    if (.tablero_es_ficha(b) && isTRUE(b$aspecto$todas_las_bases) && !is.null(out[[b$id]])) {
      out[[b$id]]$ficha$bases <- .tablero_ficha_bases(ctx, minimo)   # dashboard_tablero_ficha.R
    }
  }
  out
}

# Con `errores_por_bloque`, un grupo que falla se vuelve a resolver bloque a
# bloque para que el error quede en el bloque que lo causa.
.tablero_resolver_grupo_bloque_a_bloque <- function(ctx, grupo, bloques, corte, minimo) {
  resultados <- list(); errores <- list()
  for (b in bloques) {
    r <- tryCatch(.tablero_resolver_grupo(ctx, grupo, list(b), corte, minimo), api_error = function(e) e)
    if (inherits(r, "api_error")) {
      errores[[b$id]] <- list(codigo = r$code, mensaje = r$message, status = as.integer(r$status %||% 400L),
                              details = r$details %||% list())
    } else {
      resultados[[b$id]] <- r[[b$id]]
    }
  }
  list(resultados = resultados, errores = errores)
}
