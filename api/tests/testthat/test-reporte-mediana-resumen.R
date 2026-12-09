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

test_that("en una base ponderada, un grupo del cruce con pesos 1 sigue el cuantil ponderado", {
  x <- c(1, 2, 3, 4, 5, 6); w <- c(1, 1, 1, 1, 2, 2)
  grupo <- c(TRUE, TRUE, TRUE, TRUE, FALSE, FALSE)
  expect_identical(unname(.resumen_numerico_w_mask(x, w, grupo)["Mediana"]), 2)
  # La misma base sin ponderar da la mediana usual en el grupo.
  expect_identical(unname(.resumen_numerico_w_mask(x, rep(1, 6), grupo)["Mediana"]), 2.5)
  # Frecuencias: se mira la columna `peso` de la base; si todos valen 1, no pondera.
  d <- data.frame(v = c(1, 2, 3, 4, 5, 6), peso = w)
  r <- .freq_resumen_archivo(d, "v")
  expect_identical(r$valor[r$estadistico == "Mediana (Percentil 50)"], 4)
  r1 <- .freq_resumen_archivo(data.frame(v = c(1, 2, 3, 4), peso = 1), "v")
  expect_identical(r1$valor[r1$estadistico == "Mediana (Percentil 50)"], 2.5)
})
