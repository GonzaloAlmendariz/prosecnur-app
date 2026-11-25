# Una mitad exacta sube aunque la coma flotante la deje un pelo por debajo.
#
# 114 de 400 es 28.5 %, pero `114 / 400 * 100` vale 28.499999999999996 en binario,
# y `floor(x + 0.5)` sin tolerancia lo dejaba en 28. En el mismo gráfico, 210 de
# 400 (52.5 exacto en binario) subía a 53. El informe de CCSS Perfil 2026-II
# declaraba "7.5 % se presenta como 8 %" y sus gráficos 41 y 53 rotulaban 28 % y
# 14 % donde correspondía 29 % y 15 %.
#
# Los casos salen de conteos reales sobre una base de 400: se calculan como los
# calcula el motor (conteo / base * 100), no se escriben como literal 28.5, que
# sí es exacto en binario y no reproduce el defecto.

.mitad_pct <- function(casos, base = 400) casos / base * 100

test_that("el control: estas mitades no son exactas en binario", {
  # Si esto dejara de cumplirse, el resto del archivo no estaría probando nada.
  expect_lt(.mitad_pct(114), 28.5)
  expect_lt(.mitad_pct(58), 14.5)
  expect_identical(.mitad_pct(210), 52.5)
  expect_identical(.mitad_pct(290), 72.5)
})

test_that(".pulso_round_half_up sube la mitad exacta que la coma flotante deja por debajo", {
  expect_equal(.pulso_round_half_up(.mitad_pct(c(114, 58, 290, 210))), c(29, 15, 73, 53))
  # Negativos: la mitad se aleja del cero, igual que antes del arreglo.
  expect_equal(.pulso_round_half_up(-.mitad_pct(c(114, 58, 290, 210))), c(-29, -15, -73, -53))
  expect_equal(.pulso_round_half_up(c(-12.5, -0.5)), c(-13, -1))
  # Con decimales: 58 de 800 es 7.25 %, que a un decimal es 7.3.
  expect_lt(58 / 800 * 100 * 10, 72.5)
  expect_equal(.pulso_round_half_up(58 / 800 * 100, 1), 7.3)
})

test_that("lo que no es una mitad se queda donde estaba", {
  expect_equal(.pulso_round_half_up(c(28.49, 28.4999, 28.51, 14.4, 0.49, 99.4999)), c(28, 28, 29, 14, 0, 99))
  expect_equal(.pulso_round_half_up(c(-28.49, -28.4999, -0.49)), c(-28, -28, 0))
  expect_equal(.pulso_round_half_up(c(0, 1, 28, 100)), c(0, 1, 28, 100))
  expect_true(is.na(.pulso_round_half_up(NA_real_)))
  expect_equal(.pulso_round_half_up(c(12.34, 12.35, 12.36), 1), c(12.3, 12.4, 12.4))
})

test_that("las cifras rotuladas de una fila y su texto heredan el arreglo", {
  expect_equal(.pulso_pct_unidades(c(114, 72, 214), 0, "estandar"), c(29L, 18L, 54L))
  expect_identical(.pulso_fmt_pct_half_up(c(114, 58, 210) / 400), c("29%", "15%", "53%"))
  expect_identical(.pulso_fmt_half_up(.mitad_pct(114)), "29")
})

test_that("el Top Two Box suma las cifras ya corregidas (Gráfico 41 de CCSS: 29 % + 18 % = 47 %)", {
  niveles <- c(t1 = "Malo", t2 = "Regular", t3 = "Bueno", t4 = "Muy bueno", t5 = "SIN INF")
  casos <- c(40, 174, 114, 72, 0)
  d <- data.frame(item = "A", N = sum(casos), t1 = casos[1], t2 = casos[2], t3 = casos[3], t4 = casos[4], t5 = casos[5])
  d[paste0("t", 1:5)] <- d[paste0("t", 1:5)] / d$N
  s <- preparar_escala(d, var_categoria = "item", var_n = "N", cols_porcentaje = paste0("t", 1:5),
                       etiquetas_grupos = niveles, barra_extra_preset = "top2box",
                       top2box_labels = c("Bueno", "Muy bueno"))
  expect_equal(unname(s$unidades["A", c("t3", "t4")]), c(29, 18))
  expect_equal(unname(s$box$unidades), 47)
  expect_identical(s$box$cifras, "47%")
})

test_that("los redondeos de porcentaje que no pasan por el helper dan la misma cifra que el gráfico", {
  # La suma "estándar" del detalle de cifras de una categórica (no normalizada).
  sumas <- .cifras_det_sumas(c(114, 58) / 400, u_lamina = c(29, 15), dec = 0, normalizada = FALSE)
  expect_equal(sumas$estandar$valor, 44)
  # El ejemplo de redondeo de "Cómo leer este informe" con los casos del estudio.
  expect_equal(.lam_redondeo_cifras(c(114, 286))$estandar, c(29, 72))
  # La tabla de metas de la propuesta de muestra, que se lee junto al gráfico.
  expect_identical(.cmp_fmt_pct_grafico(c(114, 58) / 400, n_categorias = 3), c("29%", "15%"))
})
