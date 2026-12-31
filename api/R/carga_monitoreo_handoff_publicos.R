# Traslado del modo multiactor: una fila por público, con sus canales reunidos.
#
# Un público con dos canales tiene dos fuentes, y mostrar una fila por fuente lo hacía figurar dos veces.
# Las efectivas salen de la conciliación de Monitoreo, la misma que después arma las bases.

# Cada respuesta del corte con su público, su canal y el motivo por el que no cuenta ("" si cuenta).
.carga_handoff_filas_de_publicos <- function(s, data) {
  data <- .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(s$monitoreo_sources %||% list()))
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  profile <- cfg$monitoreo_profile %||% list()
  filas <- which(.monitoreo_report_role_mask(data, "respuestas"))
  if (!length(filas)) return(NULL)
  casos <- .carga_rollup_vigente(s, s$monitoreo_snapshot, data, cfg)$records
  sub <- data[filas, , drop = FALSE]
  actor <- as.character(.monitoreo_report_trace_actor_values(sub, profile))
  clave <- vapply(actor, .estudio_suggestion_slug, character(1), fallback = "sin_actor", USE.NAMES = FALSE)
  motivo <- unname(c(Parcial = "Parciales", Rechazo = "Rechazos", Completa = "Por resolver en Monitoreo, sin contar en el avance")[
    .monitoreo_report_states(data, profile)[filas]])
  motivo[is.na(motivo)] <- "Incompletas"
  motivo[.monitoreo_kobo_no_aprobada(sub) %in% TRUE] <- "No aprobadas en Kobo"
  canal <- rep("", length(filas))
  if (length(casos)) {
    casos <- .carga_rollup_respuestas(casos)
    pos <- match(filas, casos$fila)
    canal <- casos$canal[pos]
    canal[is.na(canal)] <- ""
    motivo[casos$cuenta[pos] %in% TRUE] <- ""
  }
  list(filas = filas, sub = sub, actor = actor, clave = clave, canal = canal, motivo = motivo)
}

.carga_handoff_publicos <- function(s, data) {
  x <- .carga_handoff_filas_de_publicos(s, data)
  if (is.null(x)) return(list())
  sub <- x$sub; filas <- x$filas; actor <- x$actor; clave <- x$clave; canal <- x$canal; motivo <- x$motivo
  indice <- .acm_source_index(s$monitoreo_sources)
  preguntas <- grep("^q[0-9]{4}(?:__.+)?$", names(sub), value = TRUE, perl = TRUE)
  con_q <- Reduce(`|`, lapply(preguntas, function(q) .acm_has_value(sub[[q]])), logical(length(filas)))
  # Una respuesta sin público declarado no tiene base a la que ir: se cuenta en su propia fila.
  orden <- unique(clave[order(clave == "sin_actor")])
  lapply(orden, function(k) {
    i <- which(clave == k)
    canales <- unique(canal[i][nzchar(canal[i])])
    list(
      actor_key = k,
      actor = if (identical(k, "sin_actor")) "Sin público declarado" else actor[i][[1]],
      canales = as.list(canales),
      respuestas = length(i),
      efectivas = as.integer(sum(!nzchar(motivo[i]))),
      excluidas = .carga_handoff_excluidas(motivo[i]),
      formularios_sin_vinculo = .carga_handoff_sin_vinculo(
        s$instrument_revisions, unlist(indice[unique(as.character(sub$.source_id[i][con_q[i] & !nzchar(motivo[i])]))])
      )
    )
  })
}

# Versiones de formulario que no declaran alguna de las encuestas de SurveyMonkey de un público. Las preguntas de
# esa plataforma llegan numeradas, y sin el vínculo no hay cómo saber a qué pregunta del formulario corresponden.
.carga_handoff_sin_vinculo <- function(revisiones, encuestas) {
  if (!length(encuestas)) return(list())
  falta <- vapply(revisiones %||% list(), function(r) {
    origen <- r$source %||% list()
    any(vapply(encuestas, function(e) !identical(.acm_scalar(origen$survey_id), e) &&
                 is.null(.acm_variant_for_survey(origen$variants, e)), logical(1)))
  }, logical(1))
  as.list(unname(vapply((revisiones %||% list())[falta], function(r) .acm_scalar(r$revision_id), character(1))))
}

# Suma los públicos al estado del traslado. Los conteos pasan a ser los del estudio entero.
.carga_handoff_status_publicos <- function(status, s, snapshot) {
  publicos <- .carga_handoff_publicos(s, snapshot$data)
  efectivas <- sum(vapply(publicos, `[[`, 1L, "efectivas"))
  respuestas <- sum(vapply(publicos, `[[`, 1L, "respuestas"))
  status$universe <- "publicos"
  status$publicos <- publicos
  status$detected <- efectivas > 0L
  status$counts <- list(processable = as.integer(efectivas), validada = 0L, revision = 0L, no_defendible = 0L,
                        total = as.integer(respuestas))
  status
}
