# =============================================================================
# Hallazgos: un mismo valor marcado por varias reglas es un solo hallazgo
# =============================================================================
# El límite del formulario ("entre 0 y 60") y la regla propia de rango marcan la misma respuesta de la misma persona.
# Con un hallazgo por regla, el mismo valor se contaba dos veces y pedía dos decisiones, y la segunda no cambiaba nada.
#
# Solo se comparan reglas que miran una única pregunta, la misma, en la misma tabla:
#   - si marcan exactamente las mismas filas, van juntas: una es la que se ve (`reglas_coincidentes` nombra a las
#     demás) y las otras llevan `coincide_con` con su id. La decisión de la que se ve vale para todas.
#   - si coinciden en parte, siguen separadas, y las filas que otra decisión lista ya cambia o excluye cuentan como
#     cubiertas. "Dejar como está" una regla no decide sobre otra que marca otras filas.
# Las reglas siguen separadas en la auditoría, en el plan y en el registro de decisiones.

# Acciones que resuelven un valor para cualquier regla que lo marque.
.limpieza_decision_resuelve_valor <- function(d, variable) {
  if (!identical(calc_str(d$status, ""), "ready")) return(FALSE)
  accion <- calc_str(d$action_type, "")
  if (identical(accion, "exclude_cases")) return(TRUE)
  accion %in% .LIMPIEZA_ACCIONES_SOBRE_VARIABLE && identical(calc_str(d$target_variable, ""), variable)
}

#' Une en la cola los hallazgos que son el mismo valor (ver la cabecera del archivo).
#' @param queue cola de `.limpieza_build_decision_queue()`, una entrada por regla con casos.
#' @keywords internal
.limpieza_unir_coincidentes <- function(queue, scope, decisions) {
  variables <- vapply(queue, function(q) {
    v <- as.character(unlist(q$variables, use.names = FALSE))
    if (length(v) == 1L && !is.na(v)) v else ""
  }, character(1))
  repetidas <- unique(variables[nzchar(variables) & duplicated(variables)])
  de_regla <- function(id) Filter(function(d) identical(calc_str(d$source_id, ""), id), decisions)
  for (v in repetidas) {
    i_v <- which(variables == v)
    mapas <- lapply(queue[i_v], function(q) .limpieza_rule_case_map(scope$evaluacion, q$source_id))
    tablas <- vapply(mapas, function(m) m$table, character(1))
    for (t in unique(tablas)) {
      del_grupo <- tablas == t & lengths(lapply(mapas, `[[`, "row_idx")) > 0L
      if (sum(del_grupo) < 2L) next
      queue[i_v[del_grupo]] <- .limpieza_unir_grupo(queue[i_v[del_grupo]], mapas[del_grupo], v, scope, de_regla)
    }
  }
  queue
}

.limpieza_unir_grupo <- function(items, mapas, variable, scope, de_regla) {
  filas <- lapply(mapas, `[[`, "row_idx")
  propias <- lapply(items, function(q) de_regla(calc_str(q$source_id, "")))
  lista <- vapply(propias, function(ds) any(vapply(ds, function(d) identical(d$status, "ready"), logical(1))), logical(1))

  # Lo que ya resolvió la decisión de otra regla sobre el mismo valor.
  for (i in seq_along(items)) {
    if (!isTRUE(items[[i]]$pending)) next
    ready <- Filter(function(d) identical(d$status, "ready"), propias[[i]])
    ajenas <- Filter(function(d) .limpieza_decision_resuelve_valor(d, variable), unlist(propias[-i], recursive = FALSE))
    if (!length(ajenas)) next
    cobertura <- .limpieza_decision_coverage(scope, items[[i]]$source_id, ready, items[[i]]$n_casos, ajenas = ajenas)
    items[[i]]$n_casos_cubiertos <- cobertura$covered
    items[[i]]$n_casos_pendientes <- cobertura$pending
    items[[i]]$pending <- !isTRUE(cobertura$covers_all)
  }

  firma <- vapply(filas, function(x) paste(sort(x), collapse = ","), character(1))
  del_formulario <- vapply(items, function(q) !startsWith(calc_str(q$source_id, ""), "RC_"), logical(1))
  for (f in unique(firma[duplicated(firma)])) {
    juntas <- which(firma == f)
    juntas <- juntas[order(!lista[juntas], !del_formulario[juntas])]
    primera <- juntas[[1L]]
    otras <- juntas[-1L]
    items[[primera]]$reglas_coincidentes <- lapply(items[otras], function(q) {
      list(source_id = q$source_id, nombre_regla = q$nombre_regla)
    })
    for (j in otras) {
      items[[j]]$coincide_con <- items[[primera]]$source_id
      items[[j]]$pending <- items[[primera]]$pending
      items[[j]]$n_casos_cubiertos <- items[[primera]]$n_casos_cubiertos
      items[[j]]$n_casos_pendientes <- items[[primera]]$n_casos_pendientes
    }
  }
  items
}

#' La cola como se decide y se cuenta: sin las reglas que van dentro de otro hallazgo, nombradas en él.
#' @keywords internal
.limpieza_cola_unida <- function(queue) {
  nombres <- stats::setNames(vapply(queue, function(q) calc_str(q$nombre_regla, ""), character(1)),
                             vapply(queue, function(q) calc_str(q$source_id, ""), character(1)))
  visibles <- Filter(function(q) is.null(q$coincide_con), queue)
  lapply(visibles, function(q) {
    q$reglas_coincidentes <- lapply(q$reglas_coincidentes %||% list(), function(r) {
      r$nombre_regla <- nombres[[r$source_id]]
      r
    })
    q
  })
}
