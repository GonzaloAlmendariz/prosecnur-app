# Caché de resultados del tablero (ADR 0151 §5).
#
# Los resultados resueltos son derivables y nunca entran al .pulso. Cada uno se
# guarda bajo una clave que junta SOLO lo que decide sus cifras
# (`.tablero_cache_claves`); la revisión del documento no entra. Mover un
# bloque, cambiarle el tamaño, el título o el aspecto, o cambiar el tema o los
# logos deja la clave igual y el resultado se reusa.
#
# Qué entra en la clave de un bloque, y dónde lo lee el motor:
#   del bloque     `id`, del `tipo` solo si es la ficha técnica o un mapa y cuál
#                  (`.tablero_es_ficha`, `.tablero_geo_es_mapa`, `.tablero_geo_forma`;
#                  barras, ranking o dona calculan igual), `consulta` entera y, de `aspecto`, solo
#                  `.TABLERO_CLAVE_ASPECTO` (`codigo`: la opción que ubica un mapa
#                  de resultado, `.tablero_geo_cifra`);
#   de su página   `filtro` (filtro fijo, `.tablero_filtro_pagina_de`) y
#                  `base_datos` (de qué base es ese filtro,
#                  `.tablero_avisos_filtro_pagina`);
#   del documento  todo salvo `.TABLERO_CLAVE_DOCUMENTO_FUERA`: `bases`
#                  (predeterminada y rótulos de base, que van en los avisos),
#                  `cortes` (variables, `cruzar_dos`, formas y origen: supresión
#                  complementaria y filtros que aplican a cada base),
#                  `minimo_casos`, `proteccion`, `mostrar_casos`, `agrupaciones`,
#                  `escalas`, `territorio`, y `rotulos` y `excluidas`, que el
#                  motor no lee hoy y se dejan dentro por prudencia;
#   del pedido     la base (o las bases que compara), el corte del lector que le
#                  toca (ninguno si la consulta declara `cortes = FALSE`) y la
#                  base activa (decide bajo qué base se leen las capas de un
#                  documento que no fija la suya);
#   de los demás   solo en modo "estricta": los segmentos con que el documento
#   bloques        cruza cada pregunta de esa base (`fuente$segmentos`), que arman
#                  la red entre estados (`.tablero_red_ejes`). En modo "aviso" no
#                  hay red y un bloque no depende de los otros.
# Lo que queda fuera (`posicion`, el tipo de gráfico, el resto de `aspecto`, `interaccion`,
# `animacion`, nombre e icono de la página, `identidad`, `tema`, `paletas`,
# `vistas`, `recorridos`, `revision`) no lo lee el resolver; el test
# test-dashboard-tablero-cache-clave.R lo comprueba comparando resultados y
# vigila que el motor no lea de `aspecto` un campo que la clave no tenga.
#
# Dónde viven: en memoria, en un entorno de este archivo indexado por sesión, y
# NO en el estado de sesión. Una clave de sesión censada `cache_stripped` exige
# que `.pulso_strip_caches` (project_pulso.R) la resetee al guardar (lo vigila
# test-session-schema.R); fuera del estado, la caché no llega a `state.rds` por
# construcción y no necesita ese reset. Tampoco marca el proyecto como
# modificado. Las entradas de sesiones que ya no existen se purgan al escribir, y
# cada grupo guarda como máximo `.TABLERO_CACHE_ENTRADAS_MAX` resultados (los
# más viejos se descartan).
#
# Invalidación:
#   - guardar el documento NO vacía los resultados: los que ya no corresponden
#     quedan bajo una clave que nadie vuelve a pedir. Sí vacía las familias de
#     estados (dashboard_tablero_entre_estados.R) cuando cambia algo que decide
#     cifras, porque sus claves no llevan los segmentos ni las escalas;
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
#   - `.tablero_cache_invalidar` vacía todo lo derivado de la sesión: resultados,
#     familias de estados y base preparada (dashboard_tablero_memo_base.R).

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

.TABLERO_CACHE_ENTRADAS_MAX <- 600L

# Del documento, lo que el resolver no lee. Todo lo demás entra en la clave, así
# que un campo nuevo del documento cambia la clave hasta que se decida aquí.
.TABLERO_CLAVE_DOCUMENTO_FUERA <- c("schema", "revision", "identidad", "tema", "paletas", "paginas", "vistas",
                                    "recorridos")
# Del bloque, lo que el resolver no lee; de `aspecto`, lo único que sí lee.
.TABLERO_CLAVE_BLOQUE_FUERA <- c("posicion", "aspecto", "interaccion", "animacion")
.TABLERO_CLAVE_ASPECTO <- c("codigo")

# Lo del documento que decide cifras, sin páginas ni bloques.
.tablero_cache_parte_documento <- function(documento) {
  # `cortes.comparar` solo dice qué ofrece "Comparar por"; no cambia ninguna cifra.
  if (is.list(documento$cortes)) documento$cortes["comparar"] <- NULL
  documento[sort(setdiff(names(documento), .TABLERO_CLAVE_DOCUMENTO_FUERA))]
}

# Lo del bloque que decide sus cifras. Del tipo solo cuenta si el bloque es la
# ficha técnica o un mapa (y cuál): entre los demás tipos el cálculo es el mismo.
.tablero_cache_parte_bloque <- function(bloque) {
  parte <- bloque[sort(setdiff(names(bloque), .TABLERO_CLAVE_BLOQUE_FUERA))]
  parte$tipo <- if (.tablero_es_ficha(bloque) || .tablero_geo_es_mapa(bloque)) bloque$tipo else "otro"
  aspecto <- bloque$aspecto %||% list()
  parte$aspecto <- aspecto[sort(intersect(names(aspecto), .TABLERO_CLAVE_ASPECTO))]
  parte
}

# Lo de la página que decide las cifras de sus bloques.
.tablero_cache_parte_pagina <- function(pagina) {
  list(filtro = pagina$filtro, base_datos = pagina$base_datos)
}

# Segmentos con que el documento cruza cada pregunta de una base, como los lee la red
# entre estados (`.tablero_fuente_con_documento`).
.tablero_cache_segmentos <- function(documento, base, info, activa) {
  proyectado <- .tablero_documento_de_base(documento, base, info, activa)
  segs <- .tablero_fuente_con_documento(list(base = base), proyectado)$segmentos
  segs <- lapply(segs, sort)
  segs[sort(names(segs))]
}

#' Clave de caché de cada bloque: solo lo que decide sus cifras
#'
#' La cabecera del archivo dice qué entra y dónde lo lee el motor.
#' @param documento Documento normalizado.
#' @param bloques Bloques a resolver.
#' @param grupo_de Grupo de cada bloque: su base o `comparar:<bases>`.
#' @param bases_de Bases de cada bloque (una, o las que compara).
#' @param corte Corte del lector ya declarado.
#' @param pagina_de Página de cada bloque, por id (`.tablero_paginas_por_bloque`).
#' @param activa Base activa.
#' @param info `.tablero_bases_info()`.
#' @return Vector de claves, una por bloque.
#' @keywords internal
.tablero_cache_claves <- function(documento, bloques, grupo_de, bases_de, corte, pagina_de, activa, info) {
  doc <- digest::digest(.tablero_cache_parte_documento(documento))
  estricta <- identical(documento$proteccion %||% TABLERO_PROTECCION_DEFECTO, "estricta")
  segmentos <- list()
  segmentos_de <- function(base) {
    if (is.null(segmentos[[base]])) segmentos[[base]] <<- list(.tablero_cache_segmentos(documento, base, info, activa))
    segmentos[[base]][[1]]
  }
  vapply(seq_along(bloques), function(i) {
    b <- bloques[[i]]
    corte_b <- if (!is.null(b$consulta) && isFALSE(b$consulta$cortes)) list() else corte
    digest::digest(list(
      documento = doc,
      pagina = .tablero_cache_parte_pagina(pagina_de[[b$id]]),
      bloque = .tablero_cache_parte_bloque(b),
      grupo = grupo_de[[i]],
      corte = corte_b,
      activa = activa,
      segmentos = if (estricta) lapply(stats::setNames(nm = sort(bases_de[[i]])), segmentos_de)))
  }, character(1))
}

#' Firma de todo lo del documento que decide cifras, de cualquier bloque
#'
#' Si no cambia entre dos guardados, las familias de estados siguen valiendo.
#' @keywords internal
.tablero_cache_firma_calculo <- function(documento) {
  digest::digest(list(
    .tablero_cache_parte_documento(documento),
    lapply(documento$paginas, function(p) {
      list(.tablero_cache_parte_pagina(p), lapply(p$bloques, .tablero_cache_parte_bloque))
    })))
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
  # Los resultados de claves que nadie vuelve a pedir no se acumulan sin tope.
  entradas <- utils::tail(entradas, .TABLERO_CACHE_ENTRADAS_MAX)
  todo <- .tablero_cache_estado[[sid]] %||% list()
  todo[[grupo]] <- list(firma = firma, entradas = entradas)
  assign(sid, todo, envir = .tablero_cache_estado)
  invisible(NULL)
}

#' Descarta todo lo derivado de la sesión: resultados, familias de estados y base preparada
#' @keywords internal
.tablero_cache_invalidar <- function(sid) {
  if (exists(sid, envir = .tablero_cache_estado, inherits = FALSE)) rm(list = sid, envir = .tablero_cache_estado)
  .tablero_ee_memoria_invalidar(sid)   # familias de estados (dashboard_tablero_entre_estados.R)
  .tablero_memo_invalidar(sid)         # base preparada (dashboard_tablero_memo_base.R)
  invisible(NULL)
}

#' Lo que se descarta al guardar el documento
#'
#' Los resultados de los bloques se quedan: su clave ya lleva lo que decide sus
#' cifras. Las familias de estados se vacían si entre el documento anterior y el
#' nuevo cambió algo que decide cifras.
#' @keywords internal
.tablero_cache_al_guardar <- function(sid, anterior, nuevo) {
  if (!identical(.tablero_cache_firma_calculo(anterior), .tablero_cache_firma_calculo(nuevo))) {
    .tablero_ee_memoria_invalidar(sid)
  }
  invisible(NULL)
}

# Bloques del documento por id, en el orden pedido. Un id que el documento no
# tiene es un error: no se descarta.
.tablero_bloques_por_id <- function(documento, ids) {
  # Un tablero sin bloques deja `todos` en NULL, y setNames() sobre NULL falla (500 en Publicación).
  todos <- unlist(lapply(documento$paginas, `[[`, "bloques"), recursive = FALSE) %||% list()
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
  if (is.null(ids)) {
    ids <- unlist(lapply(documento$paginas, function(p) vapply(p$bloques, `[[`, "", "id")), use.names = FALSE)
  }
  ids <- unique(as.character(ids))
  # Nada que resolver (tablero sin bloques): no hace falta base ni corte.
  if (!length(ids)) return(list(revision = documento$revision, resultados = list(), errores = list()))
  .tablero_exigir_calculable_documento(documento)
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
  claves <- .tablero_cache_claves(documento, bloques, grupo_de, bases_de, corte, pagina_de, activa, ctx$info)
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
