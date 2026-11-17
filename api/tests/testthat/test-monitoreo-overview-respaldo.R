# Lecturas del Home sobre los demos de referencia recién abiertos (H1, H2, H3):
# KPIs territoriales del corte guardado, casos por revisar con la definición de
# la insignia de Control y la selección sobre el marco de Cálculo de muestra.

.ovr_demo <- function(slug) {
  rel <- file.path("reference_projects", slug, paste0(slug, ".pulso"))
  ruta <- system.file(rel, package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", rel)
  testthat::skip_if_not(file.exists(ruta), paste("falta el demo", slug))
  ruta
}

.ovr_abrir <- function(slug, envir = parent.frame()) {
  sid <- load_pulso(.ovr_demo(slug))$session_id
  withr::defer(session_delete(sid), envir = envir)
  sid
}

test_that("territorial recién abierto publica los KPIs de Avance del corte guardado", {
  sid <- .ovr_abrir("demo_nacional")
  s <- session_get(sid)
  expect_null(s$monitoreo_snapshot$territorial_overview_facts)
  m <- .project_overview_payload(sid)$facts$monitoreo
  expect_equal(m$family, "territorial")
  expect_equal(c(m$collected, m$valid, m$target), c(597L, 575L, 1800L))
  expect_equal(m$avance_pct, 31.9)
  expect_equal(m$alerts, 58L)
  expect_equal(m$por_revisar, 58L)
  expect_false(isTRUE(session_get(sid)$project_dirty))

  sid_lima <- .ovr_abrir("demo_lima")
  lima <- .project_overview_payload(sid_lima)$facts$monitoreo
  expect_equal(c(lima$collected, lima$valid, lima$target), c(517L, 498L, 800L))
})

test_that("sin tablero del corte vigente la lectura queda pendiente, sin cifras de otro corte", {
  kpis <- list(total_respuestas = 597L, efectivas = 575L, validas = 575L, meta = 1800L, revision = 58L)
  s <- list(
    monitoreo_snapshot = list(synced_at = "2026-11-16T23:10:00Z", data = data.frame(x = 1)),
    monitoreo_dashboard_cache_advance_summary = list(territorial_reports = list(kpis = kpis)),
    monitoreo_dashboard_cache_token_advance_summary =
      "clave|esquema|advance_summary|597|23|fpv1:hash:2026-11-10T08:00:00Z|2026-11-10T08:00:00Z|{}"
  )
  # El tablero cacheado es de otro corte: no se usa.
  m <- .overview_monitoreo_facts(s, "territorial")
  expect_true(m$has_snapshot)
  expect_equal(c(m$collected, m$valid, m$target, m$avance_pct), c(0, 0, 0, -1))
  expect_null(m$por_revisar)

  # Del corte vigente: se usa con la definición de Avance (efectivas sobre meta).
  s$monitoreo_dashboard_cache_token_advance_summary <-
    "clave|esquema|advance_summary|597|23|fpv1:hash:2026-11-16T23:10:00Z|2026-11-16T23:10:00Z|{}"
  m <- .overview_monitoreo_facts(s, "territorial")
  expect_equal(c(m$collected, m$valid, m$target), c(597L, 575L, 1800L))

  # Sin ninguna caché tampoco se inventa nada.
  s$monitoreo_dashboard_cache_advance_summary <- NULL
  m <- .overview_monitoreo_facts(s, "territorial")
  expect_equal(c(m$collected, m$valid, m$target), c(0L, 0L, 0L))
})

test_that("telefónico publica por revisar con la insignia de Control y no las filas genéricas", {
  sid <- .ovr_abrir("demo_telefonico")
  m <- .project_overview_payload(sid)$facts$monitoreo
  expect_equal(m$family, "telefonico")
  expect_equal(m$por_revisar, 14L)
  # El tablero guardado y el scope telefónico del corte dicen lo mismo.
  s <- session_get(sid)
  expect_equal(monitoreo_telefonico_por_revisar(s$monitoreo_snapshot$dashboard$acreditacion_reports), 14L)
})

test_that("discrepancias telefónicas: cuentan las comparables con marcas distintas, sin pruebas", {
  filas <- list(
    list(`Efectiva telefónica` = "Sí", `Efectiva Kobo` = "No", `Coinciden efectivas` = "No"),
    list(`Efectiva telefónica` = "No", `Efectiva Kobo` = "Sí", `Coinciden efectivas` = "No"),
    list(`Efectiva telefónica` = "Sí", `Efectiva Kobo` = "Sí", `Coinciden efectivas` = "Sí"),
    list(`Efectiva telefónica` = "No", `Efectiva Kobo` = "No", `Coinciden efectivas` = "No aplica"),
    list(`Efectiva telefónica` = "Sí", `Efectiva Kobo` = "No", `Es prueba` = "Prueba")
  )
  reports <- list(sheets = list(
    list(id = "otra_hoja", blocks = list(list(id = "comparacion_codpulso", rows = filas))),
    list(id = "monitoreo_telefonico", blocks = list(list(id = "comparacion_codpulso", rows = filas)))
  ))
  expect_equal(monitoreo_telefonico_por_revisar(reports), 2L)
  expect_null(monitoreo_telefonico_por_revisar(list(sheets = list())))
})

test_that("acreditación publica los casos que esperan decisión", {
  issues <- data.frame(
    issue_type = c("fuera_base", "sin llave", "duplicado_caso", "parcial_no_identificable", "conflicto_telefonico"),
    count = c(3, 2, 40, NA, 1)
  )
  expect_equal(monitoreo_acreditacion_por_revisar(list(internal_queries = list(issues = issues))), 7L)
  expect_null(monitoreo_acreditacion_por_revisar(list(internal_queries = list())))
  s <- list(
    monitoreo_snapshot = list(synced_at = "c1", dashboard = list(acreditacion_reports = list(
      internal_queries = list(issues = issues)
    )))
  )
  expect_equal(monitoreo_overview_por_revisar(s, "acreditacion"), 7L)
  expect_null(monitoreo_overview_por_revisar(list(monitoreo_snapshot = list()), "acreditacion"))
})

test_that("cálculo con marco disponible publica marco, titulares, reservas y estratos", {
  sid <- .ovr_abrir("demo_telefonico")
  calc <- .project_overview_payload(sid)$facts$calc
  expect_equal(calc$frame_n, 4000L)
  expect_equal(calc$titulares_count, 1001L)
  expect_equal(calc$reserves_count, 400L)
  expect_equal(calc$strata_count, 5L)

  # Sin corrida de selección no se publica ninguno de los cuatro.
  sid_lima <- .ovr_abrir("demo_lima")
  lima <- .project_overview_payload(sid_lima)$facts$calc
  expect_false(any(c("frame_n", "titulares_count", "reserves_count", "strata_count") %in% names(lima)))
})

test_that("el Home cuenta los distritos con ruta, no los territorios confirmados, cuando hay muestra", {
  s <- list(
    hojas_ruta_config = list(territorios = as.list(sprintf("15%04d", 1:10))),
    hojas_ruta_workspace_outputs = list(sample = list(blocks = list(
      list(ubigeo = "150101"), list(ubigeo = "150101"), list(ubigeo = "040101")
    )))
  )
  expect_identical(.overview_hojas_facts(s)$districts_count, 2L)
  s$hojas_ruta_workspace_outputs <- list()
  expect_identical(.overview_hojas_facts(s)$districts_count, 10L)
})
