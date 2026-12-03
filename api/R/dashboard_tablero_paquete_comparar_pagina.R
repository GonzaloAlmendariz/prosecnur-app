# "Comparar por" del lector en el tablero publicado (ADR 0151, enmienda del 2026-11-27, segunda).
#
#   datos/_comparar/<pagina>+<variable>.json
#     {pagina, comparar, corte: [], resultados: [{bloque, resultado}]}
#
# El visor no calcula: por cada página y cada pregunta que el lector puede elegir en "Comparar por",
# el paquete trae ya calculadas las cifras de cada bloque que se compara por el cruce, sin filtro del
# lector. Es lo que la Vista previa pide al motor (`vista/compararEnLaPagina.ts`, `planDeComparar`):
#
#   - Qué preguntas: las declaradas como filtro del lector que el analista ofrece para comparar
#     (`cortes.comparar`; sin la clave, todas las de `cortes.variables`) que sirven como corte y
#     tienen al menos dos grupos con casos en la base del bloque (`.tablero_paquete_comparar_enumerador`,
#     la misma cuenta que `GET /fuente`).
#   - Qué bloques: los de vía "cruce" (`.tablero_via_de_comparar`) en la base activa. La consulta partida sale de la regla
#     única (`.tablero_escena_pedido_comparado`, port de `pedidoComparado`) sin enumerar grupos, como la
#     Vista previa: el cruce elige con sus bases. Una causa (la misma pregunta, un filtro fijo por ella,
#     una consulta que ya no cabe) deja el bloque fuera del archivo, y el visor lo dibuja sin comparar.
#   - Qué cifras: las de `.tablero_paquete_resolver_archivo`, la misma función que los estados de página,
#     con su mínimo de casos y su supresión complementaria de cruce.
#
# Solo sin filtro del lector: con filtros, el número de archivos sería estados por preguntas por páginas
# (con cinco filtros cruzados, 231 estados por pregunta). Sin filtro son páginas por preguntas.
#
# El resumen previo de Publicación (`.tablero_publicar_resumen`, dashboard_tablero_publicar.R) cuenta estos
# archivos con el mismo plan; su peso se estima como el de cualquier otro archivo de datos.
#
# Los archivos van con la clase "comparar" en `indice.archivos`; el visor descubre las preguntas que se
# ofrecen por sus rutas. Un paquete sin estos archivos no ofrece "Comparar por".

# Carpeta aparte: las de cada página guardan solo sus estados. "+" no sale de `.tablero_paquete_segmento`,
# así que separa la página de la pregunta sin ambigüedad.
TABLERO_PAQUETE_COMPARAR_CARPETA <- "_comparar"

#' Ruta del archivo de una página comparada por una pregunta
#' @keywords internal
.tablero_paquete_comparar_pagina_ruta <- function(pagina, variable) {
  file.path("datos", TABLERO_PAQUETE_COMPARAR_CARPETA,
            paste0(.tablero_paquete_segmento(pagina), "+", .tablero_paquete_segmento(variable), ".json"))
}

#' Plan de "Comparar por" del lector: por página y pregunta, la consulta partida de cada bloque
#'
#' @return Lista de `{pagina, comparar, ruta, partes = [{bloque, lector}]}`, solo con las combinaciones
#'   que tienen al menos un bloque comparado, en el orden de las páginas y de `cortes.variables`.
#' @keywords internal
.tablero_paquete_comparar_pagina_plan <- function(ctx, documento) {
  declaradas <- .tablero_cortes_para_comparar(documento$cortes)
  if (!length(declaradas)) return(list())
  activa <- .tablero_ctx_activa(ctx)
  enumeradores <- list()
  ofrece <- function(base, variable) {
    k <- paste0("base:", base %||% "")
    if (is.null(enumeradores[[k]])) enumeradores[[k]] <<- .tablero_paquete_comparar_enumerador(ctx, base)
    cats <- enumeradores[[k]](variable, list())
    !is.null(cats) && sum(vapply(cats, function(c) as.numeric(c$n %||% 0) > 0, logical(1))) >= 2L
  }
  out <- list()
  for (p in documento$paginas) for (v in declaradas) {
    partes <- list()
    for (b in p$bloques) {
      if (!identical(.tablero_via_de_comparar(b), "cruce")) next
      base <- .tablero_base_de_bloque(documento, p, b, activa)
      if (!is.null(base) && is.na(base)) next
      # Fuera de la base activa no se compara: los cruces se calculan solo en ella.
      if (!is.null(base) && !is.null(activa) && !identical(base, activa)) next
      if (!ofrece(base, v)) next
      territorio <- .tablero_territorio_del_bloque(documento, p, b, activa)
      # Sin enumerar grupos, como la Vista previa (`pedidos: null`): en la vía cruce "estricta" solo
      # salta la cuenta de grupos; las causas y la consulta partida son las de la regla única.
      pedido <- .tablero_escena_pedido_comparado(b, p, v, list(), NULL, proteccion = "estricta",
                                                 cortes = documento$cortes, territorio = territorio)
      parte <- Find(function(x) !is.null(x$consulta), pedido$partes %||% list())
      if (is.null(parte)) next
      cb <- .tablero_comparar_cabe(parte$bloque, p, list(), territorio)
      if (!isTRUE(cb$cabe)) next
      partes[[length(partes) + 1L]] <- list(bloque = parte$bloque, lector = cb$lector)
    }
    if (!length(partes)) next
    out[[length(out) + 1L]] <- list(pagina = p, comparar = v, partes = partes,
                                    ruta = .tablero_paquete_comparar_pagina_ruta(p$id, v))
  }
  out
}

#' Calcula en memoria cada archivo del plan
#'
#' Un error del motor (`api_error`) en una consulta detiene el armado con su código, como los
#' estados de página: un bloque que en la Vista previa compara no se publica callado sin comparar.
#' @return Lista de `{ruta, contenido = {pagina, comparar, corte, resultados}}`.
#' @keywords internal
.tablero_paquete_comparar_pagina_calcular <- function(ctx, documento, codigos) {
  lapply(.tablero_paquete_comparar_pagina_plan(ctx, documento), function(cm) {
    resultados <- lapply(cm$partes, function(x) {
      r <- .tablero_paquete_resolver_archivo(ctx, cm$pagina, list(x$bloque), x$lector)[[x$bloque$id]]
      list(bloque = x$bloque$id,
           resultado = .tablero_paquete_resultado_codificado(.tablero_paquete_sanear_resultado(r), codigos))
    })
    list(ruta = cm$ruta,
         contenido = list(pagina = cm$pagina$id, comparar = cm$comparar, corte = list(), resultados = resultados))
  })
}

#' Escribe los archivos ya calculados con la clase "comparar"
#' @return Número de archivos escritos.
#' @keywords internal
.tablero_paquete_comparar_pagina_escribir <- function(comparadas, escribir) {
  for (cm in comparadas) escribir(cm$contenido, cm$ruta, "comparar")
  length(comparadas)
}
