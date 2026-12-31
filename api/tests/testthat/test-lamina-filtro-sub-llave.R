# La llave de la pregunta filtro sale de la respuesta que habilita la subpregunta (Gonzalo, 2026-12-29, lámina 18 de DCI: "esta
# llave no está saliendo bien"; salía de media altura del gráfico, a la altura de otra opción).
source("setup-load-all.R")

.fll_cajas <- function(espec) {
  lz <- .lam_lienzo(); .lam_llave_a_titulo(lz, 5, espec$tramos, 7, 1.2, pos = espec$pos %||% seq_along(espec$tramos), abraza = isTRUE(espec$abraza))
  do.call(rbind, lapply(lz$cajas, function(b) setNames(b, c("x0", "y0", "x1", "y1"))))
}
# Alturas a las que la llave toca el gráfico: los trazos horizontales que arrancan en su borde izquierdo.
.fll_dientes <- function(m) { k <- abs(m[, "x0"] - 5) < 1e-6 & m[, "y1"] - m[, "y0"] < 0.03; unname(rowMeans(m[k, c("y0", "y1"), drop = FALSE])) }

test_that("la llave toca la barra de cada respuesta que habilita y ninguna otra", {
  # Una sola: una línea recta a la altura de su barra.
  expect_equal(.fll_dientes(.fll_cajas(list(tramos = list(c(3, 3.3))))), 3.15)
  # Tres seguidas: el corchete va del borde de la primera al de la última.
  seguidas <- .fll_dientes(.fll_cajas(list(tramos = list(c(2, 2.3), c(2.5, 2.8), c(3, 3.3)))))
  expect_equal(range(seguidas), c(2, 3.3), tolerance = 0.02)
  # Primera y quinta: un trazo a la altura de cada una, no un corchete que abrace las del medio.
  expect_equal(.fll_dientes(.fll_cajas(list(tramos = list(c(2, 2.3), c(4, 4.3)), pos = c(1L, 5L)))), c(2.15, 4.15))
})

test_that("sin pieza para el filtro no se traza una llave que no sabe de qué respuesta sale", {
  e <- list(filtro = list(tipo = "categorica", rotulos = c("Correo", "Otros")), habilita = "Televisión", pregunta_filtro = "¿Por qué medios?")
  expect_false(.lam_filtro_sub_cabe_filtro(e))
})

test_that("la respuesta que habilita conserva su barra aunque sea de las menos frecuentes", {
  f <- c(50, 40, 30, 20, 10, 2); r <- c("Correo", "Web", "Radio", "Afiches", "Ferias", "Televisión")
  expect_identical(r[.otros_se_quedan(1:6, f, r, 3L)], c("Correo", "Web", "Radio"))
  expect_identical(r[.otros_se_quedan(1:6, f, r, 3L, visibles = "Televisión")], c("Correo", "Web", "Televisión"))
  expect_identical(.otros_se_quedan(1:6, f, r, 0L, visibles = "Televisión"), integer(0))
})

.fll_estudio <- function() {
  n <- 120; lab <- c("Muy satisfecho", "Satisfecho", "Regular", "Insatisfecho", "Muy insatisfecho", "No aplica")
  filtro <- rep_len(rep(1:6, c(6, 6, 4, 2, 1, 1)), n)
  inst <- list(survey = data.frame(type = c("select_one sat", "select_one fre"), name = c("pB", "pF"), list_name = c("sat", "fre"),
                                   label = c("¿Qué tan satisfecho está?", "¿Con qué frecuencia?"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = rep(c("sat", "fre"), c(6, 3)), name = as.character(c(1:6, 1:3)), label = c(lab, "Diario", "Semanal", "Mensual"),
                                    stringsAsFactors = FALSE), orders_list = NULL)
  inst$orders_list <- .amb_orders_list(inst)
  list(d = data.frame(pB = as.character(filtro), pF = ifelse(filtro == 4, rep_len(1:3, n), NA), stringsAsFactors = FALSE), inst = inst)
}
.fll_formas <- function(filtro, habilita = "Insatisfecho", x = .fll_estudio()) {
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = x$d, instrumento = x$inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = list(p_slide_1_grafico(p_filtro_subpregunta(independiente = filtro, dependiente = p_barras_apiladas("pF"), habilita = habilita), titulo = "Satisfacción")))))
  .lam_geom_formas(xml2::read_xml(unz(out, "ppt/slides/slide1.xml")))
}

test_that("de punta a punta: la llave queda en el centro de la barra que habilita, también con una escala de filtro", {
  skip_if_not_installed("officer")
  for (g in list(p_barras_agrupadas("pB"), p_barras_apiladas("pB"))) {
    f <- .fll_formas(g); y <- function(z) z$y + z$h / 2
    rot <- f[f$nombre == "rotulo" & f$texto == "Insatisfecho", ]; expect_identical(nrow(rot), 1L)
    ll <- f[f$nombre == "llave", ]; toca <- ll[which.min(ll$x), ]
    expect_equal(y(toca), y(rot), tolerance = 0.01)
  }
})

test_that("una escala de filtro que pasa a barras conserva sus exclusiones y su base", {
  skip_if_not_installed("officer")
  # 120 casos, 36 "Satisfecho" y 6 "No aplica". Sin esos 6, 36 de 114 son 31.6 %; con ellos salía 30 %.
  cifra <- function(f) { r <- f[f$nombre == "rotulo", ]; k <- f[f$nombre == "cifra", ]; k$texto[which.min(abs(k$y + k$h / 2 - with(r[r$texto == "Satisfecho", ], y + h / 2)))] }
  for (g in list(p_barras_apiladas("pB", excluir_opciones = "6"), p_barras_apiladas("pB", excluir_opciones = "No aplica"),
                 p_barras_apiladas("pB", overrides = list(excluir_opciones = "6")))) {
    f <- .fll_formas(g); expect_false("No aplica" %in% f$texto); expect_identical(cifra(f), "31.6%")
  }
  f <- .fll_formas(p_barras_apiladas("pB")); expect_true("No aplica" %in% f$texto); expect_identical(cifra(f), "30%")
})
