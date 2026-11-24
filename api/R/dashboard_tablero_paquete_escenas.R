# Escenas en el paquete del tablero (contrato de escenas, sección 3; ADR 0151, enmienda
# del 2026-11-22).
#
#   datos/_recorridos/<recorrido>/<estado>.json
#       los gráficos propios del recorrido en cada estado declarado, con el mismo plan que
#       una página sin filtro fijo (`.tablero_paquete_plan`): el filtro en vivo del visor
#       funciona igual en ellos. Declara `{recorrido, corte, resultados: [{bloque, resultado}]}`.
#   datos/_recorridos/<recorrido>/escena~<escena>.json
#       "comparar por" de una escena: la consulta comparada (`.tablero_consulta_comparada`)
#       de cada bloque comparable del encuadre, solo en el estado de la escena (el filtro
#       de la escena más el de la entrada). Declara
#       `{recorrido, escena, resultados: [{bloque, lado, comparar, corte, resultado}]}`.
#   datos/_recorridos/<recorrido>/diferencias~<escena>.json
#       la tarjeta de diferencias guardada en la escena (dashboard_tablero_paquete_diferencias.R).
#
# `_recorridos` es un id de página reservado y `~` no entra en un id, así que ningún
# nombre choca con el de una página. Los bloques de página de una escena no piden nada
# nuevo: su filtro solo puede ser declarado y el plan de páginas ya trae cada estado.

#' Plan de los gráficos propios: por recorrido, su página de cálculo y sus archivos
#' @return Lista de `{recorrido, pagina, archivos, omitidos}`.
#' @keywords internal
.tablero_paquete_escenas_plan <- function(documento, categorias, activa = NULL) {
  out <- list()
  for (r in documento$recorridos %||% list()) {
    if (!length(r$graficos)) next
    pg <- .tablero_pagina_de_recorrido(r)   # dashboard_tablero_escenas.R
    d <- documento
    d$paginas <- list(pg)
    plan <- .tablero_paquete_plan(d, categorias, activa)   # dashboard_tablero_paquete.R
    out[[length(out) + 1L]] <- list(recorrido = r$id, pagina = pg, archivos = plan$paginas[[1]]$archivos,
                                    omitidos = plan$omitidos)
  }
  out
}

#' Comparaciones de las escenas: por escena con `estado.comparar`, cada entrada comparable
#'
#' @param documento Documento con los gráficos propios como páginas (`.tablero_documento_con_graficos`).
#' @return Lista de `{recorrido, escena, entradas = [{pagina, bloque, lado, comparar, corte, lector}]}`.
#' @keywords internal
.tablero_paquete_escenas_comparaciones <- function(documento, activa = NULL) {
  declaradas <- as.character(unlist(documento$cortes$variables))
  donde <- list()
  for (p in documento$paginas) for (b in p$bloques) donde[[b$id]] <- list(pagina = p, bloque = b)
  out <- list()
  for (r in documento$recorridos %||% list()) for (escena in r$pasos %||% list()) {
    comparar <- escena$estado$comparar
    if (is.null(comparar)) next
    entradas <- list()
    for (e in escena$encuadre$bloques) {
      x <- donde[[e$bloque]]
      if (is.null(x) || !.tablero_bloque_comparable(x$bloque)) next
      comparado <- x$bloque
      comparado$consulta <- .tablero_consulta_comparada(x$bloque$consulta, comparar)
      pares <- .tablero_filtros_del_lado(escena$estado$filtro, e$filtro)
      cb <- .tablero_visor_corte_del_bloque(comparado, x$pagina, pares,
                                            .tablero_territorio_del_bloque(documento, x$pagina, x$bloque, activa))
      aplica <- .tablero_visor_ordenar_corte(cb$aplica, declaradas)
      fijos <- vapply(cb$fijos, `[[`, "", "variable")
      entradas[[length(entradas) + 1L]] <- list(pagina = x$pagina, bloque = comparado, lado = e$lado, comparar = comparar,
                                                corte = aplica, lector = Filter(function(f) !f$variable %in% fijos, aplica))
    }
    if (length(entradas)) out[[length(out) + 1L]] <- list(recorrido = r$id, escena = escena$id, entradas = entradas)
  }
  out
}

.tablero_paquete_escenas_carpeta <- function(recorrido) {
  file.path("datos", TABLERO_PAGINA_RESERVADA, .tablero_paquete_segmento(recorrido))
}

.tablero_paquete_escenas_archivo_comparar <- function(escena) {
  paste0("escena~", .tablero_paquete_segmento(escena), ".json")
}

#' Rutas de los archivos de escenas que el paquete escribirá (para el resumen previo)
#' @keywords internal
.tablero_paquete_escenas_rutas <- function(documento, categorias, activa = NULL) {
  graficos <- unlist(lapply(.tablero_paquete_escenas_plan(documento, categorias, activa), function(pl) {
    vapply(pl$archivos, function(a) file.path(.tablero_paquete_escenas_carpeta(pl$recorrido), a$nombre), "")
  }))
  comparar <- vapply(.tablero_paquete_escenas_comparaciones(.tablero_documento_con_graficos(documento), activa),
                     function(cm) file.path(.tablero_paquete_escenas_carpeta(cm$recorrido),
                                            .tablero_paquete_escenas_archivo_comparar(cm$escena)), "")
  # Y las tarjetas de diferencias (dashboard_tablero_paquete_diferencias.R).
  c(as.character(graficos), comparar, .tablero_paquete_diferencias_rutas(documento))
}

#' Escribe `datos/_recorridos/`: gráficos propios por estado, comparaciones por escena y
#' tarjetas de diferencias
#'
#' @param ctx Contexto con el documento de cálculo (`.tablero_documento_con_graficos`).
#' @param escribir Función `(x, ruta, clase)` del armado (escribe el JSON, su .js y lo registra).
#' @param tarjetas Tarjetas ya calculadas antes de crear la carpeta
#'   (`.tablero_paquete_diferencias_calcular`).
#' @return Número de archivos de datos escritos.
#' @keywords internal
.tablero_paquete_escenas_escribir <- function(ctx, documento, categorias, codigos, escribir, tarjetas = list()) {
  activa <- .tablero_ctx_activa(ctx)
  n <- 0L
  preparar <- function(res, orden) {
    res <- .tablero_paquete_sanear(res[intersect(orden, names(res))])
    lapply(res, .tablero_paquete_resultado_codificado, codigos = codigos)   # dashboard_tablero_paquete_bases.R
  }
  for (pl in .tablero_paquete_escenas_plan(documento, categorias, activa)) {
    orden <- vapply(pl$pagina$bloques, `[[`, "", "id")
    for (a in pl$archivos) {
      res <- list()
      for (g in a$grupos) {
        bloques <- Filter(function(b) b$id %in% g$bloques, pl$pagina$bloques)
        res <- c(res, .tablero_paquete_resolver_archivo(ctx, pl$pagina, bloques, g$lector))
      }
      res <- preparar(res, orden)
      escribir(list(recorrido = pl$recorrido, corte = a$corte,
                    resultados = lapply(names(res), function(id) list(bloque = id, resultado = res[[id]]))),
               file.path(.tablero_paquete_escenas_carpeta(pl$recorrido), a$nombre), "datos")
      n <- n + 1L
    }
  }
  for (cm in .tablero_paquete_escenas_comparaciones(.tablero_documento_con_graficos(documento), activa)) {
    resultados <- lapply(cm$entradas, function(en) {
      r <- .tablero_paquete_resolver_archivo(ctx, en$pagina, list(en$bloque), en$lector)[[en$bloque$id]]
      list(bloque = en$bloque$id, lado = en$lado, comparar = en$comparar, corte = en$corte,
           resultado = .tablero_paquete_resultado_codificado(.tablero_paquete_sanear_resultado(r), codigos))
    })
    escribir(list(recorrido = cm$recorrido, escena = cm$escena, resultados = resultados),
             file.path(.tablero_paquete_escenas_carpeta(cm$recorrido), .tablero_paquete_escenas_archivo_comparar(cm$escena)),
             "datos")
    n <- n + 1L
  }
  n + .tablero_paquete_diferencias_escribir(tarjetas, escribir)
}
