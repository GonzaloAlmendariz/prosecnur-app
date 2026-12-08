# Mediana de los resúmenes numéricos de Analítica (reporte_mediana_resumen.R).
# Sin peso, con un número par de casos, es el promedio de los dos centrales (como Gráficos).

test_that("sin peso, la mediana par es el promedio de los dos centrales en frecuencias y cruces", {
  x <- c(4, 1, 3, 2)
  freq <- .resumen_numerico_w(x, rep(1, 4))
  expect_identical(freq$valor[freq$estadistico == "Mediana (Percentil 50)"], 2.5)
  cru <- .resumen_numerico_w_mask(x, rep(1, 4), rep(TRUE, 4))
  expect_identical(unname(cru["Mediana"]), 2.5)
  # Impar: el central.
  expect_identical(unname(.resumen_numerico_w_mask(c(1, 2, 9), rep(1, 3), rep(TRUE, 3))["Mediana"]), 2)
})

test_that("con base ponderada sigue el cuantil ponderado, aunque el peso sea constante", {
  expect_identical(unname(.resumen_numerico_w_mask(c(1, 2, 3, 4), rep(0.8, 4), rep(TRUE, 4))["Mediana"]), 2)
  x <- c(1, 2, 3, 4); w <- c(1, 1, 1, 5)
  expect_identical(unname(.resumen_numerico_w_mask(x, w, rep(TRUE, 4))["Mediana"]), 4)
  freq <- .resumen_numerico_w(x, w)
  expect_identical(freq$valor[freq$estadistico == "Mediana (Percentil 50)"], 4)
})
