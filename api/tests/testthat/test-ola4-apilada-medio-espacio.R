# Ola 4, A1 (captura «I. Cuatro gráficos con exclusión», panel de arriba a la izquierda): la apilada de cinco grupos con Top
# Two Box, de respaldo en medio espacio, montaba sus cifras de fuera («8%8%», «2%2%»), dibujaba la leyenda a 7 pt y dejaba
# la barra bajo el piso sin decir nada. Ahora: (a) las cifras de una fila se separan por su tinta; (b) la leyenda no baja
# del cuerpo del estándar y el alto sale del panel; (c) si la barra no llega al piso de media lámina, el motor AVISA.
# Fixture `.ola4_clima()` (helper-ola4-laminas.R).
#
# 2026-12-20 (todos los gráficos en piezas nativas): la lámina ya no lleva ese respaldo. Por defecto sale partida con
# aviso (test-lamina-partir-composicion.R); con "Una sola lámina" (`meta$una_lamina`, la variante de `.ola4_lamina_i()`)
# la apilada va en piezas nativas achicada. Los contratos (a) y (b) se miden ahora sobre esas piezas; las reglas del
# respaldo, que sigue para `motor_nativo = FALSE`, conservan sus pruebas de unidad.

test_that("A1a: las cifras de fuera de una misma fila no se montan en la apilada de medio espacio", {
  skip_if_not_installed("officer")
  r <- .ola4_lamina_i()
  expect_identical(nrow(.lam_contar_no_nativas(r$pptx)), 0L)
  cj <- .ola2_cajas(r$pptx, 1L)
  izq <- cj[cj$x1 < 6.7 & cj$y0 > 1.7 & cj$y1 < 4.4 & .ola2_es_cifra(cj$texto), , drop = FALSE]
  expect_gte(nrow(izq), 8L)
  # Las cajas nativas son más anchas que su texto centrado: se mide la tinta (centro de la caja y ancho del texto).
  centro <- (izq$x0 + izq$x1) / 2
  media <- .lam_ancho_tinta(izq$texto, izq$pt, bold = TRUE) / 2
  for (i in seq_len(nrow(izq) - 1L)) for (j in (i + 1L):nrow(izq)) {
    if (min(izq$y1[i], izq$y1[j]) - max(izq$y0[i], izq$y0[j]) <= 0.005) next
    expect_gte(abs(centro[i] - centro[j]) - media[i] - media[j], 0.02)
  }
})

test_that("A1b: la leyenda de la apilada no baja del cuerpo del estándar", {
  skip_if_not_installed("officer")
  r <- .ola4_lamina_i()
  cj <- .ola2_cajas(r$pptx, 1L)
  ley <- cj[cj$texto %in% c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "SIN INF"), , drop = FALSE]
  expect_gte(nrow(ley), 5L)
  expect_true(all(ley$pt >= .std_pt("leyenda") - 0.05))
  expect_identical(.apiladas_leyenda_piso_pt(16), as.numeric(.std_pt("leyenda")))   # 16 puede ceder hasta el estándar, no más
  expect_identical(.apiladas_leyenda_piso_pt(9), 9)                                  # lo pedido menor manda
  # Sin cupo, cede el panel y no cabecera, leyenda ni pie.
  x <- .apiladas_panel_cede_alto(0.5, 3.0, 0.6, 0.2, 2.4)
  expect_true(x$cedio); expect_equal(x$h_total_in, 2.4); expect_equal(x$h_panel_in, 1.1)
  expect_false(.apiladas_panel_cede_alto(0.5, 1, 0.6, 0.2, 2.4)$cedio)               # cabe: no se toca
  expect_false(.apiladas_panel_cede_alto(0.5, 3.5, 1.5, 0.2, 2.4)$cedio)             # el panel quedaría inútil: no se toca
})

test_that("A1c: con \"Una sola lámina\" la lámina no se parte y no avisa; el aviso del respaldo sigue para el motor anterior", {
  skip_if_not_installed("officer")
  r <- .ola4_lamina_i()
  expect_identical(length(officer::read_pptx(r$pptx)), 1L)                            # sigue siendo una lámina
  expect_length(grep("sale en [0-9]+ láminas", r$avisos), 0L)
  msj <- testthat::capture_messages(
    nm <- .lam_respaldo_avisar_medio_espacio(c(`Existe un buen clima laboral en la Unidad.` = 0.1)))
  expect_identical(nm, "Existe un buen clima laboral en la Unidad.")
  expect_true(any(grepl("no cabe en medio espacio a tamaño estándar", msj, fixed = TRUE)))
  expect_length(suppressMessages(.lam_respaldo_avisar_medio_espacio(c(`Una` = 1))), 0L) # sobre el piso: no avisa
})
