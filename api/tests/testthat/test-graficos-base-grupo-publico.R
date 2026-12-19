test_that("la base del contraste no repite el público que ya nombra cada grupo", {
  N <- cbind(c(2, 140), c(40, 1393))
  expect_identical(
    .base_frase(c("Estudiantes de posgrado", "Estudiantes de pregrado"), N, publico = "Estudiantes"),
    "Base: 2 a 140 estudiantes de posgrado y 40 a 1,393 de pregrado")
  # Si un grupo no lleva el público, los rótulos quedan como estaban.
  expect_identical(.base_grupo_sin_publico(c("estudiantes de posgrado", "otros"), "estudiantes"),
                   c("estudiantes de posgrado", "otros"))
  expect_identical(.base_grupo_sin_publico(c("Segundo ciclo"), NULL), "Segundo ciclo")
})

test_that("el pie nombra un indicador propio con comillas rectas", {
  expect_identical(.lam_pie_valores("Las dos respuestas más favorables"),
                   "Las cifras son el porcentaje de \"Las dos respuestas más favorables\"")
})
