source("setup-load-all.R")

# CCSS Perfil 2026, Word v7.33 (Gráfico 21 "Mi madre" 96%, Gráfico 10 "Lima Metropolitana" 95%): con la pista gris hasta
# el 100% (el riel), la cifra de una barra que casi lo llena quedaba fuera del riel y el eje se estiraba para alojarla, así
# que el riel de ese gráfico terminaba antes que el de los demás. Regla: si la cifra no cabe a la derecha de la barra
# DENTRO del riel, va dentro de la barra, alineada a su extremo y en texto claro. Vale en el Word y en la lámina.

.bcr_espec <- function(pct = c(0.96, 0.76, 0.14)) {
  d <- data.frame(categoria = c("Mi madre", "Mi padre", "Otra persona"), N = 400, pct = pct, n = round(pct * 400),
                  stringsAsFactors = FALSE)
  attr(graficar_barras_agrupadas(d, "categoria", var_n = "N", cols_porcentaje = "pct", etiquetas_series = c(pct = "P"),
                                 cols_n = c(pct = "n")), "pulso_espec")
}

test_that("Word: la cifra de la barra que casi llena el riel va dentro, en blanco, y el riel llega al 100% del eje", {
  withr::local_options(prosecnur.cifra_barra = "fuera")   # con las cifras afuera, elegido en Formato; adentro es lo de fábrica desde el 29-12-2026
  e <- .bcr_espec()
  expect_true(.lam_barras_pista_activa(e))
  b <- suppressWarnings(ggplot2::ggplot_build(.word_g_barras(e)))
  expect_equal(b$layout$panel_params[[1]]$x.range[2], 100)                      # el eje no se estira para la cifra
  cif <- Filter(function(l) "label" %in% names(l) && any(l$label == "96%"), b$data)[[1]]
  i96 <- which(cif$label == "96%"); i14 <- which(cif$label == "14%")
  expect_lt(cif$x[i96], 96); expect_equal(cif$hjust[i96], 1)                     # dentro de la barra, pegada a su extremo
  expect_identical(toupper(cif$colour[i96]), "#FFFFFF")
  expect_gt(cif$x[i14], 14); expect_equal(cif$hjust[i14], 0)                     # la que cabe sigue fuera, en azul
  expect_false(identical(toupper(cif$colour[i14]), "#FFFFFF"))
})

test_that("Word: sin barras cerca del 100% nada cambia (cifras fuera, eje al 100%)", {
  withr::local_options(prosecnur.cifra_barra = "fuera")   # con las cifras afuera, elegido en Formato; adentro es lo de fábrica desde el 29-12-2026
  b <- suppressWarnings(ggplot2::ggplot_build(.word_g_barras(.bcr_espec(c(0.65, 0.19, 0.14)))))
  cif <- Filter(function(l) "label" %in% names(l) && any(l$label == "65%"), b$data)[[1]]
  expect_true(all(cif$hjust == 0)); expect_true(all(cif$x > c(65, 19, 14)[match(cif$label, c("65%", "19%", "14%"))]))
  expect_equal(b$layout$panel_params[[1]]$x.range[2], 100)
})

test_that("lámina: con pista, la cifra que no cabe dentro del riel entra a la barra en blanco", {
  skip_if_not_installed("officer")
  withr::local_options(prosecnur.cifra_barra = "fuera")   # con las cifras afuera, la de 96 % no tiene sitio y entra
  e <- .bcr_espec()
  lz <- .lam_lienzo(); .lam_barras_h(lz, e, 1, 1, 10, 2, 0.4, 0.6)
  f <- unlist(lz$formas)
  cif <- grep('name="cifra"', f, value = TRUE)
  c96 <- grep("<a:t>96%</a:t>", cif, value = TRUE); c14 <- grep("<a:t>14%</a:t>", cif, value = TRUE)
  expect_true(grepl('srgbClr val="FFFFFF"', c96)); expect_true(grepl('algn="r"', c96))
  expect_false(grepl('srgbClr val="FFFFFF"', c14))
  withr::local_options(prosecnur.cifra_barra = NULL)      # de fábrica todas van dentro (2026-12-29)
  lz <- .lam_lienzo(); .lam_barras_h(lz, e, 1, 1, 10, 2, 0.4, 0.6)
  c14 <- grep("<a:t>14%</a:t>", grep('name="cifra"', unlist(lz$formas), value = TRUE), value = TRUE)
  expect_true(grepl('srgbClr val="FFFFFF"', c14))
})

test_that("Word: si todas las cifras van dentro de la barra, el eje sigue al 100% y no hay warning", {
  e <- .bcr_espec(c(0.96, 0.97, 0.98))
  expect_no_warning(b <- ggplot2::ggplot_build(.word_g_barras(e)))
  expect_equal(b$layout$panel_params[[1]]$x.range[2], 100)
})
