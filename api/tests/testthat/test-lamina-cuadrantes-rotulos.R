source("setup-load-all.R")

# Con varios temas juntos el nombre terminaba lejos de su punto y más cerca de otro, sin decir de quién era (informe de
# acreditación, 2026-12-23). lamina_cuadrantes_rotulos.R.

.cr_espec <- function() {
  x <- c(62, 63, 64, 65, 66, 67, 70, 78, 55); y <- c(66, 67, 65, 68, 66, 64, 72, 60, 70)
  list(temas = c("Comunicación", "Agilidad de trámites", "Claridad", "Escucha", "Espacios", "Biblioteca", "Contabilidad", "Tributación", "Auditoría"),
       x = x, y = y, cx = mean(x), cy = mean(y), cuadrante = rep("arriba_der", 9), destacado = "abajo_der")
}
.cr_px <- function(v) 1 + (v - 50) / 35 * 8
.cr_py <- function(v) 1 + (78 - v) / 24 * 4.6
.cr_ubicar <- function(e) .lam_cuadrantes_rotulos(e, .cr_px, .cr_py, xl = 1, wl = 8, yt = 1, hy = 4.6)

test_that("ningún rótulo pisa a otro ni a un punto, aunque los puntos estén juntos", {
  u <- .cr_ubicar(.cr_espec())
  expect_true(all(vapply(u, function(r) r$choques == 0, TRUE)))
})

test_that("el rótulo que queda más cerca de otro punto lleva una línea hasta el suyo", {
  e <- .cr_espec(); u <- .cr_ubicar(e); X <- .cr_px(e$x); Y <- .cr_py(e$y)
  # Tinta del rótulo: su cuadro sin los márgenes (0.1 in a los lados, 0.04 arriba y abajo).
  dist <- function(r, k) { x0 <- r$l + 0.1; x1 <- r$l + r$w - 0.1; y0 <- r$t + 0.04; y1 <- r$t + r$h - 0.04
    sqrt(max(x0 - X[k], 0, X[k] - x1)^2 + max(y0 - Y[k], 0, Y[k] - y1)^2) }
  for (i in seq_along(u)) if (is.null(u[[i]]$guia)) {
    d <- vapply(seq_along(X), function(k) dist(u[[i]], k), 0)
    expect_identical(which.min(d), i, info = e$temas[i])
  } else expect_equal(u[[i]]$guia[1:2], c(X[i], Y[i]), info = e$temas[i])
  expect_true(any(!vapply(u, function(r) is.null(r$guia), TRUE)))   # en este caso alguno la necesita
})

test_that("el nombre queda del mismo lado de las líneas de corte que su punto", {
  # "Comunicación" estaba sobre el promedio y su nombre, debajo: se leía en otro cuadrante.
  e <- .cr_espec(); e$x <- c(60, 74.8, 73.9, 76, 76.8, 76.8, 78, 87, 72.2); e$y <- c(67, 72, 70.6, 71.6, 73, 72.4, 73, 75, 70.6); e$cx <- 73; e$cy <- 71
  u <- .cr_ubicar(e)
  for (i in seq_along(u)) {
    yc <- u[[i]]$t + u[[i]]$h / 2; xc <- if (u[[i]]$align == "left") u[[i]]$l + 0.1 else if (u[[i]]$align == "right") u[[i]]$l + u[[i]]$w - 0.1 else u[[i]]$l + u[[i]]$w / 2
    expect_identical(sign(yc - .cr_py(e$cy)), sign(.cr_py(e$y[i]) - .cr_py(e$cy)), info = e$temas[i])
    expect_identical(sign(xc - .cr_px(e$cx)), sign(.cr_px(e$x[i]) - .cr_px(e$cx)), info = e$temas[i])
  }
})

test_that("seis temas de nombre largo se leen junto a su punto, sin guías ni al lado del punto de otro", {
  # Con el ancho máximo por nombre, cuatro de los seis se alejaban con una guía y tres quedaban más cerca de otro punto
  # (Acreditación, lámina 58, 2026-12-28).
  x <- c(70.4, 75, 72.1, 66.3, 59.9, 64.6); y <- c(83, 79, 77, 67.5, 67.5, 61.7)
  e <- list(temas = c("Los requisitos para trámites académicos son claros", "Las autoridades informan a tiempo las decisiones", "Los espacios de estudio son suficientes",
                      "Los procesos administrativos son ágiles", "La biblioteca cuenta con el material que necesito", "La Unidad escucha las sugerencias de su comunidad"),
            x = x, y = y, cx = mean(x), cy = mean(y), cuadrante = rep("arriba_der", 6), destacado = "abajo_der")
  px <- function(v) 1.24 + (v - 50) / 30 * 11.5; py <- function(v) 2.1 + (90 - v) / 40 * 3.68; X <- px(x); Y <- py(y)
  u <- .lam_cuadrantes_rotulos(e, px, py, xl = 1.24, wl = 11.5, yt = 2.1, hy = 3.68)
  expect_true(all(vapply(u, function(r) is.null(r$guia), TRUE)))
  for (i in seq_along(u)) {
    z <- c(u[[i]]$l + 0.1, u[[i]]$t + 0.04, u[[i]]$l + u[[i]]$w - 0.1, u[[i]]$t + u[[i]]$h - 0.04)
    d <- sqrt(pmax(z[1] - X, 0, X - z[3])^2 + pmax(z[2] - Y, 0, Y - z[4])^2); expect_identical(which.min(d), i, info = e$temas[i])
  }
})

test_that("dos nombres en un mismo renglón guardan distancia", {
  for (s in 1:6) {
    set.seed(s); e <- .cr_espec(); e$x <- 66 + stats::rnorm(9, 0, 4); e$y <- 67 + stats::rnorm(9, 0, 3); e$cx <- mean(e$x); e$cy <- mean(e$y)
    u <- .cr_ubicar(e); q <- lapply(seq_along(u), function(i) {   # lo escrito, no su caja
      r <- u[[i]]; an <- min(r$w - 0.2, .lam_ancho_tinta(e$temas[i], 11, FALSE)); x0 <- switch(r$align, left = r$l + 0.1, right = r$l + r$w - 0.1 - an, r$l + (r$w - an) / 2)
      c(x0, r$t + 0.04, x0 + an, r$t + r$h - 0.04)
    })
    for (i in seq_along(q)[-1]) for (j in seq_len(i - 1L)) {
      a <- q[[i]]; b <- q[[j]]; if (a[2] < b[4] && b[2] < a[4]) expect_gte(max(a[1] - b[3], b[1] - a[3]), 0.1, label = paste(s, e$temas[i], e$temas[j]))
    }
  }
})

test_that("un nombre partido ocupa lo que mide su línea más larga y no el ancho máximo", {
  e <- .cr_espec(); e$temas[1] <- "Actualización de los docentes en temas de la carrera"
  expect_lt(.cr_ubicar(e)[[1]]$w, 2.35)
})

test_that("con espacio de sobra ningún rótulo lleva línea guía", {
  e <- .cr_espec(); e$x <- seq(52, 82, length.out = 9); e$y <- rep(c(58, 66, 74), 3); e$cx <- 50; e$cy <- 50
  expect_true(all(vapply(.cr_ubicar(e), function(r) is.null(r$guia), TRUE)))
})

test_that("la línea guía llega a la lámina y al Word", {
  skip_if_not_installed("officer")
  s <- .cr_espec(); g <- graficar_matriz_cuadrantes(data.frame(tema = s$temas, x = s$x, y = s$y))
  e <- attr(g, "pulso_espec")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_cuadrantes(doc, e, titulo = "Matriz"); out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  x <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
  expect_gt(sum(xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name") == "cuadrantes:guia_tema"), 0L)
})
