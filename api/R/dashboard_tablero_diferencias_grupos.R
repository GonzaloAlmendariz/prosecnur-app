# Agrupaciones en la tarjeta de diferencias del tablero (ADR 0151; contrato E3, sección 20).
#
# Una agrupación es la que declara el documento (`agrupaciones`, dashboard_tablero_agrupaciones.R): un id, su nombre
# y los códigos que suma. `codigo` y `otra` de la consulta aceptan ese id además del código de una opción. Aquí no se
# calcula ninguna cifra nueva:
#
#   valor y base de cada grupo   las celdas `grupos` del cruce del resolver (`.tablero_grupos_cruce`): la suma de las
#                                proporciones de sus opciones en la columna, sobre la base de la columna (la misma de
#                                cada opción, con los códigos especiales que el estudio cuenta en ella).
#   total                        las celdas `grupos` de la frecuencia del resolver (`.tablero_grupos_resolver`).
#   prueba                       `.tarjetas_evaluar_cruce` con `top2box`, la de las tarjetas de las láminas: la fila es la
#                                unión de las opciones caso por caso (`.sig_indicadores_derivar`).
#
# Los códigos se llevan a las filas de los indicadores por código (`ind$codigos`); el rótulo solo nombra la columna.
#
# Ajuste del p. Con Bonferroni en la fila, la agrupación es su propia fila: se ajusta por sus comparaciones frente al
# resto (una por grupo) y no cambia el p de ninguna opción. Con Benjamini-Hochberg del estudio, su p no entra a la
# familia de las opciones (la familia la fijan el plan y Analítica, `.sig_combinaciones_estudio`) y se ajusta contra ella
# por interpolación (`.sig_bh_q`), como un corte en vivo y como las láminas filtradas (ADR 0128 §3; ADR 0129). Si una
# lámina ya declara ese Top Two Box, su p está en la familia y el ajuste es el mismo.
#
# Qué agrupación se prueba. Una cuyas opciones con casos están todas fuera de la prueba (no sabe, no responde, otra), o
# cuyo nombre lo está ("Otros"), queda sin prueba (`fuera_de_prueba`), como una opción. Una que mezcla se prueba, como un
# Top Two Box declarado en una lámina, y se avisa.
#
# Abstenciones propias (`estado` "abstencion", nunca un error):
#   agrupacion   no se calcula aquí (respuesta múltiple, extremo sin escala confirmada, códigos que la pregunta no
#                tiene o que no se separan), la pregunta no la declara, nadie dio sus respuestas con el filtro, o la otra
#                respuesta es parte de ella.
#   no_cuadra    la prueba no cuenta lo mismo que el cruce en algún grupo. Con una opción solo ese grupo queda sin
#                marca; con una agrupación, ninguno se marca, porque el resto de los demás lo incluye.
#
# Una agrupación no sirve como grupo de comparación (`por`) ni como filtro.

#' Qué es un código de la consulta: una opción o una agrupación de la pregunta
#'
#' La opción va primero: un id igual al código de una opción es la opción, y se avisa.
#' @return `list(codigo, grupo, tipo, falla, avisos)`; `tipo` "opcion" o "agrupacion"; `grupo`, la declarada o NULL;
#'   `falla`, el texto por el que la agrupación no se calcula, o NULL.
#' @keywords internal
.tablero_dif_objetivo <- function(ctx, var, codigo) {
  out <- list(codigo = codigo, grupo = NULL, tipo = "opcion", falla = NULL, avisos = list())
  grupo <- Find(function(g) identical(g$id, codigo), .tablero_grupos_de(ctx$agrupaciones, var))   # dashboard_tablero_agrupaciones.R
  if (codigo %in% .tablero_parte_codigos_conocidos(ctx$fuente, var)) {   # dashboard_tablero_resolver_partes.R
    if (!is.null(grupo)) {
      out$avisos <- list(list(codigo = "codigo_de_opcion_y_agrupacion",
        mensaje = sprintf("La agrupación \"%s\" y una opción de la pregunta tienen el mismo código: la tarjeta compara la opción.",
                          grupo$etiqueta)))
    }
    return(out)
  }
  if (is.null(grupo)) {
    conocidos <- c(TABLERO_AGRUPACION_EXTREMOS, TABLERO_AGRUPACION_OTROS,
                   unlist(lapply(ctx$agrupaciones, function(gs) vapply(gs, `[[`, "", "id")), use.names = FALSE))
    if (!codigo %in% conocidos) return(out)
    out$tipo <- "agrupacion"
    out$falla <- "No se marcan diferencias: la pregunta no declara esta agrupación."
    return(out)
  }
  out$tipo <- "agrupacion"; out$grupo <- grupo
  if (.tablero_dif_es_multiple(ctx, var)) {   # dashboard_tablero_diferencias.R
    out$falla <- sprintf("No se marcan diferencias: en una pregunta de respuesta múltiple una persona marca varias opciones y \"%s\" la contaría más de una vez.",
                         grupo$etiqueta)
    return(out)
  }
  e <- tryCatch({ .tablero_grupos_exigir_codigos(ctx$fuente, var, .tablero_grupos_de(ctx$agrupaciones, var)); NULL },
                api_error = function(e) e)
  if (!is.null(e)) out$falla <- .tablero_dif_agrupacion_falla(e, grupo)
  out
}

# ¿El error del resolver es de una agrupación? (`details$agrupacion`, dashboard_tablero_agrupaciones.R)
.tablero_dif_error_de_agrupacion <- function(e) {
  identical(e$code, "E_TABLERO_CONSULTA") && !is.null(e$details$agrupacion)
}

# Texto llano de un error de las agrupaciones del resolver, sin ids ni nombres de variables.
.tablero_dif_agrupacion_falla <- function(e, grupo) {
  causa <- if (!identical(e$details$agrupacion, grupo$id)) {
    "las agrupaciones de la pregunta no se pueden calcular y hay que revisarlas en Datos"
  } else if (!is.null(e$details$lista)) {
    sprintf("\"%s\" es un extremo de escala y las opciones de la pregunta no están confirmadas como escala", grupo$etiqueta)
  } else if (!is.null(e$details$codigos_inexistentes)) {
    sprintf("\"%s\" suma una respuesta que la pregunta no tiene", grupo$etiqueta)
  } else {
    sprintf("\"%s\" suma una respuesta que no se puede contar por separado", grupo$etiqueta)
  }
  sprintf("No se marcan diferencias: %s.", causa)
}

#' Cruce de la tarjeta, con las celdas de sus agrupaciones entre las de sus opciones
#'
#' Si una agrupación pedida no se calcula, el cruce sale sin agrupaciones (solo para validar el grupo y el corte) y
#' vuelve su causa en `falla`. Un error que no es de una agrupación pedida sigue su camino.
#' @return `list(cruce, falla)`.
#' @keywords internal
.tablero_dif_cruce <- function(ctx, var, por, lector, objetivos) {
  q <- list(medida = "cruce", variables = list(var), cruce = por, filtro = ctx$fijos$bloque)
  resolver <- function(agrupaciones) {
    .tablero_resolver_consulta(ctx$fuente, q, lector, ctx$minimo, filtros = ctx$filtros, agrupaciones = agrupaciones,
                               filtro_pagina = ctx$fijos$pagina)
  }
  grupos <- Filter(function(o) identical(o$tipo, "agrupacion"), objetivos)
  if (!length(grupos)) return(list(cruce = resolver(ctx$agrupaciones), falla = NULL))
  falla <- Find(Negate(is.null), lapply(grupos, `[[`, "falla"))
  if (is.null(falla)) {
    cruce <- tryCatch(resolver(ctx$agrupaciones), api_error = function(e) e)
    if (!inherits(cruce, "api_error")) {
      ids <- vapply(grupos, `[[`, "", "codigo")
      cruce$celdas <- c(cruce$celdas, Filter(function(c) c$codigo %in% ids, cruce$grupos))
      return(list(cruce = cruce, falla = NULL))
    }
    if (!.tablero_dif_error_de_agrupacion(cruce)) stop(cruce)
    propio <- Find(function(o) identical(o$codigo, cruce$details$agrupacion), grupos) %||% grupos[[1]]
    falla <- .tablero_dif_agrupacion_falla(cruce, propio$grupo)
  }
  list(cruce = resolver(NULL), falla = falla)
}

#' Fila de la prueba de una agrupación: las filas de los indicadores que suma, por código
#' @return `list(fila, codigos, rotulos)`; `fila` NULL si ninguna de sus opciones tiene casos.
#' @keywords internal
.tablero_dif_fila_agrupacion <- function(ind, grupo) {
  cods <- as.character(unlist(grupo$codigos))
  hit <- vapply(ind$codigos, function(cs) any(as.character(cs) %in% cods), logical(1))
  rotulos <- names(ind$codigos)[hit]
  # El nombre con que `.tarjetas_evaluar_cruce` llama a la fila derivada.
  list(fila = if (length(rotulos)) paste(rotulos, collapse = " + ") else NULL,
       codigos = cods, rotulos = rotulos)
}

#' ¿La regla del estudio prueba la agrupación? Y si mezcla opciones que no se comparan
#' @return `list(se_prueba, mezcla)`.
#' @keywords internal
.tablero_dif_agrupacion_prueba <- function(f, grupo, ind, regla) {
  probables <- .sig_filas_a_probar(f$rotulos, ind$codigos, regla)   # graficos_significancia_veredicto.R
  list(se_prueba = length(probables) > 0L && length(.sig_filas_a_probar(grupo$etiqueta, NULL, regla)) > 0L,
       mezcla = length(probables) > 0L && length(probables) < length(f$rotulos))
}

#' Avisos de una agrupación: si mezcla opciones que no se comparan y si se llama como una opción
#' @keywords internal
.tablero_dif_avisos_agrupacion <- function(objetivo, mezcla, cruce) {
  g <- objetivo$grupo
  out <- list()
  if (isTRUE(mezcla)) {
    out[[1]] <- list(codigo = "agrupacion_con_no_comparables",
      mensaje = sprintf("\"%s\" suma alguna respuesta que la regla del estudio no compara (no sabe, no responde u otra).", g$etiqueta))
  }
  opciones <- Filter(function(c) !is.na(c$codigo) && c$codigo %in% unlist(g$codigos), cruce$celdas)
  nombres <- unique(vapply(cruce$celdas, function(c) if (identical(c$codigo, g$id)) NA_character_ else as.character(c$etiqueta), ""))
  if (g$etiqueta %in% nombres) {
    # Dos cifras distintas con el mismo nombre (la opción y la suma): se dice qué suma.
    out[[length(out) + 1L]] <- list(codigo = "agrupacion_homonima",
      mensaje = sprintf("\"%s\" es aquí una agrupación que suma: %s.", g$etiqueta,
                        paste(unique(vapply(opciones, `[[`, "", "etiqueta")), collapse = ", ")))
  }
  out
}

# En "Con el total" solo se leen los avisos de arriba: los de la agrupación suben una vez desde las partes.
.tablero_dif_avisos_de_partes <- function(partes) {
  todos <- unlist(lapply(partes, `[[`, "avisos"), recursive = FALSE)
  unique(Filter(function(a) a$codigo %in% c("agrupacion_homonima", "agrupacion_con_no_comparables",
                                            "codigo_de_opcion_y_agrupacion"), todos))
}

# Texto cuando una de las dos respuestas es parte de la otra (una opción y la agrupación que la suma), o NULL.
.tablero_dif_solape <- function(a, b) {
  if (is.null(b)) return(NULL)
  contiene <- function(g, x) identical(g$tipo, "agrupacion") && !is.null(g$grupo) && identical(x$tipo, "opcion") &&
    x$codigo %in% as.character(unlist(g$grupo$codigos))
  g <- if (contiene(a, b)) a else if (contiene(b, a)) b else return(NULL)
  sprintf("Las dos respuestas no se ponen lado a lado: \"%s\" suma la otra.", g$grupo$etiqueta)
}

# `agrupacion` de la respuesta (opcional): el nombre de la agrupación en `codigo` y en `otra`; NULL si ninguno lo es.
.tablero_dif_campo_agrupacion <- function(o1, o2 = NULL) {
  nombre <- function(o) {
    if (is.null(o) || !identical(o$tipo, "agrupacion")) return(NA_character_)
    o$grupo$etiqueta %||% "Agrupación"
  }
  n <- list(codigo = nombre(o1), otra = nombre(o2))
  if (is.na(n$codigo) && is.na(n$otra)) NULL else n
}

#' Tarjeta sin cifras de una agrupación que no se calcula
#' @keywords internal
.tablero_dif_abstencion_agrupacion <- function(ctx, var, o1, o2, por, cruce, texto, avisos, survey) {
  nombre <- function(o) {
    if (is.null(o)) return(NA_character_)
    if (identical(o$tipo, "agrupacion")) return(o$grupo$etiqueta %||% "Agrupación")
    hit <- Find(function(c) identical(c$codigo, o$codigo), cruce$celdas)
    as.character(hit$etiqueta %||% NA_character_)
  }
  tot <- list(valor = NA_real_, base = NA_integer_, estado = NA_character_)
  if (!is.null(o2)) tot$valor_otra <- NA_real_
  list(estado = "abstencion", variable = var, codigo = o1$codigo, etiqueta = nombre(o1),
       otra = o2$codigo %||% NA_character_, etiqueta_otra = nombre(o2), por = por,
       etiqueta_por = .tablero_dif_rotulo(ctx, por, survey), corte = cruce$corte, total = tot, grupos = list(),
       partes = list(), omitidos = list(), nota = list(texto), motivo = "agrupacion",
       # Sin cifras, la advertencia sobre cómo suman las de una múltiple no dice nada.
       avisos = Filter(function(a) !identical(a$codigo, "multiple_no_suma_uno"), avisos),
       agrupacion = .tablero_dif_campo_agrupacion(o1, o2))
}

#' Abstención de una agrupación cuya prueba no cuenta lo mismo que el cruce, o NULL
#'
#' @param armado Salida de `.tablero_dif_grupos`.
#' @keywords internal
.tablero_dif_agrupacion_no_cuadra <- function(armado, objetivo) {
  if (!any(vapply(armado$grupos, function(g) identical(g$motivo, "no_cuadra"), logical(1)))) return(NULL)
  list(motivo = "no_cuadra",
       texto = sprintf("No se marcan diferencias: la base o la proporción de \"%s\" en la prueba no son las de sus opciones en el cruce.",
                       objetivo$grupo$etiqueta))
}

# Los grupos de la tarjeta sin nada de la prueba: quedan la cifra y la base del cruce y el motivo de lo que no cuadra.
.tablero_dif_grupos_sin_prueba <- function(armado) {
  armado$grupos <- lapply(armado$grupos, function(g) {
    g[c("resto", "diferencia", "p", "p_ajustado")] <- list(NA_real_)
    g[c("veredicto", "direccion", "marca")] <- list(NA_character_)
    if (g$motivo %in% c("base", "conglomerados", "extremo", "fuera_de_familia")) g[c("motivo", "motivo_texto")] <- list(NA_character_)
    g
  })
  armado
}
