test_that("la cifra de una sub-fila del contraste crece a 12 pt cuando su paso lo deja y no baja de 9.5", {
  expect_equal(.lam_puntos_pt_subfila(0.28), 12)
  expect_equal(.lam_puntos_pt_subfila(0.14), 9.5)
  expect_equal(.lam_puntos_pt_subfila(0.2), 12)
  expect_gt(.lam_puntos_pt_subfila(0.17), 9.5)
})
