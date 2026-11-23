# =============================================================================
# Láminas numéricas con ponderación activa: una sola "media" en todo el PPT
# =============================================================================
#
# Tras ponderar la media de la lámina de media y rango (revisión de paridad del
# 2026-11-22) quedaban sin ponderar su rango por cuantiles, su prueba de
# significancia, el diagrama de caja y el gráfico numérico. Con peso en la base,
# media, mediana y cuartiles salen de la misma definición que el resumen numérico
# de Analítica (`.resumen_numerico_w()`): casos con valor y peso mayor que 0,
# media ponderada y cuantil como el primer valor cuyo peso acumulado alcanza la
# proporción. Sin peso, o con todos los pesos iguales, nada cambia.

.num_pond_fixture <- function() {
  # El peso crece con la edad: los estadísticos ponderados quedan lejos de los simples.
  edad <- seq(20, 68, length.out = 25)
  df <- data.frame(
    edad = edad,
    zona = rep(c("a", "b"), length.out = 25),
    peso = ifelse(edad >= 44, 2, 0.5),
    stringsAsFactors = FALSE
  )
  list(
    data = df,
    instrumento = list(
      survey = data.frame(
        name = c("edad", "zona"), type = c("integer", "select_one z"),
        list_name = c(NA, "z"), label = c("Edad", "Zona"), stringsAsFactors = FALSE
      ),
      choices = data.frame(
        list_name = c("z", "z"), name = c("a", "b"), label = c("Zona A", "Zona B"),
        stringsAsFactors = FALSE
      ),
      orders_list = NULL
    )
  )
}

.num_pond_espec <- function(fx, grafico) {
  out <- suppressMessages(reporte_ppt_plan(
    data = fx$data, instrumento = fx$instrumento,
    plan = list(diapo_001 = p_slide_1_grafico(grafico = grafico)),
    solo_lista = TRUE, mensajes_progreso = FALSE
  ))
  attr(out$rendered[[1]], "pulso_espec")
}

# Los estadísticos que publica Analítica para la misma variable.
.num_pond_analitica <- function(data, var, digits = 6) {
  tab <- prosecnurapp:::.resumen_numerico_w(data[[var]], prosecnurapp:::.peso_vec(data), digits = digits)
  stats::setNames(tab$valor, tab$estadistico)
}

test_that("el cuantil ponderado es el de Analítica y sin peso sigue siendo el de siempre", {
  cuantil <- prosecnurapp:::.graficos_cuantil_w
  fx <- .num_pond_fixture()
  a <- .num_pond_analitica(fx$data, "edad")
  q <- cuantil(fx$data$edad, fx$data$peso, c(.25, .5, .75))
  expect_equal(q, unname(a[c("Percentil 25", "Mediana (Percentil 50)", "Percentil 75")]))
  # Sin peso, o con todos los pesos iguales, es el cuantil de siempre (tipo 7).
  x <- c(1, 2, 3, 4)
  expect_equal(cuantil(x, NULL, .5), 2.5)
  expect_equal(cuantil(x, rep(3, 4), .5), 2.5)
  # Un caso con peso 0 no cuenta.
  expect_equal(cuantil(c(1, 2, 3, 100), c(1, 1, 1, 0), .5), 2)
})

test_that("el gráfico numérico publica la media y la mediana ponderadas, las de Analítica", {
  fx <- .num_pond_fixture()
  a <- .num_pond_analitica(fx$data, "edad")
  expect_gt(abs(a[["Promedio"]] - mean(fx$data$edad)), 5)

  e <- .num_pond_espec(fx, p_numerico("edad"))
  expect_equal(e$valores, a[["Promedio"]], tolerance = 1e-6)
  expect_equal(e$n, a[["Casos válidos"]])

  e <- .num_pond_espec(fx, p_numerico("edad", metrica = "median"))
  expect_equal(e$valores, a[["Mediana (Percentil 50)"]], tolerance = 1e-6)

  e <- .num_pond_espec(fx, p_numerico("edad", cruce = "zona"))
  for (k in 1:2) {
    sub <- fx$data[fx$data$zona == c("a", "b")[k], , drop = FALSE]
    expect_equal(e$valores[k], stats::weighted.mean(sub$edad, sub$peso), tolerance = 1e-9)
    expect_equal(e$n[k], nrow(sub))
  }
})

test_that("en el gráfico numérico el porcentaje es ponderado y un caso con peso 0 no cuenta", {
  fx <- .num_pond_fixture()
  # Participación de cada zona sobre el total válido: con peso, por suma de pesos.
  e <- .num_pond_espec(fx, p_numerico("edad", cruce = "zona", metrica = "pct"))
  w <- tapply(fx$data$peso, fx$data$zona, sum)
  expect_equal(e$valores, unname(as.numeric(w / sum(w) * 100)), tolerance = 1e-9)

  fx$data$peso[1] <- 0
  e <- .num_pond_espec(fx, p_numerico("edad"))
  expect_equal(e$n, 24)
})

test_that("el diagrama de caja publica cuartiles ponderados, los de Analítica", {
  fx <- .num_pond_fixture()
  a <- .num_pond_analitica(fx$data, "edad")
  g <- .num_pond_espec(fx, p_boxplot("edad"))$grupos
  expect_equal(g$q1, a[["Percentil 25"]])
  expect_equal(g$mediana, a[["Mediana (Percentil 50)"]])
  expect_equal(g$q3, a[["Percentil 75"]])
  expect_equal(g$n, 25)
  # El fixture discrimina: sin ponderar la mediana es 44 y el primer cuartil 32.
  expect_false(isTRUE(all.equal(g$mediana, 44)))
  expect_false(isTRUE(all.equal(g$q1, 32)))

  fx$data$peso[25] <- 0
  g <- .num_pond_espec(fx, p_boxplot("edad"))$grupos
  expect_equal(g$n, 24)
  expect_equal(g$bigote_sup, 66)
})

test_that("el diagrama de caja en ggplot dibuja la misma caja ponderada y su chip de media", {
  fx <- .num_pond_fixture()
  df <- data.frame(categoria = "Edad", valor = fx$data$edad, peso = fx$data$peso)
  a <- .num_pond_analitica(fx$data, "edad")
  p <- graficar_boxplot(df, "categoria", "valor", var_peso = "peso", mostrar_puntos = FALSE, mostrar_media = TRUE,
                        chip_decimales = 2, usar_canvas = FALSE, exportar = "rplot")
  gb <- suppressWarnings(ggplot2::ggplot_build(p))
  caja <- Filter(function(l) all(c("lower", "middle", "upper") %in% names(l)), gb$data)[[1]]
  expect_equal(caja$lower, a[["Percentil 25"]])
  expect_equal(caja$middle, a[["Mediana (Percentil 50)"]])
  expect_equal(caja$upper, a[["Percentil 75"]])
  rotulos <- unlist(lapply(gb$data, function(l) if ("label" %in% names(l)) as.character(l$label)), use.names = FALSE)
  expect_true(formatC(a[["Promedio"]], format = "f", digits = 2) %in% rotulos)
  expect_error(graficar_boxplot(df, "categoria", "valor", var_peso = "no_existe", exportar = "rplot"), "var_peso")
})

test_that("el rango por cuartiles de media y rango es ponderado", {
  fx <- .num_pond_fixture()
  a <- .num_pond_analitica(fx$data, "edad")
  e <- .num_pond_espec(fx, p_media_rango("edad", tipo_rango = "iqr"))
  expect_equal(e$inf, a[["Percentil 25"]])
  expect_equal(e$sup, a[["Percentil 75"]])
})

test_that("la significancia del delta se prueba con los mismos pesos que la media", {
  t_w <- prosecnurapp:::.graficos_t_una_muestra_w
  set.seed(7)
  x <- rnorm(40, 50, 10)
  # Con pesos iguales es la prueba t de siempre.
  expect_equal(t_w(x, rep(1, 40), 47), stats::t.test(x, mu = 47)$p.value, tolerance = 1e-9)
  expect_equal(t_w(x, NULL, 47), stats::t.test(x, mu = 47)$p.value, tolerance = 1e-9)
  # Un grupo cuya media ponderada coincide con la referencia no es significativo, aunque su media simple difiera.
  v <- c(rep(10, 20), rep(30, 20)); w <- c(rep(3, 20), rep(1, 20))
  ref <- stats::weighted.mean(v, w)
  expect_lt(stats::t.test(v, mu = ref)$p.value, 0.05)
  expect_gt(t_w(v, w, ref), 0.9)
  # Sin variación o con un solo caso no hay prueba.
  expect_true(is.na(t_w(c(5, 5, 5), c(1, 2, 3), 4)))
  expect_true(is.na(t_w(5, 1, 4)))
})

test_that("el modo delta de media y rango se dibuja", {
  df <- data.frame(categoria = rep(c("A", "B"), each = 10), valor = c(1:10, 5:14))
  p <- graficar_media_rango(df, "categoria", "valor", modo = "delta", usar_canvas = FALSE, exportar = "rplot")
  gb <- suppressWarnings(ggplot2::ggplot_build(p))
  rotulos <- unlist(lapply(gb$data, function(l) if ("label" %in% names(l)) as.character(l$label)), use.names = FALSE)
  expect_true(all(c("-2.0", "+2.0") %in% rotulos))
})

test_that("con peso constante dentro de cada grupo del cruce, los grupos usan la misma definición que el total", {
  # Lo normal al ponderar por la misma variable del cruce: el peso no varía dentro del grupo, pero la base está
  # ponderada. Cada grupo publica el cuantil de Analítica, no el interpolado de las láminas sin peso.
  fx <- .num_pond_fixture()
  fx$data <- data.frame(edad = rep(c(1, 2, 3, 4), 2), zona = rep(c("a", "b"), each = 4),
                        peso = rep(c(0.8, 1.6), each = 4), stringsAsFactors = FALSE)
  a <- .num_pond_analitica(fx$data[fx$data$zona == "a", ], "edad")
  expect_equal(unname(a[c("Percentil 25", "Mediana (Percentil 50)", "Percentil 75")]), c(1, 2, 3))

  g <- .num_pond_espec(fx, p_boxplot("edad", cruce = "zona"))$grupos
  expect_equal(g$q1, c(1, 1)); expect_equal(g$mediana, c(2, 2)); expect_equal(g$q3, c(3, 3))

  e <- .num_pond_espec(fx, p_numerico("edad", cruce = "zona", metrica = "median"))
  expect_equal(e$valores, c(2, 2))

  e <- .num_pond_espec(fx, p_media_rango("edad", cruce = "zona", tipo_rango = "iqr"))
  expect_equal(e$inf, c(1, 1)); expect_equal(e$sup, c(3, 3))

  # Sin peso en la base, las mismas láminas siguen con el cuantil de siempre.
  fx$data$peso <- NULL
  expect_equal(.num_pond_espec(fx, p_boxplot("edad", cruce = "zona"))$grupos$mediana, c(2.5, 2.5))
  expect_equal(.num_pond_espec(fx, p_numerico("edad", cruce = "zona", metrica = "median"))$valores, c(2.5, 2.5))
})
