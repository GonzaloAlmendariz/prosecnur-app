source("setup-load-all.R")

.wc_textos <- function(g) { b <- suppressWarnings(ggplot2::ggplot_build(g)); unlist(lapply(b$data, function(l) if ("label" %in% names(l)) as.character(l$label))) }

test_that("las barras Word leen la espec: residual al final en gris, la mayor en azul y agrupadas de 0 a 100 %", {
  e <- preparar_categorica(c("Redes sociales", "Un amigo", "Otro"), c(.45, .30, .25), c("45%", "30%", "25%"))
  g <- .word_g_barras(e)
  expect_true(all(c("45%", "30%", "25%", "Redes sociales") %in% .wc_textos(g)))
  b <- suppressWarnings(ggplot2::ggplot_build(g))
  # Revisión v7.23, ítem 8: la pista gris hasta el 100% va en toda barra de una serie (capa 1) y lleva la escala a 0-100%;
  # el eje libre (al máximo con aire) queda para `pista = "nunca"`.
  expect_identical(unique(b$data[[1]]$fill), .lam_barras_pista_color())
  rect <- b$data[[2]]
  expect_identical(rect$fill[rect$xmax == max(rect$xmax)], .WORD_TINTA$navy)
  # «El mismo ancho de los textos» (Gonzalo, 2026-11-09): con la mayor en 45 % la cifra cabe dentro del 100 % y la pista
  # llega al margen derecho; antes el eje iba a 112 %.
  expect_equal(b$layout$panel_params[[1]]$x.range[2], 100)
  e$pista <- "nunca"
  libre <- withr::with_options(list(prosecnur.cifra_barra = "fuera"), suppressWarnings(ggplot2::ggplot_build(.word_g_barras(e))))$layout$panel_params[[1]]$x.range[2]   # sin pista ni marca: al máximo, más la cifra
  expect_gt(libre, 45); expect_lt(libre, 45 * 1.18)
  e$pista <- NULL
  e$escala_completa <- TRUE
  b2 <- suppressWarnings(ggplot2::ggplot_build(.word_g_barras(e)))
  expect_equal(b2$layout$panel_params[[1]]$x.range[2], 100)                     # agrupadas: 0-100 %, la cifra de 45 % cabe dentro
  expect_gt(attr(g, "alto"), attr(g, "alto_fijo"))                               # N25: alto desde el eje y (grosor común), ya no la fórmula lineal
})

test_that("la dicotomía del Word es la barra apilada (N5): las dos cifras dentro, sin rótulos de público sueltos", {
  # Antes: dos cifras de 22 pt y «Sí (56)»/«No (122)» encima. Ahora el Word nunca dibuja esa pieza (test-word-dicotomia-siempre-apilada.R).
  e <- preparar_categorica(c("Sí", "No"), c(.31, .69), c("31%", "69%"), n = c(56, 122))
  tx <- .wc_textos(.word_g_sino(e))
  expect_true(all(c("31%", "69%") %in% tx))
  expect_false(any(c("Sí (56)", "No (122)") %in% tx))
})

test_that("el lollipop respeta el orden de la espec (la primera arriba) y rotula cada punto", {
  # O6: la espec trae el orden resuelto (ranking o declarado, residuales al final); el Word no lo rehace.
  e <- preparar_categorica(c("A", "No sabe", "B", "C"), c(.2, .4, .5, .3), c("20%", "40%", "50%", "30%"))
  g <- .word_g_lollipop(e)
  expect_identical(g$data$l[order(-g$data$y)], c("A", "B", "C", "No sabe"))
  expect_true(all(c("20%", "30%", "40%", "50%") %in% .wc_textos(g)))
  expect_gte(attr(g, "alto"), .word_alto_figura("lollipop"))
  largo <- preparar_categorica(paste("Opción", 1:15), seq(.01, .15, .01), paste0(1:15, "%"))
  expect_gt(attr(.word_g_lollipop(largo), "alto"), attr(g, "alto"))          # quince filas no caben en el alto fijo
})

test_that("el lollipop resalta en coral lo que pide el analista y no se rompe con todo en cero", {
  e <- preparar_categorica(c("A", "B", "C"), c(.2, .5, .3), c("20%", "50%", "30%"))
  e$resaltar <- "C"
  b <- suppressWarnings(ggplot2::ggplot_build(.word_g_lollipop(e)))
  expect_identical(b$data[[2]]$colour, c(.WORD_TINTA$tenue, .WORD_TINTA$navy, .WORD_TINTA$coral))
  z <- preparar_categorica(c("A", "B"), c(0, 0), c("0%", "0%"), sin_ceros = FALSE)
  expect_s3_class(suppressWarnings(ggplot2::ggplot_build(.word_g_lollipop(z))), "ggplot_built")
})

test_that("las divergentes ponen el desacuerdo a la izquierda, el acuerdo a la derecha y los totales a cada lado", {
  d <- data.frame(item = c("Me siento seguro", "Recomendaría el servicio"), a = c(5, 10), b = c(15, 20), c = c(50, 40), e = c(30, 30))
  et <- c(a = "Totalmente en desacuerdo", b = "En desacuerdo", c = "De acuerdo", e = "Totalmente de acuerdo")
  esp <- .espec_divergentes(d, "item", c("a", "b", "c", "e"), et, particion = list(negativas = c("a", "b"), neutro = character(0), positivas = c("c", "e")))
  g <- .word_g_divergente(esp)
  tx <- .wc_textos(g)
  expect_true(all(c(esp$cifras_neg, esp$cifras_pos) %in% tx))
  b <- suppressWarnings(ggplot2::ggplot_build(g)); r <- b$data[[1]]
  expect_true(all(r$xmax[r$fill %in% esp$categorias$color[esp$categorias$lado == "neg"]] <= 0))
  expect_true(all(r$xmin[r$fill %in% esp$categorias$color[esp$categorias$lado == "pos"]] >= 0))
})

test_that("un rótulo largo nunca se corta: la columna se ensancha hasta tres líneas y, si no basta, la fila crece (Gonzalo, 2026-10-09)", {
  largo <- "Integración de herramientas digitales para diseño, simulación, software especializado, análisis de datos e inteligencia artificial"
  e <- preparar_categorica(c(largo, "Corta"), c(.29, .15), c("29%", "15%"))
  tx <- .wc_textos(.word_g_barras(e))
  rot <- tx[grepl("^Integración", tx)]
  expect_length(rot, 1L)
  expect_identical(gsub("\n", " ", rot), largo)                          # el texto entero, sin «...»
  expect_lte(length(strsplit(rot, "\n")[[1]]), 3L)
  expect_false(any(grepl("\\.\\.\\.", tx)))
  expect_identical(.word_envolver_holgado("Corta", 40), "Corta")          # lo corto no se toca
  enorme <- strrep("palabra ", 40)                                         # ni al ancho máximo cabe en tres: crece en líneas, no se corta
  expect_identical(gsub("\n", " ", .word_envolver_holgado(enorme, 40)), trimws(enorme))
})

test_that("en la ruta real las barras agrupadas llegan al Word de 0 a 100 % y con eje libre al máximo (Gonzalo, 2026-10-09)", {
  d <- data.frame(categoria = c("Redes sociales", "Un amigo", "Otro"), N = c(45, 30, 25), pct = c(.45, .30, .25), stringsAsFactors = FALSE)
  rango <- function(...) {
    e <- attr(suppressWarnings(graficar_barras_agrupadas(data = d, var_categoria = "categoria", var_n = "N", cols_porcentaje = "pct",
                                                         etiquetas_series = c(pct = "Total"), ...)), "pulso_espec")
    suppressWarnings(ggplot2::ggplot_build(.word_g_barras(e)))$layout$panel_params[[1]]$x.range[2]
  }
  expect_equal(rango(), 100)                                  # 0-100 %: con la mayor en 45 % la cifra cabe (2026-11-09)
  expect_equal(rango(usar_eje_libre = TRUE), 100)             # v7.23 ítem 8: con la pista, también el eje libre va a 0-100 %
  expect_lt(rango(usar_eje_libre = TRUE, pista_barras = "nunca"), 100)   # sin pista: al máximo (45 %) con aire
})

test_that("las marcas 0-100 % son opcionales: apagadas por defecto, encendidas con marcas_eje y nunca con el eje libre (Gonzalo, 2026-10-09)", {
  d <- data.frame(categoria = c("A", "B"), N = c(45, 30), pct = c(.45, .30), stringsAsFactors = FALSE)
  esp <- function(...) attr(suppressWarnings(graficar_barras_agrupadas(data = d, var_categoria = "categoria", var_n = "N", cols_porcentaje = "pct",
                                                                        etiquetas_series = c(pct = "Total"), ...)), "pulso_espec")
  sin <- .wc_textos(.word_g_barras(esp()))
  expect_false("50%" %in% sin)
  con <- .word_g_barras(esp(marcas_eje = TRUE))
  expect_true(all(c("0%", "25%", "50%", "75%", "100%") %in% .wc_textos(con)))
  expect_gt(attr(con, "alto"), attr(.word_g_barras(esp()), "alto"))
  expect_false(isTRUE(esp(marcas_eje = TRUE, usar_eje_libre = TRUE)$marcas_eje))
})

test_that("Word: el eje llega a lo justo para la cifra; una barra cerca del 100 % abre sólo el sitio de su cifra (Gonzalo, 2026-11-09)", {
  col <- 1.2
  expect_equal(.word_barras_escala(c(45, 30), c("45%", "30%"), base = 100, col_in = col), 100)
  alto <- .word_barras_escala(c(96, 4), c("96%", "4%"), base = 100, col_in = col)
  expect_gt(alto, 100); expect_lt(alto, 112)
  # la cifra de la barra más larga termina dentro del eje, con la conversión de .word_xmin()
  W <- .std_word("pagina", "ancho_util"); B <- (W - 0.3 - col) * W / (W - 0.3)
  expect_lte(96 + 0.015 * alto + .word_texto_in("96%", 9) * alto / B, alto)
})
