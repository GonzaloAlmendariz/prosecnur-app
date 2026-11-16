# =============================================================================
# monitoreo_territorial_cifras.R — una cifra, una base (M4, D5)
# =============================================================================
#
# Tres cifras de Control territorial contaban cosas distintas con la misma
# palabra (docs/qa/checklist-zonas-monitoreo-territorial-2026-11-15.md, M4):
#
# - Bandeja: "En bandeja 265" sumaba 255 respuestas y 10 UMP iniciadas
#   incompletas, y elegía las respuestas con otra máscara que Avance (sin
#   `geo_sin_cruce` y exigiendo `source_effective`). Ahora la bandeja
#   (`review_cases`) tiene solo respuestas en observación, con la misma máscara
#   que `advance$observacion` (`.monitoreo_territorial_mascaras_efectivas`), y
#   las UMP iniciadas incompletas van aparte, en `incomplete_blocks`, con los
#   campos de caso que la bandeja pintaba.
#   Grano: respuesta. Base: efectivas de la fase y el corte. Invariante:
#   `length(review_cases)` (o `review_cases_total` si hubo corte a 5000) es
#   `advance$observacion`.
# - Anulados: el resumen contaba solo las anulaciones caso por caso. Ahora
#   `annulled_by_scope` desglosa `annulled_responses` (grano: respuesta) por el
#   alcance de la anulación que la anula; la suma es `annulled_responses`.
# - Conciliación: "14" eran códigos distintos y la lista traía 15 entradas
#   (un código con dos). Cada entrada dice ahora cuántos casos del corte
#   concilia (`casos`) y si toca alguno (`en_corte`).
#
# `monitoreo_engine.R` está congelado a crecimiento: solo llama a estas
# funciones.
# =============================================================================

# Motivos de observación por respuesta, en el vocabulario de
# `.monitoreo_territorial_observation_reasons`. El audit los trae resueltos en
# `observation_reasons` (texto separado por ";"), que es lo que decidió la
# observación; sin esa columna (corte anterior, fixture) se recalculan desde
# `geo_estado` y `duration_status`.
.mtc_motivos_de_observacion <- function(audit) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  if (!n) return(list())
  if ("observation_reasons" %in% names(audit)) {
    raw <- as.character(audit$observation_reasons)
    raw[is.na(raw)] <- ""
    return(lapply(strsplit(raw, ";", fixed = TRUE), function(x) {
      x <- trimws(x)
      unique(x[nzchar(x)])
    }))
  }
  col <- function(name) {
    if (!name %in% names(audit)) return(rep("", n))
    x <- as.character(audit[[name]])
    x[is.na(x)] <- ""
    x
  }
  .monitoreo_territorial_observation_reasons(col("geo_estado"), col("duration_status"))
}

# El tipo de caso y el código de `reason` que la bandeja ya conocía, desde el
# motivo principal. `type` decide el filtro del frontend (gps, duration,
# record) y `reason` conserva sus códigos (gps_muy_lejos, duracion_menor_5_min…).
.MTC_TIPO_DE_MOTIVO <- c(
  gps_sin_gps = "gps", gps_sin_cruce = "gps", gps_revision = "gps", gps_lejos = "gps",
  duracion_muy_corta = "duration", duracion_corta = "duration"
)
.MTC_REASON_DE_MOTIVO <- c(
  gps_sin_gps = "gps_sin_gps", gps_sin_cruce = "gps_sin_cruce", gps_revision = "gps_fuera_zona",
  gps_lejos = "gps_muy_lejos", duracion_muy_corta = "duracion_menor_2_min", duracion_corta = "duracion_menor_5_min"
)

# Una respuesta en observación como caso de la bandeja. Conserva los campos que
# la bandeja publicaba y agrega `motivo` (el principal) y `motivos` (todos).
.mtc_caso_de_respuesta <- function(audit, i, motivos, phase) {
  n <- nrow(audit)
  value <- function(col, default = "") {
    if (!col %in% names(audit) || i < 1L || i > n) return(default)
    x <- audit[[col]][[i]]
    if (is.null(x) || length(x) == 0L || (length(x) == 1L && is.na(x))) return(default)
    x
  }
  chr <- function(col, default = "") trimws(as.character(value(col, default)))
  num <- function(col) {
    x <- suppressWarnings(as.numeric(value(col, NA_real_)))
    if (length(x) == 0L || is.na(x)) NA_real_ else x
  }
  motivo <- if (length(motivos)) motivos[[1]] else ""
  # Lista cerrada: un motivo que el productor añada sin traerlo aquí no se
  # descarta. El caso sigue en la bandeja (cuenta para el invariante) como
  # registro y con su código tal cual en `reason`, a la vista.
  conocido <- nzchar(motivo) && motivo %in% names(.MTC_TIPO_DE_MOTIVO)
  kind <- if (conocido) .MTC_TIPO_DE_MOTIVO[[motivo]] else "record"
  reason <- if (conocido) .MTC_REASON_DE_MOTIVO[[motivo]] else if (nzchar(motivo)) motivo else "observacion_sin_motivo"
  response_id <- chr("response_id", paste0("row-", i))
  duration_status <- chr("duration_status", "")
  issues_value <- chr("issues", "")
  if (!nzchar(issues_value) && identical(kind, "record")) issues_value <- reason
  list(
    id = paste(kind, response_id, i, sep = ":"),
    type = kind,
    reason = reason,
    motivo = motivo,
    motivos = as.list(motivos),
    action = switch(kind, gps = "map", duration = "duration", "record"),
    phase = .monitoreo_scalar(phase, ""),
    response_id = response_id,
    row_index = .monitoreo_int(value("row_index", i), i),
    district = chr("distrito", chr("district_code", "Sin distrito")),
    ubigeo = chr("ubigeo", chr("district_code", "")),
    ump = chr("declared_ump_raw", chr("nearest_block_id", "")),
    block_id = chr("advance_block_id", chr("nearest_block_id", "")),
    block_type = chr("advance_block_type", chr("nearest_block_type", "")),
    # UMP de la manzana de la hoja de ruta (en un reemplazo, la titular): con ella la ficha pide sus casos.
    advance_block_ump = chr("advance_block_ump", ""),
    # Lo que escribió el encuestador y si coordinación lo corrigió en Conciliación (no un arreglo de formato).
    ump_escrita = chr("declared_ump_raw", ""),
    ump_corregida = isTRUE(.monitoreo_territorial_ump_corregida(
      chr("declared_ump_raw", ""), chr("advance_block_ump", ""), chr("advance_block_match_source", "")
    )),
    responsible = .monitoreo_territorial_review_case_responsible(
      chr("responsible_display", chr("enumerator_assigned", chr("submitted_by", "")))
    ),
    submitted_by = chr("submitted_by", ""),
    sex = chr("sex", ""),
    age = num("age"),
    pulso_code = chr("pulso_code_normalized", chr("pulso_code", "")),
    pulso_code_raw = chr("pulso_code_raw", ""),
    pulso_code_recognized = isTRUE(value("pulso_code_recognized", FALSE)),
    pulso_code_reconciled = isTRUE(value("pulso_code_reconciled", FALSE)),
    advance_valid = isTRUE(value("advance_valid", TRUE)),
    source_effective = isTRUE(value("source_effective", TRUE)),
    submission_date_iso = chr("submission_date_iso", ""),
    submission_date = chr("submission_date", ""),
    submission_hour = chr("submission_hour", ""),
    submission_datetime = chr("submission_datetime", ""),
    duration_seconds = num("duration_seconds"),
    duration_status = duration_status,
    duration_operational_status = chr("duration_operational_status", .monitoreo_territorial_duration_operational_status(duration_status)[[1]]),
    duration_operational_label = chr("duration_operational_label", .monitoreo_territorial_duration_operational_label(duration_status)[[1]]),
    distance_m = num("distance_m"),
    # D2: `distance_m` es la manzana de la muestra más cercana (puede ser de
    # otra UMP); la que decide el estado es la de su UMP. Viajan las dos con su id.
    own_block_distance_m = num("own_block_distance_m"),
    own_block_id = chr("own_block_id", ""),
    own_block_distance_source = chr("own_block_distance_source", ""),
    nearest_block_id = chr("nearest_block_id", ""),
    geo_estado = chr("geo_estado", ""),
    observation_status = chr("observation_status", ""),
    validation_status = chr("validation_status", ""),
    validation_decision = chr("validation_decision", ""),
    status = .monitoreo_territorial_review_case_status(
      chr("observation_status", ""), chr("validation_status", ""), chr("validation_decision", "")
    ),
    issues = issues_value
  )
}

#' Casos de la bandeja territorial: las respuestas en observación.
#'
#' Misma máscara que `advance$observacion`; las UMP iniciadas incompletas ya no
#' entran (van en `incomplete_blocks`, ver `.monitoreo_territorial_incomplete_block_cases`).
#' `block_progress` se acepta solo por compatibilidad de firma y debe venir
#' vacío: pasarle UMP sería esperar que entren a la bandeja.
#' @keywords internal
.monitoreo_territorial_internal_review_cases <- function(audit, block_progress = list(), phase = "") {
  if (length(block_progress)) {
    stop_api(500L, "E_INTERNAL", "La bandeja territorial ya no recibe UMP: van en incomplete_blocks.",
             list(block_progress = length(block_progress)))
  }
  if (is.null(audit) || !is.data.frame(audit) || !nrow(audit)) return(list())
  observacion <- .monitoreo_territorial_mascaras_efectivas(audit)$observacion
  idx <- which(observacion %in% TRUE)
  if (!length(idx)) return(list())
  motivos <- .mtc_motivos_de_observacion(audit)
  lapply(idx, function(i) .mtc_caso_de_respuesta(audit, i, motivos[[i]], phase))
}

#' Las UMP iniciadas incompletas (`validas > 0` y bajo su meta), con los campos
#' de caso que la bandeja pintaba (`id`, `type = "ump"`, `reason`, `district`,
#' `responsible`, `meta`…). Cada entrada sigue siendo la fila de
#' `block_progress`: sus campos mandan cuando coinciden.
#' @keywords internal
.monitoreo_territorial_incomplete_block_cases <- function(block_progress = list(), phase = "") {
  out <- list()
  for (block in block_progress %||% list()) {
    target <- .monitoreo_territorial_block_review_target(block)
    validas <- max(0L, .monitoreo_int(block$validas, 0L))
    if (!(validas > 0L && validas < target)) next
    block_id <- .monitoreo_scalar(block$id_manzana, "")
    block_key <- if (nzchar(block_id)) block_id else paste(
      .monitoreo_scalar(block$ubigeo, "sin_ubigeo"), .monitoreo_scalar(block$zona, "sin_zona"),
      .monitoreo_scalar(block$manzana, "sin_manzana"), length(out) + 1L, sep = "-"
    )
    caso <- list(
      id = paste("ump", "ump_iniciada_incompleta", block_key, sep = ":"),
      type = "ump",
      reason = "ump_iniciada_incompleta",
      action = "ump",
      phase = .monitoreo_scalar(phase, ""),
      district = .monitoreo_scalar(block$distrito, "Sin distrito"),
      block_id = block_id,
      block_type = .monitoreo_scalar(block$tipo_manzana, "titular"),
      responsible = .monitoreo_territorial_review_case_responsible(block$responsable %||% ""),
      validas = validas,
      meta = target,
      status = "pendiente",
      issues = "ump_iniciada_incompleta"
    )
    out[[length(out) + 1L]] <- utils::modifyList(caso, block)
  }
  out
}

#' Bandeja de Consultas territorial: respuestas en observación, UMP iniciadas
#' incompletas y casos de la hoja de ruta, cada uno en su lista.
#'
#' Los casos de la hoja de ruta (asignación sin respuesta, UMP o código
#' equivocado) no son respuestas en observación: van en
#' `route_sheet_review_cases` y no en `review_cases`. `review_cases_total` es
#' el conteo antes del corte a 5000 (`cortar = TRUE`, scope de Consultas).
#' @keywords internal
.monitoreo_territorial_bandeja_consultas <- function(audit, block_progress, route_sheet_review_cases = list(),
                                                     phase = "", cortar = FALSE) {
  review_cases <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = phase)
  incomplete_blocks <- .monitoreo_territorial_incomplete_block_cases(block_progress, phase = phase)
  total <- length(review_cases)
  if (isTRUE(cortar)) {
    incomplete_blocks <- utils::head(incomplete_blocks, 300L)
    review_cases <- utils::head(review_cases, 5000L)
  }
  list(
    incomplete_blocks = incomplete_blocks,
    review_cases = review_cases,
    review_cases_total = as.integer(total),
    route_sheet_review_cases = route_sheet_review_cases %||% list(),
    # ADR 0149 §4: UMP con casos en la titular y en su reemplazo que esperan la decisión de coordinación.
    ump_consultas_manzana = .monitoreo_territorial_consultas_manzana(block_progress, phase = phase)
  )
}

#' Las consultas pendientes de casos en ambas manzanas, una por UMP, desde las filas por UMP en uso. Pura.
#' @keywords internal
.monitoreo_territorial_consultas_manzana <- function(block_progress = list(), phase = "") {
  out <- list()
  for (row in block_progress %||% list()) {
    q <- row$consulta_manzanas
    if (!is.list(q) || !identical(.monitoreo_scalar(q$estado, ""), "pendiente")) next
    out[[length(out) + 1L]] <- list(
      id = paste("ump", "casos_en_ambas_manzanas", .monitoreo_scalar(row$ump_id, ""), sep = ":"),
      type = "ump", reason = "casos_en_ambas_manzanas", action = "decidir_manzana",
      phase = .monitoreo_scalar(phase, ""),
      ump_id = .monitoreo_scalar(row$ump_id, ""), ump = .monitoreo_scalar(row$ump, ""),
      district = .monitoreo_scalar(row$distrito, ""), ubigeo = .monitoreo_scalar(row$ubigeo, ""),
      manzana_en_uso = .monitoreo_scalar(row$manzana_en_uso, ""), en_uso_tipo = .monitoreo_scalar(row$en_uso_tipo, ""),
      manzana_fuera_de_uso = .monitoreo_scalar(q$manzana_fuera_de_uso, ""),
      casos_en_uso = .monitoreo_int(row$validas_en_uso, 0L), casos_fuera_de_uso = .monitoreo_int(q$casos_fuera_de_uso, 0L),
      opciones = q$opciones %||% list()
    )
  }
  out
}

# -----------------------------------------------------------------------------
# Anulaciones de producción por alcance
# -----------------------------------------------------------------------------

#' Por alcance, qué respuestas anula alguna anulación activa de la fase.
#'
#' Los alcances son los que produce `.monitoreo_territorial_production_annulment_scope`:
#' `all_production` (toda la producción de un responsable, por su clave) y
#' `response` (una respuesta, por su id). La máscara total es su unión.
#' @keywords internal
.monitoreo_territorial_production_annulment_scope_masks <- function(audit, tcfg, phase = "field") {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  out <- list(all_production = rep(FALSE, n), response = rep(FALSE, n))
  if (!n) return(out)
  entries <- .monitoreo_territorial_active_production_annulments(tcfg, phase)
  if (!length(entries)) return(out)
  scopes <- vapply(entries, function(entry) .monitoreo_territorial_production_annulment_scope(entry$scope), character(1))
  keys <- unique(vapply(entries[scopes != "response"], function(entry) .monitoreo_scalar(entry$responsible_key, ""), character(1)))
  keys <- keys[nzchar(keys)]
  if (length(keys)) {
    candidates <- .monitoreo_territorial_responsible_candidate_keys(audit)
    if (length(candidates)) out$all_production <- apply(candidates, 1, function(row) any(row %in% keys))
  }
  response_keys <- unique(vapply(entries[scopes == "response"], function(entry) .monitoreo_scalar(entry$response_id, ""), character(1)))
  response_keys <- response_keys[nzchar(response_keys)]
  if (length(response_keys)) {
    candidates <- .monitoreo_territorial_response_candidate_keys(audit)
    if (length(candidates)) out$response <- apply(candidates, 1, function(row) any(row %in% response_keys))
  }
  out
}

#' Respuestas anuladas por alcance. Grano: respuesta; la suma es
#' `annulled_responses` (`sum(annulled_mask)`).
#'
#' Una respuesta alcanzada por los dos alcances cuenta en `all_production`: la
#' anulación de la producción entera ya la anula. Si `annulled_mask` marca una
#' respuesta que ningún alcance activo alcanza (máscara de otro origen), va en
#' `sin_alcance`, que solo aparece cuando no es cero.
#' @keywords internal
.monitoreo_territorial_annulled_by_scope <- function(audit, tcfg, phase = "field", annulled_mask = NULL) {
  m <- .monitoreo_territorial_production_annulment_scope_masks(audit, tcfg, phase)
  if (is.null(annulled_mask)) annulled_mask <- m$all_production | m$response
  annulled_mask <- annulled_mask %in% TRUE
  produccion <- annulled_mask & m$all_production
  respuesta <- annulled_mask & !m$all_production & m$response
  out <- list(response = as.integer(sum(respuesta)), all_production = as.integer(sum(produccion)))
  sin_alcance <- sum(annulled_mask & !m$all_production & !m$response)
  if (sin_alcance > 0L) out$sin_alcance <- as.integer(sin_alcance)
  out
}

# -----------------------------------------------------------------------------
# Conciliación de códigos de encuestador
# -----------------------------------------------------------------------------

#' Concilia los códigos no reconocidos del corte con las entradas de la fase.
#'
#' Por respuesta manda la entrada con su `response_id`; si no hay, la del
#' código (entrada antigua sin id). Una entrada cuyo código asignado no está en
#' el padrón no concilia. Devuelve `assigned_code` por fila ("" si no
#' concilia) y las entradas con `casos` (cuántas respuestas del corte concilia,
#' grano: respuesta) y `en_corte` (`casos > 0`).
#' @keywords internal
.monitoreo_territorial_conciliar_codigos <- function(entries, roster_code_map, roster_format,
                                                     pulso_code, response_ids, auto_recognized) {
  n <- length(pulso_code)
  por_respuesta <- list()
  por_codigo <- list()
  for (k in seq_along(entries)) {
    entry <- entries[[k]]
    if (!is.list(entry)) next
    assigned <- .monitoreo_territorial_clean_code(entry$assigned_code, roster_format)
    if (!nzchar(assigned) || !assigned %in% names(roster_code_map)) next
    response_id <- trimws(.monitoreo_scalar(entry$response_id, ""))
    normalized <- .monitoreo_territorial_clean_code(entry$normalized_code %||% entry$raw_code, roster_format)
    if (nzchar(response_id)) {
      por_respuesta[[response_id]] <- list(k = k, assigned = assigned)
    } else if (nzchar(normalized)) {
      por_codigo[[normalized]] <- list(k = k, assigned = assigned)
    }
  }
  assigned_code <- rep("", n)
  casos <- integer(length(entries))
  for (i in seq_len(n)) {
    if (!nzchar(pulso_code[[i]]) || isTRUE(auto_recognized[[i]])) next
    rid <- response_ids[[i]] %||% ""
    hit <- if (nzchar(rid)) por_respuesta[[rid]] else NULL
    if (is.null(hit)) hit <- por_codigo[[pulso_code[[i]]]]
    if (is.null(hit)) next
    assigned_code[[i]] <- hit$assigned
    casos[[hit$k]] <- casos[[hit$k]] + 1L
  }
  entries <- lapply(seq_along(entries), function(k) {
    entry <- entries[[k]]
    if (!is.list(entry)) return(entry)
    entry$casos <- as.integer(casos[[k]])
    entry$en_corte <- casos[[k]] > 0L
    entry
  })
  list(assigned_code = assigned_code, entries = entries)
}
