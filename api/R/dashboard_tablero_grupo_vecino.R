# Estados ocultos de un filtro y protección del grupo vecino (decisiones D7 y A del dueño, 2026-12-08;
# ADR 0151 §7).
#
# Con protección estricta, un grupo con menos de `suprimir` casos no publica su base. Pero si el total y las bases
# de los demás grupos del mismo juego se publican, su base sale restando. Por eso, cuando en un juego queda
# EXACTAMENTE un grupo oculto con casos, se oculta además el grupo visible de menor base del mismo juego.
#
# La regla de un juego es la de filas entre estados (`.tablero_ee_regla_padre`, dashboard_tablero_entre_estados.R)
# con un grupo en lugar de una celda (`.tablero_grupo_vecino_lineas`):
#   - un grupo cuenta solo si tiene casos: un grupo sin casos no dispara la regla ni se elige, igual que una celda
#     en 0 (resolver, "Supresión complementaria");
#   - con el total publicado y exactamente un oculto con casos, se oculta el visible de menor base mayor que 0
#     (empate: el primero en el orden del juego). Con dos o más ocultos con casos no se oculta nada más;
#   - con el total oculto, todos sus hijos se ocultan: un estado que no se publica tampoco se publica partido por
#     otro filtro (Hombre no publica nada, ni Hombre con Primaria);
#   - un estado vive en varios juegos (el de la raíz y el de cada categoría del otro filtro), y un estado oculto en
#     uno es el total de otro: se repite hasta que ningún juego cambia.
# Los juegos son las líneas de la red (`.tablero_red_lineas`, dashboard_tablero_auditoria.R): un padre y sus
# hijos por un eje.
#
# Decisión A del dueño (2026-12-08): el estado oculto lo es en TODO el tablero. Hay una sola decisión por estado
# de filtro, en dos niveles que usan la misma regla:
#
#   1. Estado de filtro (`.tablero_estados_ocultos`). Grano: el estado del lector, es decir una categoría de un
#      filtro declarado (o un par, uno de cada filtro), dentro de una base de datos y bajo un padre (sin filtro, o
#      con el filtro fijo de una variable no declarada: el contexto). Base: registros de la base con peso > 0,
#      la definición del bloque Cifra de casos (`.frecuencias_base_con_peso`, la de `.tablero_medida_conteo`).
#      No depende de la pregunta. Un estado oculto aquí no publica nada en ningún bloque: ni su conteo, ni la base
#      ni las celdas de una frecuencia, múltiple, media, mediana, promedio o histograma calculados con él, ni su
#      columna en un cruce o un promedio por grupo, ni su fila en la frecuencia de la propia variable del filtro,
#      ni sus casos en `indice.resumen.casos_por_estado` del paquete (que sale del bloque de conteo).
#   2. Estado de la red de una pregunta (`.tablero_red_estados_ocultos`). Base: la de la pregunta en cada estado
#      (`red$base`: quienes respondieron, la del cruce y la de la frecuencia con filtro). Parte de los estados del
#      nivel 1 ya ocultos y aplica la regla a las bases de la pregunta: un estado con casos pero con menos de
#      `suprimir` respuestas oculta además a su vecino en esa pregunta. Como la frecuencia con filtro y el cruce
#      salen de la misma red, dan el mismo estado por celda. Un estado oculto en el nivel 1 cuenta como oculto con
#      casos aunque nadie haya respondido la pregunta en él: el lector no ve su base.
#
# Cómo se oculta un resultado (`.tablero_estados_ocultos_resultado`): igual que un grupo protegido. Con el estado
# del resultado oculto, `base` va null y todas sus celdas y agrupaciones pasan a "suprimida", sin valor, sin n y
# sin denominador; el resultado lleva el aviso `estado_protege_otro`. Si su base ya era menor que `suprimir`, el
# resultado queda como siempre (aviso `base_suprimida`): esa es su causa. Con una columna o una fila oculta, sus
# celdas pasan a "suprimida" sin aviso propio, como cualquier celda protegida.
#
# Fuera de la red (un cruce sobre otra base o sobre una base hija de repeticiones, o un promedio cuya pregunta no
# arma red), el nivel 2 se aplica al resultado con las bases de sus columnas (`.tablero_grupo_vecino_resultado`),
# con la misma regla.
#
# En modo aviso no se oculta nada: nadie llama a estas funciones.

TABLERO_AVISO_ESTADO_PROTEGE_OTRO <- "estado_protege_otro"

# Avisos de protección que no se dicen cuando el resultado entero no se publica por su estado.
.TABLERO_AVISOS_PROTECCION_DE_CELDAS <- c("grupo_protege_opcion", "promedio_con_opcion_oculta", "media_protege_otro_estado")

#' Grupo que se oculta además en un juego de grupos, o NA
#'
#' @param bases Base sin ponderar de cada grupo del juego (entero; NA si el grupo no entra al juego).
#' @param ocultos Lógico: el grupo no publica su base.
#' @param total_visible Lógico: el total del juego se publica.
#' @return Índice del grupo a ocultar, o NA.
#' @keywords internal
.tablero_grupo_vecino_elegir <- function(bases, ocultos, total_visible) {
  bases <- as.integer(bases)
  if (length(bases) != length(ocultos)) stop_internal("El juego de grupos no trae una base por grupo.")
  if (length(bases) < 2L) return(NA_integer_)
  .tablero_ee_regla_padre(seq_along(bases), ifelse(ocultos, "suprimida", "publicable"), bases, isTRUE(total_visible))
}

#' Estados ocultos por la regla del grupo vecino sobre las líneas de una red
#'
#' @param lineas `.tablero_red_lineas`: `list(padre, hijos)` por juego.
#' @param bases Base de cada estado (NA: el estado no entra a ningún juego).
#' @param ocultos Lógico: estados que ya no publican su base.
#' @param con_casos Lógico: el estado cuenta como grupo con casos. Por defecto, base mayor que 0.
#' @return `ocultos` con los estados que se ocultan además.
#' @keywords internal
.tablero_grupo_vecino_lineas <- function(lineas, bases, ocultos, con_casos = NULL) {
  bases <- as.integer(bases)
  if (length(ocultos) != length(bases)) stop_internal("Los estados no traen una base por estado.")
  con_casos <- con_casos %||% (!is.na(bases) & bases > 0L)
  # Solo para contar: un oculto con casos cuenta aunque su base sea 0; uno sin casos, nunca.
  n_regla <- ifelse(con_casos, pmax(ifelse(is.na(bases), 1L, bases), 1L), 0L)
  repeat {
    cambio <- FALSE
    for (l in lineas) {
      if (ocultos[[l$padre]]) {
        if (!all(ocultos[l$hijos])) { ocultos[l$hijos] <- TRUE; cambio <- TRUE }
        next
      }
      j <- .tablero_ee_regla_padre(l$hijos, ifelse(ocultos, "suprimida", "publicable"), n_regla, TRUE)
      if (!is.na(j)) { ocultos[[j]] <- TRUE; cambio <- TRUE }
    }
    if (!cambio) break
  }
  ocultos
}

# --- Nivel 1: estados de filtro ----------------------------------------------------------------------------------

.tablero_estados_declarados <- function(fuente, filtros) {
  intersect(.tablero_filtros_normalizar(filtros)$variables, names(fuente$data))
}

#' Decisión de los estados de filtro de una base bajo un contexto
#'
#' Estados: el contexto, cada categoría de cada filtro declarado y cada par de categorías de dos filtros (los del
#' paquete y los que la app pide con un filtro fijo de página). Los pares no cambian la decisión de un estado de
#' un filtro: un estado de un filtro solo es hijo de la línea del contexto.
#' @param contexto Corte sin variables declaradas (lista vacía sin filtro fijo).
#' @return `list(claves, casos, ocultos)`: `ocultos` son los que esconde la protección (casos >= `suprimir`); los de
#'   menos casos no publican nada por su propia base.
#' @keywords internal
.tablero_estados_ocultos <- function(fuente, filtros, contexto, minimo) {
  declarados <- .tablero_estados_declarados(fuente, filtros)
  vacio <- list(claves = character(0), casos = integer(0), ocultos = character(0))
  if (!length(declarados)) return(vacio)
  memoria <- .tablero_ee_memoria(fuente)
  clave <- paste0("estados_ocultos:", digest::digest(list(.tablero_ee_clave_corte(contexto), sort(declarados),
                                                          as.integer(minimo$suprimir)), algo = "xxhash64"))
  if (is.environment(memoria) && !is.null(memoria[[clave]])) return(memoria[[clave]])
  cats <- lapply(stats::setNames(declarados, declarados), function(v) .tablero_ee_categorias(fuente, v))
  estados <- .tablero_red_estados(contexto, declarados, declarados, TRUE, cats)   # dashboard_tablero_auditoria.R
  casos <- vapply(estados, function(s) .frecuencias_base_con_peso(.tablero_filtrar(fuente$data, s)), integer(1))
  ocultos <- .tablero_grupo_vecino_lineas(.tablero_red_lineas(estados, contexto), casos, casos < minimo$suprimir)
  claves <- vapply(estados, .tablero_ee_clave_corte, "")
  out <- list(claves = claves, casos = casos, ocultos = claves[ocultos & casos >= minimo$suprimir])
  if (is.environment(memoria)) assign(clave, out, envir = memoria)
  out
}

#' ¿El corte cae en un estado de filtro que la protección oculta?
#'
#' Oculto si alguna de sus categorías de filtros declarados, sola o en par, es un estado oculto bajo el contexto del
#' corte. Un corte de menos de `suprimir` casos no cuenta como oculto aquí: no publica nada por su propia base.
#' @param corte Corte normalizado (filtros fijos, del lector y, para una celda, su columna o su fila).
#' @keywords internal
.tablero_corte_oculto <- function(fuente, corte, filtros, minimo) {
  declarados <- .tablero_estados_declarados(fuente, filtros)
  if (!length(declarados) || !length(corte)) return(FALSE)
  propio <- Filter(function(p) p$variable %in% declarados, corte)
  if (!length(propio)) return(FALSE)
  contexto <- Filter(function(p) !p$variable %in% declarados, corte)
  dec <- .tablero_estados_ocultos(fuente, filtros, contexto, minimo)
  if (!length(dec$ocultos)) return(FALSE)
  partes <- c(lapply(propio, function(p) list(p)),
              if (length(propio) >= 2L) utils::combn(propio, 2L, simplify = FALSE) else list())
  if (!any(vapply(partes, function(pp) .tablero_ee_clave_corte(c(contexto, pp)) %in% dec$ocultos, logical(1)))) {
    return(FALSE)
  }
  k <- match(.tablero_ee_clave_corte(corte), dec$claves)
  casos <- if (is.na(k)) .frecuencias_base_con_peso(.tablero_filtrar(fuente$data, corte)) else dec$casos[[k]]
  casos >= minimo$suprimir
}

# --- Nivel 2: estados de la red de una pregunta -------------------------------------------------------------------

#' Estados de la red de una pregunta que no se publican por la regla del grupo vecino
#'
#' Marca `red$oculto` (estados con base de al menos `suprimir` que no se publican) y pasa todas sus celdas a
#' "suprimida". La llama `.tablero_red` antes de las reglas de celdas, así que estas ya no ocultan nada para
#' proteger a un estado que no se publica entero.
#' @param contexto Contexto de la red.
#' @keywords internal
.tablero_red_estados_ocultos <- function(red, fuente, filtros, minimo, contexto, var) {
  declarados <- .tablero_estados_declarados(fuente, filtros)
  # Nivel 1: el estado de filtro de cada estado de la red (sin la columna de un segmento que no es filtro).
  propio <- lapply(red$estados, function(s) {
    Filter(function(p) p$variable %in% declarados || .tablero_red_en_contexto(p, contexto), s)
  })
  forzado <- vapply(propio, function(s) .tablero_corte_oculto(fuente, s, filtros, minimo), logical(1))
  base <- as.integer(red$base)
  ocultos <- .tablero_grupo_vecino_lineas(red$lineas, base, forzado | base < minimo$suprimir, forzado | base > 0L)
  red$oculto <- ocultos & base >= minimo$suprimir
  for (s in which(red$oculto)) red$estado[(s - 1L) * red$K + seq_len(red$K)] <- "suprimida"
  # La pregunta es un filtro declarado: cada fila es un estado de filtro (la fila Hombre de la frecuencia de sexo).
  if (var %in% declarados && !identical(red$tipo, "media")) {
    for (k in which(!is.na(red$codigos))) for (s in seq_along(red$estados)) {
      if (.tablero_corte_oculto(fuente, c(propio[[s]], list(list(variable = var, codigo = as.character(red$codigos[[k]])))),
                                filtros, minimo)) {
        red$estado[(s - 1L) * red$K + k] <- "suprimida"
      }
    }
  }
  red
}

.tablero_red_en_contexto <- function(p, contexto) {
  any(vapply(contexto, function(q) identical(q$variable, p$variable) && identical(q$codigo, p$codigo), logical(1)))
}

# --- Resultado ---------------------------------------------------------------------------------------------------

#' Marca un resultado cuyo estado entero no se publica
#'
#' Antes de decidir la base publicada: con el estado oculto, `base` va NA y el resultado no pasa por el aviso de
#' base suprimida (su base no es la causa). La red ya pudo marcarlo (`res$estado_oculto`, nivel 2).
#' @keywords internal
.tablero_estado_oculto_marcar <- function(res, fuente, corte, filtros, minimo) {
  base <- suppressWarnings(as.integer(res$base))
  if (length(base) != 1L || is.na(base) || base < minimo$suprimir) {
    res$estado_oculto <- FALSE
    return(res)
  }
  res$estado_oculto <- isTRUE(res$estado_oculto) || .tablero_corte_oculto(fuente, corte, filtros, minimo)
  if (res$estado_oculto) {
    res$base <- NA_integer_
    if (!is.null(res$base_tabla)) res$base_tabla <- NA_integer_
  }
  res
}

# Celda que no se publica: lo mismo que `.tablero_celdas` deja en una suprimida.
.tablero_grupo_vecino_ocultar_celda <- function(c) {
  c$valor <- NA_real_
  c$n <- NA_integer_
  c$denominador <- NA_integer_
  c$estado <- "suprimida"
  c
}

.tablero_grupo_vecino_segmento <- function(c) {
  s <- c$segmento_codigo
  if (length(s) == 1L && !is.na(s)) as.character(s) else NA_character_
}

#' Aplica los estados ocultos a un resultado ya armado (protección estricta)
#'
#' @param out Resultado de `.tablero_calcular_consulta`.
#' @param res Resultado de la medida (`estado_oculto`, `red`, bases de las columnas).
#' @param var Variable de la cifra (NULL en un conteo de la base).
#' @param segmento `cruce` de la consulta; solo cuenta en un cruce o un promedio por grupo.
#' @keywords internal
.tablero_estados_ocultos_resultado <- function(out, res, fuente, medida, var, segmento, corte, filtros, minimo) {
  if (!medida %in% c("cruce", "promedio")) segmento <- NULL
  if (isTRUE(res$estado_oculto)) {
    out$base <- NA_integer_
    if (!is.null(out$base_tabla)) out$base_tabla <- NA_integer_
    # Las filas de un histograma salen de los datos del estado: tampoco se publican.
    out$celdas <- if (identical(medida, "tramos")) list() else lapply(out$celdas, .tablero_grupo_vecino_ocultar_celda)
    if (length(out$grupos)) out$grupos <- lapply(out$grupos, .tablero_grupo_vecino_ocultar_celda)
    out$avisos <- Filter(function(a) !a$codigo %in% .TABLERO_AVISOS_PROTECCION_DE_CELDAS, out$avisos %||% list())
    out$avisos[[length(out$avisos) + 1L]] <- list(
      codigo = TABLERO_AVISO_ESTADO_PROTEGE_OTRO,
      mensaje = sprintf("Con este filtro no se publica ninguna cifra: con sus casos y los de las demás categorías del filtro se podría calcular cuántos casos tiene una categoría con menos de %d.",
                        minimo$suprimir))
    return(out)
  }
  out <- .tablero_estados_ocultos_celdas(out, fuente, var, segmento, corte, filtros, minimo)
  # Fuera de la red, el nivel 2 sobre las columnas del resultado.
  if (!isTRUE(res$red)) out <- .tablero_grupo_vecino_resultado(out, .tablero_grupo_vecino_bases(res), minimo)
  out
}

# Columnas (segmento declarado) y filas (la variable es un filtro declarado) de un estado oculto en el nivel 1.
.tablero_estados_ocultos_celdas <- function(out, fuente, var, segmento, corte, filtros, minimo) {
  declarados <- .tablero_estados_declarados(fuente, filtros)
  s_decl <- !is.null(segmento) && segmento %in% declarados
  v_decl <- !is.null(var) && var %in% declarados && !identical(var, segmento)
  if (!s_decl && !v_decl) return(out)
  par <- function(v, k) list(variable = v, codigo = as.character(k))
  oculta <- function(c) {
    base <- corte
    seg <- .tablero_grupo_vecino_segmento(c)
    if (s_decl && !is.na(seg)) base <- c(base, list(par(segmento, seg)))
    cods <- if (v_decl) as.character(unlist(c$codigos %||% c$codigo)) else character(0)
    cods <- cods[!is.na(cods)]
    if (!length(cods)) return(length(base) > length(corte) && .tablero_corte_oculto(fuente, base, filtros, minimo))
    any(vapply(cods, function(k) .tablero_corte_oculto(fuente, c(base, list(par(var, k))), filtros, minimo), logical(1)))
  }
  tocar <- function(celdas) lapply(celdas, function(c) if (oculta(c)) .tablero_grupo_vecino_ocultar_celda(c) else c)
  out$celdas <- tocar(out$celdas)
  if (length(out$grupos)) out$grupos <- tocar(out$grupos)
  out
}

# --- Fuera de la red: columnas de un resultado con segmento -------------------------------------------------------

#' Base sin ponderar de cada columna de un resultado con segmento, antes de ocultar nada
#'
#' Cruce: el `denominador` de la tabla de Cruces (`res$crudo`). Promedio por grupo: la base de cada promedio
#' (`res$bases_columna`, dashboard_tablero_promedio.R). NULL si el resultado no tiene columnas.
#' @return Entero con nombre (el código de cada columna, en el orden del resultado), o NULL.
#' @keywords internal
.tablero_grupo_vecino_bases <- function(res) {
  if (!is.null(res$bases_columna)) return(res$bases_columna)
  cr <- res$crudo
  if (is.null(cr$segmento_codigo) || !length(cr$denominador %||% integer(0))) return(NULL)
  cols <- cr$columnas$codigo %||% unique(cr$segmento_codigo)
  stats::setNames(vapply(cols, function(cc) {
    i <- which(cr$segmento_codigo == cc)
    if (length(i)) as.integer(cr$denominador[[i[[1]]]]) else NA_integer_
  }, integer(1)), cols)
}

#' Regla del grupo vecino sobre las columnas de un resultado que no sale de la red
#'
#' Un juego: las columnas, con la base del resultado como total. Sin total publicado no se toca nada.
#' @param out Resultado de `.tablero_calcular_consulta` (celdas y agrupaciones ya decididas).
#' @param bases `.tablero_grupo_vecino_bases(res)`.
#' @return `out`, con las celdas y agrupaciones de la columna vecina suprimidas si corresponde.
#' @keywords internal
.tablero_grupo_vecino_resultado <- function(out, bases, minimo) {
  if (is.null(bases) || length(bases) < 2L || !length(out$celdas)) return(out)
  segs <- vapply(out$celdas, .tablero_grupo_vecino_segmento, "")
  if (all(is.na(segs))) return(out)
  cols <- names(bases)
  # Una columna publica su base si alguna de sus celdas la trae (`denominador` de una celda no suprimida).
  ocultos <- vapply(cols, function(cc) {
    i <- which(!is.na(segs) & segs == cc)
    !length(i) || all(vapply(out$celdas[i], function(c) identical(c$estado, "suprimida"), logical(1)))
  }, logical(1))
  total <- out$base %||% NA_integer_
  if (is.na(total) || total < minimo$suprimir) return(out)
  j <- .tablero_grupo_vecino_elegir(bases, ocultos, TRUE)
  if (is.na(j)) return(out)
  vecino <- cols[[j]]
  tocar <- function(celdas) lapply(celdas, function(c) {
    if (identical(.tablero_grupo_vecino_segmento(c), vecino)) .tablero_grupo_vecino_ocultar_celda(c) else c
  })
  out$celdas <- tocar(out$celdas)
  if (length(out$grupos)) out$grupos <- tocar(out$grupos)
  out
}
