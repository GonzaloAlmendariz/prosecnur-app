# Los distritos de un estudio territorial son los del estudio: ninguno sale de una lista escrita en el código.

cfg_territorial <- function(data, ...) {
  monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial", status = "active"), ...), data)
}
sin_respuestas <- data.frame(`Core/M5_district` = character(0), check.names = FALSE)

test_that("sin muestra ni respuestas no hay distritos", {
  cfg <- cfg_territorial(sin_respuestas)
  expect_length(cfg$territorial$district_crosswalk, 0L)
  contexto <- list(phase = "pilot", blocks = list())
  for (alcance in c("full", "route_summary")) {
    reporte <- monitoreo_territorial_reportes(sin_respuestas, cfg, contexto, report_scope = alcance)
    expect_length(reporte$district_progress, 0L)
  }
})

test_that("la lista que se guardaba sola en un proyecto anterior se lee como sin declarar", {
  guardada <- list(territorial = list(district_crosswalk = .monitoreo_territorial_codigos_conocidos()))
  cfg <- do.call(cfg_territorial, c(list(sin_respuestas), guardada))
  expect_length(cfg$territorial$district_crosswalk, 0L)

  propia <- list(list(kobo_code = "espinar", kobo_label = "Espinar", ubigeo = "080801", distrito = "ESPINAR"))
  cfg <- cfg_territorial(sin_respuestas, territorial = list(district_crosswalk = propia))
  expect_equal(vapply(cfg$territorial$district_crosswalk, `[[`, "", "ubigeo"), "080801")
})

test_that("sin muestra se muestran solo los distritos de las respuestas, sin meta", {
  data <- data.frame(`Core/M5_district` = c("sjm", "sjm"), `_uuid` = c("a", "b"), check.names = FALSE)
  cfg <- cfg_territorial(data)
  reporte <- monitoreo_territorial_reportes(data, cfg, list(phase = "pilot", blocks = list()))
  expect_equal(vapply(reporte$district_progress, `[[`, "", "ubigeo"), "150133")
  expect_true(is.na(reporte$district_progress[[1]]$meta))
  expect_equal(reporte$district_progress[[1]]$total, 2L)
})
