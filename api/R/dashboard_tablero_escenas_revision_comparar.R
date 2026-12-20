# Avisos de "comparar por" de una escena contra la base (contrato comparar-guardar-publicar,
# 4.4). Lo llama `.tablero_escena_avisos` (dashboard_tablero_escenas_revision.R); el efecto de
# cada aviso en el armado está en dashboard_tablero_recorridos.R.
#
# Con la regla única de comparar (dashboard_tablero_escenas_comparar.R):
#   comparar_sin_bloque        ningún bloque del encuadre se puede comparar.
#   comparar_no_aplica         la pregunta de comparar está excluida en la base del bloque, no
#                              está, no es de respuesta única o el bloque es de una base donde no se
#                              cruza (`activa`: las bases con cruce, `.tablero_bases_con_cruce`); o
#                              la regla da una causa del documento: misma, estricta o
#                              mapa_sin_declarar. Vale para toda vía.
#   comparar_fuera_del_tope    alguna de las consultas que la vía pide suma más de dos preguntas
#                              entre sus filtros fijos, los de la escena y su segmento.
#   comparar_grupos_no_aplica  un grupo guardado en la entrada no es una categoría de la pregunta
#                              de comparar en la base del bloque (instrumento y valores observados).
# Los grupos sin casos (`sin_grupos`, `un_grupo`) dependen de los datos: no son aviso, se publican
# y el visor dice lo mismo que la app. El filtro sobre la pregunta de comparar y el filtro fijo de
# un gráfico que se pide grupo por grupo tampoco: se dibujan sin comparar, con su causa.

.TABLERO_CAUSAS_DEL_DOCUMENTO <- c("misma", "estricta", "mapa_sin_declarar")

# Consultas que pide la vía de un bloque, como bloques, sin mirar si caben ni contar grupos: el
# gráfico comparado (cruce), un grupo cualquiera (grupos), cada ítem del cruce y un grupo de la
# fila (items) o el gráfico partido por la pregunta de comparar (paneles o sustitución: la
# sustitución es la que siempre queda). Un mapa no pide consultas nuevas.
.tablero_comparar_partes_previstas <- function(b, comparar) {
  via <- .tablero_via_de_comparar(b)
  q <- b$consulta
  como <- function(consulta) { x <- b; x$consulta <- consulta; x }
  grupo <- function(consulta) como(.tablero_consulta_del_grupo(consulta, comparar, "_"))
  switch(via %||% "ninguna",
    cruce = list(como(.tablero_consulta_comparada(q, comparar))),
    grupos = list(grupo(q)),
    items = {
      items <- q$items %||% list()
      del_cruce <- Filter(.tablero_item_por_cruce, items)
      por_grupo <- Filter(Negate(.tablero_item_por_cruce), items)
      solo_esos <- q
      solo_esos$items <- por_grupo
      c(lapply(del_cruce, function(it) como(.tablero_consulta_del_item(q, it, comparar))),
        if (length(por_grupo)) list(grupo(solo_esos)))
    },
    paneles_o_sustitucion = list(como(.tablero_consulta_sustituida(q, comparar))),
    list())
}

# Preguntas que suma una consulta entre sus filtros fijos y los de la escena, sin la de comparar,
# y si con su segmento pasa el tope.
.tablero_comparar_tope_de <- function(parte, pagina, pares, territorio, comparar) {
  fijos <- vapply(.tablero_visor_fijos(parte, pagina, territorio), `[[`, "", "variable")
  propias <- .tablero_visor_propias(parte, territorio)
  lector <- if (isFALSE(parte$consulta$cortes)) character(0) else vapply(pares, `[[`, "", "variable")
  vars <- unique(c(fijos, setdiff(lector, propias)))
  segmento <- .tablero_visor_segmento(parte)
  list(fuera = length(vars) + length(segmento) > TABLERO_TOPE_VARIABLES,
       otras = setdiff(unique(c(vars, segmento)), comparar))
}

.tablero_comparar_aviso_no_aplica <- function(comparar, b, e, motivo) {
  causa <- switch(motivo,
    excluida = sprintf("'%s' está entre las preguntas excluidas de la base del bloque '%s'", comparar, b$id),
    no_esta = sprintf("'%s' no es una pregunta de la base del bloque '%s'", comparar, b$id),
    no_es_unica = sprintf("'%s' no es una pregunta de respuesta única", comparar),
    cruce_fuera_de_la_activa = sprintf("el bloque '%s' es de una base de repeats que no es la activa, y ahí los cruces no se calculan", b$id),
    misma = sprintf("el bloque '%s' ya está partido por esa pregunta", b$id),
    estricta = sprintf("con la protección estricta el bloque '%s' no se pide grupo por grupo", b$id),
    mapa_sin_declarar = sprintf("el mapa '%s' necesita '%s' entre los filtros declarados del tablero", b$id, comparar))
  .tablero_recorridos_aviso("comparar_no_aplica",   # dashboard_tablero_recorridos.R
    sprintf("La escena compara por '%s', pero %s.", comparar, causa),
    campo = "estado.comparar", bloque = b$id, lado = e$lado, valor = comparar, motivo = motivo)
}

#' Avisos de "comparar por" de una entrada que se compara
#'
#' @param lado Lo que la revisión sabe del bloque: `list(bloque, pagina, base, ...)`.
#' @param pares Filtro de la escena más el de la entrada.
#' @param documento Documento (protección y cortes declarados).
#' @keywords internal
.tablero_escena_avisos_comparar <- function(comparar, e, lado, pares, por_var, territorio, varias, activa,
                                            excluidas = character(0), documento = NULL) {
  b <- lado$bloque
  info <- por_var[[comparar]]
  motivo <- if (comparar %in% excluidas) "excluida"
            else if (is.null(info)) "no_esta"
            else if (!isTRUE(info$sirve_como_corte)) "no_es_unica"
            else if (varias && !lado$base %in% activa) "cruce_fuera_de_la_activa"
            else NULL
  avisos <- list()
  if (!is.null(motivo)) return(list(.tablero_comparar_aviso_no_aplica(comparar, b, e, motivo)))
  # Grupos guardados que la pregunta ya no tiene: detienen el armado, nunca se descartan en silencio.
  validos <- unique(c(vapply(info$categorias %||% list(), function(o) as.character(o$codigo), ""),
                      vapply(info$opciones %||% list(), function(o) as.character(o$codigo), "")))
  for (cod in setdiff(as.character(unlist(e$comparar_grupos)), validos)) {
    avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("comparar_grupos_no_aplica",
      sprintf("El gráfico '%s' compara los grupos guardados, pero '%s' no es una categoría de '%s' en su base.",
              b$id, cod, comparar),
      campo = "encuadre.bloques.comparar_grupos", bloque = b$id, lado = e$lado, valor = cod, motivo = "codigo_no_esta")
  }
  pedido <- .tablero_escena_pedido_comparado(b, lado$pagina, comparar, pares, e$comparar_grupos,
                                             proteccion = documento$proteccion %||% TABLERO_PROTECCION_DEFECTO,
                                             cortes = documento$cortes,
                                             grupos_de = function(v, corte) por_var[[v]]$categorias,
                                             territorio = territorio)
  tipo <- pedido$causa$tipo
  if (!is.null(tipo) && tipo %in% .TABLERO_CAUSAS_DEL_DOCUMENTO) {
    return(c(avisos, list(.tablero_comparar_aviso_no_aplica(comparar, b, e, tipo))))
  }
  for (parte in .tablero_comparar_partes_previstas(b, comparar)) {
    t <- .tablero_comparar_tope_de(parte, lado$pagina, pares, territorio, comparar)
    if (!t$fuera) next
    n <- length(t$otras)
    avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("comparar_fuera_del_tope",
      sprintf("El bloque '%s' ya suma %d %s entre sus filtros, su segmento y los de la escena: no admite además comparar por '%s'.",
              b$id, n, if (n == 1L) "pregunta" else "preguntas", comparar),
      campo = "estado.comparar", bloque = b$id, lado = e$lado, valor = comparar, variables = as.list(t$otras))
    break
  }
  avisos
}

#' Avisos de "comparar por" de la escena: el de una escena sin bloque comparable y los de cada entrada
#' @keywords internal
.tablero_escena_avisos_comparar_escena <- function(escena, bloques, por_var, documento, varias, activa) {
  comparar <- escena$estado$comparar
  if (is.null(comparar)) return(list())
  entradas <- Filter(function(e) !is.null(bloques[[e$bloque]]) && .tablero_bloque_comparable(bloques[[e$bloque]]$bloque),
                     escena$encuadre$bloques)
  if (!length(entradas)) {
    return(list(.tablero_recorridos_aviso("comparar_sin_bloque",
      sprintf("La escena compara por '%s', pero ningún bloque del encuadre se puede comparar.", comparar),
      campo = "estado.comparar", valor = comparar)))
  }
  avisos <- list()
  for (e in entradas) {
    l <- bloques[[e$bloque]]
    doc <- l$documento %||% documento
    avisos <- c(avisos, .tablero_escena_avisos_comparar(comparar, e, l, .tablero_filtros_del_lado(escena$estado$filtro, e$filtro),
                                                        l$por_var %||% por_var, doc$territorio, varias, activa,
                                                        .tablero_excluidas_de(doc), documento))
  }
  avisos
}
