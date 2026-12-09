# La ficha técnica de Analítica sugiere lo que el estudio ya declaró: nombre (Ficha del estudio), casos y ponderación.

test_that("sugiere el nombre del estudio, los casos de la base y que no se pondera", {
  s <- list(planner = list(schema = "planner/v1", revision = 1L,
                           estudio = list(nombre = "Percepción del servicio", codigo = "PSE", cliente = "", objetivo = "", color = "marino")))
  cfg <- list(ficha_tecnica = list(estudio_ficha = list(piezas = list(casos = list(valor = 172L)))),
              ponderacion = list(enabled = FALSE))
  r <- .ficha_sugerencias_del_estudio(s, cfg)
  expect_identical(r$estudio, "Percepción del servicio")
  expect_identical(r$tamano_de_la_muestra, "172 casos en la base de análisis.")
  expect_identical(r$ponderacion, "Sin ponderación: cada caso cuenta con peso 1.")
})

test_that("con ponderación activa no sugiere el texto de la ponderación, y sin datos no inventa", {
  r <- .ficha_sugerencias_del_estudio(list(), list(ponderacion = list(enabled = TRUE)))
  expect_null(r$ponderacion)
  expect_null(r$estudio)
  expect_null(r$tamano_de_la_muestra)
})

test_that("completar no pisa una sugerencia que ya existe (Hojas de ruta)", {
  out <- .ficha_sugerencias_completar(list(estudio = "Desde Hojas de ruta"), list(estudio = "Del planner", ponderacion = "Sin"))
  expect_identical(out$estudio, "Desde Hojas de ruta")
  expect_identical(out$ponderacion, "Sin")
})
