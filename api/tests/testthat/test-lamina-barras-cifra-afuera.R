source("setup-load-all.R")

# Gonzalo, 2026-12-23, sobre una lámina con dos gráficos: la regla que decide si la cifra va dentro o fuera del fondo gris
# de la barra depende también del ancho del gráfico. Con 52% en un fondo de 2 cm, la cifra quedaba montada sobre su borde.

# Desde el 2026-12-29 va dentro de la barra; esta regla queda para el informe que la pide afuera (`cifra_barra = "fuera"`).

cifras_de <- function(espec, w, wlab = 1.6, donde = "fuera") {
  op <- options(prosecnur.cifra_barra = donde); on.exit(options(op))
  lz <- .lam_lienzo()
  .lam_barras_h(lz, espec, x = 1, y = 1, w = w, wlab = wlab, g = 0.3, fila = 0.6, size = 12)
  nom <- sub('.*?<p:cNvPr id="0" name="([^"]*)".*', "\\1", vapply(lz$formas, as.character, ""), perl = TRUE)
  cajas <- lapply(lz$cajas, function(b) list(x = b[[1]], fin = b[[3]]))   # (izquierda, arriba, derecha, abajo) en pulgadas
  list(pista = cajas[nom == "barra:pista"], cifra = cajas[nom == "cifra"])
}
espec_sexo <- list(largos = c(0.52, 0.45, 0.03), rotulos = c("Mujer", "Hombre", "Prefiero no responder"), cifras = c("52%", "45%", "3%"), escala_completa = TRUE)
inicio <- function(e) e$x
fin <- function(e) e$fin

test_that("en media lámina o menos, todas las cifras van a la derecha del fondo gris, alineadas y dentro del gráfico", {
  for (w in c(3, 3.8, 5.9, 0.5 * .std_geom("ancho"))) {
    r <- cifras_de(espec_sexo, w)
    expect_length(r$cifra, 3L)
    tinta <- .lam_ancho_tinta(espec_sexo$cifras, 12, TRUE)
    expect_equal(vapply(r$cifra, fin, 0), rep(1 + w, 3), tolerance = 1e-6)                 # una sola columna, que no sale del gráfico
    fines <- vapply(r$cifra, fin, 0) - .LAM_CIFRA_MARGEN_CAJA / 2
    expect_true(all(fines - tinta >= vapply(r$pista, fin, 0) + 0.05), info = as.character(w))   # ninguna toca el fondo gris
  }
})

test_that("a lo ancho de la lámina la cifra sigue al final de su barra, dentro del fondo gris", {
  r <- cifras_de(espec_sexo, 11.5)
  expect_true(all(vapply(r$cifra, inicio, 0) < vapply(r$pista, fin, 0)))
  expect_lt(r$cifra[[3]]$x, r$cifra[[1]]$x)
})

test_that("sin fondo gris la cifra acompaña a su barra en cualquier ancho", {
  r <- cifras_de(utils::modifyList(espec_sexo, list(pista = "nunca")), 3.8)
  expect_length(r$pista, 0L)
  expect_lt(r$cifra[[3]]$x, r$cifra[[1]]$x)
})

test_that("dos gráficos de barras de una lámina llevan la cifra en el mismo lugar, salvo el que ocupa todo el ancho", {
  op <- options(prosecnur.cifra_barra = "fuera"); on.exit(options(op))
  cat1 <- c(list(tipo = "categorica"), espec_sexo)
  medir <- function(anchos) {
    es <- .lam_barras_cifra_juntas(rep(list(cat1), length(anchos)), seq_along(anchos), function(k) list(tipo = "barras", w = anchos[k]))
    vapply(seq_along(anchos), function(k) .lam_barras_cifra_afuera(anchos[k], TRUE, es[[k]]$cifra_junto), TRUE)
  }
  expect_identical(medir(c(5.7, 7.7)), c(TRUE, TRUE))     # el de 7.7 in sigue al angosto
  expect_identical(medir(c(7.7, 7.7)), c(FALSE, FALSE))   # sin uno angosto, junto a su barra
  expect_identical(medir(c(12.5, 5.7)), c(FALSE, TRUE))   # a todo el ancho la cifra no se aleja de su barra
  expect_identical(medir(7.7), FALSE)
})

test_that("de fábrica la cifra va dentro de su barra en cualquier ancho y sale solo la que no entra", {
  for (w in c(3.8, 5.9, 11.5)) {
    op <- options(prosecnur.cifra_barra = NULL)
    r <- cifras_de(espec_sexo, w, donde = NULL); options(op)
    barra <- vapply(r$pista, function(p) p$fin - p$x, 0) * espec_sexo$largos
    ini <- vapply(r$pista, inicio, 0)
    dentro <- vapply(r$cifra, fin, 0) <= ini + barra + 0.06
    expect_identical(dentro, c(TRUE, TRUE, FALSE), info = as.character(w))        # 52% y 45% dentro; 3% no entra
    expect_gte(inicio(r$cifra[[3]]), ini[3] + barra[3] - 1e-6)                     # y va al lado de su barra
  }
})
