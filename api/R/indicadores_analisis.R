# =============================================================================
# Análisis guardados en el documento de indicadores (ADR 0153, F2.5)
# =============================================================================
#
# Cada base del documento `indicadores/v1` suma la lista opcional `analisis`:
# configuraciones de la superficie de Análisis que viajan en el .pulso. El
# backend valida solo la envoltura (`id`, `tipo`, `nombre`); el resto de campos
# es la configuración del análisis y se conserva tal cual (objeto opaco). Un
# análisis puede citar indicadores que ya no existen: la superficie lo muestra
# como retirado y aquí no es error.

INDICADORES_ANALISIS_TIPOS <- c("cuadrantes", "brechas", "diferencias", "distribucion",
                                "relacion_resultado", "relaciones")

.indicadores_norm_un_analisis <- function(a, base) {
  if (!.indicadores_es_objeto(a) || !length(a)) {
    .indicadores_invalido(sprintf("Cada análisis de la base '%s' debe ser un objeto.", base), base = base)
  }
  a$id <- .indicadores_id(a$id, "analisis.id", list(base = base))
  tipo <- a$tipo
  if (!.indicadores_es_texto1(tipo) || !tipo %in% INDICADORES_ANALISIS_TIPOS) {
    .indicadores_invalido(
      sprintf("El análisis '%s' tiene un tipo que no se conoce: '%s'. Los tipos son: %s.", a$id,
              if (.indicadores_es_texto1(tipo)) tipo else "", paste(INDICADORES_ANALISIS_TIPOS, collapse = ", ")),
      base = base, analisis = a$id, campo = "tipo")
  }
  nombre <- if (.indicadores_es_texto1(a$nombre)) trimws(a$nombre) else ""
  if (!nzchar(nombre)) {
    .indicadores_invalido(sprintf("El análisis '%s' necesita un nombre.", a$id),
                          base = base, analisis = a$id, campo = "nombre")
  }
  a$nombre <- nombre
  a
}

#' Análisis de una base, validados. NULL o lista vacía dan lista vacía.
#' @keywords internal
.indicadores_norm_analisis <- function(x, base) {
  if (!.indicadores_es_arreglo(x)) {
    .indicadores_invalido(sprintf("'analisis' de la base '%s' debe ser una lista.", base), base = base, campo = "analisis")
  }
  out <- lapply(x %||% list(), .indicadores_norm_un_analisis, base = base)
  if (length(out)) {
    .indicadores_ids_unicos(vapply(out, `[[`, character(1), "id"), "análisis", base)
  }
  out
}
