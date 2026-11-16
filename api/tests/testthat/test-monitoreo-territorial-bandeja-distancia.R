# Control > Bandeja: la tabla mostraba "Distancia" desde `distance_m` (manzana
# de la muestra más cercana) mientras el inspector del caso muestra la
# distancia a la manzana de su UMP (D2). Cada caso de respuesta trae ahora las
# dos, por identificador, sin cambiar los campos que ya publicaba.

.mtbd_audit <- function() {
  data.frame(
    response_id = c("caso-08", "sin-propia"),
    distrito = "LOS OLIVOS",
    ubigeo = "150117",
    advance_valid = TRUE,
    source_effective = TRUE,
    advance_block_id = c("150117026000180", ""),
    own_block_id = c("150117026000180", ""),
    own_block_distance_m = c(904.1, NA_real_),
    own_block_distance_source = c("own_block", "nearest_fallback"),
    nearest_block_id = c("150117028000440", "150117028000440"),
    distance_m = c(136.5, 220),
    geo_estado = c("geo_no_defendible", "geo_revision"),
    duration_status = "esperada",
    duration_operational_status = "normal",
    observation_reasons = c("gps_lejos", "gps_revision"),
    observation_status = "en_observacion",
    validation_status = "revision",
    stringsAsFactors = FALSE
  )
}

test_that("cada caso de la bandeja trae la distancia propia y la cercana, por id", {
  casos <- .monitoreo_territorial_internal_review_cases(.mtbd_audit(), list(), phase = "field")
  expect_length(casos, 2L)
  por_id <- stats::setNames(casos, vapply(casos, `[[`, character(1), "response_id"))

  c8 <- por_id[["caso-08"]]
  expect_identical(c8$own_block_distance_m, 904.1)
  expect_identical(c8$own_block_id, "150117026000180")
  expect_identical(c8$own_block_distance_source, "own_block")
  expect_identical(c8$nearest_block_id, "150117028000440")
  # Los campos actuales no cambian: `distance_m` sigue siendo la más cercana.
  expect_identical(c8$distance_m, 136.5)
  expect_identical(c8$block_id, "150117026000180")

  # Sin manzana propia medida: la propia viaja vacía y la fuente lo declara.
  sp <- por_id[["sin-propia"]]
  expect_true(is.na(sp$own_block_distance_m))
  expect_identical(sp$own_block_id, "")
  expect_identical(sp$own_block_distance_source, "nearest_fallback")
  expect_identical(sp$distance_m, 220)
})

test_that("una auditoría anterior a D2 sigue armando la bandeja sin las columnas nuevas", {
  audit <- .mtbd_audit()
  audit$own_block_id <- NULL
  audit$own_block_distance_m <- NULL
  audit$own_block_distance_source <- NULL
  casos <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = "field")
  expect_length(casos, 2L)
  expect_true(is.na(casos[[1]]$own_block_distance_m))
  expect_identical(casos[[1]]$own_block_distance_source, "")
  expect_identical(casos[[1]]$nearest_block_id, "150117028000440")
})

test_that("cada caso de la bandeja trae la UMP de su manzana de hoja de ruta", {
  audit <- .mtbd_audit()
  audit$advance_block_ump <- c("66", "")
  audit$declared_ump_raw <- c("R66", "R66")
  casos <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = "field")
  por_id <- stats::setNames(casos, vapply(casos, `[[`, character(1), "response_id"))
  # La escrita sigue en `ump`; la de la manzana (en un reemplazo, la titular) viaja aparte.
  expect_identical(por_id[["caso-08"]]$ump, "R66")
  expect_identical(por_id[["caso-08"]]$advance_block_ump, "66")
  expect_identical(por_id[["sin-propia"]]$advance_block_ump, "")
})

test_that("cada caso de la bandeja dice qué UMP escribió el encuestador y si se corrigió en Conciliación", {
  audit <- .mtbd_audit()
  audit$declared_ump_raw <- c("64", "UMP83")
  audit$advance_block_ump <- c("63", "83")
  audit$advance_block_match_source <- c("reconciliation_response", "reconciliation_ump_value")
  casos <- .monitoreo_territorial_internal_review_cases(audit, list(), phase = "field")
  por_id <- stats::setNames(casos, vapply(casos, `[[`, character(1), "response_id"))
  expect_identical(por_id[["caso-08"]]$ump_escrita, "64")
  expect_true(por_id[["caso-08"]]$ump_corregida)
  # "UMP83" → 83 es un arreglo de formato: la UMP escrita era la correcta.
  expect_identical(por_id[["sin-propia"]]$ump_escrita, "UMP83")
  expect_false(por_id[["sin-propia"]]$ump_corregida)
})
