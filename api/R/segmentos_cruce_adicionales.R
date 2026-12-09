# Preguntas adicionales de un segmento de cruce (enmienda 2026-12-08 al ADR 0107)
# ===============================================================================
#
# Un territorio puede venir repartido en dos preguntas del formulario (el
# distrito de Lima en una y los demás en otra). Por base, el segmento declara
# además de su pregunta de origen una lista `adicionales: [{ origen, mapa }]`,
# cada una con su mapa a la misma escala estándar. La calculada `cruce_<clave>`
# toma por caso el primer valor recodificado no NA recorriendo las preguntas en
# orden (origen, adicional 1, ...): si dos preguntas traen un código con
# destino, gana la primera (base_variables_recodificar_varias.R).
#
# Sin `adicionales` el segmento es el de siempre: lo guardado antes se lee igual
# y la entrada guardada no lleva el campo.
#
# Estado: cada adicional informa sus códigos observados sin declarar como el
# origen; la base queda `incompleto` si al origen o a una adicional le falta
# alguno, y su `n_sin_mapa` suma los de todas.

#' Valida las preguntas adicionales de una base del segmento
#'
#' @param adicionales lo que llegó en `por_base[[base]]$adicionales`.
#' @param origen pregunta de origen de la base ("" si no tiene).
#' @param data data de la base con sus calculadas propias.
#' @return lista de `{ origen, mapa }` (vacía si no hay).
#' @keywords internal
.segmentos_validar_adicionales <- function(adicionales, origen, data, codigos, base, clave) {
  if (is.null(adicionales) || !length(adicionales)) return(list())
  if (!is.list(adicionales) || !is.null(names(adicionales))) {
    stop_api(400, "E_BAD_REQUEST", sprintf(
      "'adicionales' de la base \"%s\" debe ser una lista de { origen, mapa }.", base))
  }
  if (!nzchar(origen)) {
    stop_api(422, "E_SEGMENTO_ORIGEN_INEXISTENTE", sprintf(
      "La base \"%s\" declara preguntas adicionales para \"%s\" sin una pregunta de origen: elige primero la de origen.",
      base, clave), list(base = base))
  }
  usadas <- origen
  lapply(seq_along(adicionales), function(i) {
    a <- adicionales[[i]]
    var <- .segmentos_chr(if (is.list(a)) a$origen else NULL)
    if (!nzchar(var)) {
      stop_api(422, "E_SEGMENTO_ORIGEN_INEXISTENTE", sprintf(
        "La pregunta adicional %d de la base \"%s\" no nombra ninguna variable.", i, base),
        list(base = base, posicion = i))
    }
    if (var %in% usadas) {
      stop_api(422, "E_SEGMENTO_ORIGEN_REPETIDO", sprintf(
        "La pregunta \"%s\" ya se usa para \"%s\" en la base \"%s\": cada pregunta entra una sola vez.",
        var, clave, base), list(base = base, origen = var))
    }
    if (!(var %in% names(data))) {
      stop_api(422, "E_SEGMENTO_ORIGEN_INEXISTENTE", sprintf(
        "La base \"%s\" no trae una variable \"%s\" de la que sacar el segmento.", base, var),
        list(base = base, origen = var))
    }
    usadas <<- c(usadas, var)
    list(origen = var, mapa = .segmentos_validar_mapa(a$mapa, codigos, base, clave, pregunta = var))
  })
}

# Preguntas de una entrada por base, en orden: origen y adicionales.
.segmentos_origenes <- function(entrada) {
  adic <- vapply((entrada %||% list())$adicionales %||% list(),
                 function(a) .segmentos_chr(a$origen), character(1))
  c(.segmentos_chr((entrada %||% list())$origen), adic)
}

#' Códigos observados de una pregunta que su mapa no declara
#' @return list(codigos, n, ausente)
#' @keywords internal
.segmentos_faltantes <- function(df, origen, mapa) {
  if (!is.data.frame(df) || !(origen %in% names(df))) {
    return(list(codigos = character(0), n = 0L, ausente = TRUE))
  }
  obs <- .codif_agrupar_codigo_chr(df[[origen]])
  faltan <- .equiv_armon_orden_codigos(setdiff(unique(obs[!is.na(obs)]), names(mapa %||% list())))
  list(codigos = faltan, n = as.integer(sum(!is.na(obs) & obs %in% faltan)), ausente = FALSE)
}

#' Estado de cada pregunta adicional de una entrada por base
#' @return lista de `{ origen, mapa, codigos_sin_mapa, n_sin_mapa }` (más
#'   `origen_ausente = TRUE` si la base no trae la pregunta).
#' @keywords internal
.segmentos_estado_adicionales <- function(entrada, df) {
  lapply((entrada %||% list())$adicionales %||% list(), function(a) {
    mapa <- a$mapa %||% list()
    f <- .segmentos_faltantes(df, a$origen, mapa)
    out <- list(origen = a$origen, mapa = if (length(mapa)) mapa else .equiv_armon_mapa_vacio(),
                codigos_sin_mapa = as.list(f$codigos), n_sin_mapa = f$n)
    if (isTRUE(f$ausente)) out$origen_ausente <- TRUE
    out
  })
}
