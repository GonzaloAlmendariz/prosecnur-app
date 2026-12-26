# Una cifra, una base en Control territorial (M4, D5 del checklist
# docs/qa/checklist-zonas-monitoreo-territorial-2026-11-15.md;
# `monitoreo_territorial_cifras.R`).
#
# En acnur_acg la bandeja decía 265 (211 GPS + 44 duración + 10 UMP) y Avance
# 255 en observación; "Anulados" decía 0 con 342 respuestas anuladas por dos
# anulaciones de producción entera; Conciliación decía 14 y la lista traía 15.

# Audit mínimo: cinco efectivas y una no efectiva.
# - "sin-cruce": efectiva con `geo_sin_cruce`. Avance la cuenta en observación;
#   la bandeja vieja no (su lista de GPS no traía `geo_sin_cruce`).
# - "corta-normal": `duration_status = "corta"` con `duration_operational_status
#   = "normal"`. Avance la observa por `duration_status`; la bandeja vieja
#   miraba el estado operativo y la dejaba fuera.
# - "lejos-y-corta": dos motivos; el principal es el del GPS.
# - "no-fuente": efectiva para Avance con `source_effective = FALSE`. La
#   bandeja vieja exigía `source_effective`; Avance no.
.mtc_audit <- function() {
  data.frame(
    response_id = c("ok", "sin-cruce", "corta-normal", "lejos-y-corta", "no-fuente", "no-efectiva"),
    distrito = "SAN JUAN DE MIRAFLORES",
    ubigeo = "150133",
    advance_valid = c(TRUE, TRUE, TRUE, TRUE, TRUE, FALSE),
    source_effective = c(TRUE, TRUE, TRUE, TRUE, FALSE, FALSE),
    geo_estado = c("geo_ok", "geo_sin_cruce", "geo_ok", "geo_no_defendible", "geo_revision", "geo_no_defendible"),
    duration_status = c("esperada", "esperada", "corta", "corta", "esperada", "corta"),
    duration_operational_status = c("normal", "normal", "normal", "corto", "normal", "corto"),
    observation_reasons = c("", "gps_sin_cruce", "duracion_corta", "gps_lejos;duracion_corta", "gps_revision", "gps_lejos;duracion_corta"),
    observation_status = c("sin_observacion", "en_observacion", "en_observacion", "en_observacion", "en_observacion", "no_valida"),
    validation_status = c("validada", "revision", "revision", "revision", "revision", "no_defendible"),
    stringsAsFactors = FALSE
  )
}

.mtc_bloques <- function() {
  list(
    list(id_manzana = "150133001001", ubigeo = "150133", distrito = "SAN JUAN DE MIRAFLORES",
         zona = "001", manzana = "001", entrevistas = 8L, validas = 3L, responsable = "P842"),
    list(id_manzana = "150133001002", ubigeo = "150133", distrito = "SAN JUAN DE MIRAFLORES",
         zona = "001", manzana = "002", entrevistas = 8L, validas = 8L),
    list(id_manzana = "150133001003", ubigeo = "150133", distrito = "SAN JUAN DE MIRAFLORES",
         zona = "001", manzana = "003", entrevistas = 8L, validas = 0L)
  )
}

test_that("la bandeja cuenta las mismas respuestas en observación que Avance, y nada más", {
  audit <- .mtc_audit()
  casos <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = "field")
  observacion <- .monitoreo_territorial_efectivas(audit)$en_observacion
  expect_identical(observacion, 4L)
  expect_identical(length(casos), observacion)
  ids <- vapply(casos, `[[`, character(1), "response_id")
  expect_setequal(ids, c("sin-cruce", "corta-normal", "lejos-y-corta", "no-fuente"))
  expect_true(all(vapply(casos, function(x) x$type %in% c("gps", "duration", "record"), logical(1))))
  expect_false(any(vapply(casos, `[[`, character(1), "type") == "ump"))

  por_id <- stats::setNames(casos, ids)
  # Motivo principal y todos los motivos, en el vocabulario de Avance.
  expect_identical(por_id[["lejos-y-corta"]]$motivo, "gps_lejos")
  expect_identical(unlist(por_id[["lejos-y-corta"]]$motivos), c("gps_lejos", "duracion_corta"))
  expect_identical(por_id[["lejos-y-corta"]]$type, "gps")
  expect_identical(por_id[["lejos-y-corta"]]$reason, "gps_muy_lejos")
  expect_identical(por_id[["sin-cruce"]]$type, "gps")
  expect_identical(por_id[["sin-cruce"]]$reason, "gps_sin_cruce")
  expect_identical(por_id[["corta-normal"]]$type, "duration")
  expect_identical(por_id[["corta-normal"]]$reason, "duracion_menor_5_min")
  expect_identical(unlist(por_id[["corta-normal"]]$motivos), "duracion_corta")
  # Los campos que la bandeja ya publicaba siguen ahí.
  campos <- c("id", "action", "phase", "district", "ubigeo", "ump", "block_id", "responsible",
              "sex", "age", "duration_seconds", "distance_m", "geo_estado", "status", "issues")
  expect_true(all(campos %in% names(por_id[["sin-cruce"]])))
})

test_that("sin la columna de motivos, la bandeja los recalcula desde GPS y duración", {
  audit <- .mtc_audit()
  audit$observation_reasons <- NULL
  casos <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = "field")
  expect_identical(length(casos), 4L)
  por_id <- stats::setNames(casos, vapply(casos, `[[`, character(1), "response_id"))
  expect_identical(unlist(por_id[["lejos-y-corta"]]$motivos), c("gps_lejos", "duracion_corta"))
  expect_identical(por_id[["no-fuente"]]$motivo, "gps_revision")
})

test_that("un motivo fuera de la lista no se descarta: queda en la bandeja con su código", {
  audit <- .mtc_audit()
  audit$observation_reasons[[2]] <- "motivo_nuevo"
  casos <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = "field")
  expect_identical(length(casos), 4L)
  caso <- Filter(function(x) identical(x$response_id, "sin-cruce"), casos)[[1]]
  expect_identical(caso$type, "record")
  expect_identical(caso$reason, "motivo_nuevo")
})

test_that("las UMP iniciadas incompletas salen de la bandeja y van con sus campos de caso", {
  expect_error(.monitoreo_territorial_internal_review_cases(.mtc_audit(), .mtc_bloques()), class = "api_error")
  b <- .monitoreo_territorial_bandeja_consultas(.mtc_audit(), .mtc_bloques(), phase = "field")
  expect_identical(length(b$review_cases), 4L)
  expect_identical(b$review_cases_total, 4L)
  expect_identical(length(b$incomplete_blocks), 1L)
  ump <- b$incomplete_blocks[[1]]
  expect_identical(ump$type, "ump")
  expect_identical(ump$reason, "ump_iniciada_incompleta")
  expect_identical(ump$id, "ump:ump_iniciada_incompleta:150133001001")
  expect_identical(ump$district, "SAN JUAN DE MIRAFLORES")
  expect_identical(ump$meta, 8L)
  expect_identical(ump$validas, 3L)
  # Sigue siendo la fila de block_progress.
  expect_identical(ump$id_manzana, "150133001001")
  expect_identical(ump$entrevistas, 8L)
})

test_that("el corte a 5000 publica el total sin cortar", {
  n <- 5003L
  audit <- data.frame(
    response_id = sprintf("r-%05d", seq_len(n)),
    advance_valid = TRUE,
    geo_estado = "geo_sin_gps",
    duration_status = "esperada",
    observation_reasons = "gps_sin_gps",
    observation_status = "en_observacion",
    stringsAsFactors = FALSE
  )
  b <- .monitoreo_territorial_bandeja_consultas(audit, list(), phase = "field", cortar = TRUE)
  expect_identical(length(b$review_cases), 5000L)
  expect_identical(b$review_cases_total, n)
  expect_identical(b$review_cases_total, .monitoreo_territorial_efectivas(audit)$en_observacion)
})

test_that("en el reporte, review_cases es advance$observacion", {
  data <- data.frame(
    `Core/M5_district` = c("sjm", "sjm", "sjm"),
    `Core/E1_age` = c(34, 27, 45),
    `_geolocation` = c("-12.2 -77.2", "-12.1 -77.0", "-12.1 -77.0"),
    consent = c("1", "1", "1"),
    `_status` = rep("submitted_via_web", 3),
    `_uuid` = c("caso-sin-cruce", "caso-corto", "caso-ok"),
    `_submitted_by` = c("enc1", "enc2", "enc2"),
    start = rep("2026-06-01T10:00:00Z", 3),
    end = c("2026-06-01T10:20:00Z", "2026-06-01T10:03:00Z", "2026-06-01T10:40:00Z"),
    check.names = FALSE
  )
  cfg <- monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial", status = "active")), data)
  context <- list(
    phase = "pilot",
    blocks = list(list(id_manzana = "150133001001", ubigeo = "150133", distrito = "SAN JUAN DE MIRAFLORES",
                       zona = "001", manzana = "001", entrevistas = 8)),
    geo_results = data.frame(
      lat = c(-12.2, -12.1, -12.1), lon = c(-77.2, -77.0, -77.0),
      gps_parseable = c(TRUE, TRUE, TRUE),
      geo_estado = c("geo_sin_cruce", "geo_ok", "geo_ok"),
      distance_m = c(NA, 0, 0),
      nearest_block_id = rep("150133001001", 3),
      nearest_block_type = rep("titular", 3),
      geometry_match = c("district_outside_route", "inside_selected_block", "inside_selected_block"),
      stringsAsFactors = FALSE
    )
  )
  report <- monitoreo_territorial_reportes(data, cfg, context, report_scope = "queries_summary")
  iq <- report$internal_queries
  expect_identical(report$advance$observacion, 2L)
  expect_identical(length(iq$review_cases), report$advance$observacion)
  expect_identical(iq$review_cases_total, report$advance$observacion)
  expect_setequal(vapply(iq$review_cases, `[[`, character(1), "response_id"), c("caso-sin-cruce", "caso-corto"))
  expect_false(any(vapply(iq$review_cases, `[[`, character(1), "type") == "ump"))
  expect_true("route_sheet_review_cases" %in% names(iq))
})

# --- Anulados por alcance ---------------------------------------------------

.mtc_data_anulaciones <- function() {
  data.frame(
    `Core/M5_district` = rep("sjm", 4),
    `Core/M8_ump` = c("m1", "m1", "m2", "m2"),
    `_geolocation` = rep("-12.1 -77.0", 4),
    codigo_encuestador = c("P001", "P001", "P002", "P002"),
    filtro_fuente = rep("apto", 4),
    `_status` = rep("submitted_via_web", 4),
    `_uuid` = c("a", "b", "c", "d"),
    check.names = FALSE
  )
}

.mtc_cfg_anulaciones <- function() {
  list(
    monitoreo_profile = list(family = "territorial", status = "active"),
    territorial = list(
      ump_var = "Core/M8_ump",
      pulso_code_var = "codigo_encuestador",
      platform_effective_var = "filtro_fuente",
      platform_effective_values = list("apto"),
      enumerator_roster = list(enabled = TRUE, code_format = "PXXX", assignments = list(
        list(codigo_pulso = "P001", nombre = "Ana Campo"),
        list(codigo_pulso = "P002", nombre = "Luis Ruta")
      )),
      production_annulments = list(field = list(
        # Toda la producción de Ana: "a" y "b".
        list(id = "annul_ana", phase = "field", status = "active",
             responsible_key = .monitoreo_territorial_production_annulment_key("P001 · Ana Campo"),
             responsible_label = "P001 · Ana Campo", reason = "Prueba", created_at = "2026-06-26T10:00:00-0500"),
        # Un caso suelto de Luis ("c") y uno de Ana ya anulado por su producción ("b").
        list(id = "annul_c", phase = "field", status = "active", scope = "response", response_id = "c",
             reason = "Caso observado", created_at = "2026-06-26T10:05:00-0500"),
        list(id = "annul_b", phase = "field", status = "active", scope = "response", response_id = "b",
             reason = "Caso observado", created_at = "2026-06-26T10:06:00-0500")
      ))
    )
  )
}

test_that("Anulados desglosa las respuestas anuladas por alcance y la suma es el total", {
  data <- .mtc_data_anulaciones()
  report <- monitoreo_territorial_reportes(data, monitoreo_normalize_config(.mtc_cfg_anulaciones(), data),
                                           list(phase = "field"), report_scope = "validation_summary")
  s <- report$production_annulments$summary
  expect_identical(s$annulled_responses, 3L)
  # "b" la alcanzan los dos alcances: cuenta una vez, en la producción entera.
  expect_identical(s$annulled_by_scope, list(response = 1L, all_production = 2L))
  expect_identical(sum(unlist(s$annulled_by_scope)), s$annulled_responses)
})

test_that("una respuesta marcada sin alcance activo que la explique aparece como sin_alcance", {
  audit <- data.frame(response_id = c("a", "b"), stringsAsFactors = FALSE)
  r <- .monitoreo_territorial_annulled_by_scope(audit, list(), "field", annulled_mask = c(TRUE, FALSE))
  expect_identical(r, list(response = 0L, all_production = 0L, sin_alcance = 1L))
})

# --- Conciliación -------------------------------------------------------------

test_that("cada entrada de conciliación dice cuántos casos del corte concilia", {
  data <- data.frame(
    `Core/M5_district` = c("sjl", "sjl", "sjl", "sjl"),
    `_geolocation` = rep("-12.1 -77.0", 4),
    codigo_encuestador = c("1091", "1091", "5140", "P001"),
    filtro_fuente = rep("apto", 4),
    `_status` = rep("submitted_via_web", 4),
    `_uuid` = c("r-1", "r-2", "r-3", "r-4"),
    check.names = FALSE
  )
  entrada <- function(response_id, raw, assigned) {
    list(response_id = response_id, response_id_field = if (nzchar(response_id)) "_uuid" else "",
         raw_code = raw, normalized_code = raw, assigned_code = assigned)
  }
  cfg <- monitoreo_normalize_config(list(
    monitoreo_profile = list(family = "territorial", status = "active"),
    territorial = list(
      district_var = "Core/M5_district",
      pulso_code_var = "codigo_encuestador",
      platform_effective_var = "filtro_fuente",
      platform_effective_values = list("apto"),
      enumerator_roster = list(enabled = TRUE, code_format = "PXXX", assignments = list(
        list(codigo_pulso = "P001", nombre = "Ana Campo"),
        list(codigo_pulso = "P191", nombre = "Persona Diez"),
        list(codigo_pulso = "P514", nombre = "Persona Cinco")
      )),
      enumerator_code_reconciliation = list(field = list(
        # Dos entradas para el mismo código, una por respuesta (como P514 en acnur_acg).
        entrada("r-1", "1091", "P191"),
        entrada("r-2", "1091", "P191"),
        # Código legado, sin respuesta: concilia "5140".
        entrada("", "5140", "P514"),
        # Respuesta que no está en el corte.
        entrada("r-9", "1091", "P191")
      ))
    )
  ), data)
  report <- monitoreo_territorial_reportes(data, cfg, list(phase = "field"))
  s <- report$enumerator_code_summary
  entradas <- s$reconciliation_entries
  expect_identical(length(entradas), 4L)
  expect_identical(vapply(entradas, function(x) x$casos, integer(1)), c(1L, 1L, 1L, 0L))
  expect_identical(vapply(entradas, function(x) x$en_corte, logical(1)), c(TRUE, TRUE, TRUE, FALSE))
  # Casos conciliados = suma de casos; códigos conciliados = códigos distintos.
  expect_identical(sum(vapply(entradas, function(x) x$casos, integer(1))), s$reconciled_response_count)
  expect_identical(s$reconciled_code_count, 2L)
  expect_identical(s$unrecognized_code_count, 0L)
})
