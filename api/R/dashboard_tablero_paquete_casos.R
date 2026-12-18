# Casos de cada estado del lector en el paquete del tablero (`indice.resumen.casos_por_estado`;
# ADR 0151 §10, contrato E3 sección 16).
#
# El visor dice "N casos con el filtro" aunque la página no tenga un bloque de
# conteo. Para cada estado del paquete (sin filtro, cada categoría de cada filtro y,
# si se cruzan dos, cada par; los de `.tablero_paquete_estados`):
#
#   {estado, corte, casos, casos_por_base?}
#     estado          nombre del estado, el mismo de sus archivos de datos
#                     (`.tablero_paquete_nombre_estado`: "todos.json", "E2_sex=1.json",
#                     "E2_sex=1+M3_edu=2.json")
#     corte           [{variable, codigo}] del lector en ese estado
#     casos           casos de la base predeterminada con ese corte
#     casos_por_base  solo con más de una base: [{base_datos (código), casos, motivo?}]; si
#                     algún filtro del estado no se aplica a una base (decisión D2), su
#                     `casos` es null y `motivo` es "filtro_no_aplica"
#
# Definición: la del bloque Cifra de casos y la de `resumen.casos`
# (`.tablero_paquete_casos_de_base`, dashboard_tablero_paquete_estudio.R): la consulta
# `{medida: "conteo", variables: []}` con el corte del estado, resuelta por
# `.tablero_resolver_consulta` con el modo del documento. Nivel: el registro de la
# base (persona, o instancia en una hija de repeticiones); sin ponderar, con peso > 0.
# En modo estricto, un estado de menos de `suprimir` casos viaja con `casos` null, igual
# que en un bloque de conteo, y también un estado que la protección oculta en todo el
# tablero para que esos casos no salgan restando (decisión A, dashboard_tablero_grupo_vecino.R):
# el conteo se resuelve con los filtros declarados del documento, como el bloque. En modo
# aviso, un estado sin ningún caso viaja con 0. Es un conteo por estado, como los que ya
# viajan: ningún dato por persona.

#' Casos de una base con un corte, con la definición del bloque de conteo
#' @param filtros Filtros declarados del documento (`documento$cortes`).
#' @return Entero, o NA si la cifra no se publica.
#' @keywords internal
.tablero_paquete_casos_del_corte <- function(fuente, corte, minimo, filtros = NULL) {
  r <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list()), corte, minimo, filtros = filtros)
  celda <- if (length(r$celdas)) r$celdas[[1]] else NULL
  # Modo aviso sin ningún caso: el bloque no tiene celda y lo dice con `sin_casos`; el conteo es 0.
  if (is.null(celda) && any(vapply(r$avisos %||% list(), function(a) identical(a$codigo, "sin_casos"), logical(1)))) {
    return(0L)
  }
  if (is.null(celda) || !identical(celda$estado, "publicable") || is.na(celda$valor %||% NA_real_)) return(NA_integer_)
  as.integer(celda$valor)
}

#' `indice.resumen.casos_por_estado` (forma en la cabecera del archivo)
#'
#' @param estados `.tablero_paquete_estados` (el plan del armado).
#' @param codigos Códigos de las bases (`.tablero_paquete_codigos_base`), la predeterminada primero.
#' @keywords internal
.tablero_paquete_casos_por_estado <- function(ctx, estados, codigos) {
  documento <- ctx$documento
  minimo <- documento$minimo_casos
  activa <- .tablero_ctx_activa(ctx)
  bases <- names(codigos)
  lapply(estados, function(corte) {
    por_base <- lapply(bases, function(b) {
      fuente <- .tablero_ctx_fuente(ctx, b)
      reparto <- .tablero_corte_de_base(corte, documento, b, ctx$info, fuente, ctx$s, activa)   # dashboard_tablero_bases.R
      if (length(reparto$aplica) < length(corte)) {
        return(list(base_datos = unname(codigos[[b]]), casos = NA_integer_, motivo = "filtro_no_aplica"))
      }
      list(base_datos = unname(codigos[[b]]), casos = .tablero_paquete_casos_del_corte(fuente, reparto$aplica, minimo,
                                                                                    documento$cortes))
    })
    out <- list(estado = .tablero_paquete_nombre_estado(corte),
                # Un par por opción: un filtro con varias opciones son varios pares de su variable.
                corte = .tablero_corte_pares(corte),
                casos = por_base[[1]]$casos)
    if (length(por_base) > 1L) out$casos_por_base <- por_base
    out
  })
}

#' Comprueba `indice.resumen.casos_por_estado` en un paquete escrito
#'
#' Un registro por estado (tantos como `resumen.estados`), sin repetir, cada uno con su
#' corte y un conteo entero no negativo o null. Falla con E_TABLERO_PAQUETE_LISTA.
#' @keywords internal
.tablero_paquete_verificar_casos_por_estado <- function(indice) {
  falla <- function(m) .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA", m, archivo = "indice.json",
                                              clave = "casos_por_estado")
  cpe <- indice$resumen$casos_por_estado
  if (is.null(cpe)) falla("El índice del paquete no trae los casos de cada estado.")
  if (length(cpe) != as.integer(indice$resumen$estados %||% -1L)) {
    falla(sprintf("El índice trae los casos de %d estados y el paquete tiene %s.", length(cpe),
                  format(indice$resumen$estados %||% NA)))
  }
  nombres <- vapply(cpe, function(e) as.character(e$estado %||% NA_character_), character(1))
  if (anyNA(nombres) || anyDuplicated(nombres)) falla("Los casos de cada estado traen un estado sin nombre o repetido.")
  conteo_ok <- function(x) is.null(x) || (length(x) == 1L && (is.na(x) || (is.numeric(x) && x >= 0 && x == round(x))))
  for (e in cpe) {
    if (!conteo_ok(e$casos) || !all(vapply(e$casos_por_base %||% list(), function(b) conteo_ok(b$casos), logical(1)))) {
      falla(sprintf("Los casos del estado '%s' no son un conteo.", e$estado))
    }
  }
  invisible(TRUE)
}
