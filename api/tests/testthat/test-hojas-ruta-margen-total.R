# Evaluación funcional del 09-12-2026: el margen total de Hojas de ruta con el reparto real entre distritos y la
# π de la cuota por zona sin condicionar.

.params_margen <- function(...) {
  c(list(confidence_level = 0.95, expected_proportion = 0.5, design_effect = 1, apply_fpc = TRUE), list(...))
}

test_that("con reparto igualitario el margen total es el estratificado, no el de una muestra simple", {
  cfg <- list(sample_size = .params_margen(), sample_size_mode = "external_total")
  params <- .params_margen()
  e <- hojas_ruta_margen_total(cfg, c(900000, 100000), c(192, 192), c("A", "B"), 1e6, 384, params)
  # Σ W_h² e_h² con W = (0.9, 0.1): ±6.4 %. La fórmula simple daba ±5.0 %.
  expect_equal(e, 0.0640359, tolerance = 1e-5)
  expect_gt(e, .hojas_ruta_margin_error(1e6, 384, params) + 0.01)
})

test_that("con reparto proporcional da lo mismo que la fórmula simple", {
  cfg <- list(sample_size = .params_margen(), sample_size_mode = "external_total")
  params <- .params_margen()
  e <- hojas_ruta_margen_total(cfg, c(900000, 100000), c(900, 100), c("A", "B"), 1e6, 1000, params)
  expect_equal(e, .hojas_ruta_margin_error(1e6, 1000, params), tolerance = 1e-4)
})

test_that("un distrito con población y sin entrevistas deja el total sin estimar", {
  cfg <- list(sample_size = .params_margen(), sample_size_mode = "external_total")
  expect_true(is.na(hojas_ruta_margen_total(cfg, c(5000, 3000), c(60, 0), c("A", "B"), 8000, 60, .params_margen())))
})

test_that("la vista previa publica el margen con el piso por distrito", {
  cfg <- hojas_ruta_integrada_normalize_config(list(
    territorios = list("150132", "150142", "150103", "150101"),
    sample_size_mode = "calculator", entrevistas_por_manzana = 6L,
    sample_size = list(enforce_district_floor = TRUE)
  ))
  skip_if(!nrow(hojas_ruta_inei_frame(cfg$frame_source)), "Sin marco empaquetado")
  tam <- hojas_ruta_sample_size_preview(cfg)
  filas <- if (is.data.frame(tam$district_rows)) tam$district_rows else do.call(rbind, lapply(tam$district_rows, as.data.frame))
  W <- filas$poblacion / sum(filas$poblacion)
  esperado <- sqrt(sum(W^2 * filas$margin_estimated^2))
  expect_equal(tam$margin_total_estimated, esperado, tolerance = 1e-4)
})

test_that("la π de la cuota por zona usa las rutas que la zona recibe en promedio", {
  celdas <- data.frame(
    ubigeo = "150101", territorio = c("150101-001", "150101-002", "150101-003", "150101-004"),
    poblacion = c(100, 100, 100, 100), cuota = c(6, 0, 0, 0), stringsAsFactors = FALSE
  )
  # Una ruta de 6 en el distrito y cuatro zonas iguales: cada zona recibe 0.25 rutas en promedio.
  x <- .hojas_ruta_pim_rutas_esperadas_zona(celdas, "150101", 6L, "001")
  expect_equal(x, 0.25)
  m <- rep(1, 20)
  # Con 20 manzanas iguales, π = 0.25 × 1/20 = 0.0125 (antes, condicional: 1/20 = 0.05).
  expect_equal(hojas_ruta_estrato_pi(m, x), rep(0.0125, 20))
  expect_true(is.na(.hojas_ruta_pim_rutas_esperadas_zona(celdas, "150101", 6L, "999")))
})
