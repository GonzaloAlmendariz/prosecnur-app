test_that("el mínimo por público cae a config$goals cuando el perfil no lo declara", {
  goals <- list(
    list(filters = list(actor = "Estudiantes de pregrado"), meta = 1200L),
    list(filters = list(actor = "Docentes"), meta = 350L)
  )
  meta <- monitoreo_acreditacion_meta_por_publico(
    c("Estudiantes de pregrado", "DOCENTES ", "Egresados"),
    c(NA, NA, NA),
    goals
  )
  expect_identical(meta, c(1200L, 350L, NA_integer_))
})

test_that("el mínimo del perfil manda sobre el de config$goals", {
  goals <- list(list(filters = list(actor = "Docentes"), meta = 350L))
  expect_identical(monitoreo_acreditacion_meta_por_publico("Docentes", 400, goals), 400L)
  expect_identical(monitoreo_acreditacion_meta_por_publico("Administración", NA, list(list(filters = list(actor = "Administracion"), meta = 90))), 90L)
})

test_that("el modelo del informe de acreditación publica las metas declaradas solo en config$goals", {
  # Caso DCI 2026: perfil sin `minimum`, metas en `config$goals`. Antes el
  # modelo dejaba `Meta` vacía y el PDF apagaba "Mínimo esperado".
  data <- data.frame(
    actor = c("Docentes", "Docentes", "Egresados"),
    estado = c("completa", "completa", "completa"),
    stringsAsFactors = FALSE
  )
  resumen <- data.frame(Unidad = c("Docentes", "Egresados"), Universo = c(10L, 20L), Efectivas = c(2L, 1L),
                        Parciales = c(0L, 0L), `Rechazos plataforma` = c(0L, 0L), `Sin respuesta` = c(8L, 19L),
                        Mínimo = c(NA, NA), `Origen avance` = c("", ""), check.names = FALSE, stringsAsFactors = FALSE)
  local_mocked_bindings(
    .monitoreo_acreditacion_case_rollup_df = function(...) data.frame(),
    .monitoreo_report_summary_df = function(...) resumen,
    .monitoreo_report_daily_df = function(...) data.frame(),
    .monitoreo_report_daily_source_df = function(...) data.frame(),
    .monitoreo_report_control_distribution_df = function(...) data.frame()
  )
  cfg <- list(goals = list(list(filters = list(actor = "Docentes"), meta = 350L)))
  model <- .monitoreo_client_report_model(data, cfg, detail = "advance_summary")
  actors <- if (is.data.frame(model$actors)) model$actors else do.call(rbind, lapply(model$actors, as.data.frame, check.names = FALSE))
  expect_identical(as.integer(actors$Meta[actors$Actor == "Docentes"]), 350L)
  # Sin meta en ninguna fuente: la celda sale vacía (los records la serializan como "").
  expect_false(isTRUE(suppressWarnings(as.numeric(actors$Meta[actors$Actor == "Egresados"])) > 0))
  expect_true(isTRUE(model$has_targets))
})
