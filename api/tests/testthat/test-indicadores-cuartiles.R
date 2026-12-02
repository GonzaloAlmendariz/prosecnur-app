# Cuartiles de la celda del resumen (ADR 0153, F2.5).
#
# Base de cada cifra: los casos con valor de la celda y el peso del estudio, los
# mismos que usa la media. p50 sale de `.indicadores_cuantil_ponderado`; mínimo
# y máximo son extremos sin ponderar. Porcentaje, neto y celdas que no publican
# cifra los dejan en NULL.

source("setup-load-all.R")

.ic_nombres <- c("p25", "p50", "p75", "minimo", "maximo")

.ic_df <- function(y, w = NULL, g = NULL) {
  df <- data.frame(ind = y)
  if (!is.null(w)) df$peso <- w
  if (!is.null(g)) df$g <- g
  df
}

test_that("puntaje de escala con peso: p25, p50 y p75 salen del cuantil ponderado y la media no cambia", {
  y <- c(rep(c(10, 20, 30, 40, 50, 60), 6), 90, 100)       # 38 casos
  w <- rep(c(1, 2, 3), length.out = length(y))
  r <- indicadores_resumen(list(id = "ind", tipo = "puntaje"), .ic_df(y, w))$total
  expect_identical(r$estado, "ok")
  expect_equal(r$p50, .indicadores_cuantil_ponderado(y, w, 0.5))
  expect_equal(r$p25, .indicadores_cuantil_ponderado(y, w, 0.25))
  expect_equal(r$p75, .indicadores_cuantil_ponderado(y, w, 0.75))
  expect_equal(r$minimo, 10); expect_equal(r$maximo, 100)
  expect_equal(r$valor, sum(w * y) / sum(w))              # la media de la celda, como antes
  expect_equal(r$denominador, sum(w))
  # Con la mediana como resumen, p50 coincide con la cifra.
  m <- indicadores_resumen(list(id = "ind", tipo = "puntaje", resumen = "mediana"), .ic_df(y, w))$total
  expect_equal(m$p50, m$valor)
})

test_that("los cuartiles usan solo los casos con valor y peso de la celda, también en cada grupo", {
  y <- c(rep(c(1, 2, 3, 4), 20), rep(NA, 5)); n <- length(y)
  w <- rep(c(1, 3), length.out = n); w[1:4] <- 0           # los cuatro primeros no cuentan
  g <- rep(c("a", "b"), length.out = n)
  r <- indicadores_resumen(list(id = "ind", tipo = "promedio"), .ic_df(y, w, g), cruce = "g")
  sel <- !is.na(y) & w > 0
  expect_equal(r$total$p50, .indicadores_cuantil_ponderado(y[sel], w[sel], 0.5))
  for (gr in r$grupos) {
    s <- sel & g == gr$columna
    expect_equal(gr$p25, .indicadores_cuantil_ponderado(y[s], w[s], 0.25), info = gr$columna)
    expect_equal(gr$p75, .indicadores_cuantil_ponderado(y[s], w[s], 0.75), info = gr$columna)
  }
  expect_equal(r$total$minimo, 1)   # el caso con peso 0 no es el mínimo
})

test_that("en un porcentaje, un neto y una celda insuficiente los cinco campos son NULL pero la clave existe", {
  pct <- indicadores_resumen(list(id = "ind", tipo = "porcentaje"), .ic_df(rep(c("1", "0"), 20)))$total
  expect_identical(pct$estado, "ok")
  neto <- indicadores_resumen(list(id = "ind", tipo = "neto", positivos = list("1"), negativos = list("0")),
                              .ic_df(rep(c("1", "0"), 20)))$total
  for (t in list(pct, neto)) {
    expect_true(all(.ic_nombres %in% names(t)))
    for (k in .ic_nombres) expect_null(t[[k]], info = k)
  }
  insuf <- indicadores_resumen(list(id = "ind", tipo = "puntaje"), .ic_df(as.numeric(1:10)))$total
  expect_identical(insuf$estado, "insuf")
  expect_true(all(.ic_nombres %in% names(insuf)))
  for (k in .ic_nombres) expect_null(insuf[[k]], info = k)
  sin <- indicadores_resumen(list(id = "ind", tipo = "puntaje"), .ic_df(as.numeric(1:3)))$total
  for (k in .ic_nombres) expect_null(sin[[k]], info = k)
})

test_that("la razón por caso publica cuartiles y la razón total sobre total no", {
  df <- data.frame(r = rep(c(0.5, 1, 1.5, 2), 10), num = 1, den = 1)
  por_caso <- indicadores_resumen(list(id = "ind", tipo = "razon", razon = "por_caso", columna = "r",
                                       numerador = "num", denominador = "den"), df)$total
  expect_equal(por_caso$p50, .indicadores_cuantil_ponderado(df$r, rep(1, 40), 0.5))
  total <- indicadores_resumen(list(id = "ind", tipo = "razon", columna = "r",
                                    numerador = "num", denominador = "den"), df)$total
  for (k in .ic_nombres) expect_null(total[[k]], info = k)
})
