source("setup-load-all.R")

# Muchos grupos o muchas opciones en una lámina que no es de escala: antes caían al gráfico de respaldo (coma decimal,
# rótulos encimados) o salían "Sin datos". lamina_numericos_muchos.R, lamina_lollipop.R, lamina_divergentes_partes.R.

test_that("el promedio de quince grupos sale en filas, con el nombre entero de cada grupo y su cifra", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_numerico("est$horas", metrica = "mean", cruce = "est$region"))
  rot <- .ld_formas(m, "numerico:rotulo"); cif <- .ld_formas(m, "numerico:cifra"); col <- .ld_formas(m, "numerico:columna")
  expect_setequal(.ld_texto(rot$texto), .ld_regiones)
  expect_gte(min(rot$pt), 11)
  expect_equal(nrow(cif), 15L); expect_true(all(grepl("^[0-9]+([.][0-9])?$", cif$texto)))   # punto decimal
  expect_equal(diff(range(col$x)), 0, tolerance = 1e-3)                                     # todas desde el mismo cero
  expect_equal(col$w / as.numeric(cif$texto), rep(col$w[1] / as.numeric(cif$texto[1]), 15), tolerance = 0.02)
})

test_that("con seis grupos el promedio sigue en columnas", {
  e <- list(tipo = "numerico", etiqueta = "Media", rotulos = letters[1:6], valores = 1:6, cifras = as.character(1:6), n = rep(20, 6))
  expect_length(.lam_numericos_laminas(e), 1L)
  expect_null(.lam_numericos_laminas(e)[[1]]$forma)
})

test_that("las cajas de quince grupos se reparten en láminas parejas con el mismo eje", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_boxplot("est$horas", cruce = "est$region"))
  expect_length(m, 2L)
  caja <- .ld_formas(m, "boxplot:caja")
  expect_equal(as.integer(table(caja$lamina)), c(8L, 7L))
  eje <- lapply(1:2, function(k) { f <- m[[k]]$formas; f[f$nombre == "boxplot:eje", c("x", "texto")] })
  expect_gt(nrow(eje[[1]]), 2L); expect_equal(eje[[1]], eje[[2]], ignore_attr = TRUE)
  expect_true(any(grepl("(cont.)", m[[2]]$textos, fixed = TRUE)))
})

test_that("el reparto en láminas es parejo y conserva cada fila una vez", {
  for (k in 9:30) for (n in 2:4) {
    r <- .lam_reparto_parejo(k, n)
    expect_length(r, k); expect_lte(diff(range(table(r))), 1L); expect_false(is.unsorted(r))
  }
})

test_that("media y rango de quince grupos junta las filas antes de pasar a otra lámina, con los casos junto al nombre", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_media_rango("est$horas", cruce = "est$region"))
  expect_length(m, 2L)                                                                      # a su paso normal eran tres
  todo <- .ld_texto(unlist(lapply(m, function(l) l$formas$texto)))
  for (r in .ld_regiones) expect_true(sprintf("%s (n\u00a0=\u00a020)", r) %in% todo, info = r)
  expect_false(any(grepl("^(tx|rc|pl|pt)[0-9]+$", unlist(lapply(m, function(l) l$formas$nombre)))))   # sin el gráfico de respaldo
  # Diez grupos caben juntos en una lámina.
  e <- list(tipo = "media_rango", media = 1:10, cifras = as.character(1:10), inf = rep(0, 10), sup = rep(12, 10), n = rep(20, 10), rotulos = .ld_regiones[1:10])
  expect_length(.lam_numericos_laminas(e), 1L)
})

test_that("los puntos comparativos aceptan más de doce grupos", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_puntos_comparativos("est$a1", cruces = "est$region", corte = c("3", "4")))
  todo <- .ld_texto(unlist(lapply(m, function(l) l$formas$texto)))
  expect_false(any(grepl("Sin datos", todo, fixed = TRUE)))
  for (r in .ld_regiones) expect_true(any(startsWith(todo, r)), info = r)
})

test_that("un ranking con puntos de veinte opciones se reparte en dos láminas con la misma escala", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_lollipop("est$op20"))
  expect_length(m, 2L)
  expect_equal(as.integer(table(.ld_formas(m, "lollipop:rotulo")$lamina)), c(10L, 10L))
  eje <- lapply(1:2, function(k) { f <- m[[k]]$formas; f$texto[f$nombre == "lollipop:eje"] })
  expect_identical(eje[[1]], eje[[2]])
})

test_that("doce afirmaciones divergentes van en dos láminas de seis, con el mismo largo por punto", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_barras_divergentes(vars = paste0("est$a", 1:12), n_negativas = 2))
  expect_length(m, 2L)
  todo <- .ld_texto(unlist(lapply(m, function(l) l$formas$texto)))
  for (a in .ld_afirmaciones) expect_true(a %in% todo, info = a)
  seg <- .ld_formas(m, "divergentes:segmento"); cif <- .ld_formas(m, "divergentes:cifra")
  expect_equal(as.integer(table(seg$lamina)) > 0L, c(TRUE, TRUE))
  largo <- tapply(seg$w, seg$lamina, function(w) sum(w) / 6)   # seis barras de 100 % por lámina
  expect_equal(unname(largo[1]), unname(largo[2]), tolerance = 0.03)
  expect_gte(min(seg$h), 0.3)                                   # la cifra cabe en su barra
})

test_that("el mapa de calor de la síntesis ensancha la columna antes de achicar la letra", {
  items <- paste("Los procesos y servicios de la Unidad responden a lo que necesito, aspecto", 1:12)
  e <- list(tipo = "sintesis_calor", items = items, rotulos = items, publicos = c("a", "b", "c"))
  g <- .lam_sint_geom(e)
  expect_gte(g$size, 11)
})
