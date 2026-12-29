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
  m <- .ld_lamina(p_lollipop("est$op20", dibujo = "puntos"))
  expect_length(m, 2L)
  expect_equal(as.integer(table(.ld_formas(m, "lollipop:rotulo")$lamina)), c(10L, 10L))
  eje <- lapply(1:2, function(k) { f <- m[[k]]$formas; f$texto[f$nombre == "lollipop:eje"] })
  expect_identical(eje[[1]], eje[[2]])
})

test_that("en un gráfico repartido el eje empieza y termina en el mismo sitio, aunque los nombres largos queden en una lámina", {
  skip_if_not_installed("officer")
  fx <- .ld_fuente(); ch <- fx$inst$est$choices
  largo <- "Provincia constitucional del Callao y los distritos del norte de Lima"
  ch$label[ch$list_name == "rg" & ch$name == "1"] <- largo; fx$inst$est$choices <- ch
  casos <- list(boxplot = p_boxplot("est$horas", cruce = "est$region"), media_rango = p_media_rango("est$horas", cruce = "est$region"))
  for (nm in names(casos)) {
    m <- .tp_mazo(list(p_slide_1_grafico(grafico = casos[[nm]], titulo = "Resultado")), fx = fx)
    expect_gte(length(m), 2L)
    con <- vapply(m[1:2], function(l) any(startsWith(gsub("[[:space:]]", "", l$formas$texto), gsub(" ", "", largo))), TRUE)
    expect_identical(con, c(TRUE, FALSE), info = nm)
    x <- lapply(m, function(l) l$formas$x[l$formas$nombre == paste0(nm, ":eje")])
    expect_gt(length(x[[1]]), 2L); expect_equal(x[[1]], x[[2]], tolerance = 1e-3, info = nm)
  }
  # El ranking con puntos.
  d <- data.frame(cat = c(largo, sprintf("Opción %d", 2:20)), v = 40:21)
  e <- attr(graficar_lollipop(d, "cat", "v"), "pulso_espec")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")); n0 <- length(doc)
  o <- .lam_laminas_lollipop(doc, e, "Resultado"); out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  expect_identical(o$partes, 2L)
  x <- lapply(n0 + 1:2, function(k) { f <- .lam_geom_formas(xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))); f$x[f$nombre == "lollipop:eje"] })
  expect_gt(length(x[[1]]), 2L); expect_equal(x[[1]], x[[2]], tolerance = 1e-3)
  # El promedio en filas, con más grupos de los que caben en una lámina.
  k <- 26L
  e <- list(tipo = "numerico", etiqueta = "Media", rotulos = c(largo, sprintf("Grupo %d", 2:k)), valores = seq_len(k), cifras = as.character(seq_len(k)), n = c(1200, rep(20, k - 1L)))
  g <- lapply(.lam_numericos_laminas(e), .lam_numerico_filas_geom)
  expect_gte(length(g), 2L); expect_equal(g[[1]][c("xb", "wb")], g[[2]][c("xb", "wb")])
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

test_that("el mapa de calor de la síntesis parte el rótulo o corre el gráfico antes de achicar la letra", {
  items <- paste("Los procesos y servicios de la Unidad responden a lo que necesito, aspecto", 1:12)
  e <- list(tipo = "sintesis_calor", items = items, rotulos = items, publicos = c("a", "b", "c"))
  g <- .lam_sint_geom(e)
  expect_gte(g$ini$size, 10); expect_true(any(abs(g$ini$x - .lam_inicio_pasos()) < 1e-6))
})
