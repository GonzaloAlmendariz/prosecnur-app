# La configuración del estudio se prepara una vez por contenido y da lo mismo que sin guardarla.

test_that("la configuración guardada coincide con la recién preparada y cambia con el contenido", {
  .monitoreo_perfil_memo_reset()
  on.exit(.monitoreo_perfil_memo_reset(), add = TRUE)
  perfil <- list(family = "telefonico", segments = list(list(id = "a", label = "Público A")))
  directa <- .monitoreo_normalize_profile_calcular(perfil)
  expect_identical(monitoreo_normalize_profile(perfil), directa)
  expect_identical(monitoreo_normalize_profile(perfil), directa)
  expect_length(ls(.monitoreo_perfil_memo), 1L)

  perfil$reconciliation_decisions <- list(include_response_ids = list("r1"))
  con_decision <- monitoreo_normalize_profile(perfil)
  expect_identical(unlist(con_decision$reconciliation_decisions$include_response_ids), "r1")
  expect_identical(con_decision, .monitoreo_normalize_profile_calcular(perfil))
  expect_identical(attr(monitoreo_normalize_profile(perfil, acreditacion = list(x = 1)), "compat_acreditacion"), list(x = 1))
})

test_that("el público de miles de filas se resuelve por combinación distinta de fuente y canal", {
  perfil <- list(family = "telefonico", segments = list(list(id = "a", label = "Docentes"), list(id = "b", label = "Egresados")))
  fuentes <- rep(c("Base docentes", "Egresados - Telefónico", NA, "Correo", ""), 400L)
  canales <- rep(c("telefono", "telefono", "correo", "correo", NA), 400L)
  esperado <- vapply(1:5, function(i) {
    .monitoreo_report_source_actor("", fuentes[[i]], perfil, canales[[i]] %||% "")
  }, character(1))
  veces <- 0L
  original <- .monitoreo_report_source_actor
  local_mocked_bindings(.monitoreo_report_source_actor = function(...) { veces <<- veces + 1L; original(...) })
  expect_identical(.monitoreo_report_source_actores(fuentes, perfil, canales), rep(esperado, 400L))
  expect_identical(veces, 5L)
  expect_identical(.monitoreo_report_source_actores(character(0), perfil, character(0)), character(0))
})
