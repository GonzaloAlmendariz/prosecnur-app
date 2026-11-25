# Escenas en el paquete del tablero (contrato de escenas, sección 3; ADR 0151, enmienda
# del 2026-11-22).
#
#   datos/_recorridos/<recorrido>/<estado>.json
#       los gráficos propios del recorrido en cada estado declarado, con el mismo plan que
#       una página sin filtro fijo (`.tablero_paquete_plan`): el filtro en vivo del visor
#       funciona igual en ellos. Declara `{recorrido, corte, resultados: [{bloque, resultado}]}`.
#   datos/_recorridos/<recorrido>/escena~<escena>.json
#       "comparar por" de una escena: lo que pide cada gráfico comparado del encuadre con la
#       regla única, solo en el estado de la escena (el filtro de la escena más el de la
#       entrada), y los grupos que la regla enumeró. Declara
#       `{recorrido, escena, categorias_de_comparar, resultados: [{bloque, lado, comparar, via,
#       parte, corte, resultado}]}` (dashboard_tablero_paquete_comparar.R).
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

.tablero_paquete_escenas_carpeta <- function(recorrido) {
  file.path("datos", TABLERO_PAGINA_RESERVADA, .tablero_paquete_segmento(recorrido))
}

.tablero_paquete_escenas_archivo_comparar <- function(escena) {
  paste0("escena~", .tablero_paquete_segmento(escena), ".json")
}

#' Rutas de los archivos de escenas que el paquete escribirá (para el resumen previo)
#'
#' @param comparar Plan de las comparaciones (`.tablero_paquete_comparar_plan`), el mismo que
#'   usa el armado: así cuenta también las escenas de cada vía.
#' @keywords internal
.tablero_paquete_escenas_rutas <- function(documento, categorias, activa = NULL, comparar = list()) {
  graficos <- unlist(lapply(.tablero_paquete_escenas_plan(documento, categorias, activa), function(pl) {
    vapply(pl$archivos, function(a) file.path(.tablero_paquete_escenas_carpeta(pl$recorrido), a$nombre), "")
  }))
  # Y las comparaciones (dashboard_tablero_paquete_comparar.R) y las tarjetas de diferencias
  # (dashboard_tablero_paquete_diferencias.R).
  c(as.character(graficos), as.character(.tablero_paquete_comparar_rutas(comparar)),
    .tablero_paquete_diferencias_rutas(documento))
}

#' Escribe `datos/_recorridos/`: gráficos propios por estado, comparaciones por escena y
#' tarjetas de diferencias
#'
#' @param ctx Contexto con el documento de cálculo (`.tablero_documento_con_graficos`).
#' @param escribir Función `(x, ruta, clase)` del armado (escribe el JSON, su .js y lo registra).
#' @param tarjetas Tarjetas ya calculadas antes de crear la carpeta
#'   (`.tablero_paquete_diferencias_calcular`).
#' @param comparaciones Comparaciones ya calculadas antes de crear la carpeta
#'   (`.tablero_paquete_comparar_calcular`).
#' @return Número de archivos de datos escritos.
#' @keywords internal
.tablero_paquete_escenas_escribir <- function(ctx, documento, categorias, codigos, escribir, tarjetas = list(),
                                              comparaciones = list()) {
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
  n <- n + .tablero_paquete_comparar_escribir(comparaciones, escribir)   # dashboard_tablero_paquete_comparar.R
  n + .tablero_paquete_diferencias_escribir(tarjetas, escribir)
}
