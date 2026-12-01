# Distribución del valor por caso (ADR 0153 §2 y §4), etapa F2.2.
#
# Lo que fija este archivo:
#   1. Barras con conteo sin ponderar y porcentaje ponderado, a mano.
#   2. Terciles ponderados con la regla de la mediana de la cifra.
#   3. Mínimo de publicación: con menos de 5 casos con valor no se publica.
#   4. Una clasificación corta su fuente; un porcentaje no tiene distribución.
#   5. Valores concentrados: sin terciles y con aviso.
#   6. Por la ruta: `distribucion = true` la suma a la respuesta del resumen.

source("setup-load-all.R")

test_that("barras: n sin ponderar y porcentaje ponderado sobre los casos con valor", {
  # 0 a 9, el 9 pesa 3, el resto 1; dos casos sin valor y uno con peso 0.
  df <- data.frame(ind = c(0:9, NA, NA, 5), peso = c(rep(1, 9), 3, 1, 1, 0))
  d <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), df)
  expect_identical(d$estado, "ok")
  expect_identical(d$de, "indicador")
  expect_true(d$ponderado)
  expect_identical(d$n, 10L)
  expect_identical(sum(vapply(d$barras, `[[`, integer(1), "n")), 10L)
  expect_equal(sum(vapply(d$barras, `[[`, numeric(1), "porcentaje")), 100)
  ultima <- d$barras[[length(d$barras)]]
  expect_equal(ultima$hasta, 9)
  # La última barra cierra por la derecha: el 9 (peso 3 de 12) cae en ella.
  expect_gte(ultima$n, 1L)
  en_ultima <- c(0:9)[c(0:9) >= ultima$desde]
  expect_equal(ultima$porcentaje, 100 * (length(en_ultima) - 1 + 3) / 12)
  expect_identical(d$minimo, 0); expect_identical(d$maximo, 9)
})

test_that("terciles: cuantiles ponderados con la regla de la mediana de la cifra", {
  x <- c(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
  w <- c(5, 1, 1, 1, 1, 1, 1, 1, 1, 2)
  expect_equal(.indicadores_cuantil_ponderado(x, w, 0.5), .cifra_mediana_ponderada(x, w))
  expect_equal(.indicadores_cuantil_ponderado(x, rep(1, 10), 0.5), stats::median(x))
  # Peso acumulado / 15: 1 -> 0.333 (alcanza 1/3 justo: promedio de 1 y 2), 6 -> 0.667 (justo: 6 y 7).
  d <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), data.frame(ind = x, peso = w))
  expect_equal(d$terciles, list(1.5, 6.5))
  expect_null(d$aviso)
  # Sin peso, la misma regla con pesos iguales.
  d1 <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), data.frame(ind = 1:9))
  expect_false(d1$ponderado)
  expect_equal(d1$terciles, list(3.5, 6.5))
})

test_that("con menos de 5 casos con valor no se publica la distribución", {
  d4 <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), data.frame(ind = c(1, 2, 3, 4, NA)))
  expect_identical(d4$estado, "sin")
  expect_null(d4$barras); expect_null(d4$terciles); expect_null(d4$n)
  d5 <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), data.frame(ind = c(1, 2, 3, 4, 5)))
  expect_identical(d5$estado, "ok")
})

test_that("un puntaje corta en su rango; un porcentaje y la razón total no tienen distribución", {
  df <- data.frame(ind = c(20, 40, 60, 80, 70, 50))
  d <- indicadores_distribucion(list(id = "ind", tipo = "puntaje"), df,
                                caso = list(regla = "puntaje", rango = list(0, 100)))
  expect_identical(d$cortes[[1]], 0); expect_identical(d$cortes[[length(d$cortes)]], 100)
  p <- indicadores_distribucion(list(id = "ind", tipo = "porcentaje"), data.frame(ind = c(1, 0, 1, 1, 0)))
  expect_identical(p$estado, "no_aplica")
  expect_match(p$motivo, "sí o no")
  r <- indicadores_distribucion(list(id = "r", tipo = "razon", numerador = "a", denominador = "b"),
                                data.frame(a = 1:6, b = 2:7))
  expect_identical(r$estado, "no_aplica")
})

test_that("una clasificación corta la fuente de sus tramos, con el peso del estudio", {
  df <- data.frame(horas = c(1:12, NA), nivel = NA_character_, peso = c(rep(1, 12), 1))
  cv <- list(regla = "nivel", fuente = "horas", tramos = list())
  d <- indicadores_distribucion(list(id = "nivel", tipo = "clasificacion", columna = "nivel"), df, caso = cv)
  expect_identical(d$de, "fuente")
  expect_identical(d$variable, "horas")
  expect_identical(d$n, 12L)
  expect_equal(d$terciles, list(4.5, 8.5))
  sin_fuente <- indicadores_distribucion(list(id = "nivel", tipo = "clasificacion"), df, caso = NULL)
  expect_identical(sin_fuente$estado, "no_aplica")
})

test_that("valores concentrados: sin terciles, con el aviso de su causa", {
  d <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), data.frame(ind = c(rep(1, 8), 2, 3)))
  expect_identical(d$estado, "ok")
  expect_null(d$terciles)
  expect_identical(d$aviso, INDICADORES_DISTRIBUCION_AVISO_TERCILES)
  un_valor <- indicadores_distribucion(list(id = "ind", tipo = "promedio"), data.frame(ind = rep(4, 6)))
  expect_identical(un_valor$cortes, c(4, 4))
  expect_identical(un_valor$barras[[1]]$n, 6L)
})

test_that("por la ruta: distribucion = true la suma al resumen, guardado o borrador", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  edad <- list(id = "edad", nombre = "Edad", tipo = "promedio", columna = "q3")
  indicadores_guardar_base(sid, "2026", list(indicadores = list(edad)), 0L)
  llamar <- function(body) .bv_call(mount_indicadores, "POST", "/api/indicadores/resumen", sid, body = body)
  sin <- llamar(list(base = "2026", indicador = "edad"))
  expect_null(sin$distribucion)
  r <- llamar(list(base = "2026", indicador = "edad", distribucion = TRUE))
  # q3 = 18 + (fila %% 10) en 40 filas: 4 casos por valor de 18 a 27.
  expect_identical(r$distribucion$estado, "ok")
  expect_identical(r$distribucion$n, 40L)
  expect_identical(r$distribucion$minimo, 18); expect_identical(r$distribucion$maximo, 27)
  expect_equal(r$distribucion$terciles, list(21, 24))
  b <- llamar(list(base = "2026", indicador = edad, distribucion = TRUE))
  expect_equal(b$distribucion, r$distribucion)
})
