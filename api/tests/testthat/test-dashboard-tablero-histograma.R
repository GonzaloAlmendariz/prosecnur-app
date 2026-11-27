# Histograma del tablero: la medida `tramos` (dashboard_tablero_histograma.R).
#
# Lo que fija este archivo, con una base sintética:
#   1. Sturges, Freedman-Diaconis y amplitud fija dan los cortes esperados; sobre
#      un dato entero el tramo se cierra por los dos lados ("18 a 20").
#   2. Cada tramo cuenta lo que un conteo a mano cuenta, y las proporciones suman uno.
#   3. Con peso, la proporción es por suma de pesos y `n` sigue en casos.
#   4. Con un filtro los tramos son los de toda la base (filas estables).
#   5. La consulta valida `tramos`: criterio desconocido, ancho sin amplitud o
#      tramos con otra medida fallan con E_TABLERO_CONSULTA.

source("setup-load-all.R")

.thi_edades <- c(18, 18, 19, 20, 20, 20, 21, 22, 22, 23, 24, 25, 25, 26, 27, 28, 30, 31, 35, 40)
.thi_minimo <- list(suprimir = 0L, insuficiente = 0L)

test_that("Sturges sobre edades enteras: tramos cerrados y conteo igual al de a mano", {
  t <- .tablero_tramos_cortes(.thi_edades)
  # n = 20: ceiling(log2(20) + 1) = 6 tramos sobre 22 años, ancho round(22 / 6) = 4.
  expect_identical(t$etiquetas, c("18 a 21", "22 a 25", "26 a 29", "30 a 33", "34 a 37", "38 a 41"))
  cuenta <- .tablero_tramos_contar(.thi_edades, rep(1, 20), t$cortes)
  a_mano <- vapply(list(18:21, 22:25, 26:29, 30:33, 34:37, 38:41), function(r) sum(.thi_edades %in% r), integer(1))
  expect_identical(cuenta$n, a_mano)
  expect_identical(sum(cuenta$n), 20L)
  expect_equal(sum(cuenta$p), 1)
  expect_equal(cuenta$p[[1]], 7 / 20)
})

test_that("amplitud fija y Freedman-Diaconis", {
  t <- .tablero_tramos_cortes(.thi_edades, list(criterio = "amplitud", ancho = 5))
  expect_identical(t$etiquetas, c("18 a 22", "23 a 27", "28 a 32", "33 a 37", "38 a 42"))
  expect_identical(.tablero_tramos_contar(.thi_edades, rep(1, 20), t$cortes)$n, c(9L, 6L, 3L, 1L, 1L))
  # IQR = 27.25 - 20 = 7.25; 2 * 7.25 * 20^(-1/3) = 5.34, que en enteros es 5.
  f <- .tablero_tramos_cortes(.thi_edades, list(criterio = "freedman"))
  expect_identical(f$etiquetas, t$etiquetas)
  # Un dato con decimales: tramos [a, b) y el último cierra en el máximo.
  d <- .tablero_tramos_cortes(c(0.5, 1.2, 1.9, 2.5), list(criterio = "amplitud", ancho = 1))
  expect_identical(d$etiquetas, c("0 a 1", "1 a 2", "2 a 3"))
  expect_identical(.tablero_tramos_contar(c(0.5, 1.2, 1.9, 2.5), rep(1, 4), d$cortes)$n, c(1L, 2L, 1L))
  # Un solo valor: un tramo.
  expect_identical(.tablero_tramos_cortes(c(7, 7, 7))$etiquetas, "7")
})

test_that("la medida pondera la proporción, cuenta casos y usa los tramos de toda la base con un filtro", {
  data <- data.frame(edad = c(.thi_edades, NA, 99), sexo = rep(c("1", "2"), 11), peso = c(rep(1, 10), rep(3, 10), 1, 0))
  fuente <- list(data = data)
  r <- .tablero_medida_tramos(fuente, data, "edad", .thi_minimo, list(criterio = "amplitud", ancho = 5))
  # 99 tiene peso 0: no cuenta, y tampoco abre un tramo.
  expect_identical(vapply(r$celdas, `[[`, "", "etiqueta"), c("18 a 22", "23 a 27", "28 a 32", "33 a 37", "38 a 42"))
  expect_identical(r$base, 20L)
  expect_identical(vapply(r$celdas, `[[`, 0L, "n"), c(9L, 6L, 3L, 1L, 1L))
  # Pesos: los 10 primeros valen 1 y los 10 siguientes 3 (total 40). El primer tramo: 9 casos de peso 1.
  expect_equal(r$celdas[[1]]$valor, 9 / 40)
  expect_equal(sum(vapply(r$celdas, `[[`, 0, "valor")), 1)
  # Filtro: los mismos tramos, con 0 donde no hay casos.
  filtrada <- data[data$sexo == "1", ]
  rf <- .tablero_medida_tramos(fuente, filtrada, "edad", .thi_minimo, list(criterio = "amplitud", ancho = 5))
  expect_identical(vapply(rf$celdas, `[[`, "", "etiqueta"), vapply(r$celdas, `[[`, "", "etiqueta"))
  esperado <- vapply(list(18:22, 23:27, 28:32, 33:37, 38:42), function(x) sum(filtrada$edad %in% x & filtrada$peso > 0), integer(1))
  expect_identical(vapply(rf$celdas, `[[`, 0L, "n"), esperado)
  # Una columna que no es numérica falla con su código.
  texto <- data.frame(edad = c("a", "b"), peso = 1)
  expect_error(.tablero_medida_tramos(list(data = texto), texto, "edad", .thi_minimo), class = "api_error")
})

test_that("la consulta valida los tramos", {
  q <- function(tramos, medida = "tramos") list(medida = medida, variables = list("edad"), tramos = tramos)
  expect_null(.tablero_norm_consulta(q(NULL), "b1")$tramos)
  expect_null(.tablero_norm_consulta(q(list(criterio = "sturges")), "b1")$tramos)
  expect_identical(.tablero_norm_consulta(q(list(criterio = "amplitud", ancho = 2)), "b1")$tramos,
                   list(criterio = "amplitud", ancho = 2))
  falla <- function(x) {
    e <- tryCatch(.tablero_norm_consulta(x, "b1"), error = function(e) e)
    expect_s3_class(e, "api_error")
    expect_identical(e$code, "E_TABLERO_CONSULTA")
  }
  falla(q(list(criterio = "otro")))
  falla(q(list(criterio = "sturges", ancho = 2)))
  falla(q(list(criterio = "amplitud")))
  falla(q(list(criterio = "sturges"), medida = "media"))
  expect_true("histograma" %in% TABLERO_TIPOS_BLOQUE)
  expect_true(all(c("tramos", "criterio") %in% TABLERO_PAQUETE_CLAVES))
})
