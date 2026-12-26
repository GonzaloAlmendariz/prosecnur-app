# NSE de las titulares frente a lo esperado por el diseño (hojas_ruta_nse_diseno.R).

.nd_cfg <- function(...) {
  base <- list(territorios = list("150102", "150103"), n_objetivo = 240, sample_size_mode = "external_total", n_mode = "total",
               entrevistas_por_manzana = 8, max_per_manzana = 8, seed = 2017, replacements_per_titular = 1,
               marco_elegible = list(minimo_viviendas = 20))
  cambios <- list(...)
  base[names(cambios)] <- cambios
  base
}

test_that("lo esperado es el promedio de muchas selecciones del mismo diseño, no el NSE de todas las viviendas", {
  m <- hojas_ruta_marco_elegible_completar(hojas_ruta_sample_preview_integrado(.nd_cfg()), .nd_cfg())
  r <- hojas_ruta_nse_diseno(m, .nd_cfg())
  expect_true(r$concluye)
  expect_identical(r$titulares, 30L)
  esperado <- vapply(r$niveles, `[[`, numeric(1), "esperado")
  expect_equal(sum(esperado), 1)
  # Con la función que selecciona las titulares, repetida: el promedio es lo esperado y pocas selecciones salen del rango.
  frame <- .hojas_ruta_filter_frame(.nd_cfg())
  cfg <- hojas_ruta_integrada_normalize_config(.nd_cfg())
  por_distrito <- table(vapply(m$blocks, function(b) as.character(b$ubigeo), character(1)))
  withr::local_seed(11)
  reales <- vapply(1:300, function(i) {
    niveles <- unlist(lapply(names(por_distrito), function(u) {
      df <- frame[frame$ubigeo == u, , drop = FALSE]
      df$nse_nivel[.hojas_ruta_sorteo_pps_sistematico(df, por_distrito[[u]], .hojas_ruta_sorteo_cfg_distrito(cfg, df))$idx]
    }))
    n <- tabulate(vapply(niveles, .hojas_ruta_geometria_nivel_nse, integer(1)), 5L)
    n / sum(n)
  }, numeric(5))
  expect_lt(max(abs(rowMeans(reales) - esperado)), 0.02)
  desde <- vapply(r$niveles, `[[`, numeric(1), "desde"); hasta <- vapply(r$niveles, `[[`, numeric(1), "hasta")
  expect_gt(min(rowMeans(reales >= desde - 1e-9 & reales <= hasta + 1e-9)), 0.92)
  # El NSE de todas las viviendas del marco es otra cosa: no reparte las rutas entre distritos.
  viviendas <- tapply(as.numeric(frame$viviendas), vapply(frame$nse_nivel, .hojas_ruta_geometria_nivel_nse, integer(1)), sum)
  expect_gt(abs(viviendas[["5"]] / sum(viviendas[c("1", "2", "3", "4", "5")]) - esperado[[5]]), 0.005)
})

test_that("las manzanas que no pueden salir no entran en lo esperado", {
  frame <- data.frame(ubigeo = "150102", zona = "00100", manzana = sprintf("%03d", 1:40), id_manzana = sprintf("m%02d", 1:40),
                      viviendas = c(rep(50, 20), rep(0, 20)), nse_nivel = rep(c("ALTO", "BAJO"), each = 20), stringsAsFactors = FALSE)
  bloques <- lapply(1:5, function(i) list(ubigeo = "150102", id_manzana = frame$id_manzana[[i]]))
  r <- hojas_ruta_nse_diseno(list(blocks = bloques, config = .nd_cfg(territorios = list("150102"))), frame = frame, veces = 100L)
  expect_equal(r$niveles[[1]]$esperado, 1)
  expect_equal(r$niveles[[5]]$esperado, 0)
  expect_identical(r$fuera, 0L)
})

test_that("con más de 5 % de manzanas sin NSE se informa y no se concluye", {
  frame <- data.frame(ubigeo = "150102", zona = "00100", manzana = sprintf("%03d", 1:40), id_manzana = sprintf("m%02d", 1:40),
                      viviendas = 50, nse_nivel = rep(c("ALTO", "BAJO", NA, "MEDIO"), 10), stringsAsFactors = FALSE)
  bloques <- lapply(c(1, 5, 9, 13, 17), function(i) list(ubigeo = "150102", id_manzana = frame$id_manzana[[i]]))
  r <- hojas_ruta_nse_diseno(list(blocks = bloques, config = .nd_cfg(territorios = list("150102"))), frame = frame, veces = 100L)
  expect_false(r$concluye)
  expect_equal(r$sin_dato, 0.25)
  expect_identical(r$fuera, 0L)
})

test_that("calcular el rango no altera la secuencia aleatoria y da siempre lo mismo", {
  m <- hojas_ruta_marco_elegible_completar(hojas_ruta_sample_preview_integrado(.nd_cfg()), .nd_cfg())
  set.seed(7); antes <- stats::runif(1); set.seed(7)
  r1 <- hojas_ruta_nse_diseno(m, .nd_cfg(), veces = 50L)
  expect_identical(stats::runif(1), antes)
  expect_identical(hojas_ruta_nse_diseno(m, .nd_cfg(), veces = 50L), r1)
})

test_that("sin muestra no hay niveles que mostrar", {
  expect_identical(hojas_ruta_nse_diseno(list())$niveles, list())
})
