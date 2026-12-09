# Regla `recodificar` con varias preguntas de origen (enmienda 2026-12-08 al
# ADR 0107).
#
# Un mismo dato puede llegar repartido en dos preguntas: el distrito de Lima en
# `distrito_lima` y, si la persona marcó "otro distrito", en `distrito_otro`.
# La calculada declara entonces `variables = [origen, adicional_1, ...]`, el
# `mapa` de la primera y `mapas_adicionales`, una lista de mapas alineada con
# `variables[-1]`, todos a la misma escala.
#
# VALOR POR CASO. Se recorre las preguntas en el orden declarado y se toma el
# primer valor recodificado que no es NA. Si las dos preguntas traen un código
# con destino en su mapa, gana la primera. Un código sin destino (no está en el
# mapa o el mapa lo lleva a sin dato) no tapa a la pregunta siguiente: así la
# opción "otro distrito" de la primera deja pasar el distrito de la segunda.
#
# Sin `mapas_adicionales`, la regla sigue partiendo de una sola variable y el
# error de siempre se mantiene para el resto de las calculadas.

#' Valida el mapa de una regla `recodificar` contra su escala
#'
#' @param mapa `{ código de origen: código de la escala }`.
#' @param cods códigos de la escala.
#' @param nombre nombre de la calculada (para el mensaje).
#' @param variable pregunta de la que sale el mapa; NULL en el mapa principal.
#' @return el mapa normalizado (lista nombrada de destinos).
#' @keywords internal
.base_variables_recodificar_mapa <- function(mapa, cods, nombre, variable = NULL) {
  donde <- if (is.null(variable)) sprintf("\"%s\" (recodificar)", nombre) else
    sprintf("\"%s\" (recodificar), pregunta \"%s\",", nombre, variable)
  mapa <- mapa %||% list()
  origen <- trimws(names(mapa) %||% character(0))
  if (!length(mapa) || !is.list(mapa) || length(origen) != length(mapa) || any(!nzchar(origen))) {
    stop_api(422, "E_BASE_VARIABLE_REGLA_INCOMPLETA", sprintf(
      "%s necesita el mapa { código de origen: código de la escala }.", donde))
  }
  destinos <- vapply(mapa, function(d) .origen_externo_chr(d), character(1))
  fuera <- unique(destinos[!(destinos %in% cods)])
  if (length(fuera)) {
    stop_api(422, "E_BASE_VARIABLE_MAPA_INVALIDO", sprintf(
      "El mapa de %s lleva a %s, que no están en su escala.",
      donde, paste(sprintf("\"%s\"", fuera), collapse = ", ")), list(fuera = as.list(fuera)))
  }
  as.list(stats::setNames(destinos, origen))
}

#' ¿La `recodificar` parte de varias preguntas?
#'
#' FALSE con una sola variable y sin `mapas_adicionales`; TRUE si trae tantos
#' mapas adicionales como variables después de la primera; si no, falla.
#' @keywords internal
.base_variables_recodificar_cuantas <- function(cv, vars, nombre) {
  adicionales <- cv[["mapas_adicionales"]]
  if (length(vars) == 1L && !length(adicionales)) return(FALSE)
  if (!length(adicionales) || !is.list(adicionales) || length(adicionales) != length(vars) - 1L) {
    stop_api(422, "E_BASE_VARIABLE_REGLA_INCOMPLETA", sprintf(
      "\"%s\" (recodificar) parte de una sola variable; trae %d.", nombre, length(vars)))
  }
  TRUE
}

#' Mapas de las preguntas adicionales de una `recodificar`, o NULL si no hay
#'
#' Varias variables sólo se aceptan con `mapas_adicionales` del mismo largo que
#' `vars[-1]`; sin ellos, la regla parte de una sola variable.
#' @keywords internal
.base_variables_recodificar_adicionales <- function(cv, vars, cods, nombre) {
  if (!.base_variables_recodificar_cuantas(cv, vars, nombre)) return(NULL)
  adicionales <- cv[["mapas_adicionales"]]
  lapply(seq_along(adicionales), function(i) {
    .base_variables_recodificar_mapa(adicionales[[i]], cods, nombre, vars[[i + 1L]])
  })
}

# Un mapa a vector nombrado `código de origen -> destino` (claves normalizadas).
.base_variables_recodificar_destinos <- function(mapa) {
  mapa <- mapa %||% list()
  stats::setNames(vapply(mapa, function(d) .origen_externo_chr(d), character(1)),
                  .codif_agrupar_codigo_chr(names(mapa)))
}

#' Valor por caso de una `recodificar` (una o varias preguntas)
#'
#' @return vector de destinos (texto, NA sin dato).
#' @keywords internal
.base_variables_recodificar_valor <- function(df, vars, cv) {
  mapas <- c(list(cv[["mapa"]]), cv[["mapas_adicionales"]] %||% list())
  out <- rep(NA_character_, nrow(df))
  for (i in seq_along(vars)) {
    if (i > length(mapas)) break
    destino <- .base_variables_recodificar_destinos(mapas[[i]])
    x <- unname(destino[.codif_agrupar_codigo_chr(df[[vars[[i]]]])])
    x[!is.na(x) & !nzchar(x)] <- NA_character_
    vacio <- is.na(out)
    out[vacio] <- x[vacio]
  }
  out
}
