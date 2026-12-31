# Qué respuestas de una fuente entran a Procesamiento: las mismas que cuentan en Monitoreo.
#
# Carga tenía su propia lista de estados válidos y no era la de Monitoreo. En aulas no reconocía
# "validation_status_approved" y ofrecía 0 de 634; en telefónico traía a quien no aceptó participar.
# Aquí se pregunta a la regla de cada modo y se dice por qué queda fuera cada respuesta.

# Para cada fila de `sub` (las de una fuente), "" si cuenta o el motivo por el que no cuenta.
# NULL cuando el modo no tiene una regla por respuesta: ahí sigue el criterio por columna de estado.
.carga_handoff_motivos <- function(s, data, mask) {
  cfg <- s$monitoreo_config %||% list()
  profile <- cfg$monitoreo_profile %||% list()
  familia <- .carga_chr1(profile$family, "")
  if (!any(mask)) return(character(0))
  if (identical(familia, "aulas_universitarias")) {
    return(.carga_handoff_motivos_aulas(data[mask, , drop = FALSE], cfg$aulas_universitarias %||% cfg$aulas %||% list()))
  }
  if (identical(familia, "telefonico") && ".source_role" %in% names(data) &&
      all(as.character(data$.source_role[mask]) %in% "respuestas")) {
    return(.carga_handoff_motivos_telefonico(s, data, mask))
  }
  NULL
}

.carga_handoff_motivos_aulas <- function(sub, acfg) {
  valida <- .monitoreo_aulas_valid_response(sub, acfg) %in% TRUE
  out <- ifelse(valida, "", "No cumplen el criterio de efectivas del estudio")
  out[!valida & .monitoreo_aulas_descartada(sub, acfg) %in% TRUE] <- "Retiradas del operativo"
  out[.monitoreo_kobo_no_aprobada(sub) %in% TRUE] <- "No aprobadas en Kobo"
  plan <- monitoreo_aulas_normalize_plan(acfg$plan %||% list())
  if (length(plan)) {
    atr <- .maac_atribucion(.monitoreo_aulas_df(plan, "plan"), valida, .monitoreo_aulas_response_classroom(sub, acfg))
    out[valida & !(atr$matched %in% TRUE)] <- "Sin un aula del plan"
    out[valida & atr$matched %in% TRUE & atr$fuera %in% TRUE] <- "De aulas que no existían o eran virtuales"
  }
  out
}

.carga_handoff_motivos_telefonico <- function(s, data, mask) {
  data <- .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(s$monitoreo_sources %||% list()))
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  profile <- cfg$monitoreo_profile
  filas <- which(mask)
  estado <- .monitoreo_report_states(data, profile)[filas]
  casos <- .carga_rollup_vigente(s, s$monitoreo_snapshot, data, cfg)$records
  # Sin hoja de barrido no hay casos que conciliar: cuenta lo que está completo.
  cuentan <- filas[estado %in% "Completa"]; repetidas <- integer(0)
  if (length(casos)) {
    casos <- .carga_rollup_respuestas(casos)
    cuentan <- casos$fila[casos$cuenta]
    repetidas <- casos$fila[!casos$cuenta & casos$grupo %in% setdiff(casos$grupo, 0:1)]
  }
  sub <- data[filas, , drop = FALSE]
  out <- rep("Incompletas", length(filas))
  filtro <- .monitoreo_report_effective_filter_mask(sub, monitoreo_normalize_profile(profile))
  if (length(filtro) == length(filas)) out[!filtro] <- "No cumplen el filtro de efectivas, como aceptar participar"
  out[estado %in% "Completa"] <- "Por resolver en Monitoreo, sin contar en el avance"
  out[filas %in% repetidas] <- "Repetidas de una misma persona"
  out[.monitoreo_kobo_no_aprobada(sub) %in% TRUE] <- "No aprobadas en Kobo"
  out[filas %in% cuentan] <- ""
  out
}

# Fuera de la base, agrupadas por motivo y de mayor a menor.
.carga_handoff_excluidas <- function(motivos) {
  motivos <- motivos[nzchar(motivos)]
  if (!length(motivos)) return(list())
  n <- sort(table(motivos), decreasing = TRUE)
  lapply(names(n), function(m) list(motivo = m, respuestas = as.integer(n[[m]])))
}

# La conciliación de casos del corte vigente, como registros. Vale la guardada si es la de este corte. Si no (el
# proyecto se cerró con una versión anterior o Monitoreo aún no se abrió), se calcula con la misma función.
.carga_rollup_vigente <- function(s, snapshot, data, cfg) {
  token <- .monitoreo_dashboard_cache_token(snapshot, data, cfg, report_scope = "queries_summary")
  cache <- s$monitoreo_dashboard_cache_queries_summary
  internal <- if (is.list(cache) && identical(.acb_scalar(s$monitoreo_dashboard_cache_token_queries_summary), token)) {
    (cache$acreditacion_reports %||% list())$internal_queries
  } else {
    NULL
  }
  guardada <- is.list(internal) && identical(.acb_scalar(internal$schema), "monitoreo_acreditacion_internal_queries_v1")
  rollup <- if (guardada) internal$case_rollup else .monitoreo_acreditacion_case_rollup_df(data, cfg$monitoreo_profile)
  list(token = token, records = .acb_records(rollup))
}

# Filas de respuesta (su posición en el corte) con lo que decidió la conciliación.
.carga_rollup_respuestas <- function(records) {
  campo <- function(nombre, vacio) vapply(records, function(r) {
    v <- r[[nombre]]
    if (length(v)) as.character(v[[1]]) else vacio
  }, character(1))
  fila <- suppressWarnings(as.integer(campo("response_row", NA_character_)))
  con <- which(!is.na(fila))
  data.frame(
    fila = fila[con],
    cuenta = vapply(records[con], function(r) isTRUE(.monitoreo_bool(r$counts_in_advance, FALSE)), logical(1)),
    canal = campo("channel", "")[con],
    grupo = suppressWarnings(as.integer(campo("duplicate_group_size", "0")))[con],
    stringsAsFactors = FALSE
  )
}
