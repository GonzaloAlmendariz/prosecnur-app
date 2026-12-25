# Monitoreo lista los cortes de Material para "Nueva ronda": campaña, público, fechas y la ronda que ya lo cubrió.

test_that("los cortes de Material llegan con su campaña, su público y la ronda que los cubre", {
  local_mocked_bindings(
    collection_telefonica_supervision_cortes = function(s) list(
      list(campana = "telefonica.doc", id = "corte-2026-12-08", desde = "2026-12-08", hasta = "2026-12-10"),
      list(campana = "telefonica.est", id = "corte-2026-12-01", desde = "2026-12-01", hasta = "2026-12-05"),
      list(campana = "telefonica.est", id = "corte-2026-12-06", desde = "2026-12-06", hasta = "2026-12-09")
    ),
    .mcamp_list = function(s) list(campaigns = list(
      list(id = "telefonica.est", tipo = "telefonica", name = "Llamadas, Estudiantes", relacion = list(publico = "estudiantes")),
      list(id = "telefonica.doc", tipo = "telefonica", name = "Llamadas, Docentes", relacion = list(publico = "docentes")),
      list(id = "correo.x", tipo = "correo", name = "Correo")
    ))
  )
  s <- list(monitoreo_supervision_rondas = list(rondas = list(
    list(numero = 1L, generada_el = "2026-12-06", corte_id = "corte-2026-12-01", corte_campana = "telefonica.est",
         casos = data.frame(CodPulso = "E1", Enumerador = "Ana", check.names = FALSE))
  )))
  out <- .monitoreo_supervision_cortes_de_material(s)
  expect_identical(vapply(out, function(k) k$id, ""), c("corte-2026-12-08", "corte-2026-12-01", "corte-2026-12-06"))
  expect_identical(out[[2]]$campana_nombre, "Llamadas, Estudiantes")
  expect_identical(out[[2]]$publico, "estudiantes")
  expect_identical(out[[2]]$ronda, 1L)
  expect_true(is.na(out[[3]]$ronda))
  expect_true(is.na(out[[1]]$ronda))
})

test_that("sin cortes en Material la lista va vacía", {
  local_mocked_bindings(collection_telefonica_supervision_cortes = function(s) list())
  expect_identical(.monitoreo_supervision_cortes_de_material(list()), list())
})
