# Deshacer un cambio recién guardado: la conciliación se retira y la decisión de limpieza vuelve con sus casos.

test_that("quitar una conciliación deja las demás y falla si ya no está", {
  tcfg <- monitoreo_territorial_normalize_config(list(active_route_phase = "field", enumerator_roster = list(
    enabled = TRUE, code_format = "PXXX", assignments = list(list(codigo_pulso = "P191", nombre = "Ana Campo")))), data.frame())
  cambio <- function(id, ...) list(client_id = id, kind = "code", ..., reconciliation = list(
    phase = "field", scope = "response", response_id = id, raw_code = "991", normalized_code = "P991", assigned_code = "P191"))
  lote <- function(tcfg, ...) .monitoreo_territorial_apply_reconciliation_batch(tcfg, list(...), ump_context_builder = function(...) list(route_lookup = list()))
  hecho <- lote(tcfg, cambio("r-1"), cambio("r-2"))
  expect_length(hecho$tcfg$enumerator_code_reconciliation$field, 2L)
  deshecho <- lote(hecho$tcfg, cambio("r-1", quitar = TRUE))
  expect_length(deshecho$failed, 0L)
  expect_identical(vapply(deshecho$tcfg$enumerator_code_reconciliation$field, `[[`, "", "response_id"), "r-2")
  expect_identical(lote(deshecho$tcfg, cambio("r-1", quitar = TRUE))$failed[[1]]$code, "E_TERRITORIAL_CONCILIACION_YA_QUITADA")
})

test_that("quitar una conciliación de UMP por su valor escrito no toca la de una respuesta", {
  entrada <- function(id, scope) list(response_id = id, raw_ump = "70", assigned_block_id = "b1", assigned_ump = "7", phase = "field", scope = scope)
  tcfg <- monitoreo_territorial_normalize_config(list(active_route_phase = "field",
    ump_reconciliation = list(field = list(entrada("", "ump_value"), entrada("r-1", "response")))), data.frame())
  quitada <- .monitoreo_territorial_quitar_conciliacion(tcfg, "ump", list(raw_ump = "70", phase = "field"))
  expect_identical(vapply(quitada$tcfg$ump_reconciliation$field, `[[`, "", "response_id"), "r-1")
})

test_that("restaurar una decisión conserva los casos que tenía registrados", {
  base <- list(id = "PD_001", source_id = "R1", source_type = "instrument_rule", scope = "rule", target_case_ids = list(),
               action_type = "ignore_rule", action_params = list(), rationale = "Dato confirmado", status = "ready")
  antes <- c(base, list(target_case_ids_resueltos = list("a", "b"), casos_resueltos_en = "2026-12-01T00:00:00Z"))
  otra <- list(c(utils::modifyList(base, list(action_type = "exclude_cases")), list(target_case_ids_resueltos = list("a", "b", "c"))))
  vuelta <- .limpieza_upsert_decision(otra, c(antes, list(restaurar = TRUE)), scope = list())
  expect_length(vuelta$decisions, 1L)
  expect_identical(vuelta$decision$action_type, "ignore_rule")
  expect_identical(as.character(unlist(vuelta$decision$target_case_ids_resueltos)), c("a", "b"))
  expect_identical(vuelta$decision$casos_resueltos_en, "2026-12-01T00:00:00Z")
  # Borrada, vuelve con el mismo identificador.
  expect_identical(.limpieza_upsert_decision(list(), c(antes, list(restaurar = TRUE)), scope = list())$decision$id, "PD_001")
})
