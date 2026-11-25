source("setup-load-all.R")

# Gráfico 51 de CCSS Perfil 2026-II: con rótulos de fila largos la barra del Word mide poco más de dos pulgadas, un
# segmento del 10 % mide menos que el texto "10%" y las cifras de segmentos contiguos salían pegadas ("12%10%",
# "10%10%", "10%11%", "9%8%"). La regla era sólo de porcentaje (dentro desde el 7 %). Ahora la cifra va dentro si
# además cabe en el ancho real de su segmento; la que no cabe va encima con su guía, y ninguna se oculta.

.wc_niveles <- c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo",
                 "Totalmente de acuerdo", "No tengo información suficiente para responder")
.wc_espec <- function(rotulos, filas) {
  d <- data.frame(item = rotulos, N = 400, do.call(rbind, filas)); names(d)[-(1:2)] <- paste0("p", 1:6)
  preparar_escala(d, "item", "N", paste0("p", 1:6), setNames(.wc_niveles, paste0("p", 1:6)), barra_extra_preset = "top2box",
                  top2box_labels = c("De acuerdo", "Totalmente de acuerdo"))
}
.wc_largos <- c("Entiendo claramente cuáles son las funciones administrativas y académicas en mi facultad",
                "El decanato de la facultad considera importantes las preocupaciones y demandas de los(as) estudiantes para la mejor conducción de la facultad",
                "Los cargos de las autoridades académicas se otorgan a personas idóneas")
.wc_filas <- list(c(.03, .15, .23, .37, .12, .10), c(.06, .10, .35, .29, .10, .10), c(.10, .11, .39, .22, .08, .10))

# Cifras dibujadas dentro de la barra (a la altura del centro del segmento) con el ancho de su segmento y el de su texto.
.wc_dentro <- function(g) {
  b <- suppressWarnings(ggplot2::ggplot_build(g))
  xr <- b$layout$panel_params[[1]]$x.range
  k <- .word_escala_unidades_por_in(xr[1], xr[2])   # unidades del eje por pulgada del PNG
  rect <- Filter(function(l) all(c("xmin", "xmax", "ymin", "ymax") %in% names(l)), b$data)[[1]]
  txt <- do.call(rbind, lapply(Filter(function(l) "label" %in% names(l), b$data), function(l) l[, c("x", "y", "label")]))
  pt <- .word_pt(.WORD_ESCALA_PT$cifra_dentro, "cifra") * ggplot2::.pt
  out <- do.call(rbind, lapply(seq_len(nrow(rect)), function(i) {
    r <- rect[i, ]; yc <- (r$ymin + r$ymax) / 2
    t <- txt[abs(txt$y - yc) < 1e-9 & txt$x > r$xmin & txt$x < r$xmax & grepl("%$", txt$label), , drop = FALSE]
    if (!nrow(t)) return(NULL)
    data.frame(y = yc, x = t$x[1], label = as.character(t$label[1]), seg_in = (r$xmax - r$xmin) / k,
               texto_in = .word_texto_in(as.character(t$label[1]), 12) * pt / 12, stringsAsFactors = FALSE)
  }))
  list(dentro = out, k = k, textos = as.character(txt$label), n_segmentos = nrow(rect))
}

test_that("con rótulos largos, ninguna cifra dentro de la barra es más ancha que su segmento ni toca a la vecina", {
  m <- .wc_dentro(.word_g_escala(.wc_espec(.wc_largos, .wc_filas)))
  d <- m$dentro
  expect_gt(nrow(d), 0L)
  expect_true(all(d$texto_in <= d$seg_in), info = paste(d$label[d$texto_in > d$seg_in], collapse = " "))
  for (y in unique(d$y)) {
    f <- d[d$y == y, ]; f <- f[order(f$x), ]
    if (nrow(f) > 1) for (j in 2:nrow(f)) {
      hueco_in <- (f$x[j] - f$x[j - 1]) / m$k - (f$texto_in[j] + f$texto_in[j - 1]) / 2
      expect_gt(hueco_in, 0, label = paste0("hueco entre ", f$label[j - 1], " y ", f$label[j]))
    }
  }
  # Las que antes salían pegadas ya no están dentro: 12 % y 10 % de la primera fila, los 10 % de las otras dos.
  expect_false(any(d$label %in% c("12%", "10%", "8%")))
})

test_that("la regla no se pasa de estricta: un 13 % con aire a los dos lados sigue dentro", {
  rotulos <- c(.wc_largos[1:2], "Confío en que las decisiones que toma el rectorado favorecen el buen funcionamiento de la universidad")
  m <- .wc_dentro(.word_g_escala(.wc_espec(rotulos, list(.wc_filas[[1]], .wc_filas[[2]], c(.13, .14, .39, .17, .10, .07)))))
  d <- m$dentro
  expect_true(all(c("13%", "14%", "15%") %in% d$label))
  expect_true(all(d$seg_in - d$texto_in >= .WORD_ESCALA_CABE_AIRE_IN - 1e-9))
})

test_that("la cifra que no cabe no se oculta: va encima con su guía", {
  e <- .wc_espec(.wc_largos, .wc_filas); g <- .word_g_escala(e)
  m <- .wc_dentro(g)
  expect_equal(m$n_segmentos, 18L)
  cifras <- as.character(e$cifras)
  for (cf in unique(cifras)) expect_gte(sum(m$textos == cf), sum(cifras == cf))   # el Top Two Box puede repetir una cifra
  b <- suppressWarnings(ggplot2::ggplot_build(g))
  guias <- Filter(function(l) all(c("xend", "yend") %in% names(l)), b$data)
  fuera <- 18L - nrow(m$dentro)
  expect_gt(fuera, 5L)
  expect_gte(sum(vapply(guias, nrow, 0L)), 2L * fuera)   # tramo vertical y horizontal de cada guía
})

test_that("con rótulos cortos la barra es ancha y la regla del 7 % no cambia", {
  cortos <- c("Biblioteca", "Aulas y equipamiento", "Accesos a Internet")
  m <- .wc_dentro(.word_g_escala(.wc_espec(cortos, list(c(.01, .01, .12, .35, .48, .03), c(.01, .04, .20, .44, .29, .02),
                                                        c(.07, .13, .33, .29, .18, 0)))))
  d <- m$dentro
  expect_setequal(d$label[abs(d$y - min(d$y)) < 1e-9], c("7%", "13%", "33%", "29%", "18%"))   # la fila de abajo, entera dentro
  expect_false(any(d$label %in% c("1%", "2%", "3%", "4%")))
  expect_true(all(d$texto_in <= d$seg_in))
})

test_that(".word_escala_cabe exige el 7 % y el ancho real a la vez", {
  p <- matrix(c(6, 10, 10, 40), nrow = 1); cifras <- matrix(c("6%", "10%", "10%", "40%"), nrow = 1)
  ancha <- .word_escala_cabe(p, cifras, k_in = 30, pt = 8.55)     # 10 % mide 0.33 in: cabe
  angosta <- .word_escala_cabe(p, cifras, k_in = 45, pt = 8.55)   # 10 % mide 0.22 in: "10%" no cabe
  expect_identical(as.logical(ancha), c(FALSE, TRUE, TRUE, TRUE))
  expect_identical(as.logical(angosta), c(FALSE, FALSE, FALSE, TRUE))
  # Barra de 2.29 in (k = 43.6), la del Gráfico 51: "13%" mide 0.238 in; el 13 % (0.298 in) lo contiene y el 12 % (0.275 in) no.
  borde <- .word_escala_cabe(matrix(c(12, 13), nrow = 1), matrix(c("12%", "13%"), nrow = 1), k_in = 43.6, pt = 8.55)
  expect_identical(as.logical(borde), c(FALSE, TRUE))
  expect_identical(dim(.word_escala_cabe(p, cifras, 30, 8.55)), dim(p))
})
