# "Comparar por" de una escena: qué se pide de cada gráfico comparado (contrato
# comparar-guardar-publicar, secciones 3 y 4; ADR 0151, enmienda del 2026-11-24, tercera).
#
# Una sola regla decide qué se compara, en vivo, en el guion y en el publicado: la de
# responder en vivo (`consultaComparada.ts`, `pedidoComparado.ts`). Este archivo es su
# gemela en R. Solo cambia de dónde salen las cifras: del motor en la app, del paquete en
# el visor. Aquí no se calcula ninguna cifra ni se decide la forma (la forma depende de la
# caja en unidades de lámina, que R no conoce).
#
# Vías (`.tablero_via_de_comparar`):
#   cruce                  la consulta partida por la pregunta de comparar (C, CB, P): una parte
#   grupos                 la consulta una vez por grupo, con el filtro del grupo (F)
#   items                  una fila de cifras: cada ítem de porcentaje o promedio por su cruce, y
#                          sus medias y conteos grupo por grupo (M1)
#   mapas                  el mapa o las áreas, leídos de los estados de página con el grupo como
#                          filtro declarado (no se pide nada nuevo)
#   paneles_o_sustitucion  un cruce o un mapa de calor: con pocos grupos y segmentos, en paneles
#                          (F); si no, partido por la pregunta de comparar en lugar de la suya
#
# Grupos: los que tienen casos con el corte de la escena (`grupos_de`, la misma enumeración
# que `GET /fuente` y `categorias_de_comparar`). Con más de 12, los 12 de mayor base por casos
# sin ponderar, en el orden del cuestionario y con el empate a favor del que va antes; nunca
# por su cifra. Los guardados en la entrada (`comparar_grupos`) mandan si dejan dos o más con
# casos. En protección estricta no se enumeran grupos (contrato, sección 8).
#
# Causas (`CausaSinComparar` de porPartes.ts): primero las del documento (misma, filtro sobre
# la pregunta de comparar, estricta, filtro fijo del bloque, no cabe, mapa_sin_declarar);
# después las de los datos (sin_grupos, un_grupo). El fixture compartido
# `fixtures/tablero/escenas-pedidos-comparados.json` fija la regla en los dos lados.

# Tope de grupos por gráfico comparado (`MAX_GRUPOS` de formaComparada.ts). Es el mismo
# tope de partes de una consulta (`TABLERO_MAX_PARTES`, dashboard_tablero_resolver_partes.R);
# test-dashboard-tablero-escenas-comparar.R comprueba que no se separen.
TABLERO_MAX_GRUPOS_COMPARAR <- 12L

TABLERO_VIAS_COMPARAR <- c("cruce", "grupos", "items", "mapas", "paneles_o_sustitucion")
TABLERO_CAUSAS_SIN_COMPARAR <- c("filtro", "estricta", "sin_grupos", "un_grupo", "misma", "mapa_sin_declarar")

# Varias preguntas que se comparan: la escala de varias preguntas (batería), el radar y la
# tabla, de frecuencia o promedio.
.TABLERO_COMPARAR_VARIAS_TIPOS <- c("escala", "radar", "tabla")
.TABLERO_COMPARAR_VARIAS_MEDIDAS <- c("frecuencia", "promedio")
.TABLERO_COMPARAR_MEDIDAS_ITEM <- c("frecuencia", "multiple", "promedio")

# --- Qué se compara y por qué vía --------------------------------------------------------

# La regla de una pregunta (la de hoy): el motivo o NULL. No mira comparar_bases (lo mira
# antes `.tablero_motivo_sin_comparar`).
.tablero_comparar_motivo_simple <- function(b) {
  q <- b$consulta
  if (b$tipo %in% TABLERO_TIPOS_MAPA) return("tipo")
  if (!is.null(q$cruce)) return("con_segmento")
  if (!isTRUE(q$medida %in% .TABLERO_MEDIDAS_COMPARABLES)) return("medida")
  if (length(q$variables) != 1L) return("varias_preguntas")
  if (length(q$items %||% list())) return("con_items")
  NULL
}

# La regla de varias preguntas: batería, radar y tabla sin ítems pasan a cruce.
.tablero_comparar_motivo_cruce <- function(b) {
  motivo <- .tablero_comparar_motivo_simple(b)
  q <- b$consulta
  if (!identical(motivo, "varias_preguntas")) return(motivo)
  if (!b$tipo %in% .TABLERO_COMPARAR_VARIAS_TIPOS || !isTRUE(q$medida %in% .TABLERO_COMPARAR_VARIAS_MEDIDAS) ||
      length(q$variables) < 2L) return(motivo)
  if (length(q$items %||% list())) return("con_items")
  NULL
}

#' ¿El ítem de una fila de cifras sale del cruce? Porcentaje o promedio de una pregunta
#' (`itemPorCruce` de consultaComparada.ts). Si no, se pide grupo por grupo.
#' @keywords internal
.tablero_item_por_cruce <- function(it) {
  isTRUE(it$medida %in% .TABLERO_COMPARAR_MEDIDAS_ITEM) && length(it$variables %||% list()) == 1L
}

#' De dónde salen las cifras de cada grupo (`viaEnVivo`); NULL si el bloque no se compara
#' @keywords internal
.tablero_via_de_comparar <- function(b) {
  q <- b$consulta
  if (is.null(q) || b$tipo %in% .tablero_tipos_sin_datos() || length(q$comparar_bases %||% list())) return(NULL)
  if (is.null(.tablero_comparar_motivo_cruce(b))) return("cruce")
  items <- q$items %||% list()
  sin_segmento <- is.null(q$cruce)
  if (b$tipo %in% TABLERO_TIPOS_MAPA) return(if (sin_segmento && !length(items)) "mapas" else NULL)
  if (b$tipo %in% c("cruce", "mapa_calor") && !sin_segmento && !length(items)) return("paneles_o_sustitucion")
  if (b$tipo %in% c("lineas", "dispersion") && !sin_segmento && !length(items)) return("grupos")
  if (identical(b$tipo, "fila_cifras") && length(items)) {
    return(if (any(vapply(items, .tablero_item_por_cruce, logical(1)))) "items" else "grupos")
  }
  if (b$tipo %in% c("cifra", "hallazgo") && isTRUE(q$medida %in% c("media", "mediana", "conteo")) && sin_segmento &&
      length(q$variables) <= 1L && !length(items)) return("grupos")
  NULL
}

#' Por qué un bloque de la escena se dibuja sin comparar; NULL si se compara
#'
#' Vocabulario de `MotivoSinComparar`: sin_consulta, tipo, medida, varias_preguntas,
#' con_segmento, con_items, compara_bases. Un bloque que compara bases lo dice antes que su
#' medida: no se compara por ninguna vía (contrato, sección 8).
#' @keywords internal
.tablero_motivo_sin_comparar <- function(b) {
  q <- b$consulta
  if (is.null(q)) return("sin_consulta")
  if (b$tipo %in% .tablero_tipos_sin_datos()) return("tipo")
  if (length(q$comparar_bases %||% list())) return("compara_bases")
  if (!is.null(.tablero_via_de_comparar(b))) return(NULL)
  .tablero_comparar_motivo_cruce(b)
}

# --- Consultas de cada parte -------------------------------------------------------------

#' La consulta de un grupo (F): la del gráfico con el filtro del grupo, sin comparar con el total
#' @keywords internal
.tablero_consulta_del_grupo <- function(consulta, comparar, codigo) {
  q <- consulta
  q$filtro <- list(variable = comparar, codigo = codigo)
  q$comparar_total <- FALSE
  q
}

#' La consulta de un ítem de una fila de cifras partida por la pregunta de comparar
#' @keywords internal
.tablero_consulta_del_item <- function(consulta, item, comparar) {
  q <- consulta
  q$medida <- if (identical(item$medida, "promedio")) "promedio" else "cruce"
  q["variables"] <- list(item$variables %||% list())
  q["cruce"] <- list(comparar)
  q["items"] <- list(list())
  q$comparar_total <- FALSE
  q
}

#' Un cruce o un mapa de calor partido por la pregunta de comparar en lugar de la suya
#' @keywords internal
.tablero_consulta_sustituida <- function(consulta, comparar) {
  q <- consulta
  q["cruce"] <- list(comparar)
  q$comparar_total <- FALSE
  q
}

# --- Grupos ----------------------------------------------------------------------------

.tablero_comparar_etiqueta <- function(g) {
  et <- g$etiqueta
  et <- if (is.null(et) || (length(et) == 1L && is.na(et))) "" else trimws(as.character(et))
  if (nzchar(et)) et else as.character(g$codigo)
}

#' Los grupos que se piden (`gruposElegidos` y `gruposQueSePiden`)
#'
#' @param categorias Lista `[{codigo, etiqueta, n}]` en el orden del cuestionario, contada con
#'   el corte de la escena. `n`: casos sin ponderar con peso mayor que 0; nivel, la categoría.
#' @param pedidos Códigos guardados en la entrada (`comparar_grupos`) o NULL.
#' @return `list(elegidos, etiquetas, sin_casos, con_casos)`: códigos en el orden del cuestionario.
#' @keywords internal
.tablero_grupos_elegidos <- function(categorias, pedidos = NULL) {
  codigos <- vapply(categorias, function(g) as.character(g$codigo), "")
  n <- vapply(categorias, function(g) as.numeric(g$n %||% 0), 0)
  etiquetas <- vapply(categorias, .tablero_comparar_etiqueta, "")
  con <- which(n > 0)
  dentro <- con
  pedidos <- as.character(unlist(pedidos))
  guardados <- con[codigos[con] %in% pedidos]
  if (length(pedidos) && length(guardados) >= 2L) {
    dentro <- utils::head(guardados, TABLERO_MAX_GRUPOS_COMPARAR)
  } else if (length(con) > TABLERO_MAX_GRUPOS_COMPARAR) {
    # Orden estable: con la misma base gana el que va antes en el cuestionario.
    mayores <- con[order(-n[con], seq_along(con))][seq_len(TABLERO_MAX_GRUPOS_COMPARAR)]
    dentro <- sort(mayores)
  }
  list(elegidos = codigos[dentro], etiquetas = etiquetas[dentro], sin_casos = codigos[n <= 0],
       con_casos = length(con))
}

#' Paneles o sustitución de un cruce o un mapa de calor (las dos ramas de `matriz` de
#' formaComparada.ts)
#'
#' @param tipo "cruce" o "mapa_calor". @param g Grupos elegidos. @param segmentos Segmentos
#'   (o columnas) con casos del gráfico.
#' @keywords internal
.tablero_paneles_o_sustitucion <- function(tipo, g, segmentos) {
  paneles <- if (identical(tipo, "mapa_calor")) (g == 2L && segmentos <= 4L) || (g == 3L && segmentos <= 3L)
             else (g == 2L && segmentos <= 6L) || (g == 3L && segmentos <= 4L)
  if (isTRUE(paneles)) "paneles" else "sustitucion"
}

# --- Corte de cada parte ---------------------------------------------------------------

# El filtro con que se pide un bloque: sin los que caen sobre su propia pregunta, con hasta
# dos filtros (`filtroDeCarga` de entradas.ts).
.tablero_comparar_filtro_de_carga <- function(b, filtro, territorio = NULL) {
  if (!length(filtro) || length(filtro) > TABLERO_TOPE_VARIABLES) return(filtro)
  propias <- .tablero_visor_propias(b, territorio)   # dashboard_tablero_paquete.R
  Filter(function(f) !f$variable %in% propias, filtro)
}

#' El corte con que se enumeran los grupos: el efectivo del bloque original (`corteDelBloque(...).aplica`)
#' @keywords internal
.tablero_corte_de_grupos <- function(b, pagina, filtro, territorio = NULL) {
  .tablero_visor_corte_del_bloque(b, pagina, .tablero_comparar_filtro_de_carga(b, filtro, territorio), territorio)$aplica
}

#' ¿El pedido de una parte lleva todos sus filtros? (`cabeElPedido` de entradas.ts, con la
#' cuenta del resolver de R, `.tablero_paquete_cabe_en_r`)
#' @return `list(cabe, lector, aplica)`: `lector`, la parte del corte que no son fijos.
#' @keywords internal
.tablero_comparar_cabe <- function(parte, pagina, filtro, territorio = NULL) {
  lector <- .tablero_comparar_filtro_de_carga(parte, filtro, territorio)
  if (length(lector) > TABLERO_TOPE_VARIABLES) return(list(cabe = FALSE, lector = list(), aplica = list()))
  cb <- .tablero_visor_corte_del_bloque(parte, pagina, lector, territorio)
  fijos <- vapply(.tablero_visor_fijos(parte, pagina, territorio), `[[`, "", "variable")
  vars_aplica <- vapply(cb$aplica, `[[`, "", "variable")
  del_lector <- Filter(function(f) !f$variable %in% fijos, cb$aplica)
  cabe <- !any(vapply(cb$ignorados, function(i) identical(i$causa, "tope"), logical(1))) &&
    all(fijos %in% vars_aplica) && .tablero_paquete_cabe_en_r(parte, pagina, del_lector)
  list(cabe = isTRUE(cabe), lector = del_lector, aplica = cb$aplica)
}

# ¿El motor acepta pedir un mapa por id con este corte? Cada pregunta declarada y, con dos,
# cruzar dos (`corteDeclarado` de entradas.ts).
.tablero_comparar_corte_declarado <- function(cortes, filtro) {
  vars <- unique(vapply(filtro, `[[`, "", "variable"))
  declaradas <- as.character(unlist(cortes$variables))
  !is.null(cortes) && all(vars %in% declaradas) && (length(vars) < 2L || isTRUE(cortes$cruzar_dos))
}

# --- El pedido --------------------------------------------------------------------------

.tablero_pedido_vacio <- function(motivo = NULL, via = NULL, causa = NULL) {
  list(motivo = motivo, via = via, causa = causa, elegidos = NULL, sin_casos = NULL, con_casos = NULL,
       corte_de_grupos = NULL, sustituida = NULL, partes = list())
}

.tablero_pedido_parte <- function(b, parte, consulta) {
  bloque <- b
  bloque$consulta <- consulta
  list(parte = parte, consulta = consulta, bloque = bloque)
}

#' Lo que se pide de un gráfico comparado (`pedidoComparado` de pedidoComparado.ts)
#'
#' @param b Bloque tal como está en el documento (o gráfico propio).
#' @param pagina Página del bloque (con su `filtro` fijo) o NULL.
#' @param comparar Pregunta de comparar de la escena.
#' @param filtro Filtro de la escena más el de la entrada (`.tablero_filtros_del_lado`).
#' @param comparar_grupos Grupos guardados en la entrada o NULL.
#' @param proteccion "aviso" o "estricta".
#' @param cortes Cortes declarados del documento (`{variables, cruzar_dos}`).
#' @param grupos_de Función `(variable, corte)` que da las categorías `[{codigo, etiqueta, n}]`
#'   contadas con ese corte, o NULL si la pregunta no se enumera.
#' @param territorio Territorio de la base del bloque (para las preguntas propias de un mapa).
#' @return `list(motivo, via, causa, elegidos, sin_casos, con_casos, corte_de_grupos, sustituida,
#'   partes = [{parte, consulta, bloque}] o, en mapas, [{parte, consulta = NULL, corte}])`.
#'   `causa` es `{tipo}` y, en un_grupo, `grupo` (la etiqueta); en misma y mapa_sin_declarar,
#'   `variable`. Con motivo o causa no hay partes.
#' @keywords internal
.tablero_escena_pedido_comparado <- function(b, pagina, comparar, filtro = list(), comparar_grupos = NULL,
                                             proteccion = "aviso", cortes = NULL, grupos_de = NULL,
                                             territorio = NULL) {
  motivo <- .tablero_motivo_sin_comparar(b)
  if (!is.null(motivo)) return(.tablero_pedido_vacio(motivo = motivo))
  via <- .tablero_via_de_comparar(b)
  q <- b$consulta
  estricta <- identical(proteccion, "estricta")
  sin_comparar <- function(tipo, ...) .tablero_pedido_vacio(via = via, causa = c(list(tipo = tipo), list(...)))
  items <- q$items %||% list()
  del_cruce <- if (identical(via, "items")) Filter(.tablero_item_por_cruce, items) else list()
  por_grupo <- if (identical(via, "items")) Filter(Negate(.tablero_item_por_cruce), items) else list()
  # Lo que pide grupo por grupo (F): la vía grupos y las medias y conteos de una fila mixta.
  pide_grupos <- identical(via, "grupos") || length(por_grupo) > 0L

  # 1. Causas del documento.
  if (identical(q$cruce, comparar) || comparar %in% as.character(unlist(q$variables))) {
    return(sin_comparar("misma", variable = comparar))
  }
  fijos <- vapply(.tablero_visor_fijos(b, pagina, territorio), `[[`, "", "variable")
  if (any(vapply(filtro, function(f) identical(f$variable, comparar), logical(1))) || comparar %in% fijos) {
    return(sin_comparar("filtro"))
  }
  if (estricta && (pide_grupos || identical(via, "mapas"))) return(sin_comparar("estricta"))
  if (pide_grupos && !is.null(q$filtro)) return(sin_comparar("filtro"))

  # Partes que no dependen de los grupos, comprobadas antes de contar casos.
  proto_grupo <- function(consulta) .tablero_pedido_parte(b, "_", .tablero_consulta_del_grupo(consulta, comparar, "_"))$bloque
  cabe <- function(bloque) .tablero_comparar_cabe(bloque, pagina, filtro, territorio)$cabe
  fijas <- list()
  if (identical(via, "cruce")) {
    fijas <- list(.tablero_pedido_parte(b, NULL, .tablero_consulta_sin_total(.tablero_consulta_comparada(q, comparar))))
  } else if (identical(via, "items")) {
    fijas <- lapply(del_cruce, function(it) .tablero_pedido_parte(b, it$id, .tablero_consulta_del_item(q, it, comparar)))
  }
  if (!all(vapply(fijas, function(p) cabe(p$bloque), logical(1)))) return(sin_comparar("filtro"))
  solo_esos <- q
  if (length(por_grupo)) solo_esos$items <- por_grupo
  if (pide_grupos && !cabe(proto_grupo(solo_esos))) return(sin_comparar("filtro"))
  filtros_mapa <- function(codigo) {
    c(Filter(function(f) !identical(f$variable, comparar), filtro), list(list(variable = comparar, codigo = codigo)))
  }
  if (identical(via, "mapas")) {
    if (!.tablero_comparar_corte_declarado(cortes, filtros_mapa("_"))) return(sin_comparar("mapa_sin_declarar", variable = comparar))
    if (!.tablero_comparar_cabe(b, pagina, filtros_mapa("_"), territorio)$cabe) return(sin_comparar("filtro"))
  }

  # 2. Grupos (solo en modo aviso) y causas de los datos.
  corte <- .tablero_corte_de_grupos(b, pagina, filtro, territorio)
  g <- NULL
  if (!estricta) {
    categorias <- if (is.function(grupos_de)) grupos_de(comparar, corte) else NULL
    if (is.null(categorias)) return(sin_comparar("sin_grupos"))
    g <- .tablero_grupos_elegidos(categorias, comparar_grupos)
    if (g$con_casos == 0L) return(sin_comparar("sin_grupos"))
    if (g$con_casos == 1L) {
      unico <- Filter(function(x) as.numeric(x$n %||% 0) > 0, categorias)[[1]]
      return(sin_comparar("un_grupo", grupo = .tablero_comparar_etiqueta(unico)))
    }
  }
  out <- .tablero_pedido_vacio(via = via)
  if (!is.null(g)) {
    out$elegidos <- g$elegidos
    out$sin_casos <- g$sin_casos
    out$con_casos <- g$con_casos
    out$corte_de_grupos <- corte
  }
  de_grupos <- function(consulta, clave) {
    lapply(g$elegidos, function(cod) .tablero_pedido_parte(b, clave(cod), .tablero_consulta_del_grupo(consulta, comparar, cod)))
  }

  # 3. Partes de cada vía.
  if (via %in% c("cruce", "items", "grupos")) {
    out$partes <- c(fijas, if (pide_grupos) de_grupos(solo_esos, if (length(por_grupo)) function(c) paste0("@", c) else identity))
    return(out)
  }
  if (identical(via, "mapas")) {
    out$partes <- lapply(g$elegidos, function(cod) list(parte = cod, consulta = NULL, corte = filtros_mapa(cod)))
    return(out)
  }
  # paneles_o_sustitucion: paneles con pocos grupos y segmentos, si se pueden pedir grupo por
  # grupo; si no, el gráfico partido por la pregunta de comparar en lugar de la suya.
  if (!is.null(g) && is.null(q$filtro)) {
    segs <- grupos_de(q$cruce, corte) %||% list()
    segmentos <- sum(vapply(segs, function(x) as.numeric(x$n %||% 0) > 0, logical(1)))
    if (identical(.tablero_paneles_o_sustitucion(b$tipo, length(g$elegidos), segmentos), "paneles") &&
        cabe(proto_grupo(q))) {
      out$partes <- de_grupos(q, identity)
      return(out)
    }
  }
  sustituida <- .tablero_pedido_parte(b, NULL, .tablero_consulta_sustituida(q, comparar))
  if (!cabe(sustituida$bloque)) return(sin_comparar("filtro"))
  out$sustituida <- list(antes = q$cruce, ahora = comparar)
  out$partes <- list(sustituida)
  out
}

.tablero_consulta_sin_total <- function(q) {
  q$comparar_total <- FALSE
  q
}

#' Vía con que se escribe cada parte en `escena~<escena>.json` (contrato, 3.3)
#'
#' Los paneles se escriben `grupos` y la sustitución `sustitucion`; los mapas no escriben partes.
#' @keywords internal
.tablero_via_del_archivo <- function(pedido) {
  if (identical(pedido$via, "paneles_o_sustitucion")) return(if (is.null(pedido$sustituida)) "grupos" else "sustitucion")
  pedido$via
}
