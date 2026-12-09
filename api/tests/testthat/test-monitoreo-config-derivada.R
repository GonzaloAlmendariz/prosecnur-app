# Alinear Monitoreo con el tipo de la Ficha al abrir no es una edición: no debe
# dejar el proyecto "sin guardar" (T8). Una config que el usuario cambia, sí.

test_that("la config derivada no marca el proyecto sin guardar y la editada sí", {
  sid <- session_create()
  withr::defer(session_delete(sid))
  s <- session_get(sid); s$project_path <- "/tmp/config-derivada.pulso"; s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  cfg <- list(monitoreo_profile = list(family = "telefonico", route_selected = TRUE))

  .monitoreo_store_config(sid, cfg, derivado = TRUE)
  expect_false(isTRUE(session_get(sid)$project_dirty))
  expect_identical(session_get(sid)$monitoreo_config$monitoreo_profile$family, "telefonico")

  .monitoreo_store_config(sid, cfg)
  expect_true(isTRUE(session_get(sid)$project_dirty))
})
