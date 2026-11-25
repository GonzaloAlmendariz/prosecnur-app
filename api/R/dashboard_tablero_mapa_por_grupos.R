# Un mapa comparado por una pregunta en un solo pedido (POST /api/dashboard/tablero/mapa/grupos;
# segunda prueba con un estudio real, hueco "un mapa no se compara con más de 3 grupos").
#
# El motor no pone ese tope: la regla de comparar (`.tablero_escena_pedido_comparado`,
# dashboard_tablero_escenas_comparar.R) elige hasta TABLERO_MAX_GRUPOS_COMPARAR (12) grupos y el
# paquete lee el mapa de cada uno de los estados de página. El tope de 3 sale de la app: en vivo,
# cada grupo es una carga de página propia y una escena tiene a lo más `MAX_GRUPOS_DE_CARGA` (4)
# cargas, una de las cuales ya usa la escena (escenas/fuente.ts, escenas/entradas.ts).
#
# Este pedido entrega el mapa de todos los grupos de una vez, con la misma regla y el mismo
# cálculo que el paquete:
#   - qué grupos y por qué no se compara: `.tablero_escena_pedido_comparado`, vía "mapas" (grupos
#     con casos en el corte del bloque, los guardados si dejan dos o más, los 12 de mayor base si
#     hay más). Las causas son las del paquete: misma, filtro, estricta, mapa_sin_declarar,
#     sin_grupos, un_grupo; y el motivo, si el bloque no se compara (`tipo` si no es un mapa).
#   - la cifra de cada grupo: el resultado del bloque con el filtro del grupo
#     (`.tablero_resolver_documento`, con su caché), que es el estado de página que lee el paquete.
#     Nivel: el área dentro del grupo; base de cada área, la de su columna con ese filtro.
#
# Entrada: `{bloque, comparar, corte?, grupos?}`. `bloque` es un mapa de una página del documento
# guardado (los gráficos propios de un recorrido no se piden por id); `comparar`, la pregunta; `corte`,
# el filtro de la escena (hasta dos pares); `grupos`, los códigos guardados en la entrada.
# Salida: `{bloque, comparar, via, motivo, causa, elegidos, sin_casos, con_casos, grupos}`; cada grupo
# `{codigo, etiqueta, n, corte, resultado}`, con `resultado` el de un mapa (con `territorio`). Con
# motivo o causa, `grupos` va vacío.

.tablero_mapa_grupos_entrada <- function(body) {
  .tablero_body_campos(body, c("bloque", "comparar", "corte", "grupos"))   # router_dashboard_tablero.R
  texto <- function(x) is.character(x) && length(x) == 1L && !is.na(x) && nzchar(trimws(x))
  for (k in c("bloque", "comparar")) {
    if (!texto(body[[k]])) {
      stop_api(400, "E_BAD_REQUEST", sprintf("Falta '%s': el pedido nombra el mapa y la pregunta de comparar.", k),
               details = list(campo = k))
    }
  }
  grupos <- body$grupos
  if (!is.null(grupos) && (!is.list(grupos) || !all(vapply(grupos, texto, logical(1))))) {
    stop_api(400, "E_BAD_REQUEST", "'grupos' debe ser una lista de códigos.", details = list(campo = "grupos"))
  }
  list(bloque = trimws(body$bloque), comparar = trimws(body$comparar), corte = body$corte,
       grupos = if (is.null(grupos)) NULL else vapply(grupos, as.character, character(1)))
}

#' El mapa de un bloque partido por una pregunta: un resultado por grupo (forma en la cabecera)
#' @param entrada Salida de `.tablero_mapa_grupos_entrada`.
#' @keywords internal
.tablero_mapa_por_grupos <- function(sid, entrada) {
  ctx <- .tablero_ctx(sid)
  documento <- ctx$documento
  b <- .tablero_bloques_por_id(documento, entrada$bloque)[[1]]   # dashboard_tablero_cache.R: 404 si no existe
  pagina <- .tablero_paginas_por_bloque(documento)[[b$id]]
  out <- list(bloque = b$id, comparar = entrada$comparar, via = NULL, motivo = NULL, causa = NULL,
              elegidos = list(), sin_casos = list(), con_casos = NULL, grupos = list())
  if (!.tablero_geo_es_mapa(b)) {
    out$motivo <- "tipo"
    return(out)
  }
  corte <- .tablero_corte_forma(entrada$corte)   # dashboard_tablero_resolver.R
  activa <- .tablero_ctx_activa(ctx)
  base <- .tablero_base_de_bloque(documento, pagina, b, activa)
  enumerar <- .tablero_paquete_comparar_enumerador(ctx, base)   # dashboard_tablero_paquete_comparar.R
  pedido <- .tablero_escena_pedido_comparado(
    b, pagina, entrada$comparar, corte, entrada$grupos,
    proteccion = documento$proteccion %||% TABLERO_PROTECCION_DEFECTO, cortes = documento$cortes,
    grupos_de = enumerar, territorio = .tablero_territorio_del_bloque(documento, pagina, b, activa))
  out[c("via", "motivo", "causa")] <- list(pedido$via, pedido$motivo, pedido$causa)
  if (!is.null(pedido$motivo) || !is.null(pedido$causa)) return(out)
  categorias <- enumerar(entrada$comparar, pedido$corte_de_grupos)
  por_codigo <- stats::setNames(categorias, vapply(categorias, function(g) as.character(g$codigo), ""))
  out$elegidos <- as.list(pedido$elegidos)
  out$sin_casos <- as.list(pedido$sin_casos)
  out$con_casos <- as.integer(pedido$con_casos)
  out$grupos <- lapply(pedido$partes, function(p) {
    g <- por_codigo[[p$parte]]
    r <- .tablero_resolver_documento(sid, b$id, p$corte)$resultados[[b$id]]
    list(codigo = p$parte, etiqueta = .tablero_comparar_etiqueta(g), n = as.integer(g$n %||% NA_integer_),
         corte = p$corte, resultado = r)
  })
  out
}
