# Embudo de alumnos y cobertura por facultad del perfil del marco de aulas.
#
# Vive aparte de calc_muestra_perfil.R para que ese archivo no siga creciendo.
#
# Embudo: Universo, una caja por cada filtro de alumno que de verdad se aplicó
# y la Población objetivo, que es siempre el último paso y calza con
# `poblacion_n`. Qué filtros cuentan lo decide la misma condición que usa
# construir() (`.cm_criterios_seleccion_activa`):
#
# - Sin suite activa, los filtros heredados de la config: pregrado
#   (`require_undergraduate`), condición (`accepted_conditions`) y mayoría de
#   edad (`require_adult`).
# - Con suite activa, esos filtros llegan apagados (TRUE en todas las filas),
#   también cuando la suite solo trae criterios de aula (`minEligible`,
#   `courseLevelRanges`). Entonces cada caja es un criterio de alumno evaluable
#   de la capa "marco", en el orden en que la suite los declara, con su rótulo.
#
# En los dos casos, si el diseño excluye facultades (`excluded_faculties`), esa
# exclusión tiene su caja. Con todos los filtros en caja, la arista final hacia
# la población objetivo vale 0: no queda ningún recorte sin nombre.
#
# Supuesto de la edad (M1): en la suite un estudiante sin edad PASA el criterio
# numérico (sin señal no se restringe); en la rama heredada no pasa. Cuando hay
# estudiantes sin edad, el rótulo lo dice ("incluye N sin edad").

#' Rótulo del paso de edad con el umbral que de verdad se aplicó
#' @keywords internal
.cm_perfil_rotulo_edad <- function(threshold, min_age) {
  fmt <- function(x) format(.cm_aulas_num(x, NA_real_), trim = TRUE, scientific = FALSE)
  if (is.list(threshold)) {
    op <- .cm_aulas_scalar(threshold$op, "")
    if (identical(op, ">=") && is.finite(.cm_aulas_num(threshold$min, NA_real_))) {
      return(sprintf("Edad ≥ %s años", fmt(threshold$min)))
    }
    if (identical(op, "<=") && is.finite(.cm_aulas_num(threshold$max, NA_real_))) {
      return(sprintf("Edad ≤ %s años", fmt(threshold$max)))
    }
    if (identical(op, "between")) {
      return(sprintf("Edad entre %s y %s años", fmt(threshold$min), fmt(threshold$max)))
    }
  }
  sprintf("Edad ≥ %s años", min_age)
}

#' Rótulo de un criterio ordinal (ciclo o nivel) con los valores incluidos
#' @keywords internal
.cm_perfil_rotulo_ordinal <- function(meta, crit) {
  v <- sort(unique(suppressWarnings(as.numeric(crit$includeValues))))
  v <- v[is.finite(v)]
  fmt <- function(x) format(x, trim = TRUE, scientific = FALSE)
  detalle <- if (!length(v)) {
    "todos"
  } else if (length(v) > 1L && all(diff(v) == 1)) {
    sprintf("de %s a %s", fmt(min(v)), fmt(max(v)))
  } else if (length(v) <= 3L) {
    paste(vapply(v, fmt, character(1)), collapse = ", ")
  } else {
    sprintf("%d valores", length(v))
  }
  sprintf("%s: %s", meta$label, detalle)
}

#' Rótulo de un criterio de alumno de la suite, el mismo que usan los pasos de aula
#' @keywords internal
.cm_perfil_rotulo_criterio <- function(id, crit, min_age) {
  meta <- .cm_criterios_var_registry()[[id]] %||% list(label = id)
  kind <- .cm_aulas_scalar(crit$kind, meta$kind %||% "flat")
  if (identical(kind, "numeric")) {
    if (identical(id, "age")) return(.cm_perfil_rotulo_edad(crit$threshold, min_age))
    return(.cm_criterios_label_numeric(meta, crit$threshold))
  }
  if (identical(kind, "ordinal")) return(.cm_perfil_rotulo_ordinal(meta, crit))
  .cm_criterios_label_set(meta, crit)
}

#' Cuántos estudiantes no tienen edad en ninguna de sus filas
#' @keywords internal
.cm_perfil_sin_edad <- function(student_id, age, keep) {
  age <- suppressWarnings(as.numeric(age))
  if (length(age) != length(student_id)) return(0L)
  ids <- student_id[keep & nzchar(student_id)]
  con_edad <- unique(student_id[keep & nzchar(student_id) & is.finite(age)])
  length(setdiff(unique(ids), con_edad))
}

#' Pasos del embudo de estudiantes únicos
#'
#' @param x lista con `student_id`, `universo`, `poblacion_n`, los flags
#'   heredados (`level_ok`, `condition_ok`, `age_ok`) y sus `aplica_*`,
#'   `min_age`, `age`, `formation`, `faculty`, `filters` (config normalizada), `suite_activa`
#'   (`.cm_criterios_seleccion_activa` de la config), `alumno_sel` (salida de
#'   calc_muestra_aulas_criterios_alumno) y `seleccion` (criterios_seleccion).
#' @return lista de pasos `list(id, label, conteo)`.
#' @keywords internal
.cm_perfil_pasos_alumno <- function(x) {
  student_id <- x$student_id
  n <- length(student_id)
  filters <- x$filters %||% list()
  flags_suite <- (x$alumno_sel %||% list())$flags %||% list()
  by <- ((x$seleccion %||% list())$byVariable %||% x$seleccion$por_variable) %||% list()

  pasos <- list(list(id = "universo", label = "Universo", conteo = x$universo))
  acumulado <- nzchar(student_id)
  agregar <- function(id, label, flag) {
    flag <- as.logical(flag)
    if (length(flag) != n) return(invisible(NULL))
    flag[is.na(flag)] <- TRUE
    acumulado <<- acumulado & flag
    pasos[[length(pasos) + 1L]] <<- list(
      id = id, label = label, conteo = .cm_perfil_n_unicos(student_id, acumulado)
    )
  }
  con_sin_edad <- function(label, flag_previo) {
    sin <- .cm_perfil_sin_edad(student_id, x$age, flag_previo)
    if (sin <= 0L) return(label)
    sprintf("%s (incluye %s sin edad)", label, format(sin, big.mark = ",", trim = TRUE))
  }

  if (isTRUE(x$suite_activa)) {
    # Una caja por criterio de alumno evaluable de la capa marco, en el orden de
    # la suite. `flags_suite` solo trae esos (calc_muestra_aulas_criterios_alumno).
    for (id in names(by)) {
      f <- flags_suite[[id]]
      if (is.null(f)) next
      label <- .cm_perfil_rotulo_criterio(id, by[[id]], x$min_age)
      if (identical(id, "age")) label <- con_sin_edad(label, acumulado)
      agregar(id, label, f)
    }
  } else {
    if (isTRUE(x$aplica_pregrado)) {
      patrones <- .cm_aulas_chr_vec(filters$accepted_formation_patterns)
      # Misma decisión que construir(): los patrones de formación mandan solo si
      # la columna trae señal; si no, el pregrado se decide por el nivel.
      label <- if (length(patrones) && any(nzchar(x$formation %||% character(0)))) {
        sprintf("Formación: %s", paste(vapply(patrones, .cm_criterios_label_value, character(1)), collapse = ", "))
      } else {
        "Sin posgrado (según el nivel)"
      }
      agregar("pregrado", label, x$level_ok)
    }
    if (isTRUE(x$aplica_regular)) {
      condiciones <- vapply(.cm_aulas_chr_vec(filters$accepted_conditions), .cm_criterios_label_value, character(1))
      label <- if (length(condiciones) <= 2L) {
        sprintf("Condición: %s", paste(condiciones, collapse = " y "))
      } else {
        sprintf("Condición: %d valores", length(condiciones))
      }
      agregar("regular", label, x$condition_ok)
    }
    if (isTRUE(x$aplica_mayor_edad)) {
      agregar("mayor-edad", .cm_perfil_rotulo_edad(NULL, x$min_age), x$age_ok)
    }
  }

  excluidas <- unlist(filters$excluded_faculties, use.names = FALSE)
  if (length(excluidas) && length(x$faculty) == n) {
    agregar("facultades-excluidas", "Facultades excluidas por diseño",
            !.cm_aulas_facultad_excluida(x$faculty, excluidas))
  }

  pasos[[length(pasos) + 1L]] <- list(
    id = "poblacion", label = "Población objetivo", conteo = as.integer(x$poblacion_n)
  )
  pasos
}

#' Universo y elegibles por facultad
#'
#' Cada estudiante cuenta en una sola facultad. Si entra a la población, cuenta
#' en la facultad de su fila elegible, que es la misma que usa `population`
#' (la primera fila elegible del estudiante). Si no entra, cuenta en la
#' facultad de su primera fila. Por eso el universo de cada facultad depende de
#' la fila elegible: un estudiante con filas en dos facultades que solo es
#' elegible en la segunda cuenta en la segunda, aunque su primera fila sea de
#' la otra. Así `universo_n = elegibles_n + no_elegibles_n` en cada facultad, la
#' suma de `universo_n` es el universo del perfil y la de `elegibles_n` es
#' `poblacion_n`. Las facultades sin ningún elegible también aparecen, con
#' todos sus estudiantes como no elegibles.
#'
#' @keywords internal
.cm_perfil_cobertura_facultades <- function(student_id, faculty, population) {
  vacio <- data.frame(
    nombre = character(0), universo_n = integer(0),
    elegibles_n = integer(0), no_elegibles_n = integer(0),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  keep <- nzchar(student_id)
  if (!any(keep)) return(vacio)
  sid <- student_id[keep]
  fac <- faculty[keep]
  primera <- !duplicated(sid)
  fac_de <- stats::setNames(fac[primera], sid[primera])
  pop_sid <- .cm_aulas_values(population, "student_id", "")
  pop_fac <- .cm_aulas_values(population, "faculty", "")
  en_universo <- nzchar(pop_sid) & pop_sid %in% names(fac_de)
  fac_de[pop_sid[en_universo]] <- pop_fac[en_universo]
  elegible <- names(fac_de) %in% pop_sid[en_universo]
  nombres <- ifelse(nzchar(fac_de), unname(fac_de), "Sin facultad")
  unicas <- unique(nombres)
  universo_n <- vapply(unicas, function(f) sum(nombres == f), integer(1))
  elegibles_n <- vapply(unicas, function(f) sum(nombres == f & elegible), integer(1))
  out <- data.frame(
    nombre = unicas,
    universo_n = as.integer(universo_n),
    elegibles_n = as.integer(elegibles_n),
    no_elegibles_n = as.integer(universo_n - elegibles_n),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  out <- out[order(-out$universo_n, out$nombre), , drop = FALSE]
  rownames(out) <- NULL
  out
}
