# =============================================================================
# Condición de base de un porcentaje (ADR 0153 §1, enmienda F2.2)
# =============================================================================
#
# Un porcentaje puede limitar su base a los casos que cumplen una condición
# ("Entran al cálculo: solo quienes cumplen una condición"): por ejemplo, el
# porcentaje que usó al menos un servicio entre quienes usaron la biblioteca.
#
#   base_condicion = list(modo = "todas" | "alguna" | "ninguna",
#                         condiciones = list(list(variable = <columna> | indicador = <id>,
#                                                 codigos = list(...) | min = , max = )))
#
# Las condiciones tienen la misma forma que las del valor por caso
# (`.indicadores_caso_norm_condicion`, indicadores_caso_validar.R) y se evalúan
# con la misma lógica de tres valores (`.indicadores_caso_condiciones`). Un caso
# entra a la base solo si el resultado es "cumple"; si no cumple, o si el
# resultado depende de una condición sin respuesta, queda fuera de la base con
# la causa "fuera_de_base" (indicadores_resumen.R). Nivel: personas.
#
# La condición se aplica en el resumen, después de materializar el valor por
# caso: no cambia la columna del indicador, solo su denominador.

INDICADORES_BASE_CONDICION_TIPOS <- "porcentaje"
INDICADORES_BASE_CONDICION_MODO_DEFECTO <- "todas"

#' Normaliza la condición de base de un indicador del documento
#' @keywords internal
.indicadores_norm_base_condicion <- function(x, tipo, ctx) {
  falla <- function(m) .indicadores_campo_falla(ctx, "base_condicion", m)
  if (!tipo %in% INDICADORES_BASE_CONDICION_TIPOS) {
    falla(sprintf("solo un porcentaje limita su base con una condición; este indicador es de tipo %s.", tipo))
  }
  if (!.indicadores_es_objeto(x) || !length(x)) falla("'base_condicion' debe ser un objeto con 'condiciones'.")
  ajenas <- setdiff(names(x), c("modo", "condiciones"))
  if (length(ajenas)) falla(sprintf("'base_condicion' trae un campo que no se conoce: '%s'.", ajenas[[1]]))
  modo <- x$modo %||% INDICADORES_BASE_CONDICION_MODO_DEFECTO
  if (!.indicadores_es_texto1(modo) || !modo %in% INDICADORES_CASO_MODOS_CONDICIONES) {
    falla(sprintf("el modo de la condición de base admite %s.", paste(INDICADORES_CASO_MODOS_CONDICIONES, collapse = ", ")))
  }
  conds <- x$condiciones
  if (!is.list(conds) || !is.null(names(conds)) || !length(conds)) {
    falla("la condición de base necesita al menos una condición.")
  }
  condiciones <- lapply(conds, function(c) {
    if (!.indicadores_es_objeto(c)) falla("cada condición de la base debe ser un objeto.")
    if (!is.null(c$variable) && !is.null(c$indicador)) {
      falla("cada condición de la base parte de una variable o de un indicador, no de ambos.")
    }
    clave <- if (!is.null(c$indicador)) "indicador" else "variable"
    norm <- tryCatch(.indicadores_caso_norm_condicion(c[setdiff(names(c), "indicador")] |>
                                                        utils::modifyList(list(variable = c[[clave]])), ctx$indicador),
                     api_error = function(e) falla(e$message))
    out <- stats::setNames(list(norm$variable), clave)
    c(out, norm[setdiff(names(norm), "variable")])
  })
  list(modo = modo, condiciones = condiciones)
}

#' Variables que la condición de base necesita en la data (sin las citas a indicadores)
#' @keywords internal
.indicadores_base_condicion_variables <- function(bc) {
  vapply(Filter(function(c) !is.null(c$variable), bc$condiciones %||% list()), `[[`, character(1), "variable")
}

#' Resuelve las citas a indicadores de la condición de base a sus columnas
#'
#' @param inds indicadores de la base (documento), para leer la columna de cada uno.
#' @param con_lista variables con lista de respuestas: sus 80–99 son sin respuesta.
#' @keywords internal
.indicadores_base_condicion_resolver <- function(ind, inds, con_lista = character(0)) {
  bc <- ind$base_condicion
  if (is.null(bc)) return(ind)
  bc$condiciones <- lapply(bc$condiciones, function(c) {
    if (is.null(c$indicador)) return(c)
    citado <- Find(function(i) identical(i$id, c$indicador), inds)
    c$variable <- .origen_externo_chr((citado %||% list())$columna %||% c$indicador)
    c
  })
  vars <- vapply(bc$condiciones, function(c) .origen_externo_chr(c$variable %||% c$indicador), character(1))
  bc$especiales_na <- as.list(intersect(vars, con_lista))
  ind$base_condicion <- bc
  ind
}

#' Casos que entran a la base del indicador (lógico del largo de la data)
#'
#' Sin condición de base entran todos. Con ella, solo los que la cumplen.
#' @keywords internal
.indicadores_base_condicion_casos <- function(data, bc, id) {
  if (is.null(bc)) return(rep(TRUE, nrow(data)))
  conds <- lapply(bc$condiciones, function(c) {
    c$variable <- .origen_externo_chr(c$variable %||% c$indicador)
    c$indicador <- NULL
    c
  })
  vars <- vapply(conds, `[[`, character(1), "variable")
  faltan <- setdiff(vars, names(data))
  if (length(faltan)) {
    .indicadores_resumen_falla(sprintf("La base no trae la columna de la condición de base de \"%s\": %s.", id,
                                       paste(faltan, collapse = ", ")), indicador = id, campo = "base_condicion")
  }
  r <- .indicadores_caso_condiciones(data, list(modo = bc$modo %||% INDICADORES_BASE_CONDICION_MODO_DEFECTO,
                                                condiciones = conds, especiales_na = bc$especiales_na %||% list()))
  r %in% "1"
}
