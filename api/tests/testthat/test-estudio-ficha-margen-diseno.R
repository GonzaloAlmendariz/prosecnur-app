# D5 de la revisión metodológica (2026-12-19): el margen logrado de la ficha técnica solo en muestras probabilísticas;
# en conglomerados, con el efecto de diseño de Cálculo de muestra o no se publica.

.fmd_conf <- list(valor = list(z = 1.96))
.fmd_univ <- list(valor = list(poblacion = NULL))

test_that("una muestra no probabilística no publica margen y dice por qué", {
  m <- .estudio_ficha_margen_segun_diseno("no_probabilistico", .fmd_conf, 400, 400, .fmd_univ, list(motivo = "x"))
  expect_null(m$valor)
  expect_match(m$motivo, "no es probabilística", fixed = TRUE)
})

test_that("una muestra por conglomerados usa el efecto de diseño de Cálculo o no publica", {
  sin <- .estudio_ficha_margen_segun_diseno("conglomerados", .fmd_conf, 400, 400, .fmd_univ, list(motivo = "x"))
  expect_null(sin$valor)
  expect_match(sin$motivo, "conglomerados", fixed = TRUE)
  dd <- list(valor = list(list(componente = "Estudiantes", valor = 2)))
  con <- .estudio_ficha_margen_segun_diseno("conglomerados", .fmd_conf, 400, 400, .fmd_univ, dd)
  expect_equal(con$valor$valor, 1.96 * sqrt(0.25 / 200))
  expect_equal(con$valor$deff_diseno, 2)
})

test_that("una muestra probabilística o sin declarar mantiene el cálculo de siempre", {
  for (clase in list("probabilistico", "sin_declarar", NULL)) {
    m <- .estudio_ficha_margen_segun_diseno(clase, .fmd_conf, 400, 400, .fmd_univ, list(motivo = "x"))
    expect_equal(m$valor$valor, 1.96 * sqrt(0.25 / 400))
  }
})
