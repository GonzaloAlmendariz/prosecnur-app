# G8 (Gonzalo, 2026-12-09): la escala por público que llena la lámina conserva su grosor; si la última barra roza la
# leyenda, el analista la baja con "Bajar la leyenda" (`leyenda_desplazamiento_in`) sin pasar la línea de «Base:».

test_that("sin pedido la leyenda queda donde la puso la lámina", {
  withr::local_options(prosecnur.lam_leyenda_bajar_in = NULL)
  expect_equal(.lam_leyenda_bajada(6.56), 6.56)
  withr::local_options(prosecnur.lam_leyenda_bajar_in = 0)
  expect_equal(.lam_leyenda_bajada(6.56), 6.56)
})

test_that("baja lo pedido y se detiene sobre la línea de la base", {
  tope <- .std_comp("pie", "base_y") - 0.35
  withr::local_options(prosecnur.lam_leyenda_bajar_in = 0.05, prosecnur.lam_reserva_pie = 0)
  expect_equal(.lam_leyenda_bajada(6.56), min(6.61, tope))
  withr::local_options(prosecnur.lam_leyenda_bajar_in = 2)
  expect_equal(.lam_leyenda_bajada(6.56), max(6.56, tope))
  expect_lt(.lam_leyenda_bajada(6.56) + 0.3, .std_comp("pie", "base_y"))
})

test_that("la multiapilada lleva el pedido del gráfico a su especificación de lámina", {
  expect_true("leyenda_bajar_in" %in% names(formals(p_barras_multiapiladas)))
  args <- vapply(.graf_meta("p_barras_multiapiladas")$args, function(a) a$name %||% "", "")
  expect_true("leyenda_bajar_in" %in% args)
})
