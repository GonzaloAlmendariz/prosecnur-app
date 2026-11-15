# ADR 0149 §6 (checklist de zonas, Z24 hallazgos 11 y 12): una ficha de cuotas es el recorrido de un solo
# encuestador. Una segunda persona en la misma ficha se avisa, con quién llegó; no se descarta en silencio.

test_that("una ficha con encuestas de dos personas publica quién llegó y avisa", {
  path <- reference_project_path("territorial_cuotas")
  testthat::skip_if_not(file.exists(path))
  copia <- withr::local_tempfile(fileext = ".pulso")
  file.copy(path, copia); Sys.chmod(copia, mode = "0644")
  ld <- suppressMessages(load_pulso(copia))
  withr::defer(session_delete(ld$session_id))
  s <- session_get(ld$session_id)
  data <- s$monitoreo_snapshot$data
  cfg <- monitoreo_normalize_config(s$monitoreo_config, data)
  data <- .monitoreo_territorial_filter_data_for_phase(data, cfg, phase = "field")
  context <- .monitoreo_territorial_context(ld$session_id, cfg, phase = "field")
  base <- monitoreo_territorial_reportes(data, cfg, context, report_scope = "advance_summary")$cuotas
  expect_false("W_MONITOREO_CUOTA_FICHA_VARIAS_PERSONAS" %in% vapply(base$avisos, function(a) a$code, ""))
  # Una encuesta de la ficha 1 la llena otra persona.
  i <- which(suppressWarnings(as.integer(data$n_ficha)) == 1L)[[1]]
  data$codigo_pulso[[i]] <- "P999"
  cu <- monitoreo_territorial_reportes(data, cfg, context, report_scope = "advance_summary")$cuotas
  aviso <- Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_FICHA_VARIAS_PERSONAS"), cu$avisos)
  expect_length(aviso, 1L)
  expect_identical(unlist(aviso[[1]]$fichas), "F001")
  f1 <- Filter(function(f) identical(f$id, "F001"), cu$fichas$items)[[1]]
  expect_true(f1$varias_personas)
  expect_true("P999" %in% vapply(f1$llegaron, function(p) p$codigo, ""))
  # No se descarta: la ficha sigue contando la encuesta.
  f1_base <- Filter(function(f) identical(f$id, "F001"), base$fichas$items)[[1]]
  expect_identical(f1$efectivas, f1_base$efectivas)
})
